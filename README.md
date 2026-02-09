# Cybership — Carrier Integration Service

TypeScript service that talks to the UPS Rating API for rate shopping. Built so we can add more carriers (FedEx, USPS, DHL) and other operations (labels, tracking, address validation) without rewriting what’s already there.

## Design

**Extensibility** — Domain types live in `src/domain/` and are the only thing callers use. Carrier-specific request/response shapes stay inside each carrier adapter. There’s a `RateProvider` interface: any carrier that can return rates implements `getRates(request)`. To add FedEx you’d implement `FedExRateProvider`, register it, and leave UPS code as-is. The main service takes a registry and exposes `getRates(carrierId, request)`. Same idea would work for labels or tracking: e.g. `LabelProvider`, `TrackProvider`, each carrier implements what it supports.

**Auth** — UPS OAuth 2.0 client-credentials in `UpsAuthProvider`: get token, cache it, reuse until close to expiry (60s buffer), then refresh. If the Rating API returns 401 we invalidate the cache and retry once with a new token, so the caller doesn’t have to care. Tokens and expiry are never exposed.

**Config** — No secrets in code. `src/config.ts` reads from env: `UPS_CLIENT_ID`, `UPS_CLIENT_SECRET`, `UPS_BASE_URL`, `HTTP_TIMEOUT_MS`, `TRANSACTION_SOURCE`. See `.env.example`.

**Types & validation** — Zod in `src/domain/validation.ts` for address, package, rate request. The UPS provider validates with `rateRequestSchema.safeParse()` before calling the API; invalid input throws a structured `VALIDATION_ERROR`. UPS request/response types are in `src/carriers/ups/ups-api-types.ts` and are not part of the public API.

**Errors** — `CarrierIntegrationError` with `details`: `code`, `message`, optional `carrier`, `statusCode`, `carrierCode`, `retryable`. Helpers in `src/errors.ts` for validation, auth failure, token expiry, network, timeout, rate limit, 4xx/5xx, malformed response. We map HTTP/auth failures to these; we don’t swallow or rethrow raw exceptions.

**Testing** — `IHttpClient` in `src/http/client.ts` abstracts the network. Production uses `NodeHttpClient` (fetch). Tests use `StubHttpClient`: queue responses, record requests, assert on payloads and simulate 4xx, 5xx, timeouts, bad JSON without hitting the real API.

---

## How to run

Node 18+.

```bash
npm install
npm run test
```

Tests are integration-style with a stubbed HTTP client and realistic UPS payloads. They check request building (Shop vs Rate, addresses, package), response parsing into `RateQuote[]`, auth (one token reused; 401 → refresh and retry), and that 4xx/5xx/429/validation/malformed/timeout produce the right structured errors.

```bash
npm run build
npm run demo
```

`npm run demo` runs a sample rate request. Without `UPS_CLIENT_ID`/`UPS_CLIENT_SECRET` it uses a mock and prints fixture quotes. With credentials it calls the real API. To always use the mock set `MOCK_UPS=true`.

For real UPS: copy `.env.example` to `.env`, set `UPS_CLIENT_ID` and `UPS_CLIENT_SECRET`, then e.g.:

```ts
import { createServiceWithUps } from "./dist/bootstrap.js";

const service = createServiceWithUps();
const result = await service.getRates("ups", {
  origin: { addressLine1: "123 Origin St", city: "Atlanta", postalCode: "30301", countryCode: "US" },
  destination: { addressLine1: "456 Dest Ave", city: "New York", postalCode: "10001", countryCode: "US" },
  package: { lengthInches: 10, widthInches: 8, heightInches: 6, weightLbs: 2 },
});
console.log(result.quotes);
```

---

## Project layout

```
src/
  domain/          types + Zod validation
  errors.ts        CarrierIntegrationError + helpers
  config.ts        env-based config
  http/            IHttpClient, NodeHttpClient
  auth/            UpsAuthProvider
  carriers/
    types.ts       RateProvider, RateProviderRegistry
    registry.ts    DefaultRateProviderRegistry
    ups/           API types, mapper, client, provider, mock
  service.ts       CarrierIntegrationService
  bootstrap.ts     createService(), createServiceWithUps(), createServiceWithMockUps()
  index.ts         public exports
  __tests__/
    stubs/         StubHttpClient
    fixtures/      UPS token + rate JSON
    integration/    stubbed end-to-end tests
```

---

## What I’d improve with more time

- Retries with backoff for 5xx and timeouts; optional idempotency.
- Structured logging (e.g. Pino) with request id and carrier; log sizes/latency, not full bodies.
- Metrics: request counts by carrier/operation/status, latency histograms.
- Add FedEx as a second carrier to show the extension pattern.
- Second UPS operation (e.g. labels): `LabelRequest`/`LabelResponse`, `LabelProvider`, `UpsLabelProvider`, register in the service.
- Better validation errors: include Zod path in `CarrierIntegrationError.details.field` so clients can point at the exact field.
- Load `.env` in bootstrap (e.g. dotenv) when not running in an environment that already injects env.

---

## Environment variables

See `.env.example`. For real UPS you need `UPS_CLIENT_ID` and `UPS_CLIENT_SECRET`. Optional: `UPS_BASE_URL`, `HTTP_TIMEOUT_MS`, `TRANSACTION_SOURCE`, `UPS_OAUTH_TOKEN_URL`, `MOCK_UPS`.
