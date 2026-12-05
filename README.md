# Apigee-Style Enterprise API Gateway

A centralized REST API Gateway modeled after **Google Apigee**, built with **Node.js, TypeScript, and Express**. It serves as a unified front door routing live traffic across a **Python/Flask COVID-19 Data Explorer** and an **IBM z/OS Mainframe (COBOL/VSAM) Missouri Claims Portal**, enforcing OpenAPI 3.0 contracts, API key security, rate limiting, and correlation telemetry.

**Live Gateway & Interactive Swagger Docs:** [https://apigee-style-gateway.onrender.com](https://apigee-style-gateway.onrender.com)

---

## Architecture & Request Lifecycle

```text
[Browser Frontends / API Clients]
               │
               ▼  (HTTPS + x-api-key)
┌──────────────────────────────────────────────────────────┐
│                 apigee-style-gateway                     │
│                                                          │
│  PreFlow Pipeline:                                       │
│   1. CORS Policy     ──► Cross-origin browser preflight  │
│   2. AssignMessage   ──► Stamps X-Correlation-ID (UUID)  │
│   3. VerifyAPIKey    ──► Validates consumer API key (401)│
│   4. SpikeArrest     ──► Tiered rate-limiting (429)      │
│                                                          │
│  TargetEndpoint Routing:                                 │
│   ├─ GET /v1/covid/:code   ──► COVID-19 Data Explorer    │
│   └─ GET /v1/claims/:recid ──► Missouri Claims Mainframe │
│                                                          │
│  PostFlow:                                               │
│   └─ Wraps response in standardized metadata envelope    │
└──────────────────────────────────────────────────────────┘
```

## Key Apigee-Modeled Features
* **Contract-First OpenAPI 3.0 (`spec/openapi.yaml`):** Serves interactive Swagger UI documentation at `/docs`.
* **`VerifyAPIKey` Policy:** Authenticates consumer keys (`dev-key-123`, `partner-key-456`) and returns structured Apigee-style `401` JSON faults (`oauth.v2.InvalidApiKey`).
* **`SpikeArrest` Traffic Protection:** Enforces per-consumer sliding-window rate limits (`10 req/10s` internal tier, `3 req/10s` partner tier) and returns `429` (`policies.ratelimit.SpikeArrestViolation`) with `Retry-After` headers.
* **`AssignMessage` & Telemetry:** Generates unique `X-Correlation-ID` headers and logs `[TARGET]` and `[TRACE]` latency metrics.
* **Automated CI/CD:** GitHub Actions (`ci.yml`) runs TypeScript builds and Jest/Supertest contract tests on every push and Pull Request.

## Local Development & Testing
```bash
npm install
npm run dev      # Starts gateway on http://localhost:3000 (/docs for Swagger UI)
npm test         # Runs Jest + Supertest policy contract tests
```
