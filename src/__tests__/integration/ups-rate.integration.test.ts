import { describe, it, expect } from "vitest";
import type { IHttpClient } from "../../http/client.js";
import { StubHttpClient } from "../stubs/stub-http.js";
import type { UpsConfig } from "../../config.js";
import { UpsAuthProvider } from "../../auth/ups-auth.js";
import { UpsRateClient } from "../../carriers/ups/ups-rate-client.js";
import { UpsRateProvider } from "../../carriers/ups/ups-rate-provider.js";
import { CarrierIntegrationError } from "../../errors.js";
import { DefaultRateProviderRegistry } from "../../carriers/registry.js";
import { CarrierIntegrationService } from "../../service.js";
import {
  upsTokenSuccess,
  upsRateSuccessShop,
  upsRateSuccessSingle,
  upsError400,
  upsError401,
  upsError429,
  upsError500,
} from "../fixtures/ups-payloads.js";
import type { RateRequest, Address } from "../../domain/types.js";

const baseUrl = "https://wwwcie.ups.com";
const upsConfig: UpsConfig = {
  clientId: "test-client",
  clientSecret: "test-secret",
  baseUrl,
  oauthTokenUrl: `${baseUrl}/security/v1/oauth/token`,
};

function createProvider(http: IHttpClient): {
  provider: UpsRateProvider;
  stub: StubHttpClient;
} {
  const stub = http as StubHttpClient;
  const auth = new UpsAuthProvider(upsConfig, http, 5000);
  const client = new UpsRateClient({
    config: upsConfig,
    auth,
    http,
    transactionSource: "integration-test",
    timeoutMs: 5000,
  });
  const provider = new UpsRateProvider(client);
  return { provider, stub };
}

const defaultAddress: Address = {
  addressLine1: "123 Main St",
  city: "Atlanta",
  stateOrProvinceCode: "GA",
  postalCode: "30301",
  countryCode: "US",
};

const defaultRequest: RateRequest = {
  origin: { ...defaultAddress, city: "Timonium", stateOrProvinceCode: "MD", postalCode: "21093" },
  destination: defaultAddress,
  package: { lengthInches: 5, widthInches: 5, heightInches: 5, weightLbs: 1 },
};

