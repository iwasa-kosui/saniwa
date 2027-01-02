// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

/** RegistrationRule の規則ごとの定義 */
public final class RegistrationRuleDefinitions {
  private RegistrationRuleDefinitions() {}

  public static RuleDefinition of(RegistrationRule rule) {
    return switch (rule) {
      case REDIRECT_URIS_PRESENT -> new RuleDefinition(
        "session/registration/redirect-uris-present",
        "redirect_uri を1つ以上登録する",
        "redirectUris",
        RuleDefinition.Severity.VIOLATION
      );
      case NATIVE_PUBLIC_CLIENT -> new RuleDefinition(
        "session/registration/native-public-client",
        "ネイティブクライアントは、認証情報を登録しない",
        "authentication",
        RuleDefinition.Severity.VIOLATION
      );
      case URI_INTERPRETABLE -> new RuleDefinition(
        "session/registration/uri-interpretable",
        "redirect_uri は、絶対 URI として解釈でき、スキームとホストが小文字で、http と https ではホストを持つ",
        "redirectUris",
        RuleDefinition.Severity.VIOLATION
      );
      case NO_FRAGMENT -> new RuleDefinition(
        "session/registration/no-fragment",
        "redirect_uri はフラグメントを含まない",
        "redirectUris",
        RuleDefinition.Severity.VIOLATION
      );
      case NO_USERINFO -> new RuleDefinition(
        "session/registration/no-userinfo",
        "redirect_uri は userinfo を含まない",
        "redirectUris",
        RuleDefinition.Severity.VIOLATION
      );
      case WEB_NO_HTTP -> new RuleDefinition(
        "session/registration/web-no-http",
        "web クライアントは http の redirect_uri を登録しない",
        "redirectUris",
        RuleDefinition.Severity.VIOLATION
      );
      case WEB_NO_CUSTOM_SCHEME -> new RuleDefinition(
        "session/registration/web-no-custom-scheme",
        "web クライアントは独自スキームの redirect_uri を登録しない",
        "redirectUris",
        RuleDefinition.Severity.VIOLATION
      );
      case NATIVE_HTTP_LOOPBACK_ONLY -> new RuleDefinition(
        "session/registration/native-http-loopback-only",
        "ネイティブクライアントの http の redirect_uri は、ループバックのホストに限る",
        "redirectUris",
        RuleDefinition.Severity.VIOLATION
      );
      case NATIVE_SCHEME_HAS_PERIOD -> new RuleDefinition(
        "session/registration/native-scheme-has-period",
        "ネイティブクライアントの独自スキームは、ピリオドを含む",
        "redirectUris",
        RuleDefinition.Severity.VIOLATION
      );
      case NATIVE_LOCALHOST_WARNED -> new RuleDefinition(
        "session/registration/native-localhost-warned",
        "ネイティブクライアントの redirect_uri は、localhost か、末尾の要素が localhost の名前をホストにしない。推奨されないが許す",
        "redirectUris",
        RuleDefinition.Severity.WARNING
      );
      case SCOPES_INCLUDE_OPENID -> new RuleDefinition(
        "session/registration/scopes-openid",
        "登録する scope は openid を含む",
        "scopes",
        RuleDefinition.Severity.VIOLATION
      );
    };
  }
}
