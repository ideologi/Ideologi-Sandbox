import { formatEther, formatUnits } from "viem";

// Simple, reusable helpers for DetailHyperlogue. Keep pure and UI-agnostic.

export function formatEth(value: bigint | string | number): string {
  try {
    const v = typeof value === "bigint" ? value : BigInt(value);
    return formatEther(v);
  } catch {
    return "0";
  }
}

export function formatTokenAmount(value: bigint | string | number, decimals: number): string {
  try {
    const v = typeof value === "bigint" ? value : BigInt(value);
    return formatUnits(v, decimals ?? 18);
  } catch {
    return "0";
  }
}

export function shortAddress(addr?: string, size = 4): string {
  if (!addr) return "";
  const a = addr.toLowerCase();
  return a.length > 2 * size + 2 ? `${a.slice(0, 2 + size)}…${a.slice(-size)}` : a;
}

export function isNowBetween(start: number | bigint, end: number | bigint, nowSec?: number): boolean {
  const now = nowSec ?? Math.floor(Date.now() / 1000);
  const s = Number(start);
  const e = Number(end);
  return now >= s && now <= e;
}

export function hasStarted(start: number | bigint, nowSec?: number): boolean {
  const now = nowSec ?? Math.floor(Date.now() / 1000);
  return now >= Number(start);
}

export function hasEnded(end: number | bigint, nowSec?: number): boolean {
  const now = nowSec ?? Math.floor(Date.now() / 1000);
  return now > Number(end);
}

export function toUserErrorMessage(err: unknown, fallback = "Something went wrong"): string {
  if (!err) return fallback;
  if (typeof err === "string") return err;
  if (err instanceof Error) return err.message || fallback;
  try {
    return JSON.stringify(err);
  } catch {
    return fallback;
  }
}
