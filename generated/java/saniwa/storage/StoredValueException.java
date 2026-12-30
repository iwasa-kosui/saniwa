package saniwa.storage;

/** 保存した値が、宣言した型の値として正しくない。保存した値は、認可コードなどを含みうるので、理由に出さない。 */
public final class StoredValueException extends RuntimeException {
  private static final long serialVersionUID = 1L;

  public StoredValueException(String reason) {
    super("保存した値を読めません: " + reason);
  }

  public StoredValueException(String reason, Throwable cause) {
    super("保存した値を読めません: " + reason, cause);
  }
}
