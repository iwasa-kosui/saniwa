package saniwa.openid;

import java.util.Objects;
import saniwa.http.HttpResponse;
import saniwa.session.Refusal;

/** 画面での操作の結果。Responded でなければ、状態は変わらない。 */
public sealed interface Acted {
  /** 次の画面か、クライアントへのリダイレクト。 */
  record Responded(HttpResponse response) implements Acted {
    public Responded {
      Objects.requireNonNull(response, "response");
    }
  }

  record Refused(Refusal reason) implements Acted {
    public Refused {
      Objects.requireNonNull(reason, "reason");
    }
  }

  /** その認可リクエストが無い。 */
  record UnknownRequest() implements Acted {}
}
