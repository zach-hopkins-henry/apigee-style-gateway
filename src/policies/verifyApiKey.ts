import { Request, Response, NextFunction } from "express";
import { API_KEYS, ConsumerApp } from "../config/targets";

export interface GatewayRequest extends Request {
    consumer?: ConsumerApp;
    apiKey?: string;
}

export function verifyApiKey(req: GatewayRequest, res: Response, next: NextFunction): void {
    const apiKey = req.header("x-api-key");

    if (!apiKey || !API_KEYS[apiKey]) {
        res.status(401).json({
            fault: {
                faultstring: "Invalid Apikey",
                detail: {
                    errorcode: "oauth.v2.InvalidApiKey",
                },
            },
        });
        return;
    }

    req.apiKey = apiKey;
    req.consumer = API_KEYS[apiKey];
    next();
}