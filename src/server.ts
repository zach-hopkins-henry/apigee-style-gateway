import express, { Response } from "express";
import path from "path";
import swaggerUi from "swagger-ui-express";
import YAML from "yamljs";
import dotenv from "dotenv";
import { verifyApiKey } from "./policies/verifyApiKey";
import { spikeArrest } from "./policies/spikeArrest";
import { assignMessage, TracedRequest } from "./policies/assignMessage";
import proxyRouter from "./routes/proxy";
import webProxyRouter from "./routes/webProxy";

dotenv.config();

export const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true}));
app.disable("x-powered-by");

// Apigee-style CORS Policy so frontend portals can all /v1 APIs from the browser
app.use((req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-api-key, x-correlation-id");
    if (req.method === "OPTIONS") {
        res.sendStatus(204);
        return;
    }
    next();
});

// Gateway Portal Landing Page
app.get("/", (_req, res: Response) => {
    res.send(`
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8" />
            <meta name="viewport" content="width=device-width, initial-scale=1.0" />
            <title>Enterprise API & Reverse Gateway</title>
            <style>
                body { font-family: system-ui, sans-serif; background: #0f172a; color: #f8fafc; max-width: 720px; margin: 3rem auto; padding: 0 1rem; }
                h1 { color: #38bdf8; }
                p { color: #94a3b8; line-height: 1.6; }
                .grid { display: grid; gap: 1rem; margin-top: 1.5rem; }
                a.card { display: block; background: #1e293b; border: 1px solid #334155; padding: 1.25rem; border-radius: 10px; text-decoration: none; color: #f8fafc; }
                a.card:hover { border-color: #38bdf8; }
                a.card strong { color: #38bdf8; font-size: 1.1rem; display: block; margin-bottom: 0.25rem; }
            </style>
        </head>
        <body>
            <h1>Apigee-Style Enterprise Gateway</h1>
            <p>Unified reverse-proxy & API gateway enforcing SpikeArrest rate limiting, correlation tracing, and X-Gateway-Secret backend isolation.</p>
            <div class="grid">
                <a class="card" href="/covid">
                    <strong>COVID-19 Historical Data Explorer &rarr;</strong>
                    <span>Proxied Python/Flask application (/covid)</span>
                </a>
                <a class="card" href="/claims">
                    <strong>Missouri Unemployment Claims Portal &rarr;</strong>
                    <span>Proxied IBM z/OS COBOL + VSAM KSDS application (/claims)</span>
                </a>
                <a class="card" href="/docs">
                    <strong>OpenAPI 3.0 Swagger Documentation &rarr;</strong>
                    <span>Authenticated REST API endpoints (/v1/covid, /v1/claims)</span>
                </a>
            </div>
        </body>
        </html>
    `);
});

// Load OpenAPI 3.0 contract and serve interactive Swagger UI at /docs
const swaggerDocument = YAML.load(path.join(process.cwd(), "spec/openapi.yaml"));
app.use("/docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));

// Public health check endpoint
app.get("/health", (_req, res: Response) => {
    res.json({
        status: "UP",
        proxy: "apigee-style-gateway",
        timestamp: new Date().toISOString(),
    });
});

// PreFlow pipeline for all /v1 routes: Trace -> VerifyAPIKey -> SpikeArrest
const apiPreFlow = [assignMessage, verifyApiKey, spikeArrest];

app.get("/v1/whoami", apiPreFlow, (req: TracedRequest, res: Response) => {
    res.json({
        authenticated: true,
        correlationId: req.correlationId,
        consumer: req.consumer,
    });
});

// Mount TargetEndpoint REST API proxy routes
app.use("/v1", apiPreFlow, proxyRouter);

// Mount Browser Reverse-Proxy routes (/covid & /claims) with Trace + SpikeArrest
app.use([assignMessage, spikeArrest], webProxyRouter);

if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`Gateway running on http://localhost:${PORT}`);
        console.log(`OpenAPI Swagger Docs available at http://localhost:${PORT}/docs`);
    });
}