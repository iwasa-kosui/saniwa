import { join } from "node:path";
import { systemClock } from "./host/clock.ts";
import { systemRandom } from "./host/random.ts";
import { systemRepeat } from "./host/timer.ts";
import { createCertificate } from "./server/certificate.ts";
import type { CertificateFailure } from "./server/certificate.ts";
import type { ListenFailure } from "./server/listen.ts";
import { describeError } from "./server/report.ts";
import { readPorts } from "./server/settings.ts";
import type { SettingsFailure } from "./server/settings.ts";
import { startServers } from "./server/start.ts";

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

const listenFailureText = ({ kind, address, port }: ListenFailure): string => {
  const endpoint = `${address === "::1" ? "[::1]" : address}:${port}`;
  return kind === "AddressInUse" ? `${endpoint} は別のプロセスが使用しています。` : `${endpoint} で待ち受けできません。`;
};

const start = async (): Promise<void> => {
  const ports = readPorts(process.argv.slice(2), process.env);
  if (ports.kind === "Err") return fail(settingsFailureTexts[ports.value]);
  const certificate = await createCertificate(join(import.meta.dirname, ".local"));
  if (certificate.kind === "Err") return fail(certificateFailureTexts[certificate.value]);
  const started = await startServers({
    ports: ports.value, certificate: certificate.value, clock: systemClock, random: systemRandom, repeat: systemRepeat, reportError,
  });
  if (started.kind === "Err") {
    return fail([...started.value.map(listenFailureText), "--op-port と --client-port で別のポートを指定してください。"].join("\n"));
  }
  const { issuer, application, user, close } = started.value;

  const stop = (): void => {
    close().catch(reportError);
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);

  console.log(`saniwa の参考実装を起動しました。本番環境では使用しないでください。

クライアント      ${application}
OpenID Provider   ${issuer}
ユーザー名        ${user.username}
パスワード        ${user.password.reveal()}

Ctrl+C で終了します。`);
};

start().catch((error: unknown) => {
  reportError(error);
  process.exit(1);
});
