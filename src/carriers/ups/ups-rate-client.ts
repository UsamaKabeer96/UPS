import type { IHttpClient } from "../../http/client.js";
import type { UpsAuthProvider } from "../../auth/ups-auth.js";
import type { UpsConfig } from "../../config.js";
import type { RateRequest } from "../../domain/types.js";
import { buildUpsRateRequest } from "./ups-rate-mapper.js";
import {
  authTokenExpired,
  carrier4xx,
  carrier5xx,
  networkError,
  rateLimitError,
  timeoutError,
  unknownError,
} from "../../errors.js";
import type { UpsErrorResponse } from "./ups-api-types.js";

const CARRIER = "UPS";
const RATING_VERSION = "v2409";

export interface UpsRateClientOptions {
  config: UpsConfig;
  auth: UpsAuthProvider;
  http: IHttpClient;
  transactionSource: string;
  timeoutMs: number;
}

export class UpsRateClient {
  constructor(private readonly options: UpsRateClientOptions) {}

  async rate(request: RateRequest): Promise<unknown> {
    const result = await this.executeRateRequest(request);
    if (result.status === 401) {
      this.options.auth.invalidate();
      const retry = await this.executeRateRequest(request);
      if (retry.status === 401) {
        throw authTokenExpired(CARRIER);
      }
      return this.checkAndReturn(retry);
    }
    return this.checkAndReturn(result);
  }

  private async executeRateRequest(request: RateRequest): Promise<{ status: number; body: unknown }> {
    const token = await this.options.auth.getToken();
    const body = buildUpsRateRequest(request);
    const url = `${this.options.config.baseUrl}/api/rating/${RATING_VERSION}/${
      request.serviceCode ? "Rate" : "Shop"
    }`;
    return this.executeRequest(url, body, token);
  }

  private checkAndReturn(res: { status: number; body: unknown }): unknown {
    if (res.status >= 500) {
      const msg = this.getErrorMessage(res.body) ?? `UPS server error ${res.status}`;
      throw carrier5xx(msg, res.status, CARRIER, this.getErrorCode(res.body));
    }
    if (res.status === 429) {
      throw rateLimitError(CARRIER, res.status);
    }
    if (res.status >= 400) {
      const msg = this.getErrorMessage(res.body) ?? `UPS client error ${res.status}`;
      throw carrier4xx(msg, res.status, CARRIER, this.getErrorCode(res.body));
    }
    return res.body;
  }

  private async executeRequest(
    url: string,
    body: unknown,
    token: string
  ): Promise<{ status: number; body: unknown }> {
    try {
      const response = await this.options.http.request<unknown>({
        method: "POST",
        url,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          transId: this.generateTransId(),
          transactionSrc: this.options.transactionSource,
        },
        body: JSON.stringify(body),
        timeoutMs: this.options.timeoutMs,
      });
      return { status: response.status, body: response.body };
    } catch (err) {
      if (err instanceof Error) {
        if (err.name === "AbortError") throw timeoutError(CARRIER);
        throw networkError(err.message, CARRIER);
      }
      throw unknownError(String(err), CARRIER);
    }
  }

  private getErrorMessage(body: unknown): string | undefined {
    const err = body as UpsErrorResponse;
    return err?.response?.errors?.[0]?.message;
  }

  private getErrorCode(body: unknown): string | undefined {
    const err = body as UpsErrorResponse;
    return err?.response?.errors?.[0]?.code;
  }

  private generateTransId(): string {
    return `cyb-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`.slice(0, 32);
  }
}
