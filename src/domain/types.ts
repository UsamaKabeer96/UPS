export interface Address {
  name?: string;
  addressLine1: string;
  addressLine2?: string;
  addressLine3?: string;
  city: string;
  stateOrProvinceCode?: string;
  postalCode: string;
  countryCode: string;
  residential?: boolean;
}

export interface Package {
  lengthInches: number;
  widthInches: number;
  heightInches: number;
  weightLbs: number;
}

export interface RateRequest {
  origin: Address;
  destination: Address;
  package: Package;
  serviceCode?: string;
}

export interface RateQuote {
  carrier: string;
  serviceCode: string;
  serviceName: string;
  amount: number;
  currency: string;
  transitDays?: number;
}

export interface RateResponse {
  quotes: RateQuote[];
  _meta?: { carrier: string; requestId?: string };
}
