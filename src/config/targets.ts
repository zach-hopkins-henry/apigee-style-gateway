export interface ConsumerApp {
    name: string;
    tier: "internal" | "partner";
    rateLimitPerTenSec: number;
}

export const API_KEYS: Record<string, ConsumerApp> = {
    "dev-key-123": {
        name: "Internal Web Portal",
        tier: "internal",
        rateLimitPerTenSec: 10,
    },
    "partner-key-456": {
        name: "External Partner App",
        tier: "partner",
        rateLimitPerTenSec: 3,
    },
};

export const TARGET_BACKENDS = {
    covid: process.env.COVID_TARGET_URL || "https://covid-data-explorer.onrender.com",
    claims: process.env.CLAIMS_TARGET_URL || "https://missouri-claims-mainframe-app.onrender.com",
    macro: process.env.MACRO_TARGET_URL || "https://macro-yield-monitor.onrender.com",
};

export const GATEWAY_SECRET = process.env.GATEWAY_SECRET || "demo-secret-2026";