import { NextRequest, NextResponse } from 'next/server';
import { Address, isAddress } from 'viem';
import { sign } from 'viem/accounts';
import { cookies } from 'next/headers';
import { decrypt } from '@/app/lib/session';
import { getContractSettings } from '@/app/lib/server/contract-roles';
import { getUserByPrivyId } from "@/app/lib/db/user-helpers";
import { publicClient } from "@/app/lib/server/public-client";
import { HyperLogue_ABI } from "@/app/lib/contract";
import { hlAddress } from "@/app/lib/constants";
import { decryptPrivateKey } from "@/app/lib/server/kms";
import { env } from "@/env";
import { withRateLimit } from "@/app/lib/server/rate-limit";
import { OnchainHyperlogueType, isEmptyTokenAddress } from "@/app/lib/currency";

// Validation constants
const MIN_DEADLINE_OFFSET = 60; // 1 minute minimum
const MAX_DEADLINE_OFFSET = 7 * 24 * 60 * 60; // 7 days maximum
const MAX_SUBMISSION_DURATION = 30 * 24 * 60 * 60; // 30 days maximum

// Deadline validation function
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

// Validation function
function validateSubmissionTimes(startTime: number, endTime: number, minOffsetSeconds: number): boolean {
    const now = Math.floor(Date.now() / 1000);

    // Start time must be in the future with buffer time
    if (startTime <= now + minOffsetSeconds) {
        return false;
    }

    // End time must be after start time
    if (endTime <= startTime) {
        return false;
    }

    // Duration must be reasonable (at most 30 days)
    const duration = endTime - startTime;
    if (duration > MAX_SUBMISSION_DURATION) {
        return false;
    }

    // Start time shouldn't be too far in the future (max 30 days from buffer time)
    if (startTime - now - minOffsetSeconds > MAX_SUBMISSION_DURATION) {
        return false;
    }

    return true;
}

