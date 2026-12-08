import "server-only";
import { jwtVerify, importSPKI } from "jose";
import { env } from "@/env";

export async function decrypt(session: string | undefined = "") {
  if (!session) {
    throw new Error("Session token is missing");
  }

  try {
    const algorithm = "ES256";
    // A key stored on one line can arrive with literal "\n" markers, for example
    // when a shell loads the env file, so turn them back into line breaks.
    const verificationKey = await importSPKI(
      env.PRIVY_APP_VERIFICATION_KEY.replace(/\\n/g, "\n"),
      algorithm
    );

    const { payload } = await jwtVerify(session, verificationKey, {
      issuer: "privy.io",
      audience: env.NEXT_PUBLIC_PRIVY_APP_ID,
    });

    return payload;
  } catch (error) {
    console.error("Failed to verify session:", error instanceof Error ? error.message : "Unknown error");
    throw new Error("Invalid session token");
  }
}
