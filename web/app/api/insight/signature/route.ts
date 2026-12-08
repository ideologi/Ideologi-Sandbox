import { NextRequest, NextResponse } from 'next/server';
import { getWalletClient } from "@/app/lib/server/server.client";
import { domain } from '@/app/lib/utils';
import { cookies } from 'next/headers';
import { decrypt } from '@/app/lib/session';
import { publicClient } from '@/app/lib/server/public-client';
import { HyperLogue_ADDRESS, HyperLogue_ABI } from '@/app/lib/contract';
import { calculateRewardByCreator } from '@/app/lib/data';
import { db } from "@/db";
import { hyperlogues } from "@/db/schema";
import { eq } from "drizzle-orm";
import { HyperlogueCategory } from '@/app/lib/constants';
import { withRateLimit } from "@/app/lib/server/rate-limit";

// Define the merkle signature types similar to what was in utils.ts
const merkleTypes = {
  MerkleRoot: [
    {
      name: "id",
      type: "string",
    },
    {
      name: "merkleRoot",
      type: "bytes32",
    },
  ],
};

export const POST = withRateLimit(async function POST(req: NextRequest) {
  try {
    // Authenticate user
    const token = (await cookies()).get("privy-token")?.value;
    if (!token) {
      throw new Error("Authentication Error: Failed to get user token.");
    }

    const payload = await decrypt(token);
    if (!payload.sub) {
      throw new Error("Authentication Error: Failed to get user ID.");
    }

    // Get signature data from request
    const data = await req.json();

    // Validate required fields
    if (!data || typeof data !== 'object') {
      return NextResponse.json(
        { error: 'Invalid request data' },
        { status: 400 }
      );
    }

    if (!data.id || typeof data.id !== 'string') {
      return NextResponse.json(
        { error: 'Missing or invalid id field' },
        { status: 400 }
      );
    }

    const hyperlogueId = data.id;

    // First, check if the authenticated user is the creator of the hyperlogue
    const hyperlogueData = await db
      .select({
        userId: hyperlogues.userId,
        hyperlogueType: hyperlogues.hyperlogueType,
        merkleRoot: hyperlogues.merkleRoot,
      })
      .from(hyperlogues)
      .where(eq(hyperlogues.id, hyperlogueId))
      .limit(1);

    if (hyperlogueData.length === 0) {
      return NextResponse.json(
        { error: 'Hyperlogue not found' },
        { status: 404 }
      );
    }

    // Verify user is the creator of the hyperlogue
    if (hyperlogueData[0].userId !== payload.sub) {
      return NextResponse.json(
        { error: 'Unauthorized: Only the creator can generate signatures for this hyperlogue' },
        { status: 403 }
      );
    }

    const isFreeHyperlogue = hyperlogueData[0].hyperlogueType === HyperlogueCategory.FREE;

    if (isFreeHyperlogue) {
      const merkleRoot =
        hyperlogueData[0].merkleRoot ??
        (await calculateRewardByCreator("0", hyperlogueId)).merkleRoot;

      return NextResponse.json({ signature: null, merkleRoot });
    }

    const merkleRoot =
      hyperlogueData[0].merkleRoot ??
      (
        await calculateRewardByCreator(
          (
            await publicClient.readContract({
              address: HyperLogue_ADDRESS,
              abi: HyperLogue_ABI,
              functionName: "getHyperlogue",
              args: [hyperlogueId as string],
            })
          ).payoutAmount.toString(),
          hyperlogueId as string
        )
      ).merkleRoot;

    // Format the data for signing
    const signatureData = {
      id: hyperlogueId,
      merkleRoot,
    };

    // Sign the data with the backend wallet
    const walletClient = await getWalletClient();
    const signature = await walletClient.signTypedData({
      account: walletClient.account,
      domain: domain,
      types: merkleTypes,
      primaryType: "MerkleRoot",
      message: signatureData,
    });

    return NextResponse.json({ signature, merkleRoot });
  } catch (error) {
    console.error("Error signing merkle root data:", error);
    return NextResponse.json(
      { error: 'Failed to sign merkle root data' },
      { status: 500 }
    );
  }
});
