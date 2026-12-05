import { Router, Request, Response } from "express";
import { TARGET_BACKENDS, GATEWAY_SECRET } from "../config/targets";
import { TracedRequest } from "../policies/assignMessage";

const router = Router();

async function proxyWebApp(
    req: TracedRequest,
    res: Response,
    targetName: string,
    baseUrl: string,
    mountPrefix: string
): Promise<void> {
    const upstreamStart = Date.now();
    // Strip /covid or /claims prefix while preserving subpaths & ?q= / ?recid= query strings
    const subPath = req.originalUrl.slice(mountPrefix.length) || "/";
    const targetUrl = `${baseUrl}${subPath.startsWith("/") ? subPath : `/${subPath}`}`;

    try {
        const headers: Record<string, string> = {
            "X-Gateway-Secret": GATEWAY_SECRET,
            "X-Correlation-ID": req.correlationId || "",
            "X-Forwarded-By": "apigee-style-gateway",
        };

        let body: string | undefined;
        if (req.method !== "GET" && req.method !== "HEAD" && req.body) {
            headers["Content-Type"] = "application/x-www-form-urlencoded";
            body = new URLSearchParams(req.body as Record<string, string>).toString();
        }

        const upstreamRes = await fetch(targetUrl, {
            method: req.method,
            headers,
            body,
            redirect: "manual",
        });

        const latencyMs = Date.now() - upstreamStart;
        console.log(
            `[TARGET] id=${req.correlationId} | target="${targetName}" | ${req.method} ${subPath} | status=${upstreamRes.status} | ${latencyMs}ms`
        );

        // Handle redirects (e.g., POST /claims/sync -> 302 /)
        const location = upstreamRes.headers.get("location");
        if (location && [301, 302, 303, 307, 308].includes(upstreamRes.status)) {
            const rewrittenLoc = location.startsWith("/") ? `${mountPrefix}${location}` : location;
            res.redirect(upstreamRes.status, rewrittenLoc);
            return;
        }

        const contentType = upstreamRes.headers.get("content-type") || "text/html";
        res.setHeader("Content-Type", contentType);

        if (contentType.includes("text/html")) {
            let html = await upstreamRes.text();
            // Rewrite root-relative links, forms, and static assets to stay inside /covid or /claims
            html = html
                .replace(/(href|action|src)="\/(?!\/)/g, `$1="${mountPrefix}/`)
                .replace(/(href|action|src)="\/(?!\/)/g, `$1="${mountPrefix}/`);
            res.status(upstreamRes.status).send(html);
            return;
        }

        const buffer = Buffer.from(await upstreamRes.arrayBuffer());
        res.status(upstreamRes.status).send(buffer);
    } catch (err) {
        res.status(502).send(`Gateway Error: Upstream '${targetName}' is waking up or unreachable.`);
    }
}

// Route all /covid browser traffic through the gateway
router.all(/^\/covid(\/.*)?$/, (req: Request, res: Response) => {
    proxyWebApp(req as TracedRequest, res, "covid-data-explorer", TARGET_BACKENDS.covid, "/covid");
});

// Route all /claims browser traffic through the gateway
router.all(/^\/claims(\/.*)?$/, (req: Request, res: Response) => {
    proxyWebApp(req as TracedRequest, res, "missouri-claims-mainframe", TARGET_BACKENDS.claims, "/claims");
});

export default router;