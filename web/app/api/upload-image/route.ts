import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/session";
import type { NextRequest } from "next/server";
import { env } from "@/env";
import { ALLOWED_FILE_SIZE, ALLOWED_FILE_TYPES, MAX_IMAGE_DIMENSION } from "@/app/lib/constants";
import { randomUUID } from "crypto";
import { withRateLimit } from "@/app/lib/server/rate-limit";

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

// Detect the real image type from the file's magic bytes. The client-supplied
// MIME type and extension are attacker-controlled and must never be trusted as
// the authoritative content type.
function sniffImageType(
  buffer: ArrayBuffer
): "image/jpeg" | "image/png" | "image/webp" | null {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // WEBP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

// Read pixel dimensions straight from the file header, without decoding the
// image. This rejects oversized and decompression-bomb images before they are
// ever stored or rendered.
function readImageDimensions(
  bytes: Uint8Array,
  type: "image/jpeg" | "image/png" | "image/webp"
): { width: number; height: number } | null {
  try {
    if (type === "image/png") {
      // IHDR is the first chunk; width/height are big-endian at fixed offsets.
      if (bytes.length < 24) return null;
      const width =
        ((bytes[16] << 24) | (bytes[17] << 16) | (bytes[18] << 8) | bytes[19]) >>> 0;
      const height =
        ((bytes[20] << 24) | (bytes[21] << 16) | (bytes[22] << 8) | bytes[23]) >>> 0;
      return { width, height };
    }

    if (type === "image/jpeg") {
      // Walk the marker segments until a Start-Of-Frame marker carries the size.
      let offset = 2; // skip the SOI marker (FF D8)
      while (offset + 9 < bytes.length) {
        if (bytes[offset] !== 0xff) {
          offset += 1;
          continue;
        }
        const marker = bytes[offset + 1];
        // SOF0-SOF15 hold the frame size; exclude DHT (C4), JPG (C8), DAC (CC).
        if (
          marker >= 0xc0 &&
          marker <= 0xcf &&
          marker !== 0xc4 &&
          marker !== 0xc8 &&
          marker !== 0xcc
        ) {
          const height = (bytes[offset + 5] << 8) | bytes[offset + 6];
          const width = (bytes[offset + 7] << 8) | bytes[offset + 8];
          return { width, height };
        }
        const segLength = (bytes[offset + 2] << 8) | bytes[offset + 3];
        if (segLength < 2) return null;
        offset += 2 + segLength;
      }
      return null;
    }

    // WebP stores the size differently per sub-format (lossy, lossless, extended).
    if (type === "image/webp") {
      if (bytes.length < 30) return null;
      const fourCC = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
      if (fourCC === "VP8 ") {
        const width = (bytes[26] | (bytes[27] << 8)) & 0x3fff;
        const height = (bytes[28] | (bytes[29] << 8)) & 0x3fff;
        return { width, height };
      }
      if (fourCC === "VP8L") {
        const b0 = bytes[21];
        const b1 = bytes[22];
        const b2 = bytes[23];
        const b3 = bytes[24];
        const width = 1 + (((b1 & 0x3f) << 8) | b0);
        const height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
        return { width, height };
      }
      if (fourCC === "VP8X") {
        const width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
        const height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
        return { width, height };
      }
      return null;
    }

    return null;
  } catch {
    return null;
  }
}

// Generate a server-side safe filename, keeping only the extension from the original.
function generateSafeFilename(originalName: string, contentType?: string): string {
  const ext =
    (contentType && MIME_TO_EXT[contentType]) ||
    originalName.toLowerCase().split(".").pop()?.replace(/[^a-z0-9]/g, "") ||
    "jpg";
  return `${Date.now()}-${randomUUID()}.${ext}`;
}

// Validate file type
function validateFileType(contentType: string, filename?: string): boolean {
  if (ALLOWED_FILE_TYPES.includes(contentType)) {
    return true;
  }

  // Fallback: check file extension if MIME type is not specific
  if (filename && (contentType === 'application/octet-stream' || !contentType)) {
    const extension = filename.toLowerCase().split('.').pop();
    return extension === 'jpg' || extension === 'jpeg' || extension === 'png';
  }

  return false;
}

// Validate that the client sent *some* original filename (non-empty, no path separators).
function validateFilename(filename: string): { valid: boolean; error?: string } {
  if (!filename || filename.length === 0) {
    return { valid: false, error: "Filename cannot be empty" };
  }

  if (/[/\\]/.test(filename) || /\0/.test(filename)) {
    return { valid: false, error: "Filename contains invalid characters" };
  }

  return { valid: true };
}

// Standardized file size validation
function validateFileSize(size: number): { valid: boolean; error?: string } {
  if (size === 0) {
    return {
      valid: false,
      error: "Empty file received - file has 0 bytes. Make sure the file is properly selected and contains data."
    };
  }

  if (size > ALLOWED_FILE_SIZE) {
    return {
      valid: false,
      error: `File size exceeds the maximum limit of ${(ALLOWED_FILE_SIZE / (1024 * 1024)).toFixed(1)}MB. Your file is ${(size / (1024 * 1024)).toFixed(2)}MB.`
    };
  }

  return { valid: true };
}

// Helper function to validate environment variables
function validateEnvVars() {
  return {
    endpoint: env.R2_ENDPOINT,
    accessKeyId: env.R2_ACCESS_ID,
    secretAccessKey: env.R2_SECRET_KEY,
    bucketName: env.R2_BUCKET_NAME,
    publicUrl: env.NEXT_PUBLIC_R2_BUCKET_URL,
    region: env.AWS_REGION
  };
}

// Helper function to authenticate user
async function authenticateUser(request: NextRequest) {
  const token = (await cookies()).get("privy-token")?.value;
  if (!token) {
    throw new Error("Authentication Error: Failed to get user token.");
  }

  const payload = await decrypt(token);
  if (!payload.sub) {
    throw new Error("Authentication Error: Failed to get user ID.");
  }

  return payload.sub;
}

// Helper function to get filename from request URL
function getFilenameFromRequest(request: NextRequest) {
  const reqUrl = new URL(request.url);
  const filename = reqUrl.searchParams.get("filename");
  if (!filename) {
    throw new Error("Missing filename");
  }

  return filename;
}

// Helper function to create error response
function createErrorResponse(error: string, status: number = 400, details?: string) {
  return new Response(
    JSON.stringify({
      error,
      details: details || error
    }),
    {
      status,
      headers: {
        "Content-Type": "application/json",
      },
    }
  );
}

// POST request handler for direct file uploads
export const POST = withRateLimit(async function POST(request: NextRequest) {
  try {
    // Authenticate user
    const userId = await authenticateUser(request);

    // Get and validate the original filename (used only for extension extraction)
    const originalFilename = getFilenameFromRequest(request);
    const filenameValidation = validateFilename(originalFilename);
    if (!filenameValidation.valid) {
      return createErrorResponse("Invalid filename", 400, filenameValidation.error);
    }

    // Validate environment variables
    const envVars = validateEnvVars();

    // Process the form data
    const formData = await request.formData();
    const file = formData.get('file');

    if (!file || !(file instanceof File)) {
      return createErrorResponse("No file found in the request or invalid file format", 400);
    }

    // Validate file size
    const sizeValidation = validateFileSize(file.size);
    if (!sizeValidation.valid) {
      return createErrorResponse(
        sizeValidation.error!.includes("exceeds") ? "File too large" : "Invalid file",
        sizeValidation.error!.includes("exceeds") ? 413 : 400,
        sizeValidation.error
      );
    }

    // Validate file type
    if (!validateFileType(file.type, originalFilename)) {
      return createErrorResponse(
        "Invalid file type",
        400,
        `File type '${file.type}' is not allowed. Only JPEG, PNG, and WebP images are supported.`
      );
    }

    // Convert File to ArrayBuffer
    const fileBuffer = await file.arrayBuffer();

    // Double-check the actual buffer size (security measure)
    const bufferSizeValidation = validateFileSize(fileBuffer.byteLength);
    if (!bufferSizeValidation.valid) {
      return createErrorResponse(
        bufferSizeValidation.error!.includes("exceeds") ? "File too large" : "Invalid file",
        bufferSizeValidation.error!.includes("exceeds") ? 413 : 400,
        bufferSizeValidation.error
      );
    }

    // Authoritative content check: verify the real type from magic bytes.
    const sniffedType = sniffImageType(fileBuffer);
    if (!sniffedType) {
      return createErrorResponse(
        "Invalid file type",
        400,
        "File content is not a valid JPEG, PNG, or WebP image."
      );
    }

    // Reject images whose pixel dimensions exceed the limit (or can't be read).
    const dimensions = readImageDimensions(new Uint8Array(fileBuffer), sniffedType);
    if (!dimensions) {
      return createErrorResponse(
        "Invalid image",
        400,
        "Could not read the image dimensions from the file."
      );
    }
    if (
      dimensions.width > MAX_IMAGE_DIMENSION ||
      dimensions.height > MAX_IMAGE_DIMENSION
    ) {
      return createErrorResponse(
        "Image too large",
        413,
        `Image dimensions ${dimensions.width}x${dimensions.height}px exceed the ${MAX_IMAGE_DIMENSION}x${MAX_IMAGE_DIMENSION}px limit.`
      );
    }

    // Generate a safe server-side filename — no user-controlled data in the S3 key
    const filename = generateSafeFilename(originalFilename, sniffedType);

    // Initialize S3 client
    const s3 = new S3Client({
      region: envVars.region,
      endpoint: envVars.endpoint,
      credentials: {
        accessKeyId: envVars.accessKeyId,
        secretAccessKey: envVars.secretAccessKey,
      },
    });

    // Upload file directly to R2
    const putCommand = new PutObjectCommand({
      Bucket: envVars.bucketName,
      Key: filename,
      Body: Buffer.from(fileBuffer),
      ContentType: sniffedType,
      CacheControl: 'max-age=31536000',
      Metadata: {
        'uploaded-by': userId,
        'upload-time': new Date().toISOString(),
      }
    });

    await s3.send(putCommand);

    const fileUrl = `${envVars.publicUrl}/${filename}`;

    return new Response(
      JSON.stringify({ url: fileUrl }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
        },
      }
    );

  } catch (error) {
    console.error("Error in POST upload:", error instanceof Error ? error.message : "Unknown error");

    const isAuthError = error instanceof Error && error.message.includes("Authentication");
    const isMissingFilename = error instanceof Error && error.message.includes("Missing filename");

    return createErrorResponse(
      "Upload failed",
      isAuthError || isMissingFilename ? 400 : 500,
      error instanceof Error ? error.message : String(error)
    );
  }
});

