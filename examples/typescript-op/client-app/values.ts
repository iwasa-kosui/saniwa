import { idType, secretType } from "../../../generated/typescript/runtime.ts";
import type { Brand, Secret } from "../../../generated/typescript/runtime.ts";
import { base64url, digestOf } from "../../../generated/typescript/std.ts";
import { ClientState, CodeVerifier, Nonce } from "../../../generated/typescript/session.ts";
import type { Random } from "../host/random.ts";

const secretText = { charset: "base64url", minLength: 43, maxLength: 43 } as const;

export type AttemptSecret = Brand<Secret, "AttemptSecret">;
export const AttemptSecret = secretType<AttemptSecret>("AttemptSecret", secretText);

export type LoginSecret = Brand<Secret, "LoginSecret">;
export const LoginSecret = secretType<LoginSecret>("LoginSecret", secretText);

export type AttemptId = Brand<string, "AttemptId">;
const attemptId = idType<AttemptId>("AttemptId");
export const AttemptId = { of: (secret: AttemptSecret): AttemptId => attemptId.from(digestOf(secret.reveal())) };

export type LoginId = Brand<string, "LoginId">;
const loginId = idType<LoginId>("LoginId");
export const LoginId = { of: (secret: LoginSecret): LoginId => loginId.from(digestOf(secret.reveal())) };

export const createClientIssuance = (random: Random) => {
  const text = (): string => base64url(random(32));
  return {
    attemptSecret: () => AttemptSecret.from(text()),
    loginSecret: () => LoginSecret.from(text()),
    state: () => ClientState.from(text()),
    nonce: () => Nonce.from(text()),
    verifier: () => CodeVerifier.from(text()),
  };
};
