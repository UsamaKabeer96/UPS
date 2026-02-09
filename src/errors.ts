export type CarrierErrorCode =
  | "VALIDATION_ERROR"
  | "AUTH_FAILURE"
  | "AUTH_TOKEN_EXPIRED"
  | "NETWORK_ERROR"
  | "TIMEOUT"
  | "RATE_LIMIT"
  | "CARRIER_ERROR"
  | "CARRIER_4XX"
  | "CARRIER_5XX"
  | "MALFORMED_RESPONSE"
  | "UNKNOWN";

export interface CarrierErrorDetails {
  code: CarrierErrorCode;
  message: string;
  carrier?: string;
  statusCode?: number;
  carrierCode?: string;
  field?: string;
  retryable?: boolean;
}

export class CarrierIntegrationError extends Error {
  readonly details: CarrierErrorDetails;

  constructor(details: CarrierErrorDetails) {
    super(details.message);
    this.name = "CarrierIntegrationError";
    this.details = details;
    Object.setPrototypeOf(this, CarrierIntegrationError.prototype);
  }

  get code(): CarrierErrorCode {
    return this.details.code;
  }

  get retryable(): boolean {
    return this.details.retryable ?? false;
  }

  toJSON(): CarrierErrorDetails {
    return this.details;
  }
}

export function validationError(message: string, field?: string): CarrierIntegrationError {
  return new CarrierIntegrationError({
    code: "VALIDATION_ERROR",
    message,
    field,
    retryable: false,
  });
}

export function authFailure(message: string, carrier?: string): CarrierIntegrationError {
  return new CarrierIntegrationError({
    code: "AUTH_FAILURE",
    message,
    carrier,
    retryable: true,
  });
}

export function authTokenExpired(carrier?: string): CarrierIntegrationError {
  return new CarrierIntegrationError({
    code: "AUTH_TOKEN_EXPIRED",
    message: "Carrier auth token expired; refresh required",
    carrier,
    retryable: true,
  });
}

export function networkError(message: string, carrier?: string): CarrierIntegrationError {
  return new CarrierIntegrationError({
    code: "NETWORK_ERROR",
    message,
    carrier,
    retryable: true,
  });
}

export function timeoutError(carrier?: string): CarrierIntegrationError {
  return new CarrierIntegrationError({
    code: "TIMEOUT",
    message: "Request to carrier timed out",
    carrier,
    retryable: true,
  });
}

export function rateLimitError(carrier?: string, statusCode?: number): CarrierIntegrationError {
  return new CarrierIntegrationError({
    code: "RATE_LIMIT",
    message: "Carrier rate limit exceeded",
    carrier,
    statusCode: statusCode ?? 429,
    retryable: true,
  });
}

export function carrier4xx(
  message: string,
  statusCode: number,
  carrier?: string,
  carrierCode?: string
): CarrierIntegrationError {
  return new CarrierIntegrationError({
    code: "CARRIER_4XX",
    message,
    carrier,
    statusCode,
    carrierCode,
    retryable: statusCode === 429,
  });
}

export function carrier5xx(
  message: string,
  statusCode: number,
  carrier?: string,
  carrierCode?: string
): CarrierIntegrationError {
  return new CarrierIntegrationError({
    code: "CARRIER_5XX",
    message,
    carrier,
    statusCode,
    carrierCode,
    retryable: true,
  });
}

export function malformedResponse(message: string, carrier?: string): CarrierIntegrationError {
  return new CarrierIntegrationError({
    code: "MALFORMED_RESPONSE",
    message,
    carrier,
    retryable: false,
  });
}

export function unknownError(message: string, carrier?: string): CarrierIntegrationError {
  return new CarrierIntegrationError({
    code: "UNKNOWN",
    message,
    carrier,
    retryable: true,
  });
}
