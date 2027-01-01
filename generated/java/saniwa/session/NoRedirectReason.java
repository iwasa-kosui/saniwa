// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

public enum NoRedirectReason {
  UNKNOWN_CLIENT,
  MISMATCHED_REDIRECT_URI,
  CLIENT_DOCUMENT_UNAVAILABLE,
  CLIENT_DOCUMENT_REJECTED,
  UNTRUSTED_DESTINATION
}
