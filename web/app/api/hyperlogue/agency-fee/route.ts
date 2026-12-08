import { NextRequest, NextResponse } from "next/server";
import { createAgencyCommissionTransaction } from "@/app/lib/data";
import { db } from "@/db";
import { hyperlogues, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { publicClient } from "@/app/lib/server/public-client";
import { erc20Abi, parseAbiItem, decodeEventLog, formatUnits } from "viem";
import { decrypt } from "@/app/lib/utils/encryption";
import { withRateLimit } from "@/app/lib/server/rate-limit";

export const POST = withRateLimit(async function POST(request: NextRequest) {
  try {
    const { hyperlogueId, txHash, payoutTokenAddress } = await request.json();

    if (!hyperlogueId || !txHash || !payoutTokenAddress) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Check if agency fee has already been dispersed
    const hyperlogue = await db.query.hyperlogues.findFirst({
      where: eq(hyperlogues.id, hyperlogueId),
      columns: {
        agencyFeeDispersed: true,
        userId: true,
      }
    });

    if (!hyperlogue) {
      return NextResponse.json(
        { error: "Hyperlogue not found" },
        { status: 404 }
      );
    }

    if (hyperlogue.agencyFeeDispersed) {
      return NextResponse.json(
        { error: "Agency fee already dispersed" },
        { status: 400 }
      );
    }

    // Get the transaction receipt to parse logs
    const receipt = await publicClient.getTransactionReceipt({
      hash: txHash as `0x${string}`
    });

    if (!receipt) {
      return NextResponse.json(
        { error: "Transaction receipt not found" },
        { status: 404 }
      );
    }

    // Parse ERC20 Transfer events from the logs
    const transferEventAbi = parseAbiItem('event Transfer(address indexed from, address indexed to, uint256 value)');
    const claimedEventAbi = parseAbiItem('event ClaimedFromHyperlogue(string id, address indexed claimer, uint256 amount)');

    let agencyFeeAmount = "0";

    // Get the creator's wallet address and user ID first
    const creatorUser = await db.query.users.findFirst({
      where: eq(users.privyId, hyperlogue.userId),
      columns: {
        privyId: true,
        walletAddress: true,
      }
    });

    if (!creatorUser || !creatorUser.walletAddress || !creatorUser.privyId) {
      console.log("Creator user data not found");
      return NextResponse.json({
        success: true,
        message: "Creator user data not found",
      });
    }

    // Decrypt the wallet address
    const decryptedWalletAddress = decrypt(creatorUser.walletAddress);
    if (!decryptedWalletAddress) {
      console.log("Could not decrypt creator wallet address");
      return NextResponse.json({
        success: true,
        message: "Could not decrypt creator wallet address",
      });
    }

    // Collect all amounts that appear in ClaimedFromHyperlogue events — these are
    // participant reward claims, never the agency commission fee.
    const claimAmounts = new Set<string>();
    for (const log of receipt.logs) {
      try {
        const decoded = decodeEventLog({
          abi: [claimedEventAbi],
          data: log.data,
          topics: log.topics,
        });
        if (decoded.eventName === 'ClaimedFromHyperlogue') {
          claimAmounts.add((decoded.args as { amount: bigint }).amount.toString());
        }
      } catch {
        // Not a ClaimedFromHyperlogue event — skip
      }
    }

    // Look for Transfer events in the payout token contract to the creator's wallet,
    // excluding any transfer whose value matches a ClaimedFromHyperlogue amount
    // (those are participant reward transfers, not the agency commission).
    for (const log of receipt.logs) {
      if (log.address.toLowerCase() === payoutTokenAddress.toLowerCase()) {
        try {
          const decodedLog = decodeEventLog({
            abi: [transferEventAbi],
            data: log.data,
            topics: log.topics
          });

          if (decodedLog && decodedLog.eventName === 'Transfer') {
            const { to, value } = decodedLog.args as { from: string; to: string; value: bigint };
            if (
              to.toLowerCase() === decryptedWalletAddress.toLowerCase() &&
              !claimAmounts.has(value.toString())
            ) {
              agencyFeeAmount = value.toString();
              break;
            }
          }
        } catch (parseError) {
          console.log("Could not parse log as Transfer event:", parseError);
          continue;
        }
      }
    }

    // Only create transaction if we found an agency fee transfer
    if (agencyFeeAmount !== "0") {
      // Get token decimals
      let tokenDecimals = 18; // Default to 18 decimals if we can't fetch it
      try {
        const decimals = await publicClient.readContract({
          address: payoutTokenAddress as `0x${string}`,
          abi: erc20Abi,
          functionName: "decimals",
          args: [],
        });
        tokenDecimals = Number(decimals);
      } catch (error) {
        console.error("Error fetching token decimals:", error);
      }

      // Format the agency fee amount using the token decimals
      const formattedAgencyFeeAmount = formatUnits(BigInt(agencyFeeAmount), tokenDecimals);

      // Create the agency commission transaction with the formatted amount
      const transaction = await createAgencyCommissionTransaction({
        hyperlogueId,
        amount: formattedAgencyFeeAmount,
        transactionHash: txHash,
        userId: creatorUser.privyId,
      });

      return NextResponse.json({
        success: true,
      });
    } else {
      console.log("No agency fee transfer found in transaction logs");
      return NextResponse.json({
        success: true,
        message: "No agency fee transfer found",
      });
    }

  } catch (error) {
    console.error("Error processing agency fee:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
});
