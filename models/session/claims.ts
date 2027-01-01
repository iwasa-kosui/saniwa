import {
  applies, arm, byDecision, constant, constraint, fn1, fn3, ifElse, int, letIn, mapLit, mapOf, matchOption, none, optionOf, setLit, setOf, some,
} from "../../src/dsl/core.ts";
import type { ConstraintSpec, FnSpec, OptD, P, T, X } from "../../src/dsl/core.ts";
import * as dec from "./decisions.ts";
import * as rq from "./requirements.ts";
import { AccountClaims, AddressMember, AddressText, ClaimName, ClaimValue, IdTokenClaims, PostalAddress, scopeMembers } from "./types.ts";

const param = <A>(name: string, t: T<A>): P<A> => [name, t];
const spec = (name: string, summary: string): FnSpec => ({ name, summary });

type Attributes = ReturnType<typeof AccountClaims.make>;
type ClaimValueX = ReturnType<typeof ClaimValue.of>;
const noClaimValue = () => none(ClaimValue);
type OptionalClaimValueX = ReturnType<typeof noClaimValue>;

const omitMissing: ConstraintSpec = {
  id: "session/user-info/omit-missing-claim",
  title: "値の無いクレームは、応答から省く",
  basis: [applies(rq.coreUserInfoOmit), byDecision(dec.userInfoByHost)],
};

const within = <I>(read: (attributes: Attributes) => X<OptD<I>>, valueOf: (held: X<I>) => OptionalClaimValueX) =>
  (attributes: Attributes): OptionalClaimValueX =>
    matchOption(read(attributes), { Some: arm("held", valueOf), None: noClaimValue }, omitMissing);
const attribute = <I>(read: (attributes: Attributes) => X<OptD<I>>, wrap: (held: X<I>) => ClaimValueX) =>
  within(read, (held) => some(wrap(held)));

const claim = <const N extends string>(
  name: N,
  scope: Exclude<(typeof scopeMembers)[number], "Openid">,
  value: (attributes: Attributes) => OptionalClaimValueX,
) => ({ name, scope, value });

const addressMembers = [
  ["formatted", "formatted"],
  ["street_address", "streetAddress"],
  ["locality", "locality"],
  ["region", "region"],
  ["postal_code", "postalCode"],
  ["country", "country"],
] as const;

export const addressMemberNames = addressMembers.map(([name]) => name);

// 呼び出しを入れ子にすると Go と Rust の生成物が整形ツールの書式に合わないため、手順ごとに束縛する
const boundFold = <S, A>(prefix: "claims" | "members", items: readonly S[], acc: X<A>, step: (acc: X<A>, item: S) => X<A>, index = 1): X<A> => {
  const [item, ...rest] = items;
  return item === undefined ? acc : letIn(`${prefix}${index}`, step(acc, item), (next) => boundFold(prefix, rest, next, step, index + 1));
};

export const withAddressMember = fn3(
  spec("withAddressMember", "値がある住所のメンバーを加える"),
  param("members", mapOf(AddressMember, AddressText)),
  param("member", AddressMember),
  param("text", optionOf(AddressText)),
  mapOf(AddressMember, AddressText),
  (members, member, text) => matchOption(text, { Some: arm("held", (held) => members.put(member, held)), None: () => members }, omitMissing),
);

export const addressValueOf = fn1(
  spec("addressValueOf", "住所の属性から address のクレームの値を作る。値のあるメンバーが無ければ作らない"),
  param("postal", PostalAddress),
  optionOf(ClaimValue),
  (postal) => {
    const collected = boundFold(
      "members",
      addressMembers,
      mapLit(AddressMember, AddressText, []),
      (acc, [name, field]) => withAddressMember.call(acc, AddressMember.lit(name), postal.get(field)),
    );
    return letIn("members", collected, (members) =>
      ifElse(
        constraint(
          {
            id: "session/user-info/omit-empty-address",
            title: "住所のメンバーがすべて無ければ、address ごと省く",
            basis: [applies(rq.coreUserInfoOmit), byDecision(dec.userInfoByHost)],
          },
          members.keys().size().gt(int(0)),
        ),
        some(ClaimValue.of("Address", members)),
        none(ClaimValue),
      ));
  },
);

