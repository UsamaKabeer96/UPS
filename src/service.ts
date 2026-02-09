import type { RateRequest, RateResponse } from "./domain/types.js";
import type { RateProviderRegistry } from "./carriers/types.js";
import { CarrierIntegrationError } from "./errors.js";

export interface CarrierIntegrationServiceOptions {
  registry: RateProviderRegistry;
}

export class CarrierIntegrationService {
  constructor(private readonly options: CarrierIntegrationServiceOptions) {}

  async getRates(carrierId: string, request: RateRequest): Promise<RateResponse> {
    const provider = this.options.registry.get(carrierId);
    if (!provider) {
      throw new CarrierIntegrationError({
        code: "CARRIER_ERROR",
        message: `Unknown or unsupported carrier: ${carrierId}`,
        carrier: carrierId,
        retryable: false,
      });
    }

    return provider.getRates(request);
  }
}
