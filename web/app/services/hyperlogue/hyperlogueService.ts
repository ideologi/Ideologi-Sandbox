import { HyperlogueFormData } from "@/app/lib/types/hyperlogue";
import { getCsrfHeaders } from "@/app/lib/client/csrf";

export interface SaveDraftRequest {
  formData: Partial<HyperlogueFormData>;
  hyperlogueId?: string | null;
}

export interface SaveDraftResponse {
  success: boolean;
  data?: {
    id: string;
  };
  message?: string;
}

export interface LoadDraftResponse {
  success: boolean;
  data?: {
    formData: Partial<HyperlogueFormData>;
  };
  message?: string;
}

export interface PublishedTransactionAmounts {
  contributionAmount: string;
  contributionFee: string;
  platformFee: string;
}

export interface PublishHyperlogueRequest {
  formData: Partial<HyperlogueFormData>;
  hyperlogueId?: string | null;
  txHash?: string;
  transactionAmounts?: PublishedTransactionAmounts;
}

export interface PublishHyperlogueResponse {
  success: boolean;
  data?: {
    id: string;
  };
  message?: string;
}

export interface TokenValidationResponse {
  id: string;
  symbol: string;
}

/**
 * Save hyperlogue as draft
 */
export async function saveDraft(request: SaveDraftRequest): Promise<SaveDraftResponse> {
  try {
    // Minimal validation - just need the title
    if (!request.formData.inquest) {
      throw new Error("Title is required for draft");
    }

    const response = await fetch("/api/hyperlogue", {
      method: "POST",
      headers: {
        ...getCsrfHeaders(),
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        formData: request.formData,
        action: "draft",
        hyperlogueId: request.hyperlogueId,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || `Server error ${response.status}`);
    }

    return data;
  } catch (error) {
    console.error("Failed to save draft:", error);
    throw error;
  }
}

/**
 * Load hyperlogue draft by ID
 */
export async function loadDraft(id: string): Promise<LoadDraftResponse> {
  try {
    const response = await fetch(`/api/hyperlogue?id=${id}`);

    if (!response.ok) {
      throw new Error(`Server error ${response.status}`);
    }

    const data = await response.json();

    if (!data.success) {
      throw new Error(data.message || "Failed to load draft");
    }

    return data;
  } catch (error) {
    console.error("Failed to load draft:", error);
    throw error;
  }
}

/**
 * Publish hyperlogue
 */
export async function publishHyperlogue(request: PublishHyperlogueRequest): Promise<PublishHyperlogueResponse> {
  try {
    // Make sure all required fields are present
    if (!request.formData.inquest) {
      throw new Error("Hyperlogue title (inquest) is required");
    }

    // Ensure we have a consistent structure for schedules
    const validatedFormData = {
      ...request.formData,
      schedule: request.formData.schedule || {},
      licenses: request.formData.licenses || ["CC0"],
      financials: request.formData.financials || {
        token: "DEO",
        initiatorContribution: "0",
        participationContribution: "0",
        agencyFee: "0"
      },
      isPaid: request.formData.isPaid === undefined ? false : request.formData.isPaid,
      minParticipants: request.formData.minParticipants || 3,
      matchesToEvaluate: request.formData.matchesToEvaluate || 3
    };

    const response = await fetch("/api/hyperlogue", {
      method: "POST",
      headers: {
        ...getCsrfHeaders(),
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        formData: validatedFormData,
        action: "publish",
        hyperlogueId: request.hyperlogueId,
        txHash: request.txHash,
        contributionAmount: request.transactionAmounts?.contributionAmount,
        contributionFee: request.transactionAmounts?.contributionFee,
        platformFee: request.transactionAmounts?.platformFee,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("API response error:", response.status, errorText);
      throw new Error(`Server error ${response.status}: ${errorText}`);
    }

    const responseData = await response.json();

    if (!responseData.success) {
      console.error("API error:", responseData.message);
      throw new Error(responseData.message || "Failed to publish hyperlogue");
    }

    return responseData;
  } catch (error) {
    console.error("Failed to publish hyperlogue:", error);
    throw error;
  }
}

/**
 * Validate stored tokens against current available tokens
 */
export async function validateStoredTokens(): Promise<TokenValidationResponse[]> {
  try {
    const CACHE_KEY = 'tokens_cache';
    const cached = sessionStorage.getItem(CACHE_KEY);
    if (cached) {
      return JSON.parse(cached);
    }

    const response = await fetch('/api/tokens');

    if (!response.ok) {
      throw new Error(`Failed to fetch tokens: ${response.status}`);
    }

    const tokens = await response.json();
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(tokens));
    return tokens;
  } catch (error) {
    console.error('Failed to validate stored tokens:', error);
    throw error;
  }
}

/**
 * Check if stored form data contains stale token references
 */
export function hasStaleTokens(
  formData: Partial<HyperlogueFormData>,
  currentTokens: TokenValidationResponse[]
): boolean {
  if (!formData.financials) return false;

  const currentTokenIds = new Set(currentTokens.map(token => token.id));
  const currentTokenSymbols = new Set(currentTokens.map(token => token.symbol));

  const financials = formData.financials;

  // Check if stored token IDs/symbols are still valid
  if (financials.token && !currentTokenIds.has(financials.token) && !currentTokenSymbols.has(financials.token)) {
    return true;
  }
  if (financials.payoutToken && !currentTokenIds.has(financials.payoutToken) && !currentTokenSymbols.has(financials.payoutToken)) {
    return true;
  }
  if (financials.participationToken && !currentTokenIds.has(financials.participationToken) && !currentTokenSymbols.has(financials.participationToken)) {
    return true;
  }
  if (financials.initiatorToken && !currentTokenIds.has(financials.initiatorToken) && !currentTokenSymbols.has(financials.initiatorToken)) {
    return true;
  }

  return false;
}
