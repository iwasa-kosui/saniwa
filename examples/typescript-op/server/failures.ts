import type { CertificateFailure } from "./certificate.ts";
import type { ListenFailure } from "./listen.ts";

export const certificateFailureTexts: Readonly<Record<CertificateFailure, string>> = {
  OpensslNotFound: "openssl が見つからないため、TLS の証明書を作成できません。openssl をインストールして PATH に追加してください。",
  OpensslFailed: "openssl の実行に失敗したため、TLS の証明書を作成できません。",
};

export const listenFailureText = ({ kind, address, port }: ListenFailure): string => {
  const endpoint = `${address === "::1" ? "[::1]" : address}:${port}`;
  return kind === "AddressInUse" ? `${endpoint} は別のプロセスが使用しています。` : `${endpoint} で待ち受けできません。`;
};
