import type { CertificateFailure } from "../typescript-op/server/certificate.ts";
import type { ListenFailure } from "../typescript-op/server/listen.ts";
import { describeError } from "../typescript-op/server/report.ts";
import { startServers } from "./servers.ts";
import type { StartFailure } from "./servers.ts";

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

const startFailureText = (failure: StartFailure): string => {
  switch (failure.kind) {
    case "CertificateUnavailable":
      return certificateFailureTexts[failure.reason];
    case "ProviderRejected":
      return "利用者またはクライアントを登録できません。";
    case "ListenRefused":
      return failure.failures.map(listenFailureText).join("\n");
  }
};

const start = async (): Promise<void> => {
  const started = await startServers(reportError);
  if (started.kind === "Err") return fail(startFailureText(started.value));
  const { origins, user, close } = started.value;

  const stop = (): void => {
    close().catch(reportError);
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);

  console.log(`CORS の確認用の構成を起動しました。本番環境では使用しないでください。

登録済みクライアント  ${origins.registered}
未登録のオリジン      ${origins.unregistered}
OpenID Provider       ${origins.provider}
ユーザー名            ${user.username}
パスワード            ${user.password.reveal()}

Ctrl+C で終了します。`);
};

start().catch((error: unknown) => {
  reportError(error);
  process.exit(1);
});
