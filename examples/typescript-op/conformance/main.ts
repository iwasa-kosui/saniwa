import { join } from "node:path";
import { systemClock } from "../host/clock.ts";
import { systemRandom } from "../host/random.ts";
import { systemRepeat } from "../host/timer.ts";
import { createCertificate } from "../server/certificate.ts";
import { certificateFailureTexts, listenFailureText } from "../server/failures.ts";
import { describeError } from "../server/report.ts";
import { providerAddresses } from "../server/settings.ts";
import { openSites } from "../server/sites.ts";
import { removeCredentials, writeCredentials } from "./credentials-file.ts";
import { createConformanceProvider } from "./provider.ts";
import { conformanceIssuer, conformancePort } from "./settings.ts";

const localDirectory = join(import.meta.dirname, "../.local");
const credentialsPath = join(localDirectory, "conformance", "basic-op.json");

const reportError = (error: unknown): void => console.error(describeError(error));

const fail = (message: string): void => {
  console.error(message);
  process.exitCode = 1;
};

const start = async (): Promise<void> => {
  if (process.argv.length > 2) return fail("引数は指定できません。");
  const certificate = await createCertificate(localDirectory, "openssl", ["localhost", "host.docker.internal"]);
  if (certificate.kind === "Err") return fail(certificateFailureTexts[certificate.value]);
  const { handler, sweep, credentials } = await createConformanceProvider({ clock: systemClock, random: systemRandom, reportError });
  const opened = await openSites({
    sites: [{
      certificate: certificate.value, addresses: providerAddresses, port: conformancePort, originOf: () => conformanceIssuer, handler, reportError,
    }],
    sweep,
    repeat: systemRepeat,
    reportError,
  });
  if (opened.kind === "Err") return fail(opened.value.map(listenFailureText).join("\n"));
  const { close } = opened.value;

  const written = writeCredentials(credentialsPath, credentials);
  let stopping: Promise<void> | undefined;
  const stop = (): void => {
    stopping ??= written.catch(() => undefined).then(() => removeCredentials(credentialsPath)).catch(reportError).then(close).catch(reportError);
  };
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.on(signal, stop);

  try {
    await written;
  } catch (error) {
    await close();
    throw error;
  }
  if (stopping !== undefined) return;

  console.log(`saniwa の適合試験専用の OpenID Provider を起動しました。公開環境では使用しないでください。

OpenID Provider   ${conformanceIssuer}
認証情報          ${credentialsPath}

Ctrl+C で終了します。`);
};

start().catch((error: unknown) => {
  reportError(error);
  process.exit(1);
});