export const POST = withRateLimit(async function POST(req: NextRequest) {
  try {

    const token = (await cookies()).get("privy-token")?.value;
    if (!token) {
      // For API clients, return 401 and signal the client to attempt a refresh
      const resp = NextResponse.json(
        { error: "Authentication Error: Failed to get user token." },
        { status: 401 }
      );
      resp.headers.set("X-Token-Needs-Refresh", "true");
      return resp;
    }

    let payload;
    try {
      payload = await decrypt(token);
      if (!payload.sub) {
        const resp = NextResponse.json(
          { error: "Authentication Error: Failed to get user ID." },
          { status: 401 }
        );
        resp.headers.set("X-Token-Needs-Refresh", "true");
        return resp;
      }
    } catch (err) {
      // Token failed validation -> ask client to refresh
      const resp = NextResponse.json(
        { error: "Authentication Error: Invalid or expired token." },
        { status: 401 }
      );
      resp.headers.set("X-Token-Needs-Refresh", "true");
      return resp;
    }

    const data = await req.json();

    // Get current contract settings for validation
    const contractSettings = await getContractSettings();

    // Validate required fields
    if (!data.id || !data.hyperlogue) {
      return NextResponse.json(
        { error: 'Missing required fields: id and hyperlogue struct are required' },
        { status: 400 }
      );
    }

    const hl = data.hyperlogue;

    // Validate core hyperlogue fields
    if (!hl.creator || !hl.payoutToken || hl.payoutAmount === undefined ||
        hl.submissionStartTime === undefined || hl.submissionEndTime === undefined) {
      return NextResponse.json(
        { error: 'Missing required hyperlogue fields' },
        { status: 400 }
      );
    }

    // Validate data types and ranges
    if (typeof data.id !== 'string' || data.id.length === 0) {
      return NextResponse.json(
        { error: 'Invalid id: must be a non-empty string' },
        { status: 400 }
      );
    }

    if (typeof hl.creator !== 'string' || !isAddress(hl.creator)) {
      return NextResponse.json(
        { error: 'Invalid creator: must be a valid Ethereum address' },
        { status: 400 }
      );
    }

    if (typeof hl.payoutToken !== 'string' || !isAddress(hl.payoutToken)) {
      return NextResponse.json(
        { error: 'Invalid payoutToken: must be a valid Ethereum address' },
        { status: 400 }
      );
    }

    // Crowdfunded and token exchange prizes are ERC20 only, so the empty address is never valid for them
    const hyperlogueType = hl.hyperlogueType ?? OnchainHyperlogueType.FUNDED;
    if (!Object.values(OnchainHyperlogueType).includes(hyperlogueType)) {
      return NextResponse.json(
        { error: 'Invalid hyperlogueType' },
        { status: 400 }
      );
    }

    if (hyperlogueType === OnchainHyperlogueType.TOKEN_EXCHANGE) {
      const participantToken = hl.participantToken;
      if (
        isEmptyTokenAddress(hl.payoutToken) ||
        typeof participantToken !== 'string' ||
        !isAddress(participantToken) ||
        isEmptyTokenAddress(participantToken)
      ) {
        return NextResponse.json(
          { error: 'Token exchange hyperlogues require real token addresses' },
          { status: 400 }
        );
      }
    }

    if (hyperlogueType === OnchainHyperlogueType.FUNDED && isEmptyTokenAddress(hl.payoutToken)) {
      return NextResponse.json(
        { error: 'Crowdfunded hyperlogues require a real token address' },
        { status: 400 }
      );
    }

    // Convert and validate payout amount
    let payoutAmountBigInt;
    try {
      payoutAmountBigInt = BigInt(hl.payoutAmount);
      if (payoutAmountBigInt < 0n) {
        throw new Error('Negative amount');
      }
    } catch (error) {
      return NextResponse.json(
        { error: 'Invalid payoutAmount: must be a valid non-negative integer' },
        { status: 400 }
      );
    }

    // Validate timestamp types
    if (typeof hl.submissionStartTime !== 'number' || typeof hl.submissionEndTime !== 'number') {
      return NextResponse.json(
        { error: 'Invalid submission times: must be Unix timestamps (numbers)' },
        { status: 400 }
      );
    }

    // Validate and convert deadline
    const currentTimestamp = Math.floor(Date.now() / 1000);
    const signatureDeadline = currentTimestamp + 3600; // 1 hour deadline
    let deadline;
    try {
      deadline = BigInt(signatureDeadline);
      if (!validateDeadline(deadline)) {
        return NextResponse.json(
          { error: 'Invalid deadline: must be between 1 minute and 7 days in the future' },
          { status: 400 }
        );
      }
    } catch (error) {
      return NextResponse.json(
        { error: 'Invalid deadline: must be a valid timestamp' },
        { status: 400 }
      );
    }

    // Validate submission times before signing
    // Use funded offset as default (most common case)
    const minOffsetSeconds = contractSettings.minOffsetForSubmissionStart.funded;
    if (!validateSubmissionTimes(hl.submissionStartTime, hl.submissionEndTime, minOffsetSeconds)) {
      return NextResponse.json(
        { error: `Invalid submission times: start must be at least ${Math.floor(minOffsetSeconds / 3600)} hours in future, duration at most 30 days` },
        { status: 400 }
      );
    }

    // AUTHORIZATION CHECK: Verify the authenticated user is the creator of the hyperlogue
    const authenticatedUser = await getUserByPrivyId(payload.sub);

    if (!authenticatedUser || !authenticatedUser.walletAddress) {
      return NextResponse.json(
        { error: 'User not found or no wallet address' },
        { status: 403 }
      );
    }

    // Verify that hl.creator matches the authenticated user's wallet address
    if (authenticatedUser.walletAddress.toLowerCase() !== hl.creator.toLowerCase()) {
      return NextResponse.json(
        { error: 'Unauthorized: You can only create signatures for your own hyperlogues' },
        { status: 403 }
      );
    }

    // Build the full Hyperlogue struct matching the contract's expected format
    const hyperlogueStruct = {
      hyperlogueType,
      creator: hl.creator as Address,
      payoutToken: hl.payoutToken as Address,
      payoutAmount: payoutAmountBigInt,
      agencyFee: BigInt(hl.agencyFee ?? 0),
      contributionFee: BigInt(hl.contributionFee ?? 0),
      submissionStartTime: hl.submissionStartTime,
      submissionEndTime: hl.submissionEndTime,
      maxReleaseTimeByAgent: hl.maxReleaseTimeByAgent ?? 0,
      participantFee: BigInt(hl.participantFee ?? 0),
      minimumParticipants: hl.minimumParticipants ?? 0,
      agencyFeePercentage: hl.agencyFeePercentage ?? 0,
      contributionFeePercentage: hl.contributionFeePercentage ?? 0,
      contributionFeesClaimed: hl.contributionFeesClaimed ?? false,
      agencyFeesClaimed: hl.agencyFeesClaimed ?? false,
      maxParticipants: hl.maxParticipants ?? 0,
      participantToken: (hl.participantToken ?? "0x0000000000000000000000000000000000000000") as Address,
      rewardClaimDate: hl.rewardClaimDate ?? 0,
    };

    // Get the exact digest from the contract (non-standard EIP-712 encoding)
    const digest = await publicClient.readContract({
      address: hlAddress as `0x${string}`,
      abi: HyperLogue_ABI,
      functionName: "getCreateHyperlogueDigest",
      args: [data.id, hyperlogueStruct, deadline],
    }) as `0x${string}`;

    // Sign the raw digest with ECDSA (no personal_sign prefix)
    const privateKey = await decryptPrivateKey(env.SIGNER_PRIVATE_KEY);
    const signature = await sign({ hash: digest, privateKey, to: "hex" });

    return NextResponse.json({ signature, deadline: deadline.toString() });
  } catch (error) {
    console.error("Error signing hyperlogue data:", error);
    return NextResponse.json(
      { error: 'Failed to sign hyperlogue data' },
      { status: 500 }
    );
  }
});
