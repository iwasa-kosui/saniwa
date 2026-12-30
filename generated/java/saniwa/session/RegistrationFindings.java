// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.ValueSet;

public record RegistrationFindings(
  ValueSet<RegistrationRule> violations,
  ValueSet<RegistrationRule> warnings,
  ValueSet<RegistrationRule> unevaluated
) {
  public RegistrationFindings {
    Objects.requireNonNull(violations, "violations");
    Objects.requireNonNull(warnings, "warnings");
    Objects.requireNonNull(unevaluated, "unevaluated");
  }

  public RegistrationFindings withViolations(ValueSet<RegistrationRule> violations) {
    return new RegistrationFindings(violations, warnings, unevaluated);
  }

  public RegistrationFindings withWarnings(ValueSet<RegistrationRule> warnings) {
    return new RegistrationFindings(violations, warnings, unevaluated);
  }

  public RegistrationFindings withUnevaluated(ValueSet<RegistrationRule> unevaluated) {
    return new RegistrationFindings(violations, warnings, unevaluated);
  }
}
