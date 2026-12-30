import { applies, byDecision, constant, setLit, setOf } from "../../src/dsl/core.ts";
import * as dec from "./decisions.ts";
import * as rq from "./requirements.ts";
import { ClaimName } from "./types.ts";

export const claimNames = (...names: readonly string[]) => setLit(ClaimName, ...names.map((n) => ClaimName.lit(n)));
const claimsConst = (name: string, id: string, title: string, basis: Parameters<typeof applies>[0], names: readonly string[]) =>
  constant(name, setOf(ClaimName), claimNames(...names), { id, title, basis: [applies(basis)] });

export const profileClaims = claimsConst("profileClaims", "session/user-info/profile-claims", "profile の scope で返してよいクレームを、Core が定める14個とする", rq.coreScopeProfile, [
  "name", "family_name", "given_name", "middle_name", "nickname", "preferred_username", "profile", "picture", "website", "gender", "birthdate", "zoneinfo", "locale", "updated_at",
]);
export const emailClaims = claimsConst("emailClaims", "session/user-info/email-claims", "email の scope で返してよいクレームを、email と email_verified とする", rq.coreScopeEmail, ["email", "email_verified"]);
export const addressClaims = claimsConst("addressClaims", "session/user-info/address-claims", "address の scope で返してよいクレームを、address とする", rq.coreScopeAddress, ["address"]);
export const phoneClaims = claimsConst("phoneClaims", "session/user-info/phone-claims", "phone の scope で返してよいクレームを、phone_number と phone_number_verified とする", rq.coreScopePhone, [
  "phone_number", "phone_number_verified",
]);

export const subjectClaims = constant("subjectClaims", setOf(ClaimName), claimNames("sub"), {
  id: "session/user-info/subject-claim",
  title: "scope によらず返すクレームを sub とし、ほかのクレームと合わせてメタデータで公開する",
  basis: [applies(rq.discoveryClaimsSupported), applies(rq.coreUserInfoSub), byDecision(dec.metadataByRule)],
});

export const claimConsts = [profileClaims, emailClaims, addressClaims, phoneClaims, subjectClaims] as const;