// PUT handler for presigned URL uploads (legacy support)
export const PUT = withRateLimit(async function PUT(request: NextRequest) {
  try {
    // Authenticate user
    const userId = await authenticateUser(request);

    // Get and validate the original filename (used only for extension extraction)
    const originalFilename = getFilenameFromRequest(request);
    const filenameValidation = validateFilename(originalFilename);
    if (!filenameValidation.valid) {
      return createErrorResponse("Invalid filename", 400, filenameValidation.error);
    }

    // Validate environment variables
    const envVars = validateEnvVars();

    // Check if request has content
    if (!request.body) {
      return createErrorResponse("Missing file content", 400);
    }

    // Get file content as ArrayBuffer
    const fileData = await request.arrayBuffer();

    // Validate file size using the same validation as POST
    const sizeValidation = validateFileSize(fileData.byteLength);
    if (!sizeValidation.valid) {
      return createErrorResponse(
        sizeValidation.error!.includes("exceeds") ? "File too large" : "Invalid file",
        sizeValidation.error!.includes("exceeds") ? 413 : 400,
        sizeValidation.error
      );
    }

    // Authoritative content check: verify the real type from magic bytes.
    const sniffedType = sniffImageType(fileData);
    if (!sniffedType) {
      return createErrorResponse(
        "Invalid file type",
        400,
        "File content is not a valid JPEG, PNG, or WebP image."
      );
    }

    // Reject images whose pixel dimensions exceed the limit (or can't be read).
    const dimensions = readImageDimensions(new Uint8Array(fileData), sniffedType);
    if (!dimensions) {
      return createErrorResponse(
        "Invalid image",
        400,
        "Could not read the image dimensions from the file."
      );
    }
    if (
      dimensions.width > MAX_IMAGE_DIMENSION ||
      dimensions.height > MAX_IMAGE_DIMENSION
    ) {
      return createErrorResponse(
        "Image too large",
        413,
        `Image dimensions ${dimensions.width}x${dimensions.height}px exceed the ${MAX_IMAGE_DIMENSION}x${MAX_IMAGE_DIMENSION}px limit.`
      );
    }

    // Generate a safe server-side filename — no user-controlled data in the S3 key
    const filename = generateSafeFilename(originalFilename, sniffedType);

    // Initialize S3 client
    const s3 = new S3Client({
      region: envVars.region,
      endpoint: envVars.endpoint,
      credentials: {
        accessKeyId: envVars.accessKeyId,
        secretAccessKey: envVars.secretAccessKey,
      },
    });

    // Upload file directly to R2
    const putCommand = new PutObjectCommand({
      Bucket: envVars.bucketName,
      Key: filename,
      Body: Buffer.from(fileData),
      ContentType: sniffedType,
      CacheControl: 'max-age=31536000',
      Metadata: {
        'uploaded-by': userId,
        'upload-time': new Date().toISOString(),
      }
    });

    await s3.send(putCommand);

    const fileUrl = `${envVars.publicUrl}/${filename}`;

    return new Response(
      JSON.stringify({ url: fileUrl }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
        },
      }
    );

  } catch (error) {
    console.error("Error in PUT upload:", error instanceof Error ? error.message : "Unknown error");

    return createErrorResponse(
      "Upload failed",
      500,
      error instanceof Error ? error.message : String(error)
    );
  }
});

