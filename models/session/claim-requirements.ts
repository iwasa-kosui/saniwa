import { defineRequirement } from "../../src/dsl/core.ts";
import { oidcCore } from "./documents.ts";

export const coreClaimEmailSyntax = defineRequirement({
  id: "oidc-core/claims/email-syntax",
  title: "email の値は RFC 5322 の addr-spec の構文に従う",
  document: oidcCore,
  section: "5.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#StandardClaims",
  keyword: "MUST",
  quote: "Its value MUST conform to the RFC 5322 [RFC5322] addr-spec syntax.",
  quoteVerified: true,
  subject: "OP",
  condition: "email のクレームを返すとき",
});

export const coreClaimVerifiedPhoneFormat = defineRequirement({
  id: "oidc-core/claims/verified-phone-format",
  title: "確認済みの電話番号は E.164 の形式で表し、内線は RFC 3966 の形式で表す",
  document: oidcCore,
  section: "5.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#StandardClaims",
  keyword: "MUST",
  quote: "When true, the phone_number Claim MUST be in E.164 format and any extensions MUST be represented in RFC 3966 format.",
  quoteVerified: true,
  subject: "OP",
  condition: "phone_number_verified が true のとき",
});

export const coreClaimPictureImage = defineRequirement({
  id: "oidc-core/claims/picture-image",
  title: "picture の URL は画像ファイルを指す",
  document: oidcCore,
  section: "5.1",
  url: "https://openid.net/specs/openid-connect-core-1_0.html#StandardClaims",
  keyword: "MUST",
  quote: "This URL MUST refer to an image file (for example, a PNG, JPEG, or GIF image file), rather than to a Web page containing an image.",
  quoteVerified: true,
  subject: "OP",
  condition: "picture のクレームを返すとき",
});

export const claimRequirements = [
  coreClaimEmailSyntax,
  coreClaimVerifiedPhoneFormat,
  coreClaimPictureImage,
] as const;
