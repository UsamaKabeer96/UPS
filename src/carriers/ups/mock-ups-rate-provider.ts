import type { RateProvider } from "../types.js";
import type { RateRequest, RateResponse } from "../../domain/types.js";
import { rateRequestSchema } from "../../domain/validation.js";
import { validationError } from "../../errors.js";

const CARRIER_ID = "ups";

const MOCK_QUOTES: RateResponse["quotes"] = [
  { carrier: CARRIER_ID, serviceCode: "03", serviceName: "Ground", amount: 12.45, currency: "USD" },
  { carrier: CARRIER_ID, serviceCode: "07", serviceName: "Express", amount: 28.9, currency: "USD" },
];

export class MockUpsRateProvider implements RateProvider {
  readonly carrierId = CARRIER_ID;

  async getRates(request: RateRequest): Promise<RateResponse> {
    const parsed = rateRequestSchema.safeParse(request);
    if (!parsed.success) {
      const msg = parsed.error.message;
      const first = parsed.error.flatten().fieldErrors;
      const field = Object.keys(first)[0];
      throw validationError(msg, field);
    }

    return {
      quotes: [...MOCK_QUOTES],
      _meta: { carrier: CARRIER_ID, requestId: `mock-${Date.now()}` },
    };
  }
}
