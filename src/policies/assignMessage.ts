import { Response, NextFunction } from "express";
import crypto from "crypto";
import { GatewayRequest } from "./verifyApiKey";

export interface TracedRequest extends GatewayRequest {
    correlationId?: string;
    startTime?: number;
}

export function assignMessage(req: TracedRequest, res: Response, next: NextFunction): void {
    const correlationId = req.header("x-correlation-id") || crypto.randomUUID();
    req.correlationId = correlationId;
    req.startTime = Date.now();

    res.setHeader("X-Correlation-ID", correlationId);
    res.setHeader("X-Gateway-Proxy", "apigee-style-gateway-v1");

    res.on("finish", () => {
        const latencyMs = Date.now() - (req.startTime || Date.now());
        const consumerName = req.consumer?.name || "Unauthenticated";
        console.log(
            `[TRACE] id=${correlationId} | consumer="${consumerName}" | ${req.method} ${req.originalUrl} | status=${res.statusCode} | ${latencyMs}ms`
        );
    });

    next();
}