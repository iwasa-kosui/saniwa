package saniwa.runtime;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.function.Function;
import java.util.function.Predicate;
import java.util.regex.Pattern;

/** 型の値が満たす制約。 */
public final class Constraint<T> {
  /** 制約の1つの条件と、反したときの理由。 */
  public record Rule<T>(Predicate<T> accepts, String reason) {
    public Rule {
      Objects.requireNonNull(accepts, "accepts");
      Objects.requireNonNull(reason, "reason");
    }
  }

  // 繰り返しを強欲 (possessive) にして、長い入力でも再帰せずに照合する
  private static final Pattern ABSOLUTE_URI =
      Pattern.compile("[A-Za-z][A-Za-z0-9+\\-.]*+:(?:[A-Za-z0-9\\-._~:/?#\\[\\]@!$&'()*+,;=]|%[0-9A-Fa-f]{2})*+");

  private final String type;
  private final List<Rule<T>> rules;

  private Constraint(String type, List<Rule<T>> rules) {
    this.type = type;
    this.rules = rules;
  }

  @SafeVarargs
  public static <T> Constraint<T> of(String type, Rule<T>... rules) {
    List<Rule<T>> all = new ArrayList<>();
    for (Rule<T> rule : rules) all.add(rule);
    return new Constraint<>(Objects.requireNonNull(type, "type"), List.copyOf(all));
  }

  /** 制約に反すれば例外を投げる。 */
  public T require(T value) {
    return switch (violation(value)) {
      case Option.Some(var reason) -> throw new IllegalArgumentException(type + ": " + reason);
      case Option.None() -> value;
    };
  }

  /** 制約に反すれば失敗を返す。 */
  public <R> Result<R, ParseError> parse(T value, Function<? super T, ? extends R> wrap) {
    return switch (violation(value)) {
      case Option.Some(var reason) -> Result.err(new ParseError(type, reason));
      case Option.None() -> Result.ok(wrap.apply(value));
    };
  }

  private Option<String> violation(T value) {
    if (value == null) return Option.some("null です");
    for (Rule<T> rule : rules) {
      if (!rule.accepts().test(value)) return Option.some(rule.reason());
    }
    return Option.none();
  }

  public static Rule<String> notEmpty() {
    return new Rule<>(text -> !text.isEmpty(), "空の文字列です");
  }

  public static Rule<String> wellFormed() {
    return new Rule<>(
        text -> text.codePoints().noneMatch(c -> c >= Character.MIN_SURROGATE && c <= Character.MAX_SURROGATE),
        "対になっていないサロゲートがあります");
  }

  public static Rule<String> charset(Charset charset) {
    return new Rule<>(charset::accepts, "文字集合 " + charset.label() + " に含まれない文字があります");
  }

  public static Rule<String> minLength(int limit) {
    return new Rule<>(text -> text.codePointCount(0, text.length()) >= limit, "長さが下限 " + limit + " 未満です");
  }

  public static Rule<String> maxLength(int limit) {
    return new Rule<>(text -> text.codePointCount(0, text.length()) <= limit, "長さが上限 " + limit + " を超えています");
  }

  public static Rule<String> notBlank() {
    return new Rule<>(text -> !text.codePoints().allMatch(Constraint::isBlank), "空か、空白だけの文字列です");
  }

  private static boolean isBlank(int c) {
    return c >= 0x09 && c <= 0x0d || c == 0x20 || c == 0x85 || c == 0xa0 || c == 0x1680 || c >= 0x2000 && c <= 0x200a
        || c == 0x2028 || c == 0x2029 || c == 0x202f || c == 0x205f || c == 0x3000;
  }

  public static Rule<String> absoluteUri() {
    return new Rule<>(text -> ABSOLUTE_URI.matcher(text).matches(), "スキームを持つ URI ではありません");
  }

  /** absoluteUri の後に使う。 */
  public static Rule<String> schemes(String... allowed) {
    List<String> schemes = List.of(allowed);
    return new Rule<>(
        text -> schemes.contains(text.substring(0, text.indexOf(':')).toLowerCase(Locale.ROOT)),
        "スキームが " + String.join("、", schemes) + " のどれでもありません");
  }

  public static Rule<Bytes> byteLength(int length) {
    return new Rule<>(bytes -> bytes.length() == length, "長さが " + length + " バイトではありません");
  }

  public static Rule<Long> safeInteger() {
    return new Rule<>(Ints::isSafe, "安全な整数ではありません");
  }

  public static Rule<Long> atLeast(long limit) {
    return new Rule<>(n -> n >= limit, "下限 " + limit + " 未満です");
  }

  public static Rule<Long> atMost(long limit) {
    return new Rule<>(n -> n <= limit, "上限 " + limit + " を超えています");
  }
}
