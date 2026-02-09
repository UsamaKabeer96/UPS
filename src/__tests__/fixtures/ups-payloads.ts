export const upsTokenSuccess = {
  access_token: "test-token-abc123",
  token_type: "Bearer",
  expires_in: 3600,
};

export const upsRateSuccessShop = {
  RateResponse: {
    Response: {
      ResponseStatus: { Code: "1", Description: "Success" },
      TransactionReference: { CustomerContext: "req-123" },
    },
    RatedShipment: [
      {
        Service: { Code: "03", Name: "Ground", Description: "UPS Ground" },
        TotalCharge: { CurrencyCode: "USD", MonetaryValue: "12.45" },
      },
      {
        Service: { Code: "07", Name: "Express", Description: "UPS Worldwide Express" },
        TotalCharge: { CurrencyCode: "USD", MonetaryValue: "28.90" },
      },
    ],
  },
};

export const upsRateSuccessSingle = {
  RateResponse: {
    Response: {
      ResponseStatus: { Code: "1", Description: "Success" },
    },
    RatedShipment: {
      Service: { Code: "03", Name: "Ground", Description: "UPS Ground" },
      NegotiatedRateCharges: {
        TotalCharge: { CurrencyCode: "USD", MonetaryValue: "11.00" },
      },
      TotalCharge: { CurrencyCode: "USD", MonetaryValue: "12.45" },
    },
  },
};

export const upsError400 = {
  response: {
    errors: [
      { code: "120105", message: "Invalid postal code for the country" },
    ],
  },
};

export const upsError401 = {
  response: {
    errors: [{ code: "10400", message: "Invalid/Missing Authorization Header" }],
  },
};

export const upsError429 = {
  response: {
    errors: [{ code: "429", message: "Rate limit exceeded" }],
  },
};

export const upsError500 = {
  response: {
    errors: [{ code: "500", message: "Internal Server Error" }],
  },
};
