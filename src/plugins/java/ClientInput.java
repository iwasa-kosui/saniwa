package saniwa.openid;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import saniwa.runtime.Option;
import saniwa.runtime.Result;
import saniwa.session.ClientCredentials;
import saniwa.session.ClientId;
import saniwa.session.ClientSecret;

/** トークンリクエストが示すクライアントと、その認証の値。 */
record ClientInput(Option<ClientId> client, ClientCredentials credentials) {
  private static final ClientInput UNKNOWN = new ClientInput(Option.none(), new ClientCredentials.NoCredentials());
  private static final Pattern BASIC = Pattern.compile("basic ++([A-Za-z0-9+/]++)={0,2}", Pattern.CASE_INSENSITIVE);

  /** 2つの方法での認証と、食い違う client_id を、形式の誤りとして form に記録する。 */
  static ClientInput of(Option<String> authorization, Form form) {
    Option<ClientId> client = form.read("client_id", ClientId::parse);
    Option<String> secret = form.raw("client_secret");
    return switch (authorization) {
      case Option.None() -> switch (secret) {
        case Option.Some(var given) -> switch (ClientSecret.parse(given)) {
          case Result.Ok(var value) -> new ClientInput(client, new ClientCredentials.PostCredentials(value));
          // 形式に合わない client_secret は、誤った client_secret と同じに扱う
          case Result.Err(var ignored) -> UNKNOWN;
        };
        case Option.None() -> new ClientInput(client, new ClientCredentials.NoCredentials());
      };
      case Option.Some(var header) -> {
        ClientInput basic = basic(header);
        boolean conflicting = client instanceof Option.Some && basic.client() instanceof Option.Some && !client.equals(basic.client());
        if (secret instanceof Option.Some || conflicting) form.reject();
        yield basic;
      }
    };
  }

  // RFC 6749 Section 2.3.1: client_id と client_secret を form の符号化で符号化してから、Basic の値にする
  private static ClientInput basic(String header) {
    Matcher matcher = BASIC.matcher(header);
    if (!matcher.matches()) return UNKNOWN;
    String decoded = new String(base64(matcher.group(1)), StandardCharsets.ISO_8859_1);
    int colon = decoded.indexOf(':');
    if (colon < 0) return UNKNOWN;
    if (Form.decode(decoded.substring(0, colon)) instanceof Option.Some(var id)
        && Form.decode(decoded.substring(colon + 1)) instanceof Option.Some(var secret)
        && ClientId.parse(id) instanceof Result.Ok(var client)
        && ClientSecret.parse(secret) instanceof Result.Ok(var password)) {
      return new ClientInput(Option.some(client), new ClientCredentials.BasicCredentials(password));
    }
    return UNKNOWN;
  }

  // 埋め草の数の誤りと、余った1文字を無視する
  private static byte[] base64(String text) {
    return Base64.getDecoder().decode(text.length() % 4 == 1 ? text.substring(0, text.length() - 1) : text);
  }
}