// GET request to generate presigned URLs (legacy support)
export const GET = withRateLimit(async function GET(request: NextRequest) {
  try {
    // Authenticate user
    const userId = await authenticateUser(request);

    // Get and validate the original filename (used only for extension extraction)
    const originalFilename = getFilenameFromRequest(request);
    const filenameValidation = validateFilename(originalFilename);
    if (!filenameValidation.valid) {
      return createErrorResponse("Invalid filename", 400, filenameValidation.error);
    }

    // Generate a safe server-side filename — no user-controlled data in the S3 key
    const filename = generateSafeFilename(originalFilename);

    // Validate environment variables
    const envVars = validateEnvVars();

    // Initialize S3 client
    const s3 = new S3Client({
      region: envVars.region,
      endpoint: envVars.endpoint,
      credentials: {
        accessKeyId: envVars.accessKeyId,
        secretAccessKey: envVars.secretAccessKey,
      },
    });

    // Generate pre-signed URL with size restrictions
    const url = await getSignedUrl(
      s3,
      new PutObjectCommand({
        Bucket: envVars.bucketName,
        Key: filename,
        ContentType: "image/*",
      }),
      {
        expiresIn: 3600, // 1 hour expiration
      }
    );

    return new Response(
      JSON.stringify({
        url,
        maxSize: ALLOWED_FILE_SIZE,
        allowedTypes: ALLOWED_FILE_TYPES,
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
        },
      }
    );

  } catch (error) {
    console.error("Error generating presigned URL:", error instanceof Error ? error.message : "Unknown error");

    return createErrorResponse(
      "Failed to generate upload URL",
      500,
      error instanceof Error ? error.message : String(error)
    );
  }
});

// OPTIONS handler for CORS preflight requests
export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, X-CSRF-Token",
    },
  });
}
