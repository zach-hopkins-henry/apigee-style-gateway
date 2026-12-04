import { Response, NextFunction } from "express";
import { GatewayRequest } from "./verifyApiKey";

interface RateBucket {
    count: number;
    resetAt: number;
}

const buckets = new Map<string, RateBucket>();
const WINDOW_MS = 10_000; // 10-second sliding window

export function spikeArrest(req: GatewayRequest, res: Response, next: NextFunction): void {
    const key = req.apiKey || "anonymous";
    const maxRequests = req.consumer?.rateLimitPerTenSec ?? 5;
    const now = Date.now();

    let bucket = buckets.get(key);
    if (!bucket || now > bucket.resetAt) {
        bucket = { count: 0, resetAt: now + WINDOW_MS };
        buckets.set(key, bucket);
    }

    bucket.count += 1;
    const remaining = Math.max(0, maxRequests - bucket.count);
    const retryAfterSec = Math.ceil((bucket.resetAt - now) / 1000);

    res.setHeader("X-RateLimit-Limit", maxRequests.toString());
    res.setHeader("X-RateLimit-Remaining", remaining.toString());

    if (bucket.count > maxRequests) {
        res.setHeader("Retry-After", retryAfterSec.toString());
        res.status(429).json({
            fault: {
                faultstring: "Spike arrest violation. Allowed rate exceeded.",
                detail: {
                    errorcode: "policies.ratelimit.SpikeArrestViolation",
                },
            },
        });
        return;
    }

    next();
}