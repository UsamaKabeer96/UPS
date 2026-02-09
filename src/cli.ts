#!/usr/bin/env node

import { createService } from "./bootstrap.js";
import type { RateRequest } from "./domain/types.js";

const sampleRequest: RateRequest = {
  origin: {
    addressLine1: "123 Origin St",
    city: "Atlanta",
    stateOrProvinceCode: "GA",
    postalCode: "30301",
    countryCode: "US",
  },
  destination: {
    addressLine1: "456 Dest Ave",
    city: "New York",
    stateOrProvinceCode: "NY",
    postalCode: "10001",
    countryCode: "US",
  },
  package: {
    lengthInches: 10,
    widthInches: 8,
    heightInches: 6,
    weightLbs: 2,
  },
};

async function main(): Promise<void> {
  try {
    const service = createService();
    const result = await service.getRates("ups", sampleRequest);
    console.log(JSON.stringify({ quotes: result.quotes, _meta: result._meta }, null, 2));
  } catch (err) {
    if (err && typeof err === "object" && "details" in err) {
      console.error(JSON.stringify((err as { details: unknown }).details, null, 2));
    } else {
      console.error(err);
    }
    process.exit(1);
  }
}

main();
