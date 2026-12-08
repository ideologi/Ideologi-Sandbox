import { KMSClient, DecryptCommand } from "@aws-sdk/client-kms";
import { env } from "@/env";

const kmsClient = new KMSClient({ region: env.AWS_REGION });

// Cache decrypted keys in memory so KMS is only called once per key per process.
const cache = new Map<string, string>();

// A 32-byte secp256k1 private key as viem expects it.
const RAW_PRIVATE_KEY = /^0x[0-9a-fA-F]{64}$/;

// Allowlisted rather than checked against "production" so that an unset or
// unrecognised NODE_ENV is treated as production and takes the KMS path.
const RAW_KEYS_ALLOWED_IN = new Set(["development", "test"]);

/**
 * Decrypts a KMS-encrypted private key ciphertext.
 *
 * In production the env vars must hold base64-encoded KMS ciphertext produced
 * by `aws kms encrypt --key-id <cmk-arn> --plaintext ...`. Outside production a
 * raw `0x`-prefixed 32-byte hex key is returned as-is so local development does
 * not need AWS credentials; anything else still goes through KMS.
 */
export async function decryptPrivateKey(encryptedKey: string): Promise<`0x${string}`> {
  if (RAW_KEYS_ALLOWED_IN.has(env.NODE_ENV) && RAW_PRIVATE_KEY.test(encryptedKey)) {
    return encryptedKey as `0x${string}`;
  }

  const cached = cache.get(encryptedKey);
  if (cached) {
    return cached as `0x${string}`;
  }

  const ciphertextBlob = new Uint8Array(Buffer.from(encryptedKey, "base64"));

  const response = await kmsClient.send(
    new DecryptCommand({ CiphertextBlob: ciphertextBlob })
  );

  if (!response.Plaintext) {
    throw new Error("KMS decrypt returned no plaintext");
  }

  const plaintext = Buffer.from(response.Plaintext).toString("utf8");
  cache.set(encryptedKey, plaintext);

  return plaintext as `0x${string}`;
}
