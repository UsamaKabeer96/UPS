import { z } from "zod";

const countryCode = z.string().length(2, "Country code must be 2 characters");

export const addressSchema = z.object({
  name: z.string().max(35).optional(),
  addressLine1: z.string().min(1).max(35),
  addressLine2: z.string().max(35).optional(),
  addressLine3: z.string().max(35).optional(),
  city: z.string().min(1).max(30),
  stateOrProvinceCode: z.string().max(5).optional(),
  postalCode: z.string().min(1).max(15),
  countryCode,
  residential: z.boolean().optional(),
});

export const packageSchema = z.object({
  lengthInches: z.number().positive().max(108),
  widthInches: z.number().positive().max(108),
  heightInches: z.number().positive().max(108),
  weightLbs: z.number().positive().max(150),
});

export const rateRequestSchema = z.object({
  origin: addressSchema,
  destination: addressSchema,
  package: packageSchema,
  serviceCode: z.string().max(10).optional(),
});

export type AddressInput = z.infer<typeof addressSchema>;
export type PackageInput = z.infer<typeof packageSchema>;
export type RateRequestInput = z.infer<typeof rateRequestSchema>;
