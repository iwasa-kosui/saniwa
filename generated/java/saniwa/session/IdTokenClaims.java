// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Ints;
import saniwa.runtime.Option;

public record IdTokenClaims(
  ServerUri issuer,
  AccountId subject,
  ClientId audience,
  long expiresAt,
  long issuedAt,
  long authTime,
  Option<Nonce> nonce,
  Option<AcrValue> acr
) {
  public IdTokenClaims {
    Objects.requireNonNull(issuer, "issuer");
    Objects.requireNonNull(subject, "subject");
    Objects.requireNonNull(audience, "audience");
    Ints.requireSafe(expiresAt, "expiresAt");
    Ints.requireSafe(issuedAt, "issuedAt");
    Ints.requireSafe(authTime, "authTime");
    Objects.requireNonNull(nonce, "nonce");
    Objects.requireNonNull(acr, "acr");
  }

  public IdTokenClaims withIssuer(ServerUri issuer) {
    return new IdTokenClaims(issuer, subject, audience, expiresAt, issuedAt, authTime, nonce, acr);
  }

  public IdTokenClaims withSubject(AccountId subject) {
    return new IdTokenClaims(issuer, subject, audience, expiresAt, issuedAt, authTime, nonce, acr);
  }

  public IdTokenClaims withAudience(ClientId audience) {
    return new IdTokenClaims(issuer, subject, audience, expiresAt, issuedAt, authTime, nonce, acr);
  }

  public IdTokenClaims withExpiresAt(long expiresAt) {
    return new IdTokenClaims(issuer, subject, audience, expiresAt, issuedAt, authTime, nonce, acr);
  }

  public IdTokenClaims withIssuedAt(long issuedAt) {
    return new IdTokenClaims(issuer, subject, audience, expiresAt, issuedAt, authTime, nonce, acr);
  }

  public IdTokenClaims withAuthTime(long authTime) {
    return new IdTokenClaims(issuer, subject, audience, expiresAt, issuedAt, authTime, nonce, acr);
  }

  public IdTokenClaims withNonce(Option<Nonce> nonce) {
    return new IdTokenClaims(issuer, subject, audience, expiresAt, issuedAt, authTime, nonce, acr);
  }

  public IdTokenClaims withAcr(Option<AcrValue> acr) {
    return new IdTokenClaims(issuer, subject, audience, expiresAt, issuedAt, authTime, nonce, acr);
  }
}
