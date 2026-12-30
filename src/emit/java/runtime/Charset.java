package saniwa.runtime;

import java.util.regex.Pattern;

/** 文字列の型に許す文字の集合。 */
public enum Charset {
  ASCII("[\\x20-\\x7e]*"),
  BASE64URL("[A-Za-z0-9_-]*"),
  UNRESERVED("[A-Za-z0-9\\-._~]*");

  private final Pattern pattern;

  Charset(String regex) {
    this.pattern = Pattern.compile(regex);
  }

  boolean accepts(String text) {
    return pattern.matcher(text).matches();
  }
}
