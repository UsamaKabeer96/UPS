function env(key: string): string | undefined {
  return process.env[key];
}

function envNumber(key: string, defaultValue: number): number {
  const v = process.env[key];
  if (v === undefined || v === "") return defaultValue;
  const n = Number(v);
  return Number.isFinite(n) ? n : defaultValue;
}

export interface UpsConfig {
  clientId: string;
  clientSecret: string;
  baseUrl: string;
  oauthTokenUrl: string;
}

const UPS_BASE_DEFAULT = "https://wwwcie.ups.com";
const UPS_OAUTH_PATH = "/security/v1/oauth/token";

export function hasUpsCredentials(): boolean {
  const id = env("UPS_CLIENT_ID");
  const secret = env("UPS_CLIENT_SECRET");
  return Boolean(id && secret);
}

export function getUpsConfig(): UpsConfig {
  const baseUrl = (env("UPS_BASE_URL") ?? UPS_BASE_DEFAULT).replace(/\/$/, "");
  const clientId = env("UPS_CLIENT_ID");
  const clientSecret = env("UPS_CLIENT_SECRET");

  if (!clientId || !clientSecret) {
    throw new Error(
      "UPS_CLIENT_ID and UPS_CLIENT_SECRET must be set in environment for UPS carrier. " +
        "Use createServiceWithMockUps() or set MOCK_UPS=true to run without credentials."
    );
  }

  const oauthTokenUrl =
    env("UPS_OAUTH_TOKEN_URL") ?? `${baseUrl}${UPS_OAUTH_PATH}`;

  return {
    clientId,
    clientSecret,
    baseUrl,
    oauthTokenUrl,
  };
}

export function getHttpTimeoutMs(): number {
  return envNumber("HTTP_TIMEOUT_MS", 30_000);
}

export function getTransactionSource(): string {
  return env("TRANSACTION_SOURCE") ?? "cybership";
}
