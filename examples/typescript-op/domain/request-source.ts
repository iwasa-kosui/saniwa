import { isIPv4, isIPv6 } from "node:net";
import { err, ok } from "../../../generated/typescript/runtime.ts";
import type { Brand, Result } from "../../../generated/typescript/runtime.ts";

export type RequestSource = Brand<string, "RequestSource">;

const groupsIn = (part = "") => (part === "" ? [] : part.split(":").map((group) => Number.parseInt(group, 16)));

const ipv4Prefixes = [[0, 0, 0, 0, 0, 0xffff], [0x64, 0xff9b, 0, 0, 0, 0]];

const sourceOfIpv6 = (address = "") => {
  const [head, tail] = new URL(`http://[${address.split("%")[0]}]`).hostname.slice(1, -1).split("::");
  const [left, right] = [groupsIn(head), groupsIn(tail)];
  const groups = [...left, ...Array.from({ length: 8 - left.length - right.length }, () => 0), ...right];
  const carriesIpv4 = ipv4Prefixes.some((prefix) => prefix.every((group, index) => groups[index] === group));
  return carriesIpv4
    ? groups.slice(6).flatMap((group) => [group >> 8, group & 0xff]).join(".")
    : `${groups.slice(0, 4).map((group) => group.toString(16)).join(":")}::/64`;
};

export const RequestSource = {
  parse: (input: unknown): Result<RequestSource, "NotAnAddress"> => {
    if (typeof input !== "string") return err("NotAnAddress");
    if (isIPv4(input)) return ok(input as RequestSource);
    return isIPv6(input) ? ok(sourceOfIpv6(input) as RequestSource) : err("NotAnAddress");
  },
  from: (input: unknown): RequestSource => {
    const source = RequestSource.parse(input);
    if (source.kind === "Err") throw new TypeError(`RequestSource: ${source.value}`);
    return source.value;
  },
};