// 標準クレームの定義は、この表だけに書く
const standardClaims = [
  claim("name", "Profile", attribute((a) => a.get("name"), (v) => ClaimValue.of("Text", v))),
  claim("family_name", "Profile", attribute((a) => a.get("familyName"), (v) => ClaimValue.of("Text", v))),
  claim("given_name", "Profile", attribute((a) => a.get("givenName"), (v) => ClaimValue.of("Text", v))),
  claim("middle_name", "Profile", attribute((a) => a.get("middleName"), (v) => ClaimValue.of("Text", v))),
  claim("nickname", "Profile", attribute((a) => a.get("nickname"), (v) => ClaimValue.of("Text", v))),
  claim("preferred_username", "Profile", attribute((a) => a.get("preferredUsername"), (v) => ClaimValue.of("Text", v))),
  claim("profile", "Profile", attribute((a) => a.get("profile"), (v) => ClaimValue.of("Link", v))),
  claim("picture", "Profile", attribute((a) => a.get("picture"), (v) => ClaimValue.of("Link", v))),
  claim("website", "Profile", attribute((a) => a.get("website"), (v) => ClaimValue.of("Link", v))),
  claim("gender", "Profile", attribute((a) => a.get("gender"), (v) => ClaimValue.of("Text", v))),
  claim("birthdate", "Profile", attribute((a) => a.get("birthdate"), (v) => ClaimValue.of("Date", v))),
  claim("zoneinfo", "Profile", attribute((a) => a.get("zoneinfo"), (v) => ClaimValue.of("Zone", v))),
  claim("locale", "Profile", attribute((a) => a.get("locale"), (v) => ClaimValue.of("Language", v))),
  claim("updated_at", "Profile", attribute((a) => a.get("updatedAt"), (v) => ClaimValue.of("Timestamp", v))),
  claim("email", "Email", attribute((a) => a.get("email"), (v) => ClaimValue.of("Email", v.get("address")))),
  claim("email_verified", "Email", attribute((a) => a.get("email"), (v) => ClaimValue.of("Verified", v.get("verified")))),
  claim("address", "Address", within((a) => a.get("address"), (v) => addressValueOf.call(v))),
  claim("phone_number", "Phone", attribute((a) => a.get("phone"), (v) => ClaimValue.of("Phone", v.get("number")))),
  claim("phone_number_verified", "Phone", attribute((a) => a.get("phone"), (v) => ClaimValue.of("Verified", v.get("verified")))),
];

const namesIn = (scope: (typeof standardClaims)[number]["scope"]) => standardClaims.filter((c) => c.scope === scope).map((c) => c.name);

export const withClaim = fn3(
  spec("withClaim", "値があるクレームを加える"),
  param("claims", mapOf(ClaimName, ClaimValue)),
  param("claimName", ClaimName),
  param("value", optionOf(ClaimValue)),
  mapOf(ClaimName, ClaimValue),
  (claims, claimName, value) => matchOption(value, { Some: arm("held", (held) => claims.put(claimName, held)), None: () => claims }, omitMissing),
);

export const claimValues = fn1(
  spec("claimValues", "利用者の属性から、値があるクレームをすべて作る。返してよいかは判定しない"),
  param("attributes", AccountClaims),
  mapOf(ClaimName, ClaimValue),
  (attributes) =>
    boundFold("claims", standardClaims, mapLit(ClaimName, ClaimValue, []), (claims, c) => withClaim.call(claims, ClaimName.lit(c.name), c.value(attributes))),
);

export const claimFns = [withAddressMember, addressValueOf, withClaim, claimValues] as const;

export const idTokenClaimTable = {
  issuer: { name: "iss", presence: "always" },
  subject: { name: "sub", presence: "always" },
  audience: { name: "aud", presence: "always" },
  expiresAt: { name: "exp", presence: "always" },
  issuedAt: { name: "iat", presence: "always" },
  authTime: { name: "auth_time", presence: "always" },
  nonce: { name: "nonce", presence: "conditional" },
  acr: { name: "acr", presence: "configured" },
} as const satisfies Record<keyof Parameters<typeof IdTokenClaims.make>[0], unknown>;

export const claimNames = (...names: readonly string[]) => setLit(ClaimName, ...names.map((n) => ClaimName.lit(n)));
const claimsConst = (name: string, id: string, title: string, basis: Parameters<typeof applies>[0], names: readonly string[]) =>
  constant(name, setOf(ClaimName), claimNames(...names), { id, title, basis: [applies(basis)] });

export const profileClaims = claimsConst("profileClaims", "session/user-info/profile-claims", "profile の scope で返してよいクレームを、Core が定める14個とする", rq.coreScopeProfile, namesIn("Profile"));
export const emailClaims = claimsConst("emailClaims", "session/user-info/email-claims", "email の scope で返してよいクレームを、email と email_verified とする", rq.coreScopeEmail, namesIn("Email"));
export const addressClaims = claimsConst("addressClaims", "session/user-info/address-claims", "address の scope で返してよいクレームを、address とする", rq.coreScopeAddress, namesIn("Address"));
export const phoneClaims = claimsConst("phoneClaims", "session/user-info/phone-claims", "phone の scope で返してよいクレームを、phone_number と phone_number_verified とする", rq.coreScopePhone, namesIn("Phone"));

export const subjectClaims = constant("subjectClaims", setOf(ClaimName), claimNames("sub"), {
  id: "session/user-info/subject-claim",
  title: "scope によらず返すクレームを sub とし、ほかのクレームと合わせてメタデータで公開する",
  basis: [applies(rq.discoveryClaimsSupported), applies(rq.coreUserInfoSub), byDecision(dec.metadataByRule), byDecision(dec.claimsMatchResponses)],
});

export const idTokenClaimNames = constant("idTokenClaimNames", setOf(ClaimName), claimNames(...Object.values(idTokenClaimTable).filter((c) => c.presence !== "configured").map((c) => c.name)), {
  id: "session/user-info/id-token-claims",
  title: "ID Token に含めるクレームの名前を、メタデータで公開する",
  basis: [applies(rq.discoveryClaimsSupported), byDecision(dec.claimsMatchResponses)],
});

export const claimConsts = [profileClaims, emailClaims, addressClaims, phoneClaims, subjectClaims, idTokenClaimNames] as const;

export const everyClaimName = [...new Set(["sub", ...standardClaims.map((c) => c.name), ...Object.values(idTokenClaimTable).map((c) => c.name)])];
