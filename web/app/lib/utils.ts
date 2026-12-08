import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import BigNumber from "bignumber.js";
import MerkleTree from "merkletreejs";

// Use for the claim rewards
const number = 3;
const claimer1 = "0x0000000000000000000000000000000000000003";
const claimer2 = "0x0000000000000000000000000000000000000004";

const claim1Amount = new BigNumber(100 * 1e6); // Use the appropriate amount
const claim2Amount = new BigNumber(50 * 1e6); // Use the appropriate amount

export const formatDateToLocal = (
  dateStr: string,
  locale: string = "en-US"
) => {
  const date = new Date(dateStr);
  const options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    year: "numeric",
  };
  const formatter = new Intl.DateTimeFormat(locale, options);
  return formatter.format(date);
};

export const generatePagination = (currentPage: number, totalPages: number) => {
  // If the total number of pages is 7 or less,
  // display all pages without any ellipsis.
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  // If the current page is among the first 3 pages,
  // show the first 3, an ellipsis, and the last 2 pages.
  if (currentPage <= 3) {
    return [1, 2, 3, "...", totalPages - 1, totalPages];
  }

  // If the current page is among the last 3 pages,
  // show the first 2, an ellipsis, and the last 3 pages.
  if (currentPage >= totalPages - 2) {
    return [1, 2, "...", totalPages - 2, totalPages - 1, totalPages];
  }

  // If the current page is somewhere in the middle,
  // show the first page, an ellipsis, the current page and its neighbors,
  // another ellipsis, and the last page.
  return [
    1,
    "...",
    currentPage - 1,
    currentPage,
    currentPage + 1,
    "...",
    totalPages,
  ];
};

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// export const signDigest = async (digest: string) => {
//   const byteArray = Utils.arrayify(digest);

//   const signingKey = new ethers.SigningKey(process.env.SIGNER_PRIVATE_KEY as `0x${string}`);
//   const { r, s, v } = signingKey.sign(byteArray);

//   // Ensure r, s, and v are correctly formatted as bytes
//   const rBytes = Utils.arrayify(r);
//   const sBytes = Utils.arrayify(s);
//   const vBytes = Utils.arrayify(Utils.hexlify(v));

//   // Concatenate these bytes directly without hexlify
//   const signatureBytes = Utils.concat([rBytes, sBytes, vBytes]);

//   return Utils.hexlify(signatureBytes);
// };

export const getHash = (address: `0x${string}`, amount: BigNumber) => {
  // Convert BigNumber to integer by removing decimal places
  const integerAmount = amount.integerValue(BigNumber.ROUND_DOWN);

  // Step 1: ABI encode claimer and claim amount
  const encodedData = encodeAbiParameters(
    parseAbiParameters("address, uint256"),
    [address, BigInt(integerAmount.toString())]
  );

  // Step 2: Hash the encoded data
  const keccakHash = keccak256(encodedData);

  // Step 3: Hash the result again
  const finalHash = keccak256(keccakHash);

  return finalHash;
};

export const callHash = () => {
  return getHash(claimer1, claim1Amount);
};

export const getMerkeRoot = () => {
  const leaves = [
    getHash(claimer1, claim1Amount),
    getHash(claimer2, claim2Amount),
  ];
  console.log(JSON.stringify(leaves));

  // Create a Merkle tree with the provided leaves
  const tree = new MerkleTree(leaves, keccak256, { sort: true });
  const root = tree.getHexRoot();
  const proof = tree.getHexProof(leaves[0]);
};

export function formatDate(date: string | Date, options?: {
  showTime?: boolean;
  timezone?: string;
  locale?: string;
}): string {
  if (!date) return "N/A";

  try {
    const dateObj = new Date(date);

    // Check if date is valid
    if (isNaN(dateObj.getTime())) {
      console.warn(`Invalid date format: ${date}`);
      return "Invalid date";
    }

    const defaultOptions = {
      showTime: false,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      locale: "en-US"
    };

    const mergedOptions = { ...defaultOptions, ...options };

    // Format options
    const formatOptions: Intl.DateTimeFormatOptions = {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: mergedOptions.timezone,
    };

    // Add time if requested
    if (mergedOptions.showTime) {
      formatOptions.hour = "2-digit";
      formatOptions.minute = "2-digit";
      formatOptions.hour12 = true;
    }

    // Format the date
    const formattedDate = new Intl.DateTimeFormat(
      mergedOptions.locale,
      formatOptions
    ).format(dateObj);

    // Optionally add timezone information
    if (mergedOptions.showTime) {
      return `${formattedDate} (${mergedOptions.timezone})`;
    }

    return formattedDate;
  } catch (error) {
    console.error("Error formatting date:", error);
    return "Date error";
  }
}

