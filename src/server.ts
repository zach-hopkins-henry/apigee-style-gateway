import express, { Response } from "express";
import path from "path";
import swaggerUi from "swagger-ui-express";
import YAML from "yamljs";
import dotenv from "dotenv";
import { verifyApiKey } from "./policies/verifyApiKey";
import { spikeArrest } from "./policies/spikeArrest";
import { assignMessage, TracedRequest } from "./policies/assignMessage";
import proxyRouter from "./routes/proxy";

dotenv.config();

export const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.disable("x-powered-by");

// Load OpenAPI 3.0 contract and serve interactive Swagger UI at /docs
const swaggerDocument = YAML.load(path.join(process.cwd(), "spec/openapi.yaml"));
app.use("/docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));

app.get("/", (_req, res: Response) => {
    res.redirect("/docs");
});

// Public health check endpoint
app.get("/health", (_req, res: Response) => {
    res.json({
        status: "UP",
        proxy: "apigee-style-gateway",
        timestamp: new Date().toISOString(),
    });
});

// PreFlow pipeline for all /v1 routes: Trace -> VerifyAPIKey -> SpikeArrest
const preFlow = [assignMessage, verifyApiKey, spikeArrest];

app.get("/v1/whoami", preFlow, (req: TracedRequest, res: Response) => {
    res.json({
        authenticated: true,
        correlationId: req.correlationId,
        consumer: req.consumer,
    });
});

// Mount TargetEndpoint proxy routes
app.use("/v1", preFlow, proxyRouter);

if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`Gateway running on http://localhost:${PORT}`);
        console.log(`OpenAPI Swagger Docs available at http://localhost:${PORT}/docs`);
    });
}