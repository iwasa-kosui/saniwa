import { verify } from "node:crypto";
import type { KeyObject } from "node:crypto";
import { err, ok } from "../../../generated/typescript/runtime.ts";
import type { Option, Result } from "../../../generated/typescript/runtime.ts";
import { MetadataValue } from "../../../generated/typescript/session.ts";
import { parseMembers } from "./json.ts";
import type { JsonMembers } from "./json.ts";

export type JwtFailure = "Malformed" | "UnsupportedAlgorithm" | "UnknownKey" | "InvalidSignature";

export const algorithm = MetadataValue.from("RS256");
export const digestAlgorithm = "RSA-SHA256";

const decode = (part: string): JsonMembers => parseMembers(Buffer.from(part, "base64url").toString("utf8"));

export const readSignedJwt = (text: string, keyOf: (kid: unknown) => Option<KeyObject>): Result<JsonMembers, JwtFailure> => {
  const [encodedHeader, payload, signature, ...rest] = text.split(".");
  if (encodedHeader === undefined || payload === undefined || signature === undefined || rest.length > 0) return err("Malformed");
  const header = decode(encodedHeader);
  if (header.get("alg") !== algorithm || header.has("crit")) return err("UnsupportedAlgorithm");
  const key = keyOf(header.get("kid"));
  if (key.kind === "None") return err("UnknownKey");
  const content = Buffer.from(`${encodedHeader}.${payload}`, "utf8");
  return verify(digestAlgorithm, content, key.value, Buffer.from(signature, "base64url")) ? ok(decode(payload)) : err("InvalidSignature");
};
