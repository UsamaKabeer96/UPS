import type { RateRequest, RateResponse } from "../domain/types.js";

export interface RateProvider {
  readonly carrierId: string;
  getRates(request: RateRequest): Promise<RateResponse>;
}

export interface RateProviderRegistry {
  get(carrierId: string): RateProvider | undefined;
  register(carrierId: string, provider: RateProvider): void;
}
