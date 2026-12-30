// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import saniwa.runtime.NonNull;

/** 規則が施行する制約と、違反の重さ */
public record RuleDefinition(String constraint, String title, String field, Severity severity) {
  public enum Severity {
    VIOLATION,
    WARNING
  }

  public RuleDefinition {
    NonNull.all(constraint, title, field, severity);
  }
}
