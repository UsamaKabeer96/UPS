import type { RateProvider, RateProviderRegistry } from "./types.js";

export class DefaultRateProviderRegistry implements RateProviderRegistry {
  private providers = new Map<string, RateProvider>();

  get(carrierId: string): RateProvider | undefined {
    return this.providers.get(carrierId.toLowerCase());
  }

  register(carrierId: string, provider: RateProvider): void {
    this.providers.set(carrierId.toLowerCase(), provider);
  }
}
