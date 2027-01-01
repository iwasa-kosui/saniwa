package saniwa.runtime;

import java.util.regex.Pattern;

/** 文字列の型に許す文字の集合。 */
public enum Charset {
  ASCII("ascii", "[\\x20-\\x7e]*"),
  BASE64URL("base64url", "[A-Za-z0-9_-]*"),
  UNRESERVED("unreserved", "[A-Za-z0-9\\-._~]*"),
  TEXT("text", "[" + textRanges() + "]*"),
  MULTILINE_TEXT("multilineText", "[\\x0a" + textRanges() + "]*");

  private final String label;
  private final Pattern pattern;

  Charset(String label, String regex) {
    this.label = label;
    this.pattern = Pattern.compile(regex);
  }

  private static String textRanges() {
    StringBuilder ranges = new StringBuilder(
        "\\x20-\\x7e\\xa0-\\x{2027}\\x{202f}-\\x{2065}\\x{206a}-\\x{d7ff}\\x{e000}-\\x{fdcf}\\x{fdf0}-\\x{fffd}");
    for (int plane = 1; plane <= 16; plane += 1) {
      String prefix = "\\x{" + Integer.toHexString(plane);
      ranges.append(prefix).append("0000}-").append(prefix).append("fffd}");
    }
    return ranges.toString();
  }

  String label() {
    return label;
  }

  boolean accepts(String text) {
    return pattern.matcher(text).matches();
  }
}
