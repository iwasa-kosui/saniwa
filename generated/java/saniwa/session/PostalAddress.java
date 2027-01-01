// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Option;

public record PostalAddress(
  Option<AddressText> formatted,
  Option<AddressText> streetAddress,
  Option<AddressText> locality,
  Option<AddressText> region,
  Option<AddressText> postalCode,
  Option<AddressText> country
) {
  public PostalAddress {
    Objects.requireNonNull(formatted, "formatted");
    Objects.requireNonNull(streetAddress, "streetAddress");
    Objects.requireNonNull(locality, "locality");
    Objects.requireNonNull(region, "region");
    Objects.requireNonNull(postalCode, "postalCode");
    Objects.requireNonNull(country, "country");
  }

  public PostalAddress withFormatted(Option<AddressText> formatted) {
    return new PostalAddress(formatted, streetAddress, locality, region, postalCode, country);
  }

  public PostalAddress withStreetAddress(Option<AddressText> streetAddress) {
    return new PostalAddress(formatted, streetAddress, locality, region, postalCode, country);
  }

  public PostalAddress withLocality(Option<AddressText> locality) {
    return new PostalAddress(formatted, streetAddress, locality, region, postalCode, country);
  }

  public PostalAddress withRegion(Option<AddressText> region) {
    return new PostalAddress(formatted, streetAddress, locality, region, postalCode, country);
  }

  public PostalAddress withPostalCode(Option<AddressText> postalCode) {
    return new PostalAddress(formatted, streetAddress, locality, region, postalCode, country);
  }

  public PostalAddress withCountry(Option<AddressText> country) {
    return new PostalAddress(formatted, streetAddress, locality, region, postalCode, country);
  }
}
