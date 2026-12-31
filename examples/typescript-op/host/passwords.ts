import { scrypt, timingSafeEqual } from "node:crypto";
import { none, some } from "../../../generated/typescript/runtime.ts";
import type { Option } from "../../../generated/typescript/runtime.ts";
import type { AccountId } from "../../../generated/typescript/session.ts";
import { mapOption, orElse } from "../option.ts";
import { PasswordDigest, PasswordHash } from "./accounts.ts";
import type { Account, Password, Salt } from "./accounts.ts";

const parameters = { N: 2 ** 14, r: 8, p: 5 };
const digestBytes = 32;

const derive = (password: Password, salt: Salt): Promise<PasswordDigest> =>
  new Promise((resolve, reject) => {
    scrypt(password.reveal(), salt, digestBytes, parameters, (error, key) => {
      if (error === null) resolve(PasswordDigest.from(new Uint8Array(key)));
      else reject(error);
    });
  });

export const hashPassword = async (password: Password, salt: Salt): Promise<PasswordHash> => PasswordHash.of(salt, await derive(password, salt));

export const authenticate = async (found: Option<Account>, password: Password, unmatched: PasswordHash): Promise<Option<AccountId>> => {
  const stored = orElse(mapOption(found, (account) => account.password), () => unmatched);
  const matches = timingSafeEqual(await derive(password, stored.salt), stored.digest);
  return matches && found.kind === "Some" ? some(found.value.id) : none();
};