describe("UPS Rate Integration", () => {
  describe("request payload building", () => {
    it("builds correct UPS RateRequest from domain model (Shop)", async () => {
      const stub = new StubHttpClient();
      stub.queueResponse({ status: 200, body: upsTokenSuccess });
      stub.queueResponse({ status: 200, body: upsRateSuccessShop });

      const { provider } = createProvider(stub);
      await provider.getRates(defaultRequest);

      const requests = stub.getRequests();
      expect(requests.length).toBe(2); // token + rate
      const rateReq = requests[1];
      expect(rateReq?.url).toContain("/Shop");
      const body = stub.getLastBody() as { RateRequest?: { Shipment?: unknown } };
      expect(body?.RateRequest?.Shipment).toBeDefined();
      const shipment = body.RateRequest!.Shipment as {
        ShipFrom?: { Address?: { City?: string; PostalCode?: string } };
        ShipTo?: { Address?: { City?: string; PostalCode?: string } };
        Package?: { Dimensions?: { Length?: string }; PackageWeight?: { Weight?: string } };
      };
      expect(shipment.ShipFrom?.Address?.PostalCode).toBe("21093");
      expect(shipment.ShipTo?.Address?.PostalCode).toBe("30301");
      expect(shipment.Package?.Dimensions?.Length).toBe("5");
      expect(shipment.Package?.PackageWeight?.Weight).toBe("1");
    });

    it("uses Rate option and single service when serviceCode provided", async () => {
      const stub = new StubHttpClient();
      stub.queueResponse({ status: 200, body: upsTokenSuccess });
      stub.queueResponse({ status: 200, body: upsRateSuccessSingle });

      const { provider } = createProvider(stub);
      await provider.getRates({ ...defaultRequest, serviceCode: "03" });

      const rateReq = stub.getRequests()[1];
      expect(rateReq?.url).toContain("/Rate");
      const body = stub.getLastBody() as { RateRequest?: { Shipment?: { Service?: { Code?: string } } } };
      expect(body?.RateRequest?.Shipment?.Service?.Code).toBe("03");
    });
  });

  describe("response parsing and normalization", () => {
    it("parses successful Shop response into normalized quotes", async () => {
      const stub = new StubHttpClient();
      stub.queueResponse({ status: 200, body: upsTokenSuccess });
      stub.queueResponse({ status: 200, body: upsRateSuccessShop });

      const { provider } = createProvider(stub);
      const result = await provider.getRates(defaultRequest);

      expect(result.quotes).toHaveLength(2);
      expect(result.quotes[0]).toMatchObject({
        carrier: "ups",
        serviceCode: "03",
        serviceName: "Ground",
        amount: 12.45,
        currency: "USD",
      });
      expect(result.quotes[1]).toMatchObject({
        carrier: "ups",
        serviceCode: "07",
        amount: 28.9,
        currency: "USD",
      });
      expect(result._meta?.carrier).toBe("ups");
      expect(result._meta?.requestId).toBe("req-123");
    });

    it("uses NegotiatedRateCharges when present", async () => {
      const stub = new StubHttpClient();
      stub.queueResponse({ status: 200, body: upsTokenSuccess });
      stub.queueResponse({ status: 200, body: upsRateSuccessSingle });

      const { provider } = createProvider(stub);
      const result = await provider.getRates(defaultRequest);

      expect(result.quotes).toHaveLength(1);
      expect(result.quotes[0].amount).toBe(11); // negotiated 11.00, not 12.45
    });
  });

  describe("auth token lifecycle", () => {
    it("acquires token once and reuses for multiple rate calls", async () => {
      const stub = new StubHttpClient();
      stub.queueResponse({ status: 200, body: upsTokenSuccess });
      stub.queueResponse({ status: 200, body: upsRateSuccessShop });
      stub.queueResponse({ status: 200, body: upsRateSuccessShop });

      const { provider } = createProvider(stub);
      await provider.getRates(defaultRequest);
      await provider.getRates(defaultRequest);

      const requests = stub.getRequests();
      const tokenCalls = requests.filter((r) => r.url.includes("oauth/token"));
      expect(tokenCalls.length).toBe(1);
      expect(requests.length).toBe(3); // 1 token + 2 rate
    });

    it("refreshes token on 401 and retries rate call", async () => {
      const stub = new StubHttpClient();
      stub.queueResponse({ status: 200, body: upsTokenSuccess });
      stub.queueResponse({ status: 401, body: upsError401 });
      stub.queueResponse({ status: 200, body: upsTokenSuccess });
      stub.queueResponse({ status: 200, body: upsRateSuccessShop });

      const { provider } = createProvider(stub);
      const result = await provider.getRates(defaultRequest);

      expect(result.quotes).toHaveLength(2);
      const tokenCalls = stub.getRequests().filter((r) => r.url.includes("oauth/token"));
      expect(tokenCalls.length).toBe(2);
    });
  });

  describe("error handling", () => {
    it("returns structured error for 4xx carrier response", async () => {
      const stub = new StubHttpClient();
      stub.queueResponse({ status: 200, body: upsTokenSuccess });
      stub.queueResponse({ status: 400, body: upsError400 });

      const { provider } = createProvider(stub);
      await expect(provider.getRates(defaultRequest)).rejects.toMatchObject({
        details: {
          code: "CARRIER_4XX",
          message: "Invalid postal code for the country",
          carrier: "UPS",
          statusCode: 400,
          carrierCode: "120105",
        },
      });
    });

    it("returns structured error for 5xx carrier response", async () => {
      const stub = new StubHttpClient();
      stub.queueResponse({ status: 200, body: upsTokenSuccess });
      stub.queueResponse({ status: 500, body: upsError500 });

      const { provider } = createProvider(stub);
      await expect(provider.getRates(defaultRequest)).rejects.toMatchObject({
        details: { code: "CARRIER_5XX", statusCode: 500, retryable: true },
      });
    });

    it("returns structured error for 429 rate limit", async () => {
      const stub = new StubHttpClient();
      stub.queueResponse({ status: 200, body: upsTokenSuccess });
      stub.queueResponse({ status: 429, body: upsError429 });

      const { provider } = createProvider(stub);
      await expect(provider.getRates(defaultRequest)).rejects.toMatchObject({
        details: { code: "RATE_LIMIT", statusCode: 429 },
      });
    });

    it("returns validation error for invalid input", async () => {
      const stub = new StubHttpClient();
      const { provider } = createProvider(stub);

      const badRequest = {
        ...defaultRequest,
        package: { ...defaultRequest.package, weightLbs: -1 },
      };

      await expect(provider.getRates(badRequest)).rejects.toMatchObject({
        details: { code: "VALIDATION_ERROR" },
      });
    });
  });

  describe("malformed response", () => {
    it("handles empty or unexpected JSON without throwing raw", async () => {
      const stub = new StubHttpClient();
      stub.queueResponse({ status: 200, body: upsTokenSuccess });
      stub.queueResponse({ status: 200, body: {} });

      const { provider } = createProvider(stub);
      const result = await provider.getRates(defaultRequest);
      expect(result.quotes).toEqual([]);
    });

    it("returns structured error when response body is not an object", async () => {
      const stub = new StubHttpClient();
      stub.queueResponse({ status: 200, body: upsTokenSuccess });
      stub.queueResponse({ status: 200, body: "not json" as unknown as object });

      const { provider } = createProvider(stub);
      await expect(provider.getRates(defaultRequest)).rejects.toMatchObject({
        details: { code: "MALFORMED_RESPONSE", carrier: "ups" },
      });
    });
  });

  describe("timeout", () => {
    it("maps HTTP abort to TIMEOUT structured error", async () => {
      const stub = new StubHttpClient();
      stub.queueResponse({ status: 200, body: upsTokenSuccess });
      const abortError = new Error("The operation was aborted");
      abortError.name = "AbortError";
      stub.queueThrow(abortError);

      const { provider } = createProvider(stub);
      await expect(provider.getRates(defaultRequest)).rejects.toMatchObject({
        details: { code: "TIMEOUT", carrier: "UPS" },
      });
    });
  });

  describe("auth failure", () => {
    it("returns AUTH_FAILURE when token endpoint returns 401", async () => {
      const stub = new StubHttpClient();
      stub.queueResponse({ status: 401, body: upsError401 });

      const { provider } = createProvider(stub);
      await expect(provider.getRates(defaultRequest)).rejects.toMatchObject({
        details: { code: "AUTH_FAILURE", carrier: "UPS" },
      });
    });
  });
});

