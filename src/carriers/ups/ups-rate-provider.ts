import type { RateProvider } from "../types.js";
import type { RateRequest, RateResponse } from "../../domain/types.js";
import { rateRequestSchema } from "../../domain/validation.js";
import { validationError } from "../../errors.js";
import { parseUpsRateResponse } from "./ups-rate-mapper.js";
import type { UpsRateClient } from "./ups-rate-client.js";
import { malformedResponse } from "../../errors.js";

const CARRIER_ID = "ups";

export class UpsRateProvider implements RateProvider {
  readonly carrierId = CARRIER_ID;

  constructor(private readonly client: UpsRateClient) {}

  async getRates(request: RateRequest): Promise<RateResponse> {
    const parsed = rateRequestSchema.safeParse(request);
    if (!parsed.success) {
      const first = parsed.error.flatten().fieldErrors;
      const field = Object.keys(first)[0];
      const msg = parsed.error.message;
      throw validationError(msg, field);
    }

    const body = await this.client.rate(parsed.data);
    if (body === null || typeof body !== "object") {
      throw malformedResponse("Carrier response was not a valid JSON object", CARRIER_ID);
    }
    const parsedResponse = parseUpsRateResponse(body, CARRIER_ID);

    if (!parsedResponse.quotes.length && body !== null && typeof body === "object") {
      const rateResponse = body as { RateResponse?: { Response?: { ResponseStatus?: { Code?: string } } } };
      const code = rateResponse?.RateResponse?.Response?.ResponseStatus?.Code;
      if (code !== "1" && code !== undefined) {
        throw malformedResponse("UPS returned no rated shipments", CARRIER_ID);
      }
    }

    return {
      quotes: parsedResponse.quotes,
      _meta: { carrier: CARRIER_ID, requestId: parsedResponse.requestId },
    };
  }
}
