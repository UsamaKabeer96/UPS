import { getUpsConfig, getHttpTimeoutMs, getTransactionSource, hasUpsCredentials } from "./config.js";
import { NodeHttpClient } from "./http/client.js";
import { UpsAuthProvider } from "./auth/ups-auth.js";
import { UpsRateClient } from "./carriers/ups/ups-rate-client.js";
import { UpsRateProvider } from "./carriers/ups/ups-rate-provider.js";
import { MockUpsRateProvider } from "./carriers/ups/mock-ups-rate-provider.js";
import { DefaultRateProviderRegistry } from "./carriers/registry.js";
import { CarrierIntegrationService } from "./service.js";

export function createServiceWithUps(): CarrierIntegrationService {
  const config = getUpsConfig();
  const timeoutMs = getHttpTimeoutMs();
  const transactionSource = getTransactionSource();
  const http = new NodeHttpClient(timeoutMs);
  const auth = new UpsAuthProvider(config, http, timeoutMs);
  const client = new UpsRateClient({
    config,
    auth,
    http,
    transactionSource,
    timeoutMs,
  });
  const upsProvider = new UpsRateProvider(client);
  const registry = new DefaultRateProviderRegistry();
  registry.register("ups", upsProvider);
  return new CarrierIntegrationService({ registry });
}

export function createServiceWithMockUps(): CarrierIntegrationService {
  const registry = new DefaultRateProviderRegistry();
  registry.register("ups", new MockUpsRateProvider());
  return new CarrierIntegrationService({ registry });
}

export function createService(): CarrierIntegrationService {
  const useMock = process.env.MOCK_UPS === "true" || process.env.MOCK_UPS === "1";
  if (useMock || !hasUpsCredentials()) {
    return createServiceWithMockUps();
  }
  return createServiceWithUps();
}
