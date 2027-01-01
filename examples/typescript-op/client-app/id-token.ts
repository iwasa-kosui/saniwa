import { createPublicKey } from "node:crypto";
import type { KeyObject } from "node:crypto";
import { err, Int, none, ok, seconds, some, sub } from "../../../generated/typescript/runtime.ts";
import type { Option, Result } from "../../../generated/typescript/runtime.ts";
import { AccountId, AcrValue, ClientId, IdTokenClaims, Nonce, ServerUri } from "../../../generated/typescript/session.ts";
import { membersOf } from "../host/json.ts";
import type { JsonMembers } from "../host/json.ts";
import { algorithm, readSignedJwt } from "../host/jwt.ts";
import type { JwtFailure } from "../host/jwt.ts";
import type { LoginAttempt } from "./state.ts";

export type IdTokenFailure = JwtFailure | "TokenIssuerMismatch" | "AudienceMismatch" | "Expired" | "NonceMismatch" | "AuthenticationTooOld";

export type Expected = {
  readonly issuer: ServerUri;
  readonly client: ClientId;
  readonly attempt: LoginAttempt;
  readonly now: Int;
};

const publicKeyOf = (jwk: object): Option<KeyObject> => {
  const members = membersOf(jwk);
  if (members.get("kty") !== "RSA" || members.get("use") !== "sig" || members.get("alg") !== algorithm) return none();
  try {
    return some(createPublicKey({ key: { ...jwk }, format: "jwk" }));
  } catch {
    return none();
  }
};

const keyIn = (jwks: JsonMembers, kid: unknown): Option<KeyObject> => {
  const keys: unknown = jwks.get("keys");
  if (typeof kid !== "string" || !Array.isArray(keys)) return none();
  const found: unknown = keys.find((candidate: unknown) => membersOf(candidate).get("kid") === kid);
  return typeof found === "object" && found !== null ? publicKeyOf(found) : none();
};

const claimsOf = (members: JsonMembers): Option<IdTokenClaims> => {
  const audiences: unknown = members.get("aud");
  const issuer = ServerUri.parse(members.get("iss"));
  const subject = AccountId.parse(members.get("sub"));
  const audience = ClientId.parse(Array.isArray(audiences) && audiences.length === 1 ? audiences[0] : audiences);
  const expiresAt = Int.parse(members.get("exp"));
  const issuedAt = Int.parse(members.get("iat"));
  const authTime = Int.parse(members.get("auth_time"));
  const nonce = Nonce.parse(members.get("nonce"));
  const acr = AcrValue.parse(members.get("acr"));
  if (issuer.kind === "Err" || subject.kind === "Err" || audience.kind === "Err") return none();
  if (expiresAt.kind === "Err" || issuedAt.kind === "Err" || authTime.kind === "Err") return none();
  if (nonce.kind === "Err" && members.has("nonce")) return none();
  if (acr.kind === "Err" && members.has("acr")) return none();
  return some(IdTokenClaims.of({
    issuer: issuer.value,
    subject: subject.value,
    audience: audience.value,
    expiresAt: expiresAt.value,
    issuedAt: issuedAt.value,
    authTime: authTime.value,
    nonce: nonce.kind === "Ok" ? some(nonce.value) : none(),
    acr: acr.kind === "Ok" ? some(acr.value) : none(),
  }));
};

export const verifyIdToken = (text: string, jwks: JsonMembers, { issuer, client, attempt, now }: Expected): Result<IdTokenClaims, IdTokenFailure> => {
  const signed = readSignedJwt(text, (kid) => keyIn(jwks, kid));
  if (signed.kind === "Err") return signed;
  const claims = claimsOf(signed.value);
  if (claims.kind === "None") return err("Malformed");
  const { nonce, maxAge, startedAt } = attempt;
  if (claims.value.issuer !== issuer) return err("TokenIssuerMismatch");
  if (claims.value.audience !== client) return err("AudienceMismatch");
  if (claims.value.expiresAt <= now) return err("Expired");
  if (claims.value.nonce.kind === "None" || claims.value.nonce.value !== nonce) return err("NonceMismatch");
  if (maxAge.kind === "Some" && claims.value.authTime < sub(startedAt, seconds(maxAge.value))) return err("AuthenticationTooOld");
  return ok(claims.value);
};
