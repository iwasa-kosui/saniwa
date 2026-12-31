import { join } from "node:path";
import { createDemo } from "./demo.ts";
import { systemClock } from "./host/clock.ts";
import { systemRandom } from "./host/random.ts";
import { createCertificate } from "./server/certificate.ts";
import type { CertificateFailure } from "./server/certificate.ts";
import { createHttpsSend } from "./server/https-send.ts";
import { listen } from "./server/listen.ts";
import type { Listening } from "./server/listen.ts";
import { describeError } from "./server/report.ts";
import { clientOrigin, providerOrigin, readPorts } from "./server/settings.ts";
import type { SettingsFailure } from "./server/settings.ts";

const settingsFailureTexts: Readonly<Record<SettingsFailure, string>> = {
  UnknownArgument: "引数を解釈できません。--op-port と --client-port だけを指定できます。",
  InvalidPort: "ポートには 1 から 65535 までの整数を指定してください。",
  SamePort: "OpenID Provider とクライアントには異なるポートを指定してください。",
};

const certificateFailureTexts: Readonly<Record<CertificateFailure, string>> = {
  OpensslNotFound: "openssl が見つからないため、TLS の証明書を作成できません。openssl をインストールして PATH に追加してください。",
  OpensslFailed: "openssl の実行に失敗したため、TLS の証明書を作成できません。",
};

const reportError = (error: unknown): void => console.error(describeError(error));

const fail = (message: string): void => {
  console.error(message);
  process.exitCode = 1;
};

const listenOn = async (certificate: Parameters<typeof listen>[0], ports: readonly number[]): Promise<readonly Listening[] | undefined> => {
  const attempts = await Promise.allSettled(ports.map((port) => listen(certificate, port)));
  const listening = attempts.flatMap((attempt) => (attempt.status === "fulfilled" ? [attempt.value] : []));
  if (listening.length === ports.length) return listening;
  await Promise.all(listening.map(({ close }) => close()));
  const unavailable = ports.filter((_, index) => attempts[index]?.status === "rejected");
  fail(`ポート ${unavailable.join("、")} で待ち受けできません。--op-port と --client-port で別のポートを指定してください。`);
  return undefined;
};

const start = async (): Promise<void> => {
  const ports = readPorts(process.argv.slice(2), process.env);
  if (ports.kind === "Err") return fail(settingsFailureTexts[ports.value]);
  const certificate = await createCertificate(join(import.meta.dirname, ".local"));
  if (certificate.kind === "Err") return fail(certificateFailureTexts[certificate.value]);
  const listening = await listenOn(certificate.value, [ports.value.provider, ports.value.client]);
  const [provider, client] = listening ?? [];
  if (provider === undefined || client === undefined) return;

  const issuer = providerOrigin(provider.port);
  const application = clientOrigin(client.port);
  const demo = await createDemo({
    issuer,
    clientOrigin: application,
    clock: systemClock,
    random: systemRandom,
    reportError,
    connect: () => createHttpsSend(certificate.value.cert),
  });
  provider.serve(issuer, demo.provider, reportError);
  client.serve(application, demo.client, reportError);

  const stop = (): void => {
    Promise.all([provider.close(), client.close()]).catch(reportError);
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);

  console.log(`saniwa の参考実装を起動しました。本番環境では使用しないでください。

クライアント      ${application}
OpenID Provider   ${issuer}
ユーザー名        ${demo.user.username}
パスワード        ${demo.user.password.reveal()}

Ctrl+C で終了します。`);
};

start().catch((error: unknown) => {
  reportError(error);
  process.exit(1);
});
