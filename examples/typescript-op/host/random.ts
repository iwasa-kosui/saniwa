import { randomBytes } from "node:crypto";
import { base64url } from "../../../generated/typescript/std.ts";
import { AccessToken, AccountId, AuthorizationCode, BrowserSecret, RequestId, RequestSecret } from "../../../generated/typescript/session.ts";
import { AttemptId } from "../domain/login-throttle.ts";
import { PasswordDigest, PasswordHash, Salt } from "./accounts.ts";

export type Random = (size: number) => Uint8Array;

export const systemRandom: Random = (size) => new Uint8Array(randomBytes(size));

const identifierBytes = 16;
const secretBytes = 32;

export const createIssuance = (random: Random) => ({
  requestId: () => RequestId.from(base64url(random(identifierBytes))),
  accountId: () => AccountId.from(base64url(random(identifierBytes))),
  attemptId: () => AttemptId.from(base64url(random(identifierBytes))),
  requestSecret: () => RequestSecret.from(base64url(random(secretBytes))),
  browserSecret: () => BrowserSecret.from(base64url(random(secretBytes))),
  authorizationCode: () => AuthorizationCode.from(base64url(random(secretBytes))),
  accessToken: () => AccessToken.from(base64url(random(secretBytes))),
  salt: () => Salt.from(random(16)),
  unmatchedPassword: () => PasswordHash.of(Salt.from(random(16)), PasswordDigest.from(random(32))),
});

export type Issuance = ReturnType<typeof createIssuance>;
