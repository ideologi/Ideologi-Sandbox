import "server-only";

import { env } from "@/env";

export type PrivyEmailLookupResult =
  | { status: "registered" }
  | { status: "available" }
  | { status: "error"; detail: string };

export type PrivyUserLookupResult =
  | { status: "ok"; hasAcceptedTerms: boolean }
  | { status: "not_found" }
  | { status: "error"; detail: string };

function privyAuthHeaders(privyAppId: string, privyAppSecret: string): Headers {
  return new Headers({
    "Content-Type": "application/json",
    Authorization: `Basic ${Buffer.from(
      `${privyAppId}:${privyAppSecret}`
    ).toString("base64")}`,
    "privy-app-id": privyAppId,
  });
}

/**
 * Looks up whether an email is already registered with Privy, WITHOUT creating
 * a user. This is the login-only gate's existence check: if the email is already
 * registered we surface "registered" so the gate hands off to Privy's modal;
 * otherwise we return "available" so the gate can tell the user to sign up
 * instead of sending a one-time code.
 *
 * Using a read-only lookup (rather than a create call) means an abandoned login
 * never leaves behind an orphan Privy user.
 *
 * Uses Privy's "Get user by email address" endpoint:
 *   POST {PRIVY_API_URL}/v1/users/email/address  { "address": email }
 * which returns 200 with the user when found and 404 when not found. The base
 * host comes from PRIVY_API_URL, matching the existing Privy REST calls.
 */
export async function findPrivyUserByEmail(
  email: string
): Promise<PrivyEmailLookupResult> {
  const privyAppId = env.NEXT_PUBLIC_PRIVY_APP_ID;
  const privyAppSecret = env.PRIVY_APP_SECRET;

  if (!privyAppId || !privyAppSecret) {
    return { status: "error", detail: "Missing Privy credentials" };
  }

  let response: Response;
  try {
    response = await fetch(`${env.PRIVY_API_URL}/v1/users/email/address`, {
      method: "POST",
      headers: privyAuthHeaders(privyAppId, privyAppSecret),
      body: JSON.stringify({ address: email }),
    });
  } catch (error) {
    return {
      status: "error",
      detail: error instanceof Error ? error.message : "Network error",
    };
  }

  // Not found → email is available (no account exists).
  if (response.status === 404) {
    return { status: "available" };
  }

  if (response.ok) {
    // 200 → a user exists for this email. Defensively confirm a user object came
    // back before treating it as registered.
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }

    const record = body as { id?: unknown; linked_accounts?: unknown } | null;
    if (record && (record.id || record.linked_accounts)) {
      return { status: "registered" };
    }

    // Unexpected empty 200: treat as available rather than blocking the user.
    return { status: "available" };
  }

  let bodyText = "";
  try {
    bodyText = await response.text();
  } catch {
    bodyText = "";
  }

  // Some responses surface "not found" without a 404 status.
  const normalized = bodyText.toLowerCase();
  if (
    normalized.includes("not found") ||
    normalized.includes("no user") ||
    normalized.includes("does not exist")
  ) {
    return { status: "available" };
  }

  return {
    status: "error",
    detail: `Privy email lookup failed (${response.status}): ${bodyText.slice(0, 200)}`,
  };
}

/**
 * Fetches a Privy user by their DID and reports whether they have accepted the
 * app's Terms & Conditions. This is the server-side source of truth for consent:
 * the value is set on the Privy user by the authenticated acceptTerms() call and
 * cannot be forged by the browser. Used to gate new-account creation.
 *
 * Uses Privy's "Get user" endpoint:
 *   GET {PRIVY_API_URL}/v1/users/{did}
 * which returns 200 with the user (incl. has_accepted_terms) or 404 when the DID
 * is unknown. The base host comes from PRIVY_API_URL, matching the other Privy
 * REST calls.
 */
export async function getPrivyUserById(
  did: string
): Promise<PrivyUserLookupResult> {
  const lookup = await fetchPrivyUserRecord(did);
  if (lookup.status !== "ok") {
    return lookup;
  }

  const record = lookup.record as { has_accepted_terms?: unknown } | null;
  // Only an explicit boolean true counts as acceptance; a missing or non-boolean
  // field is treated as "not accepted" so the gate fails closed.
  const hasAcceptedTerms = record?.has_accepted_terms === true;

  return { status: "ok", hasAcceptedTerms };
}

type PrivyUserRecordResult =
  | { status: "ok"; record: unknown }
  | { status: "not_found" }
  | { status: "error"; detail: string };

/**
 * Uses Privy's "Get user" endpoint:
 *   GET {PRIVY_API_URL}/v1/users/{did}
 * which returns 200 with the user or 404 when the DID is unknown.
 */
async function fetchPrivyUserRecord(did: string): Promise<PrivyUserRecordResult> {
  const privyAppId = env.NEXT_PUBLIC_PRIVY_APP_ID;
  const privyAppSecret = env.PRIVY_APP_SECRET;

  if (!privyAppId || !privyAppSecret) {
    return { status: "error", detail: "Missing Privy credentials" };
  }

  let response: Response;
  try {
    response = await fetch(
      `${env.PRIVY_API_URL}/v1/users/${encodeURIComponent(did)}`,
      {
        method: "GET",
        headers: privyAuthHeaders(privyAppId, privyAppSecret),
      }
    );
  } catch (error) {
    return {
      status: "error",
      detail: error instanceof Error ? error.message : "Network error",
    };
  }

  if (response.status === 404) {
    return { status: "not_found" };
  }

  if (!response.ok) {
    let bodyText = "";
    try {
      bodyText = await response.text();
    } catch {
      bodyText = "";
    }
    return {
      status: "error",
      detail: `Privy user lookup failed (${response.status}): ${bodyText.slice(0, 200)}`,
    };
  }

  try {
    return { status: "ok", record: await response.json() };
  } catch {
    return { status: "error", detail: "Privy user lookup returned invalid JSON" };
  }
}
