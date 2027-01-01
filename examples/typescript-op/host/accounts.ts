import { bytesType, err, none, ok, secretType, some, stringType, ValueMap, ValueSet } from "../../../generated/typescript/runtime.ts";
import type { Brand, Option, Result, Secret } from "../../../generated/typescript/runtime.ts";
import { AccountClaims, DisplayText } from "../../../generated/typescript/session.ts";
import type { AccountId } from "../../../generated/typescript/session.ts";
import { lookup } from "../option.ts";

export type Username = Brand<string, "Username">;
const usernameText = stringType<Username>("Username", { charset: "ascii", minLength: 1, maxLength: 64 });
const trimmed = (input: unknown): unknown => (typeof input === "string" ? input.trim() : input);
export const Username = {
  parse: (input: unknown) => usernameText.parse(trimmed(input)),
  from: (input: unknown) => usernameText.from(trimmed(input)),
};

export type Password = Brand<Secret, "Password">;
export const Password = secretType<Password>("Password", { charset: "ascii", minLength: 8, maxLength: 128 });

export type Salt = Brand<Uint8Array, "Salt">;
export const Salt = bytesType<Salt>("Salt", { length: 16 });

export type PasswordDigest = Brand<Uint8Array, "PasswordDigest">;
export const PasswordDigest = bytesType<PasswordDigest>("PasswordDigest", { length: 32 });

const passwordHash: unique symbol = Symbol("PasswordHash");
export type PasswordHash = { readonly [passwordHash]: true; readonly salt: Salt; readonly digest: PasswordDigest };
export const PasswordHash = {
  of: (salt: Salt, digest: PasswordDigest): PasswordHash => ({ [passwordHash]: true, salt, digest }),
};

export type AccountAttributes = Omit<Parameters<typeof AccountClaims.of>[0], "account">;

const usernameAttributes = (username: Username): AccountAttributes => ({
  name: none(),
  givenName: none(),
  familyName: none(),
  middleName: none(),
  nickname: none(),
  preferredUsername: some(DisplayText.from(username)),
  profile: none(),
  picture: none(),
  website: none(),
  gender: none(),
  birthdate: none(),
  zoneinfo: none(),
  locale: none(),
  updatedAt: none(),
  email: none(),
  phone: none(),
  address: none(),
});

const account: unique symbol = Symbol("Account");
export type Account = {
  readonly [account]: true;
  readonly id: AccountId;
  readonly username: Username;
  readonly password: PasswordHash;
  readonly claims: AccountClaims;
};
export const Account = {
  of: (id: AccountId, username: Username, password: PasswordHash, attributes?: AccountAttributes): Account => ({
    [account]: true,
    id,
    username,
    password,
    claims: AccountClaims.of({ ...(attributes ?? usernameAttributes(username)), account: id }),
  }),
};

export type SubjectIdentifier = Brand<string, "SubjectIdentifier">;
const subjectIdentifier = stringType<SubjectIdentifier>("SubjectIdentifier", { charset: "ascii", minLength: 1, maxLength: 255 });

export type AccountRegistrationFailure = "IdentifierNotAllowed" | "UsernameTaken" | "IdentifierTaken";

const directory: unique symbol = Symbol("AccountDirectory");
export type AccountDirectory = { readonly [directory]: true; readonly accounts: ValueMap<Username, Account> };
export const AccountDirectory = {
  empty: (): AccountDirectory => ({ [directory]: true, accounts: ValueMap.of() }),
  register: (current: AccountDirectory, added: Account): Result<AccountDirectory, AccountRegistrationFailure> => {
    if (subjectIdentifier.parse(added.id).kind === "Err") return err("IdentifierNotAllowed");
    if (current.accounts.has(added.username)) return err("UsernameTaken");
    if (AccountDirectory.ids(current).has(added.id)) return err("IdentifierTaken");
    return ok({ ...current, accounts: current.accounts.put(added.username, added) });
  },
  ids: (current: AccountDirectory): ValueSet<AccountId> => ValueSet.from([...current.accounts].map(([, { id }]) => id)),
  find: (current: AccountDirectory, username: Username): Option<Account> => lookup(current.accounts, username),
  findById: (current: AccountDirectory, id: AccountId): Option<Account> => {
    const found = [...current.accounts].find(([, registered]) => registered.id === id);
    return found === undefined ? none() : some(found[1]);
  },
};
