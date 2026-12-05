import { Router, Response } from "express";
import { TARGET_BACKENDS, GATEWAY_SECRET } from "../config/targets";
import { TracedRequest } from "../policies/assignMessage";

const router = Router();

// Helper to proxy requests and apply Apigee-style PostFlow response wrapping
async function forwardToTarget(
    req: TracedRequest,
    res: Response,
    targetName: string,
    targetUrl: string
): Promise<void> {
    const upstreamStart = Date.now();
    try {
        const upstreamRes = await fetch(targetUrl, {
            headers: {
                "X-Gateway-Secret": GATEWAY_SECRET,
                "X-Correltation-ID": req.correlationId || "",
                "X-Forwarded-By": "apigee-style-gateway",
            },
        });

        const upstreamLatencyMs = Date.now() - upstreamStart;

        console.log(
            `[TARGET] id=${req.correlationId} | target="${targetName}" | status=${upstreamRes.status} | ${upstreamLatencyMs}ms`
        );

        const contentType = upstreamRes.headers.get("content-type") || "";
        
        const payload = contentType.includes("application/json")
            ? await upstreamRes.json()
            : await upstreamRes.text();

        // PostFlow: Wrap response in standardized gateway envelope
        res.status(upstreamRes.status).json({
            meta: {
                proxy: "apigee-style-gateway-v1",
                target: targetName,
                correlationId: req.correlationId,
                consumer: req.consumer?.name,
                upstreamStatus: upstreamRes.status,
                upstreamLatencyMs,
            },
            data: payload,
        });
    } catch (err) {
        res.status(502).json({
            fault: {
                faultstring: `Target endpoint '${targetName}' unreachable`,
                detail: {
                    errorcode: "messaging.adaptors.http.flow.ErrorResponseCode",
                    message: err instanceof Error ? err.message : "Unknown upstream error",
                },
            },
        });
    }
}

// Route 1: COVID-19 Data Explorer (2-letter ISO country code or country name)
router.get("/covid/:code", async (req: TracedRequest, res: Response) => {
    const code = encodeURIComponent(String(req.params.code).toUpperCase());
    const targetUrl = `${TARGET_BACKENDS.covid}/api/covid?q=${code}`;
    await forwardToTarget(req, res, "covid-data-explorer", targetUrl);
});

// Route 2: Missouri Claims Mainframe (MMDDYYYY record ID)
router.get("/claims/:recid", async (req: TracedRequest, res: Response) => {
    const recid = encodeURIComponent(String(req.params.recid));
    const targetUrl = `${TARGET_BACKENDS.claims}/api/claims?recid=${recid}`;
    await forwardToTarget(req, res, "missouri-claims-mainframe", targetUrl);
});

export default router;