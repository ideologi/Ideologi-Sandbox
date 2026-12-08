import { NextResponse } from "next/server";
import { db } from "@/db";
import { hyperlogues } from "@/db/schema";
import { HyperlogueStatus } from "@/app/lib/types/hyperlogue";
import { and, eq } from "drizzle-orm";
import { publicClient } from "@/app/lib/server/public-client";
import { getPostPayoutRootWalletClient, getWalletClient } from "@/app/lib/server/server.client";
import { HyperLogue_ABI, HyperLogue_ADDRESS } from "@/app/lib/contract";
import { domain } from "@/app/lib/utils";
import { env } from "@/env";
import { calculateRewardByCreator } from "@/app/lib/data";
import { HyperlogueCategory } from "@/app/lib/constants";
import { withTrustedPIIAccess } from "@/app/lib/server/utils";
import { hyperlogueCompletionNotification } from "@/app/services/email/emailService";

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



async function getMerkleSignature({
  id,
  merkleRoot,
}: {
  id: string;
  merkleRoot: string;
}) {
  const walletClient = await getWalletClient();
  const signature = await walletClient.signTypedData({
    account: walletClient.account,
    domain: domain,
    types: merkleTypes,
    primaryType: "MerkleRoot",
    message: { id, merkleRoot },
  });
  return signature;
}

async function sendCompletionEmails(hyperlogueId: string) {
  await withTrustedPIIAccess(
    { source: "cron", route: "/api/cron/post-payout-root" },
    () => hyperlogueCompletionNotification(hyperlogueId)
  ).catch((error) =>
    console.error(`Error sending completion emails for hyperlogue ${hyperlogueId}:`, error)
  );
}

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get("Authorization");
    if (authHeader !== `Bearer ${env.CRON_SECRET}`) {
      console.log(`[Pair Cron] Unauthorized access attempt`);
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    // Find all completed hyperlogues where payout root has not been posted
    const pendingHyperlogues = await db
      .select()
      .from(hyperlogues)
      .where(
        and(
          eq(hyperlogues.status, HyperlogueStatus.COMPLETED),
          eq(hyperlogues.isPayoutRootPosted, false)
        )
      );

    if (pendingHyperlogues.length === 0) {
      return NextResponse.json({
        success: true,
        message: "No pending hyperlogues found that need payout root posting"
      });
    }

    const results = await Promise.allSettled(
      pendingHyperlogues.map(async (hyperlogue) => {
        try {
          const isFreeHyperlogue = hyperlogue.hyperlogueType === HyperlogueCategory.FREE;

          if (isFreeHyperlogue) {
            const merkleRoot =
              hyperlogue.merkleRoot ??
              (await calculateRewardByCreator("0", hyperlogue.id as string)).merkleRoot;

            await db
              .update(hyperlogues)
              .set({ isPayoutRootPosted: true })
              .where(eq(hyperlogues.id, hyperlogue.id));

            await sendCompletionEmails(hyperlogue.id);

            return { id: hyperlogue.id, success: true, txHash: null };
          }

          const merkleRoot =
            hyperlogue.merkleRoot ??
            (
              await calculateRewardByCreator(
                (
                  await publicClient.readContract({
                    address: HyperLogue_ADDRESS as `0x${string}`,
                    abi: HyperLogue_ABI,
                    functionName: "getHyperlogue",
                    args: [hyperlogue.id as string],
                  })
                ).payoutAmount.toString(),
                hyperlogue.id as string
              )
            ).merkleRoot;

          // Get signature for the merkle root
          const signature = await getMerkleSignature({
            id: hyperlogue.id,
            merkleRoot,
          });

          // Encode function data for contract call
          const postPayoutRootWalletClient = await getPostPayoutRootWalletClient();
          const { request: postPayoutRequest } = await publicClient.simulateContract({
            address: HyperLogue_ADDRESS as `0x${string}`,
            abi: HyperLogue_ABI,
            functionName: "postPayoutRoot",
            args: [hyperlogue.id, merkleRoot as `0x${string}`, signature],
            account: postPayoutRootWalletClient.account,
          });

          // Send transaction
          const hash = await postPayoutRootWalletClient.writeContract(postPayoutRequest);

          console.log(`Posted payout root for hyperlogue ${hyperlogue.id}, transaction hash:`, hash); // not sensitive info

          // Update the isPayoutRootPosted flag in the database
          await db
            .update(hyperlogues)
            .set({
              isPayoutRootPosted: true
            })
            .where(eq(hyperlogues.id, hyperlogue.id));

          await sendCompletionEmails(hyperlogue.id);

          return {
            id: hyperlogue.id,
            success: true,
            txHash: hash
          };
        } catch (error) {
          return {
            id: hyperlogue.id,
            success: false,
            error: error instanceof Error ? error.message : String(error)
          };
        }
      })
    );

    const successCount = results.filter(
      result => result.status === "fulfilled" && result.value.success
    ).length;

    return NextResponse.json({
      success: true,
      processed: pendingHyperlogues.length,
      successful: successCount,
      results: results.map(result =>
        result.status === "fulfilled" ? result.value : {
          success: false,
          error: "Promise rejected"
        }
      )
    });
  } catch (error) {
    console.error("Error posting payout roots:", error instanceof Error ? error.message : "Unknown error");
    return NextResponse.json(
      { error: "Failed to post payout roots" },
      { status: 500 }
    );
  }
}