export function formatDateLong(date: string | number | Date) {
  const d = new Date(date);
  const day = d.getDate();
  const month = d.toLocaleString('en-US', { month: 'long' });
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
}

import {chain, publicClient} from "./client";
import { Address, encodeAbiParameters, formatUnits, keccak256, parseAbiParameters } from "viem";
import {hlAddress} from "./constants";
import { HyperLogue_ABI } from "./contract";
import { SupportedToken } from "@/db/schema";
export const domain = {
  name: "HyperlogueCreator",
  version: "1.0",
  chainId: chain.id,
  verifyingContract: hlAddress as `0x${string}`,
};

export const TYPES = {
  CreateHyperlogue: [
    { name: "id", type: "string" },
    { name: "hyperlogue", type: "Hyperlogue" },
    { name: "deadline", type: "uint256" },
  ],
  Hyperlogue: [
    { name: "hyperlogueType", type: "uint8" },
    { name: "creator", type: "address" },
    { name: "payoutToken", type: "address" },
    { name: "payoutAmount", type: "uint256" },
    { name: "agencyFee", type: "uint256" },
    { name: "contributionFee", type: "uint256" },
    { name: "submissionStartTime", type: "uint48" },
    { name: "submissionEndTime", type: "uint48" },
    { name: "maxReleaseTimeByAgent", type: "uint48" },
    { name: "participantFee", type: "uint256" },
    { name: "minimumParticipants", type: "uint32" },
    { name: "agencyFeePercentage", type: "uint32" },
    { name: "contributionFeePercentage", type: "uint32" },
    { name: "contributionFeesClaimed", type: "bool" },
    { name: "agencyFeesClaimed", type: "bool" },
    { name: "maxParticipants", type: "uint32" },
    { name: "participantToken", type: "address" },
    { name: "rewardClaimDate", type: "uint48" },
  ],
  JoinHyperlogue: [
    { name: "id", type: "string" },
    { name: "user", type: "address" },
    { name: "deadline", type: "uint256" },
  ],
  ComplianceCheck: [
    { name: "user", type: "address" },
    { name: "deadline", type: "uint256" },
  ],
} as const;

export async function getHyperlogueDetailsMulticall(ids: string[]) {
  if (!ids.length || ids.length > 15) {
    throw new Error("Number of hyperlogues must be between 1 and 15");
  }

  const contractDetails = {
    address: hlAddress as `0x${string}`,
    abi: HyperLogue_ABI,
  };

  const contracts = ids.map(id => ({
    ...contractDetails,
    functionName: "getHyperlogue" as const,
    args: [id] as const,
  }));

  const multicallData = await publicClient.multicall({
    contracts,
  });

  return multicallData;
}

export function findTokenByAddress(tokens: SupportedToken[], address: string) {
  if (!address) {
    return undefined;
  }

  const target = address.toLowerCase();
  return tokens.find(token => token.address.toLowerCase() === target);
}

function findToken(tokens: SupportedToken[], addressOrSymbolOrId: string) {
  if (!addressOrSymbolOrId) {
    return undefined;
  }

  const target = addressOrSymbolOrId.toLowerCase();
  return tokens.find(token =>
    token.address.toLowerCase() === target ||
    token.symbol.toLowerCase() === target ||
    token.id.toLowerCase() === target
  );
}

export async function parseTokenDetails(tokenAddress: string, tokens: SupportedToken[]) {
  const token = findTokenByAddress(tokens, tokenAddress);

  if (!token) {
    throw new Error("Token not found");
  }

  return token;
}

export function isDecimalAmount(value: unknown): value is string {
  return typeof value === "string" && /^\d+(\.\d+)?$/.test(value);
}

const TOKEN_DISPLAY_DECIMALS = 3;

function formatReadableAmount(amount: string) {
  return Number(amount).toFixed(TOKEN_DISPLAY_DECIMALS);
}

