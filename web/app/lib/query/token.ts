import { db } from "@/db";
import { supportedTokens } from "@/db/schema";
import { and, eq } from "drizzle-orm";

export async function getTokens() {
    try {
        const tokens = await db.query.supportedTokens.findMany({
            where: eq(supportedTokens.active, true),
            columns: {
                id: true,
                name: true,
                symbol: true,
                address: true,
                decimals: true,
                logo: true,
                creationAllowed: true,
                active: true,
                createdAt: true,
                updatedAt: true,
            },
        });

        if (!tokens) {
            throw new Error("No tokens found");
        }
        return tokens;
    } catch (error) {
        console.error("Database Error:", error);
        throw new Error("Failed to fetch tokens.");
    }
}

export async function getTokenById(id: string) {
    try {
        const token = await db.query.supportedTokens.findFirst({
            where: eq(supportedTokens.id, id),
            columns: {
                id: true,
                name: true,
                symbol: true,
                address: true,
                decimals: true,
                logo: true,
                creationAllowed: true,
                active: true,
                createdAt: true,
                updatedAt: true,
            },
        });

        if (!token) {
            throw new Error("Token not found");
        }
        return token;
    } catch (error) {
        console.error("Database Error:", error);
        throw new Error("Failed to fetch token.");
    }
}

export async function getTokenByAddress(address: string) {
    try {
        const token = await db.query.supportedTokens.findFirst({
            where: eq(supportedTokens.address, address),
            columns: {
                id: true,
                name: true,
                symbol: true,
                address: true,
                decimals: true,
                logo: true,
                creationAllowed: true,
                active: true,
                createdAt: true,
                updatedAt: true,
            },
        });

        return token; // Can be null if not found
    } catch (error) {
        console.error("Database Error:", error);
        throw new Error("Failed to fetch token by address.");
    }
}

export async function getTokenBySymbol(symbol: string) {
    try {
        const token = await db.query.supportedTokens.findFirst({
            where: eq(supportedTokens.symbol, symbol),
            columns: {
                id: true,
                name: true,
                symbol: true,
                address: true,
                decimals: true,
                logo: true,
                creationAllowed: true,
                active: true,
                createdAt: true,
                updatedAt: true,
            },
        });

        return token; // Can be null if not found
    } catch (error) {
        console.error("Database Error:", error);
        throw new Error("Failed to fetch token by symbol.");
    }
}

export async function tokensWithCreationSupport() {
    try {
        const tokens = await db.query.supportedTokens.findMany({
            where: and(eq(supportedTokens.creationAllowed, true), eq(supportedTokens.active, true)),
            columns: {
                id: true,
                name: true,
                symbol: true,
                address: true,
                decimals: true,
                logo: true,
                creationAllowed: true,
                active: true,
                createdAt: true,
                updatedAt: true,
            },
        });

        if (!tokens) {
            throw new Error("No tokens found");
        }
        return tokens;
    } catch (error) {
        console.error("Database Error:", error);
        throw new Error("Failed to fetch tokens.");
    }
}
