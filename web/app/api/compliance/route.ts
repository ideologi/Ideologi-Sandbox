
import { NextRequest, NextResponse } from 'next/server';
import { getWalletClient } from "@/app/lib/server/server.client";
import { domain, TYPES } from '@/app/lib/utils';
import { cookies } from 'next/headers';
import { decrypt } from '@/app/lib/session';
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { HyperLogue_ABI, HyperLogue_ADDRESS } from '@/app/lib/contract';
import { getUserByPrivyId } from "@/app/lib/db/user-helpers";
import { publicClient } from '@/app/lib/server/public-client';

import { isAddress } from 'viem';
import { withRateLimit } from "@/app/lib/server/rate-limit";

// Validation constants
const MIN_DEADLINE_OFFSET = 60; // 1 minute minimum
const MAX_DEADLINE_OFFSET = 7 * 24 * 60 * 60; // 7 days maximum


// Validation functions
function validateDeadline(deadline: bigint): boolean {
    const now = Math.floor(Date.now() / 1000);
    const deadlineSeconds = Number(deadline);

    // Check if deadline is in the past
    if (deadlineSeconds <= now) {
        return false;
    }

    // Check if deadline is too close (less than 1 minute)
    if (deadlineSeconds - now < MIN_DEADLINE_OFFSET) {
        return false;
    }

    // Check if deadline is too far in the future (more than 7 days)
    if (deadlineSeconds - now > MAX_DEADLINE_OFFSET) {
        return false;
    }

    return true;
}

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
        const data = await req.json();

        // AUTHORIZATION CHECK: Verify the authenticated user owns the wallet address in the request
        const authenticatedUser = await getUserByPrivyId(payload.sub);

        if (!authenticatedUser || !authenticatedUser.walletAddress) {
            return NextResponse.json(
                { error: 'User not found or no wallet address' },
                { status: 403 }
            );
        }

        // Verify that data.user matches the authenticated user's wallet address
        if (!data.user || authenticatedUser.walletAddress.toLowerCase() !== data.user.toLowerCase()) {
            return NextResponse.json(
                { error: 'Unauthorized: You can only request signatures for your own wallet address' },
                { status: 403 }
            );
        }

        // Handle different types of compliance requests
        const walletClient = await getWalletClient();
        if (data.hyperlogueId && data.user) {
            // JOIN HYPERLOGUE: Validate input parameters
            if (typeof data.hyperlogueId !== 'string' || data.hyperlogueId.length === 0) {
                return NextResponse.json(
                    { error: 'Invalid hyperlogueId: must be a non-empty string' },
                    { status: 400 }
                );
            }

            if (typeof data.user !== 'string' || !isAddress(data.user)) {
                return NextResponse.json(
                    { error: 'Invalid user: must be a valid Ethereum address' },
                    { status: 400 }
                );
            }

            // Validate and convert deadline
            const currentTimestamp = BigInt(Math.floor(Date.now() / 1000));
            const signatureDeadline = currentTimestamp + BigInt(3600); // 1 hour

            let deadline;
            try {
                deadline = BigInt(signatureDeadline);
            } catch (error) {
                return NextResponse.json(
                    { error: 'Invalid signatureDeadline: must be a valid timestamp' },
                    { status: 400 }
                );
            }

            if (!validateDeadline(deadline)) {
                return NextResponse.json(
                    { error: 'Invalid deadline: must be between 1 minute and 7 days in the future' },
                    { status: 400 }
                );
            }

            // Use EIP-712 typed data (not raw digest)
            // The contract expects EIP-712 signature, not raw message signature
            const signature = await walletClient.signTypedData({
                account: walletClient.account,
                domain: domain,
                types: TYPES,
                primaryType: "JoinHyperlogue",
                message: {
                    id: data.hyperlogueId,
                    user: data.user,
                    deadline: deadline,
                },
            });

            return NextResponse.json({ signature, deadline: deadline.toString() });
        }

        else if (data.user) {
            // GENERIC COMPLIANCE CHECK: Validate input parameters
            if (typeof data.user !== 'string' || !data.user.match(/^0x[a-fA-F0-9]{40}$/)) {
                return NextResponse.json(
                    { error: 'Invalid user: must be a valid Ethereum address' },
                    { status: 400 }
                );
            }

            // Validate and convert deadline
            const currentTimestamp = BigInt(Math.floor(Date.now() / 1000));
            const signatureDeadline = currentTimestamp + BigInt(3600); // 1 hour
            let deadline;
            try {
                deadline = BigInt(signatureDeadline);
            } catch (error) {
                return NextResponse.json(
                    { error: 'Invalid signatureDeadline: must be a valid timestamp' },
                    { status: 400 }
                );
            }

            if (!validateDeadline(deadline)) {
                return NextResponse.json(
                    { error: 'Invalid deadline: must be between 1 minute and 7 days in the future' },
                    { status: 400 }
                );
            }

            // Use ComplianceCheck type
            const signature = await walletClient.signTypedData({
                account: walletClient.account,
                domain: domain,
                types: TYPES,
                primaryType: "ComplianceCheck",
                message: {
                    user: data.user,
                    deadline: deadline,
                },
            });

            return NextResponse.json({ signature, deadline: deadline.toString() });
        }
        else {
            return NextResponse.json(
                { error: 'Invalid request format' },
                { status: 400 }
            );
        }
    } catch (error) {
        console.error("Error signing hyperlogue data:", error);
        return NextResponse.json(
            { error: 'Failed to sign hyperlogue data' },
            { status: 500 }
        );
    }
});
