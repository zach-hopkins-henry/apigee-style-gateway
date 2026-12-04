import express from "express";
import path from "path";
import swaggerUi from "swagger-ui-express";
import YAML from "yamljs";
import dotenv from "dotenv";
import { verifyApiKey, GatewayRequest } from "./policies/verifyApiKey";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.disable("x-powered-by");

// Load OpenAPI 3.0 contract and serve interactive Swagger UI at /docs
const swaggerDocument = YAML.load(path.join(__dirname, "../spec/openapi.yaml"));
app.use("/docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));

// Public health check endpoint
app.get("/health", (_req, res) => {
    res.json({
        status: "UP",
        proxy: "apigee-style-gateway",
        timestamp: new Date().toISOString(),
    });
});

// Protected /v1 gateway routes (PreFlow: VerifyAPIKey)
app.get("/v1/whoami", verifyApiKey, (req: GatewayRequest, res) => {
    res.json({
        authenticated: true,
        consumer: req.consumer,
    });
});

app.listen(PORT, () => {
    console.log(`Gateway runnning on http://localhost:${PORT}`);
    console.log(`OpenAPI Swagger Docs available at http://localhost:${PORT}/docs`);
});