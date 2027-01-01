import { parseArgs } from "node:util";
import { err, ok } from "../../../generated/typescript/runtime.ts";
import type { Brand, Result } from "../../../generated/typescript/runtime.ts";
import { ServerUri } from "../../../generated/typescript/session.ts";

export type Port = Brand<number, "Port">;
const isPort = (value: number): value is Port => Number.isInteger(value) && value >= 1 && value <= 65535;
export const Port = {
  parse: (input: unknown): Result<Port, "InvalidPort"> => {
    const value = typeof input === "string" && /^[0-9]{1,5}$/u.test(input) ? Number(input) : Number.NaN;
    return isPort(value) ? ok(value) : err("InvalidPort");
  },
};

export type Ports = { readonly provider: Port; readonly client: Port };
export type SettingsFailure = "UnknownArgument" | "InvalidPort" | "SamePort";

export type LoopbackAddress = "127.0.0.1" | "::1";
export const providerAddresses: readonly LoopbackAddress[] = ["127.0.0.1", "::1"];
export const clientAddresses: readonly LoopbackAddress[] = ["127.0.0.1"];
export const providerOrigin = (port: number): ServerUri => ServerUri.from(new URL(`https://localhost:${port}`).origin);
export const clientOrigin = (port: number): ServerUri => ServerUri.from(new URL(`https://127.0.0.1:${port}`).origin);

const readArguments = (args: readonly string[]) => {
  try {
    return parseArgs({ args: [...args], options: { "op-port": { type: "string" }, "client-port": { type: "string" } } }).values;
  } catch {
    return undefined;
  }
};

export const readPorts = (args: readonly string[], environment: Readonly<Record<string, string | undefined>>): Result<Ports, SettingsFailure> => {
  const given = readArguments(args);
  if (given === undefined) return err("UnknownArgument");
  const provider = Port.parse(given["op-port"] ?? environment["SANIWA_OP_PORT"] ?? "8443");
  const client = Port.parse(given["client-port"] ?? environment["SANIWA_CLIENT_PORT"] ?? "8444");
  if (provider.kind === "Err") return provider;
  if (client.kind === "Err") return client;
  return provider.value === client.value ? err("SamePort") : ok({ provider: provider.value, client: client.value });
};
