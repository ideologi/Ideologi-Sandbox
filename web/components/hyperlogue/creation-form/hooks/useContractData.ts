/**
 * Custom hook for fetching contract data and managing contract-related state
 *
 * This hook handles:
 * - Fetching minimum max participants from contract
 * - Managing minimum date/time constraints
 * - Contract validation state
 */

import { useState, useEffect } from "react";
import { publicClient } from "@/app/lib/client";
import { HyperLogue_ABI } from "@/app/lib/contract";
import { hlAddress } from "@/app/lib/constants";
import { formatDateForLogging, logger } from "../utils";

interface UseContractDataParams {
  settings?: {
    bufferTimeHours?: number;
  };
}

interface UseContractDataReturn {
  minDateTime: Date;
  submissionStartOffsets: {
    funded: number;
    unfunded: number;
    tokenExchange: number;
  } | null;
  minimumMaxParticipants: {
    funded: number;
    unfunded: number;
    tokenExchange: number;
  };
  isLoadingContractData: boolean;
  contractDataError: string | null;
}

export const useContractData = ({
  settings,
}: UseContractDataParams): UseContractDataReturn => {
  const [minDateTime, setMinDateTime] = useState<Date>(new Date());
  const [submissionStartOffsets, setSubmissionStartOffsets] = useState<{
    funded: number;
    unfunded: number;
    tokenExchange: number;
  } | null>(null);
  const [minimumMaxParticipants, setMinimumMaxParticipants] = useState<{
    funded: number;
    unfunded: number;
    tokenExchange: number;
  }>({ funded: 12, unfunded: 12, tokenExchange: 12 });
  const [isLoadingContractData, setIsLoadingContractData] = useState(true);
  const [contractDataError, setContractDataError] = useState<string | null>(
    null,
  );

  // Fetch minimum max participants from contract
  useEffect(() => {
    const fetchContractData = async () => {
      try {
        setIsLoadingContractData(true);
        setContractDataError(null);

        const [participantsResult, minOffsetTuple] = await Promise.all([
          publicClient.readContract({
            address: hlAddress as `0x${string}`,
            abi: HyperLogue_ABI,
            functionName: "getMinimumMaxParticipants",
          }),
          publicClient.readContract({
            address: hlAddress as `0x${string}`,
            abi: HyperLogue_ABI,
            functionName: "getMinOffsetForSubmissionStart",
            args: [],
          }),
        ]);

        // Contract returns [fundedMin, unfundedMin, tokenExchangeMin]
        const resultArray = participantsResult as any;
        
        const minimums = {
          funded: Number(resultArray[0]),
          unfunded: Number(resultArray[1]),
          tokenExchange: Number(resultArray[2]),
        };
        
        setMinimumMaxParticipants(minimums);
        logger.info("Fetched minimum max participants from contract", minimums);

        // Use the maximum offset across all hyperlogue types for the form minDateTime,
        // so schedule defaults are always valid regardless of which type is selected.
        const offsetTuple = minOffsetTuple as any;
        const offsets = {
          funded: Number(offsetTuple?.fundedOffset ?? (Array.isArray(offsetTuple) ? offsetTuple[0] : 0)),
          unfunded: Number(offsetTuple?.unfundedOffset ?? (Array.isArray(offsetTuple) ? offsetTuple[1] : 0)),
          tokenExchange: Number(offsetTuple?.tokenExchangeOffset ?? (Array.isArray(offsetTuple) ? offsetTuple[2] : 0)),
        };
        const maxContractOffsetSeconds = Math.max(offsets.funded, offsets.unfunded, offsets.tokenExchange);

        setSubmissionStartOffsets(offsets);

        // minDateTime is based solely on the contract's min offset (+35s safety margin)
        const contractMinDate = new Date(Date.now() + (maxContractOffsetSeconds + 35) * 1000);

        setMinDateTime(contractMinDate);
        logger.info("Minimum allowed date/time set to", formatDateForLogging(contractMinDate));
      } catch (error) {
        const errorMessage = "Failed to fetch contract data";
        console.error(errorMessage, error);
        setContractDataError(errorMessage);
        // Fall back to a 2-minute minimum on error
        setMinDateTime(new Date(Date.now() + 2 * 60 * 1000));
      } finally {
        setIsLoadingContractData(false);
      }
    };

    fetchContractData();
  }, []);

  return {
    minDateTime,
    submissionStartOffsets,
    minimumMaxParticipants,
    isLoadingContractData,
    contractDataError,
  };
};
