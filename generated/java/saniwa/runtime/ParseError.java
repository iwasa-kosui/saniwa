package saniwa.runtime;

import java.util.Objects;

/** 値が型の制約に反する理由。 */
public record ParseError(String type, String reason) {
  public ParseError {
    Objects.requireNonNull(type, "type");
    Objects.requireNonNull(reason, "reason");
  }
}
