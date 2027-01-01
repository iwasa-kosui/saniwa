import { int, some } from "../../../generated/typescript/runtime.ts";
import {
  AccountEmail, AccountPhone, AddressText, Birthdate, DisplayText, EmailAddress, LanguageTag, PhoneNumber, PostalAddress, TimeZoneName, WebUri,
} from "../../../generated/typescript/session.ts";
import type { AccountAttributes } from "../host/accounts.ts";

export const conformanceAttributes: AccountAttributes = {
  name: some(DisplayText.from("Conformance Example User")),
  givenName: some(DisplayText.from("Conformance")),
  familyName: some(DisplayText.from("User")),
  middleName: some(DisplayText.from("Example")),
  nickname: some(DisplayText.from("Connie")),
  preferredUsername: some(DisplayText.from("conformance")),
  profile: some(WebUri.from("https://op-user.example.com/profile")),
  picture: some(WebUri.from("https://op-user.example.com/picture.png")),
  website: some(WebUri.from("https://op-user.example.com/")),
  gender: some(DisplayText.from("other")),
  birthdate: some(Birthdate.from("1990-01-01")),
  zoneinfo: some(TimeZoneName.from("Asia/Tokyo")),
  locale: some(LanguageTag.from("en-US")),
  updatedAt: some(int(1_767_225_600)),
  email: some(AccountEmail.of({ address: EmailAddress.from("conformance@example.com"), verified: true })),
  phone: some(AccountPhone.of({ number: PhoneNumber.from("+12025550100"), verified: true })),
  address: some(PostalAddress.of({
    formatted: some(AddressText.from("100 Example Street, Example City, Example State 00000, US")),
    streetAddress: some(AddressText.from("100 Example Street")),
    locality: some(AddressText.from("Example City")),
    region: some(AddressText.from("Example State")),
    postalCode: some(AddressText.from("00000")),
    country: some(AddressText.from("US")),
  })),
};
