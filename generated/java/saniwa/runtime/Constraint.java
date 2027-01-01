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
    return new Rule<>(text -> !text.codePoints().allMatch(Constraint::isBlank), "空か、空白や表示されない文字だけの文字列です");
  }

  private static boolean isBlank(int c) {
    return c >= 0x09 && c <= 0x0d || c == 0x20 || c == 0x85 || c == 0xa0 || c == 0xad || c == 0x34f || c == 0x61c
        || c >= 0x115f && c <= 0x1160 || c == 0x1680 || c >= 0x17b4 && c <= 0x17b5 || c >= 0x180b && c <= 0x180f
        || c >= 0x2000 && c <= 0x200f || c >= 0x2028 && c <= 0x202f || c >= 0x205f && c <= 0x206f || c == 0x2800
        || c == 0x3000 || c == 0x3164 || c >= 0xfe00 && c <= 0xfe0f || c == 0xfeff || c == 0xffa0
        || c >= 0xfff0 && c <= 0xfff8 || c >= 0x13441 && c <= 0x13442 || c >= 0x1bca0 && c <= 0x1bca3
        || c >= 0x1d173 && c <= 0x1d17a || c >= 0xe0000 && c <= 0xe0fff;
  }

  public static Rule<String> birthdate() {
    return new Rule<>(Constraint::isBirthdate, "書式 birthdate に合いません");
  }

  public static Rule<String> e164() {
    return new Rule<>(Constraint::isE164, "書式 e164 に合いません");
  }

  private static long numberOf(String text) {
    long number = 0;
    for (int i = 0; i < text.length(); i += 1) {
      char c = text.charAt(i);
      if (c < '0' || c > '9') return -1;
      number = number * 10 + (c - '0');
    }
    return number;
  }

  private static long daysIn(long year, long month) {
    if (month == 2) return year % 4 == 0 && (year % 100 != 0 || year % 400 == 0) ? 29 : 28;
    return month == 4 || month == 6 || month == 9 || month == 11 ? 30 : 31;
  }

  private static boolean isBirthdate(String text) {
    if (text.length() == 4) return numberOf(text) >= 1;
    if (text.length() != 10 || text.charAt(4) != '-' || text.charAt(7) != '-') return false;
    long year = numberOf(text.substring(0, 4));
    long month = numberOf(text.substring(5, 7));
    long day = numberOf(text.substring(8));
    return year >= 0 && month >= 1 && month <= 12 && day >= 1 && day <= daysIn(year, month);
  }

  private static boolean isE164(String text) {
    return text.length() >= 3 && text.length() <= 16 && text.charAt(0) == '+' && text.charAt(1) != '0'
        && numberOf(text.substring(1)) >= 0;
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
