import { randomUUID } from "node:crypto";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { ClientCredentials, Credentials } from "./provider.ts";
import { conformanceIssuer } from "./settings.ts";

const clientDocumentOf = ({ id, secret }: ClientCredentials) => ({ client_id: id, client_secret: secret.reveal() });

const documentOf = ({ user, clients }: Credentials) => ({
  issuer: conformanceIssuer,
  clients: { basic: clientDocumentOf(clients.basic), basic2: clientDocumentOf(clients.basic2), post: clientDocumentOf(clients.post) },
  user: { username: user.username, password: user.password.reveal() },
});

export const writeCredentials = async (path: string, credentials: Credentials): Promise<void> => {
  const directory = dirname(path);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const temporary = join(directory, `${randomUUID()}.tmp`);
  try {
    await writeFile(temporary, JSON.stringify(documentOf(credentials)), { mode: 0o600, flag: "wx" });
    await rename(temporary, path);
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }
};

export const removeCredentials = (path: string): Promise<void> => rm(path, { force: true });
