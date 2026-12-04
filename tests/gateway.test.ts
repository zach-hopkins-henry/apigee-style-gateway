import request from "supertest";
import { app } from "../src/server";

describe("Apigee-Style Gateway Policies", () => {
    it("GET /health returns 200 without an API key", async () => {
        const res = await request(app).get("/health");
        expect(res.status).toBe(200);
        expect(res.body.status).toBe("UP");
    });

    it("rejects requests without x-api-key with Apigee 401 fault", async () => {
        const res = await request(app).get("/v1/whoami");
        expect(res.status).toBe(401);
        expect(res.body.fault.detail.errorcode).toBe("oauth.v2.InvalidApiKey");
    });

    it("allows valid x-api-key and attaches X-Correlation-ID header", async () => {
        const res = await request(app)
            .get("/v1/whoami")
            .set("x-api-key", "dev-key-123");
        expect(res.status).toBe(200);
        expect(res.body.authenticated).toBe(true);
        expect(res.headers["x-correlation-id"]).toBeDefined();
    });

    it("enforces SpikeArrest 429 when partner rate limit (3/10s) is exceeded", async () => {
        for (let i = 0; i < 3; i++) {
            const okRes = await request(app)
                .get("/v1/whoami")
                .set("x-api-key", "partner-key-456");
            expect(okRes.status).toBe(200);
        }

        const blockedRes = await request(app)
            .get("/v1/whoami")
            .set("x-api-key", "partner-key-456");
        expect(blockedRes.status).toBe(429);
        expect(blockedRes.body.fault.detail.errorcode).toBe(
            "policies.ratelimit.SpikeArrestViolation"
        );
    });
});