package saniwa.json;

/** JSON として読めないか、期待した種類の値ではない。値は秘密を含みうるので、理由に出さない。 */
public final class JsonException extends IllegalArgumentException {
  private static final long serialVersionUID = 1L;

  public JsonException(String reason) {
    super(reason);
  }
}