/** Exact readable amount from base units, for saving. */
export function parseTokenAmount(amount: string, tokenAddressOrSymbolOrId: string, tokens: SupportedToken[]) {
  const token = findToken(tokens, tokenAddressOrSymbolOrId);

  if (!token) {
    console.warn("Token not found for:", tokenAddressOrSymbolOrId);
    return amount; // Return the original amount if token not found
  }

  try {
    return formatUnits(BigInt(amount || '0'), token.decimals);
  } catch (error) {
    console.error("Error parsing token amount:", error);
    return amount; // Return the original amount on error
  }
}

/** Display amount with symbol from base units. */
export function parseTokenAmountWithSymbol(amount: string, tokenAddressOrSymbolOrId: string, tokens: SupportedToken[]) {
  const token = findToken(tokens, tokenAddressOrSymbolOrId);

  if (!token) {
    console.warn("Token not found for:", tokenAddressOrSymbolOrId);
    return amount; // Return the original amount if token not found
  }

  try {
    const readableAmount = formatUnits(BigInt(amount || '0'), token.decimals);
    return `${formatReadableAmount(readableAmount)} ${token.symbol}`;
  } catch (error) {
    console.error("Error parsing token amount:", error);
    return amount; // Return the original amount on error
  }
}

/** Display amount with symbol from an amount that is already readable. */
export function formatTokenAmountWithSymbol(amount: string, tokenAddressOrSymbolOrId: string, tokens: SupportedToken[]) {
  const token = findToken(tokens, tokenAddressOrSymbolOrId);

  if (!token) {
    console.warn("Token not found for:", tokenAddressOrSymbolOrId);
    return amount;
  }

  return `${formatReadableAmount(amount)} ${token.symbol}`;
}

export function parseTokenSymbol(tokenAddressOrSymbolOrId: string, tokens: SupportedToken[]) {
  const token = findToken(tokens, tokenAddressOrSymbolOrId);

  if (!token) {
    console.warn("Token not found for:", tokenAddressOrSymbolOrId);
    return tokenAddressOrSymbolOrId; // Return the original amount if token not found
  }

  return token.symbol;
}

/**
 * Strips markdown formatting from text and returns plain text
 * @param markdown The markdown text to strip formatting from
 * @returns Plain text without markdown formatting
 */
export function stripMarkdown(markdown: string): string {
  if (!markdown || typeof markdown !== 'string') {
    return '';
  }

  let text = markdown;

  // Remove headers (# ## ### etc.)
  text = text.replace(/^#{1,6}\s+/gm, '');

  // Remove bold (**text** or __text__)
  text = text.replace(/(\*\*|__)(.*?)\1/g, '$2');

  // Remove italic (*text* or _text_)
  text = text.replace(/(\*|_)(.*?)\1/g, '$2');

  // Remove strikethrough (~~text~~)
  text = text.replace(/~~(.*?)~~/g, '$1');

  // Remove inline code (`text`)
  text = text.replace(/`([^`]+)`/g, '$1');

  // Remove code blocks (```text``` or ~~~text~~~)
  text = text.replace(/```[\s\S]*?```/g, '');
  text = text.replace(/~~~[\s\S]*?~~~/g, '');

  // Remove links [text](url) -> text
  text = text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

  // Remove images ![alt](url) -> alt
  text = text.replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1');

  // Remove reference-style links [text][ref] -> text
  text = text.replace(/\[([^\]]+)\]\[[^\]]*\]/g, '$1');

  // Remove horizontal rules (--- or ***)
  text = text.replace(/^(---|\*\*\*)\s*$/gm, '');

  // Remove blockquotes (> text)
  text = text.replace(/^>\s+/gm, '');

  // Remove list markers (* - + and numbers)
  text = text.replace(/^[\s]*[\*\-\+]\s+/gm, '');
  text = text.replace(/^[\s]*\d+\.\s+/gm, '');

  // Remove table formatting
  text = text.replace(/\|/g, '');

  // Convert HTML block boundaries and line breaks to a space first, so adjacent
  // blocks (e.g. <p>a</p><p>b</p>) don't merge into "ab" when the tags go.
  text = text.replace(/<\/(p|div|li|h[1-6]|blockquote|pre|tr|ul|ol)>/gi, ' ');
  text = text.replace(/<br\s*\/?>/gi, ' ');

  // Remove HTML tags
  text = text.replace(/<[^>]+>/g, '');

  // Clean up extra whitespace
  text = text.replace(/\n\s*\n/g, '\n'); // Multiple newlines to single
  text = text.replace(/^\s+|\s+$/g, ''); // Trim start and end
  text = text.replace(/\s+/g, ' '); // Multiple spaces to single

  return text;
}
