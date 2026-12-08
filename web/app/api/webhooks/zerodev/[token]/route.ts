import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { withRateLimit } from "@/app/lib/server/rate-limit";
import { sendZeroDevLowGasAlert } from "@/app/services/email/emailService";
import { env } from "@/env";

const zeroDevWebhookSchema = z.object({
  projectId: z.string().uuid(),
  type: z.enum(["erc20", "verifying"]),
  chainId: z.number().int().nonnegative(),
  balance: z.union([
    z.number().nonnegative(),
    z.string().regex(/^\d+$/, "Balance must be a non-negative integer string"),
  ]),
  address: z.string().regex(/^0x[a-fA-F0-9]{40}$/, "Invalid address"),
});

export const POST = withRateLimit(async function POST(
  request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;

  if (token !== env.ZERODEV_WEBHOOK_TOKEN) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const payload = zeroDevWebhookSchema.parse(await request.json());

    if (payload.projectId !== env.NEXT_PUBLIC_ZERODEV_PROJECT_ID) {
      console.warn("Rejected ZeroDev webhook for unexpected projectId", {
        projectId: payload.projectId,
        chainId: payload.chainId,
        type: payload.type,
      });
      return NextResponse.json({ error: "Invalid projectId" }, { status: 400 });
    }

    const result = await sendZeroDevLowGasAlert({
      type: payload.type,
      chainId: payload.chainId,
      balance: String(payload.balance),
      address: payload.address,
    });

    return NextResponse.json({
      ok: true,
      notifiedAdmins: result.adminCount,
      emailSuccess: result.success,
      emailFailed: result.failed,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid webhook payload", issues: error.issues },
        { status: 400 }
      );
    }

    console.error("Error handling ZeroDev webhook:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
});
