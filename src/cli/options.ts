// 実装の生成で、言語によらず共通の設定
export const implementationOptions = {
  // 配備ごとに値を渡す定数
  configurable: ["registeredClients", "codeLifetime", "accessTokenLifetime", "issuer", "idTokenLifetime", "authenticationContext", "endpoints", "requestLifetime", "requestCookieLimit", "clientIdMetadataDocuments", "documentClientScopes"],
  // 時刻は呼び出し側が状態の clock に入れて渡す
  environment: ["tick"],
} as const;
