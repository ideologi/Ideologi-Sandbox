"use server";

import { db } from "@/db";
import { eq, desc } from "drizzle-orm";
import { transactions, hyperlogues } from "@/db/schema";
import {
  encryptTransactionHash,
  decryptTransactionData,
  decryptTransactions,
} from "@/app/lib/utils/encryption";
import { isDecimalAmount } from "@/app/lib/utils";

const FEE_TRANSACTION_TYPES = ["deposit", "hyperlogue_participation"];
const REFUND_TRANSACTION_TYPES = ["initiator_refund", "participant_refund"];

interface CreateTransactionParams {
  userId: string;
  type: string;
  amount: string;
  status: string;
  hyperlogueId?: string;
  transactionHash?: string;
  description?: string;
  platformFee?: string;
  contributionFee?: string;
}

interface CreateAgencyCommissionParams {
  userId: string;
  hyperlogueId: string;
  amount: string;
  transactionHash?: string;
  description?: string;
}

/**
 * Create a new transaction record
 */
export async function createTransaction({
  userId,
  type,
  amount,
  status,
  hyperlogueId,
  transactionHash,
  description,
  platformFee,
  contributionFee,
}: CreateTransactionParams) {
  // Deposit and participation rows always carry both fees. Refunds return the contribution
  // fee but never the platform fee. No other type has fees.
  let fees: { platformFee: string | null; contributionFee: string | null };
  if (FEE_TRANSACTION_TYPES.includes(type)) {
    if (!isDecimalAmount(platformFee) || !isDecimalAmount(contributionFee)) {
      throw new Error(`A ${type} transaction requires a valid platform fee and contribution fee`);
    }
    fees = { platformFee, contributionFee };
  } else if (REFUND_TRANSACTION_TYPES.includes(type)) {
    if (!isDecimalAmount(contributionFee) || platformFee !== undefined) {
      throw new Error(`A ${type} transaction requires a valid contribution fee and no platform fee`);
    }
    fees = { platformFee: null, contributionFee };
  } else {
    if (platformFee !== undefined || contributionFee !== undefined) {
      throw new Error(`A ${type} transaction cannot have a platform fee or contribution fee`);
    }
    fees = { platformFee: null, contributionFee: null };
  }

  try {
    const transactionData: any = {
      userId,
      type,
      amount,
      status,
      description: description || `${type} transaction`,
      platformFee: fees.platformFee,
      contributionFee: fees.contributionFee,
    };

    if (hyperlogueId) {
      transactionData.hyperlogueId = hyperlogueId;
    }

    if (transactionHash) {
      transactionData.txHash = encryptTransactionHash(transactionHash);
    }

    return await db.insert(transactions).values(transactionData);
  } catch (error) {
    console.error("Error creating transaction:", error);
    throw new Error("Failed to create transaction");
  }
}

/**
 * Create an agency commission transaction
 */
export async function createAgencyCommissionTransaction({
  userId,
  hyperlogueId,
  amount,
  transactionHash,
  description
}: CreateAgencyCommissionParams) {
  try {
    const transactionData: any = {
      userId,
      hyperlogueId,
      type: "agency_commission",
      amount,
      status: "completed",
      description: description || "Agency commission payment",
    };

    if (transactionHash) {
      transactionData.txHash = encryptTransactionHash(transactionHash);
    }

    return await db.insert(transactions).values(transactionData);
  } catch (error) {
    console.error("Error creating agency commission transaction:", error);
    throw new Error("Failed to create agency commission transaction");
  }
}

/**
 * Fetch all transactions for a user
 */
 export async function fetchUserTransactions(userId: string) {
   try {
     // First, get all transactions for the user
     const userTransactions = await db
       .select()
       .from(transactions)
       .where(eq(transactions.userId, userId))
       .orderBy(desc(transactions.createdAt));

     // Decrypt transaction hashes
     const decryptedTransactions = decryptTransactions(userTransactions);

     // For transactions with hyperlogueId, fetch the hyperlogue data
     const enrichedTransactions = await Promise.all(
       decryptedTransactions.map(async (transaction) => {
         if (transaction.hyperlogueId) {
           // Get hyperlogue data if hyperlogueId exists
           const hyperlogueData = await db.query.hyperlogues.findFirst({
             where: eq(hyperlogues.id, transaction.hyperlogueId),
             columns: {
               id: true,
               title: true,
               status: true,
               payoutToken: true,
               payoutTokenSymbol: true,
               payoutTokenDecimals: true,
               participationToken: true,
               participationTokenSymbol: true,
               participationTokenDecimals: true,
             }
           });

           return {
             ...transaction,
             hyperlogueData: hyperlogueData || null
           };
         }

         return {
           ...transaction,
           hyperlogueData: null
         };
       })
     );

     return enrichedTransactions;
   } catch (error) {
     console.error("Error fetching user transactions:", error);
     throw new Error("Failed to fetch user transactions");
   }
 }
