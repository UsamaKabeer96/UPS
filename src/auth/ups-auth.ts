import type { IHttpClient } from "../http/client.js";
import {
  authFailure,
  authTokenExpired,
  CarrierIntegrationError,
  malformedResponse,
  networkError,
  timeoutError,
} from "../errors.js";
import type { UpsConfig } from "../config.js";

const CARRIER = "UPS";

export interface UpsTokenResponse {
  access_token?: string;
  expires_in?: number;
  token_type?: string;
  refresh_token?: string;
  errors?: Array<{ code?: string; message?: string }>;
}

export interface CachedToken {
  accessToken: string;
  expiresAtMs: number;
}

export class UpsAuthProvider {
  private cached: CachedToken | null = null;
  private readonly expiryBufferMs = 60_000;

  constructor(
    private readonly config: UpsConfig,
    private readonly http: IHttpClient,
    private readonly timeoutMs: number = 30_000
  ) {}

  async getToken(): Promise<string> {
    const now = Date.now();
    if (this.cached && this.cached.expiresAtMs > now + this.expiryBufferMs) {
      return this.cached.accessToken;
    }

    const token = await this.fetchNewToken();
    this.cached = token;
    return token.accessToken;
  }

  invalidate(): void {
    this.cached = null;
  }

  private async fetchNewToken(): Promise<CachedToken> {
    const body = new URLSearchParams({ grant_type: "client_credentials" }).toString();
    const authHeader = Buffer.from(
      `${this.config.clientId}:${this.config.clientSecret}`
    ).toString("base64");

    const request = {
      method: "POST" as const,
      url: this.config.oauthTokenUrl,
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${authHeader}`,
        "x-merchant-id": this.config.clientId,
      },
      body,
      timeoutMs: this.timeoutMs,
    };

    let response: { status: number; body: unknown };
    try {
      const res = await this.http.request<UpsTokenResponse>(request);
      response = { status: res.status, body: res.body };
    } catch (err) {
      if (err instanceof CarrierIntegrationError) throw err;
      if (err instanceof Error) {
        if (err.name === "AbortError") throw timeoutError(CARRIER);
        throw networkError(err.message, CARRIER);
      }
      throw networkError(String(err), CARRIER);
    }

    if (response.status === 401) {
      throw authFailure("Invalid UPS client credentials", CARRIER);
    }
    if (response.status === 429) {
      throw authTokenExpired(CARRIER);
    }
    if (response.status >= 400) {
      const body = response.body as UpsTokenResponse;
      const msg = body?.errors?.[0]?.message ?? `HTTP ${response.status}`;
      throw authFailure(msg, CARRIER);
    }

    const data = response.body as UpsTokenResponse;
    const accessToken = data?.access_token;
    const expiresIn = typeof data?.expires_in === "number" ? data.expires_in : 3600;

    if (!accessToken || typeof accessToken !== "string") {
      throw malformedResponse("UPS token response missing access_token", CARRIER);
    }

    const expiresAtMs = Date.now() + expiresIn * 1000;
    return { accessToken, expiresAtMs };
  }
}
