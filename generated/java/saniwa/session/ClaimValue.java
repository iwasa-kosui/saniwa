// DSL から生成した。手で編集しない。DSL を変更し、pnpm gen で再生成する。
package saniwa.session;

import java.util.Objects;
import saniwa.runtime.Ints;
import saniwa.runtime.ValueMap;

public sealed interface ClaimValue {
  record Text(DisplayText value) implements ClaimValue {
    public Text {
      Objects.requireNonNull(value, "value");
    }
  }

  record Email(EmailAddress value) implements ClaimValue {
    public Email {
      Objects.requireNonNull(value, "value");
    }
  }

  record Phone(PhoneNumber value) implements ClaimValue {
    public Phone {
      Objects.requireNonNull(value, "value");
    }
  }

  record Date(Birthdate value) implements ClaimValue {
    public Date {
      Objects.requireNonNull(value, "value");
    }
  }

  record Zone(TimeZoneName value) implements ClaimValue {
    public Zone {
      Objects.requireNonNull(value, "value");
    }
  }

  record Language(LanguageTag value) implements ClaimValue {
    public Language {
      Objects.requireNonNull(value, "value");
    }
  }

  record Link(WebUri value) implements ClaimValue {
    public Link {
      Objects.requireNonNull(value, "value");
    }
  }

  record Verified(boolean value) implements ClaimValue {}

  record Timestamp(long value) implements ClaimValue {
    public Timestamp {
      Ints.requireSafe(value, "value");
    }
  }

  record Address(ValueMap<AddressMember, AddressText> value) implements ClaimValue {
    public Address {
      Objects.requireNonNull(value, "value");
    }
  }
}
