import type { Address, RateRequest } from "../../domain/types.js";
import type {
  UpsAddress,
  UpsRateRequestWrapper,
  UpsRateResponseWrapper,
  UpsRatedShipment,
  UpsShipment,
} from "./ups-api-types.js";
import type { RateQuote } from "../../domain/types.js";

function toUpsAddress(addr: Address): UpsAddress {
  const lines: string[] = [
    addr.addressLine1,
    addr.addressLine2,
    addr.addressLine3,
  ].filter((l): l is string => Boolean(l));
  const out: UpsAddress = {
    City: addr.city,
    PostalCode: addr.postalCode,
    CountryCode: addr.countryCode,
  };
  if (lines.length > 0) out.AddressLine = lines;
  if (addr.name) out.Name = addr.name.slice(0, 35);
  if (addr.stateOrProvinceCode) out.StateProvinceCode = addr.stateOrProvinceCode;
  if (addr.residential) out.ResidentialAddressIndicator = "Y";
  return out;
}

function formatDim(n: number): string {
  return String(Math.round(n * 10) / 10);
}

export function buildUpsRateRequest(req: RateRequest): UpsRateRequestWrapper {
  const pkg = req.package;
  const shipment: UpsShipment = {
    Shipper: {
      Name: req.origin.name ?? "Shipper",
      Address: toUpsAddress(req.origin),
    },
    ShipTo: {
      Name: req.destination.name ?? "Ship To",
      Address: toUpsAddress(req.destination),
    },
    ShipFrom: {
      Name: req.origin.name ?? "Ship From",
      Address: toUpsAddress(req.origin),
    },
    PaymentDetails: {
      ShipmentCharge: [{ Type: "01", BillShipper: { AccountNumber: "" } }],
    },
    NumOfPieces: "1",
    Package: {
      PackagingType: { Code: "02", Description: "Package" },
      Dimensions: {
        UnitOfMeasurement: { Code: "IN", Description: "Inches" },
        Length: formatDim(pkg.lengthInches),
        Width: formatDim(pkg.widthInches),
        Height: formatDim(pkg.heightInches),
      },
      PackageWeight: {
        UnitOfMeasurement: { Code: "LBS", Description: "Pounds" },
        Weight: formatDim(pkg.weightLbs),
      },
    },
  };

  if (req.serviceCode) {
    shipment.Service = { Code: req.serviceCode, Description: "" };
  }

  return {
    RateRequest: {
      Request: {
        RequestOption: req.serviceCode ? "Rate" : "Shop",
      },
      Shipment: shipment,
    },
  };
}

function parseMonetaryValue(
  total: { CurrencyCode?: string; MonetaryValue?: string } | undefined
): { amount: number; currency: string } {
  const currency = total?.CurrencyCode ?? "USD";
  const raw = total?.MonetaryValue;
  const amount = typeof raw === "string" ? parseFloat(raw) : Number(raw);
  return { amount: Number.isFinite(amount) ? amount : 0, currency };
}

function ratedShipmentToQuote(rated: UpsRatedShipment, carrierId: string): RateQuote {
  const serviceCode = rated.Service?.Code ?? "";
  const serviceName = rated.Service?.Name ?? rated.Service?.Description ?? serviceCode;
  const total = rated.NegotiatedRateCharges?.TotalCharge ?? rated.TotalCharge;
  const { amount, currency } = parseMonetaryValue(total);
  return {
    carrier: carrierId,
    serviceCode,
    serviceName,
    amount,
    currency,
  };
}

export function parseUpsRateResponse(
  body: unknown,
  carrierId: string
): { quotes: RateQuote[]; requestId?: string } {
  const data = body as UpsRateResponseWrapper;
  const rated = data?.RateResponse?.RatedShipment;
  if (!rated) {
    return { quotes: [] };
  }

  const list = Array.isArray(rated) ? rated : [rated];
  const quotes = list.map((r) => ratedShipmentToQuote(r, carrierId));
  const requestId = data.RateResponse?.Response?.TransactionReference?.CustomerContext;
  return { quotes, requestId };
}
