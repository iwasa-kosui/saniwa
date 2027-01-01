// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;

public record AccountClaims(
  AccountId account,
  Option<DisplayText> name,
  Option<DisplayText> givenName,
  Option<DisplayText> familyName,
  Option<DisplayText> middleName,
  Option<DisplayText> nickname,
  Option<DisplayText> preferredUsername,
  Option<WebUri> profile,
  Option<WebUri> picture,
  Option<WebUri> website,
  Option<DisplayText> gender,
  Option<Birthdate> birthdate,
  Option<TimeZoneName> zoneinfo,
  Option<LanguageTag> locale,
  Option<Long> updatedAt,
  Option<AccountEmail> email,
  Option<AccountPhone> phone,
  Option<PostalAddress> address
) {
  public AccountClaims {
    Objects.requireNonNull(account, "account");
    Objects.requireNonNull(name, "name");
    Objects.requireNonNull(givenName, "givenName");
    Objects.requireNonNull(familyName, "familyName");
    Objects.requireNonNull(middleName, "middleName");
    Objects.requireNonNull(nickname, "nickname");
    Objects.requireNonNull(preferredUsername, "preferredUsername");
    Objects.requireNonNull(profile, "profile");
    Objects.requireNonNull(picture, "picture");
    Objects.requireNonNull(website, "website");
    Objects.requireNonNull(gender, "gender");
    Objects.requireNonNull(birthdate, "birthdate");
    Objects.requireNonNull(zoneinfo, "zoneinfo");
    Objects.requireNonNull(locale, "locale");
    Objects.requireNonNull(updatedAt, "updatedAt");
    Objects.requireNonNull(email, "email");
    Objects.requireNonNull(phone, "phone");
    Objects.requireNonNull(address, "address");
  }

  public AccountClaims withAccount(AccountId account) {
    return new AccountClaims(
      account,
      name,
      givenName,
      familyName,
      middleName,
      nickname,
      preferredUsername,
      profile,
      picture,
      website,
      gender,
      birthdate,
      zoneinfo,
      locale,
      updatedAt,
      email,
      phone,
      address
    );
  }

  public AccountClaims withName(Option<DisplayText> name) {
    return new AccountClaims(
      account,
      name,
      givenName,
      familyName,
      middleName,
      nickname,
      preferredUsername,
      profile,
      picture,
      website,
      gender,
      birthdate,
      zoneinfo,
      locale,
      updatedAt,
      email,
      phone,
      address
    );
  }

  public AccountClaims withGivenName(Option<DisplayText> givenName) {
    return new AccountClaims(
      account,
      name,
      givenName,
      familyName,
      middleName,
      nickname,
      preferredUsername,
      profile,
      picture,
      website,
      gender,
      birthdate,
      zoneinfo,
      locale,
      updatedAt,
      email,
      phone,
      address
    );
  }

  public AccountClaims withFamilyName(Option<DisplayText> familyName) {
    return new AccountClaims(
      account,
      name,
      givenName,
      familyName,
      middleName,
      nickname,
      preferredUsername,
      profile,
      picture,
      website,
      gender,
      birthdate,
      zoneinfo,
      locale,
      updatedAt,
      email,
      phone,
      address
    );
  }

  public AccountClaims withMiddleName(Option<DisplayText> middleName) {
    return new AccountClaims(
      account,
      name,
      givenName,
      familyName,
      middleName,
      nickname,
      preferredUsername,
      profile,
      picture,
      website,
      gender,
      birthdate,
      zoneinfo,
      locale,
      updatedAt,
      email,
      phone,
      address
    );
  }

  public AccountClaims withNickname(Option<DisplayText> nickname) {
    return new AccountClaims(
      account,
      name,
      givenName,
      familyName,
      middleName,
      nickname,
      preferredUsername,
      profile,
      picture,
      website,
      gender,
      birthdate,
      zoneinfo,
      locale,
      updatedAt,
      email,
      phone,
      address
    );
  }

  public AccountClaims withPreferredUsername(Option<DisplayText> preferredUsername) {
    return new AccountClaims(
      account,
      name,
      givenName,
      familyName,
      middleName,
      nickname,
      preferredUsername,
      profile,
      picture,
      website,
      gender,
      birthdate,
      zoneinfo,
      locale,
      updatedAt,
      email,
      phone,
      address
    );
  }

  public AccountClaims withProfile(Option<WebUri> profile) {
    return new AccountClaims(
      account,
      name,
      givenName,
      familyName,
      middleName,
      nickname,
      preferredUsername,
      profile,
      picture,
      website,
      gender,
      birthdate,
      zoneinfo,
      locale,
      updatedAt,
      email,
      phone,
      address
    );
  }

  public AccountClaims withPicture(Option<WebUri> picture) {
    return new AccountClaims(
      account,
      name,
      givenName,
      familyName,
      middleName,
      nickname,
      preferredUsername,
      profile,
      picture,
      website,
      gender,
      birthdate,
      zoneinfo,
      locale,
      updatedAt,
      email,
      phone,
      address
    );
  }

  public AccountClaims withWebsite(Option<WebUri> website) {
    return new AccountClaims(
      account,
      name,
      givenName,
      familyName,
      middleName,
      nickname,
      preferredUsername,
      profile,
      picture,
      website,
      gender,
      birthdate,
      zoneinfo,
      locale,
      updatedAt,
      email,
      phone,
      address
    );
  }

  public AccountClaims withGender(Option<DisplayText> gender) {
    return new AccountClaims(
      account,
      name,
      givenName,
      familyName,
      middleName,
      nickname,
      preferredUsername,
      profile,
      picture,
      website,
      gender,
      birthdate,
      zoneinfo,
      locale,
      updatedAt,
      email,
      phone,
      address
    );
  }

  public AccountClaims withBirthdate(Option<Birthdate> birthdate) {
    return new AccountClaims(
      account,
      name,
      givenName,
      familyName,
      middleName,
      nickname,
      preferredUsername,
      profile,
      picture,
      website,
      gender,
      birthdate,
      zoneinfo,
      locale,
      updatedAt,
      email,
      phone,
      address
    );
  }

  public AccountClaims withZoneinfo(Option<TimeZoneName> zoneinfo) {
    return new AccountClaims(
      account,
      name,
      givenName,
      familyName,
      middleName,
      nickname,
      preferredUsername,
      profile,
      picture,
      website,
      gender,
      birthdate,
      zoneinfo,
      locale,
      updatedAt,
      email,
      phone,
      address
    );
  }

  public AccountClaims withLocale(Option<LanguageTag> locale) {
    return new AccountClaims(
      account,
      name,
      givenName,
      familyName,
      middleName,
      nickname,
      preferredUsername,
      profile,
      picture,
      website,
      gender,
      birthdate,
      zoneinfo,
      locale,
      updatedAt,
      email,
      phone,
      address
    );
  }

  public AccountClaims withUpdatedAt(Option<Long> updatedAt) {
    return new AccountClaims(
      account,
      name,
      givenName,
      familyName,
      middleName,
      nickname,
      preferredUsername,
      profile,
      picture,
      website,
      gender,
      birthdate,
      zoneinfo,
      locale,
      updatedAt,
      email,
      phone,
      address
    );
  }

  public AccountClaims withEmail(Option<AccountEmail> email) {
    return new AccountClaims(
      account,
      name,
      givenName,
      familyName,
      middleName,
      nickname,
      preferredUsername,
      profile,
      picture,
      website,
      gender,
      birthdate,
      zoneinfo,
      locale,
      updatedAt,
      email,
      phone,
      address
    );
  }

  public AccountClaims withPhone(Option<AccountPhone> phone) {
    return new AccountClaims(
      account,
      name,
      givenName,
      familyName,
      middleName,
      nickname,
      preferredUsername,
      profile,
      picture,
      website,
      gender,
      birthdate,
      zoneinfo,
      locale,
      updatedAt,
      email,
      phone,
      address
    );
  }

  public AccountClaims withAddress(Option<PostalAddress> address) {
    return new AccountClaims(
      account,
      name,
      givenName,
      familyName,
      middleName,
      nickname,
      preferredUsername,
      profile,
      picture,
      website,
      gender,
      birthdate,
      zoneinfo,
      locale,
      updatedAt,
      email,
      phone,
      address
    );
  }
}
