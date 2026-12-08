import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { decrypt } from '@/app/lib/session';
import { HyperLogue_ABI, HyperLogue_ADDRESS } from '@/app/lib/contract';
import { publicClient } from '@/app/lib/server/public-client';
import { calculateUserReward } from '@/app/lib/data';
import { db } from "@/db";
import { hyperlogues, submissions } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { withRateLimit } from "@/app/lib/server/rate-limit";

export const POST = withRateLimit(async function POST(req: NextRequest) {
    try {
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

        const hyperlogueId = data.hyperlogueId;
        const userId = payload.sub;

        if (!hyperlogueId) {
            return NextResponse.json(
                { error: 'Missing hyperlogueId parameter' },
                { status: 400 }
            );
        }

        // Check if hyperlogue exists
        const hyperlogueData = await db
            .select({ userId: hyperlogues.userId })
            .from(hyperlogues)
            .where(eq(hyperlogues.id, hyperlogueId))
            .limit(1);

        if (hyperlogueData.length === 0) {
            return NextResponse.json(
                { error: 'Hyperlogue not found' },
                { status: 404 }
            );
        }

        // Check if the user is a participant (has a submission) in this hyperlogue
        const participantData = await db
            .select({ id: submissions.id })
            .from(submissions)
            .where(and(
                eq(submissions.hyperlogueId, hyperlogueId),
                eq(submissions.userId, payload.sub)
            ))
            .limit(1);

        if (participantData.length === 0) {
            return NextResponse.json(
                { error: 'Unauthorized: Only participants can calculate rewards for this hyperlogue' },
                { status: 403 }
            );
        }

        const hlDetailsFromChain = await publicClient.readContract({
            address: HyperLogue_ADDRESS,
            abi: HyperLogue_ABI,
            functionName: "getHyperlogue",
            args: [hyperlogueId as string],
        });

        console.log("hlDetailsFromChain", hlDetailsFromChain)

        if (!hlDetailsFromChain) {
            return NextResponse.json(
                { error: 'Hyperlogue not found' },
                { status: 404 }
            );
        }

        const merkelProofData = await calculateUserReward(
            hyperlogueId as string,
            userId as string,
            hlDetailsFromChain.payoutAmount.toString()
        );

        if (!merkelProofData) {
            return NextResponse.json(
                { error: 'Failed to calculate merkle proof' },
                { status: 500 }
            );
        }

        const { merkleProof, merkleRoot, rewardAmount } = merkelProofData;

        return NextResponse.json({ merkleProof, merkleRoot, rewardAmount });
    } catch (error) {
        console.error("Error calculating rewards:", error);
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
});
