export interface UpsAddress {
  Name?: string;
  AddressLine?: string[];
  City: string;
  StateProvinceCode?: string;
  PostalCode: string;
  CountryCode: string;
  ResidentialAddressIndicator?: string;
}

export interface UpsDimensions {
  UnitOfMeasurement: { Code: string; Description?: string };
  Length: string;
  Width: string;
  Height: string;
}

export interface UpsPackageWeight {
  UnitOfMeasurement: { Code: string; Description?: string };
  Weight: string;
}

export interface UpsPackage {
  PackagingType: { Code: string; Description?: string };
  Dimensions: UpsDimensions;
  PackageWeight: UpsPackageWeight;
}

export interface UpsShipment {
  Shipper: { Name?: string; ShipperNumber?: string; Address: UpsAddress };
  ShipTo: { Name?: string; Address: UpsAddress };
  ShipFrom: { Name?: string; Address: UpsAddress };
  PaymentDetails: {
    ShipmentCharge: Array<{
      Type: string;
      BillShipper?: { AccountNumber: string };
    }>;
  };
  Service?: { Code: string; Description?: string };
  NumOfPieces?: string;
  Package: UpsPackage | UpsPackage[];
}

export interface UpsRateRequestWrapper {
  RateRequest: {
    Request?: {
      TransactionReference?: { CustomerContext?: string };
      RequestOption?: string;
    };
    Shipment: UpsShipment;
  };
}

export interface UpsMonetaryValue {
  CurrencyCode: string;
  MonetaryValue: string;
}

export interface UpsRatedShipment {
  Service?: { Code: string; Name?: string; Description?: string };
  RatedShipmentAlert?: unknown;
  BillingWeight?: unknown;
  TransportationCharges?: UpsMonetaryValue;
  ServiceOptionsCharges?: UpsMonetaryValue;
  TotalCharge?: UpsMonetaryValue;
  NegotiatedRateCharges?: { ItemizedCharges?: unknown; TotalCharge?: UpsMonetaryValue };
  RatedPackage?: unknown;
}

export interface UpsRateResponseWrapper {
  RateResponse?: {
    Response?: {
      ResponseStatus?: { Code?: string; Description?: string };
      TransactionReference?: { CustomerContext?: string };
    };
    RatedShipment?: UpsRatedShipment | UpsRatedShipment[];
  };
}

export interface UpsErrorDetail {
  code?: string;
  message?: string;
}

export interface UpsErrorResponse {
  response?: {
    errors?: UpsErrorDetail[];
  };
}