describe("CarrierIntegrationService", () => {
  it("returns structured error for unknown carrier", async () => {
    const registry = new DefaultRateProviderRegistry();
    const service = new CarrierIntegrationService({ registry });
    await expect(service.getRates("fedex", defaultRequest)).rejects.toMatchObject({
      details: { code: "CARRIER_ERROR", message: /Unknown or unsupported carrier/ },
    });
  });

  it("delegates to registered provider and returns normalized quotes", async () => {
    const stub = new StubHttpClient();
    stub.queueResponse({ status: 200, body: upsTokenSuccess });
    stub.queueResponse({ status: 200, body: upsRateSuccessShop });
    const { provider } = createProvider(stub);
    const registry = new DefaultRateProviderRegistry();
    registry.register("ups", provider);
    const service = new CarrierIntegrationService({ registry });

    const result = await service.getRates("ups", defaultRequest);
    expect(result.quotes).toHaveLength(2);
    expect(result.quotes[0].carrier).toBe("ups");
  });
});

describe("Mock UPS and createService", () => {
  it("MockUpsRateProvider returns fixture quotes and validates input", async () => {
    const { MockUpsRateProvider } = await import("../../carriers/ups/mock-ups-rate-provider.js");
    const provider = new MockUpsRateProvider();
    const result = await provider.getRates(defaultRequest);
    expect(result.quotes).toHaveLength(2);
    expect(result.quotes[0]).toMatchObject({
      carrier: "ups",
      serviceCode: "03",
      serviceName: "Ground",
      amount: 12.45,
      currency: "USD",
    });
    await expect(
      provider.getRates({ ...defaultRequest, package: { ...defaultRequest.package, weightLbs: -1 } })
    ).rejects.toMatchObject({ details: { code: "VALIDATION_ERROR" } });
  });

  it("createService uses mock when credentials are not set", async () => {
    const origId = process.env.UPS_CLIENT_ID;
    const origSecret = process.env.UPS_CLIENT_SECRET;
    delete process.env.UPS_CLIENT_ID;
    delete process.env.UPS_CLIENT_SECRET;
    try {
      const { createService } = await import("../../bootstrap.js");
      const service = createService();
      const result = await service.getRates("ups", defaultRequest);
      expect(result.quotes).toHaveLength(2);
      expect(result.quotes[0].carrier).toBe("ups");
    } finally {
      if (origId !== undefined) process.env.UPS_CLIENT_ID = origId;
      if (origSecret !== undefined) process.env.UPS_CLIENT_SECRET = origSecret;
    }
  });
});
