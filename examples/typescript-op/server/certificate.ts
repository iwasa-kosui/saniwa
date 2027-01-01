import { execFile } from "node:child_process";
import { generateKeyPair } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { err, ok } from "../../../generated/typescript/runtime.ts";
import type { Result } from "../../../generated/typescript/runtime.ts";

export type Certificate = { readonly key: string; readonly cert: string };
export type CertificateFailure = "OpensslNotFound" | "OpensslFailed";
export type CertificateHost = "localhost" | "host.docker.internal";

const configurationOf = (hosts: readonly CertificateHost[]): string => `[req]
prompt = no
distinguished_name = subject
x509_extensions = extensions
[subject]
CN = saniwa example
[extensions]
basicConstraints = critical, CA:FALSE
keyUsage = critical, digitalSignature
extendedKeyUsage = serverAuth
subjectAltName = ${hosts.map((host) => `DNS:${host}`).join(", ")}, IP:127.0.0.1
`;

const failureOf = (error: unknown): CertificateFailure =>
  error instanceof Error && "code" in error && error.code === "ENOENT" ? "OpensslNotFound" : "OpensslFailed";

const issueIn = async (directory: string, openssl: string, hosts: readonly CertificateHost[]): Promise<Result<Certificate, CertificateFailure>> => {
  const [keyPath, certPath, configPath] = [join(directory, "tls.key"), join(directory, "tls.crt"), join(directory, "openssl.cnf")];
  const { privateKey } = await promisify(generateKeyPair)("ec", { namedCurve: "P-256" });
  const key = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  await writeFile(keyPath, key, { mode: 0o600, flag: "wx" });
  await writeFile(configPath, configurationOf(hosts), { mode: 0o600, flag: "wx" });
  try {
    const issued = ["req", "-new", "-x509", "-sha256", "-days", "7", "-config", configPath, "-key", keyPath, "-out", certPath];
    await promisify(execFile)(openssl, issued, { timeout: 30_000 });
  } catch (error) {
    return err(failureOf(error));
  }
  return ok({ key, cert: await readFile(certPath, "utf8") });
};

export const createCertificate = async (
  parent: string, openssl = "openssl", hosts: readonly CertificateHost[] = ["localhost"],
): Promise<Result<Certificate, CertificateFailure>> => {
  await mkdir(parent, { recursive: true, mode: 0o700 });
  const directory = await mkdtemp(join(parent, "tls-"));
  try {
    return await issueIn(directory, openssl, hosts);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
};
