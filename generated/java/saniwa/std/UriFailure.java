package saniwa.std;

/** URI を解釈できない理由。 */
public enum UriFailure {
  UNPARSEABLE,
  PERCENT_ENCODED_HOST,
  NOT_LOWERCASE,
  TRAILING_DOT_HOST,
  MISSING_HOST
}
