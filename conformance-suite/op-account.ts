import { readFile } from "node:fs/promises";
import { err, ok, Secret } from "../generated/typescript/runtime.ts";
import type { Result } from "../generated/typescript/runtime.ts";

export type Client = { readonly clientId: string; readonly clientSecret: Secret };
export type OpAccount = {
  readonly issuer: string;
  readonly clients: { readonly basic: Client; readonly basic2: Client; readonly post: Client };
  readonly user: { readonly username: string; readonly password: Secret };
};
export type AccountFailure = { readonly message: string };

const invalid = (field: string): Result<never, AccountFailure> => err({ message: `OP の JSON の ${field} が不正です。` });

const objectOf = (input: unknown): Readonly<Record<string, unknown>> =>
  typeof input === "object" && input !== null && !Array.isArray(input) ? (input as Readonly<Record<string, unknown>>) : {};

const text = (input: unknown, field: string): Result<string, AccountFailure> =>
  typeof input === "string" && input !== "" ? ok(input) : invalid(field);

const isIssuer = (input: string): boolean => {
  if (!URL.canParse(input) || input.endsWith("/") || /[?#]/u.test(input)) return false;
  const { protocol, username, password } = new URL(input);
  return (protocol === "https:" || protocol === "http:") && username === "" && password === "";
};

const client = (input: unknown, field: string): Result<Client, AccountFailure> => {
  const given = objectOf(input);
  const id = text(given["client_id"], `${field}.client_id`);
  if (id.kind === "Err") return id;
  const secret = text(given["client_secret"], `${field}.client_secret`);
  if (secret.kind === "Err") return secret;
  return ok({ clientId: id.value, clientSecret: new Secret(secret.value) });
};

export const parseOpAccount = (input: unknown): Result<OpAccount, AccountFailure> => {
  const root = objectOf(input);
  const issuer = text(root["issuer"], "issuer");
  if (issuer.kind === "Err") return issuer;
  if (!isIssuer(issuer.value)) return invalid("issuer");
  const clients = objectOf(root["clients"]);
  const basic = client(clients["basic"], "clients.basic");
  if (basic.kind === "Err") return basic;
  const basic2 = client(clients["basic2"], "clients.basic2");
  if (basic2.kind === "Err") return basic2;
  const post = client(clients["post"], "clients.post");
  if (post.kind === "Err") return post;
  const user = objectOf(root["user"]);
  const username = text(user["username"], "user.username");
  if (username.kind === "Err") return username;
  const password = text(user["password"], "user.password");
  if (password.kind === "Err") return password;
  return ok({
    issuer: issuer.value,
    clients: { basic: basic.value, basic2: basic2.value, post: post.value },
    user: { username: username.value, password: new Secret(password.value) },
  });
};

export const parseOpAccountJson = (json: string): Result<OpAccount, AccountFailure> => {
  let input: unknown;
  try {
    input = JSON.parse(json);
  } catch {
    // 構文エラーの文には入力の一部が含まれるため、引き継がない
    return err({ message: "OP の JSON を解析できません。" });
  }
  return parseOpAccount(input);
};

export const readOpAccount = async (path: string): Promise<Result<OpAccount, AccountFailure>> => {
  let json: string;
  try {
    json = await readFile(path, "utf8");
  } catch {
    return err({ message: "OP の JSON のファイルを読めません。" });
  }
  return parseOpAccountJson(json);
};
