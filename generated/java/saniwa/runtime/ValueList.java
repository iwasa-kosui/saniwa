package saniwa.runtime;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.Iterator;
import java.util.List;
import java.util.function.BiFunction;
import java.util.function.Function;
import java.util.function.Predicate;
import java.util.stream.Collectors;

/** 変更できない列。内容で比較し、null を拒否する。 */
public final class ValueList<T> implements Iterable<T> {
  private final List<T> items;

  private ValueList(List<T> items) {
    this.items = items;
  }

  @SafeVarargs
  public static <T> ValueList<T> of(T... items) {
    List<T> copy = new ArrayList<>();
    for (T item : items) copy.add(item);
    return copyOf(copy);
  }

  public static <T> ValueList<T> copyOf(Collection<? extends T> items) {
    List<T> copy = new ArrayList<>();
    for (T item : items) copy.add(Valid.value(item, "item"));
    return new ValueList<>(Collections.unmodifiableList(copy));
  }

  /** 文字列を区切りで分ける。空の文字列は、空の列にする。 */
  public static <T> ValueList<T> split(String text, String separator, Function<String, ? extends T> wrap) {
    if (separator.isEmpty()) throw new IllegalArgumentException("区切りが空です");
    List<T> parts = new ArrayList<>();
    if (text.isEmpty()) return copyOf(parts);
    int start = 0;
    for (int end = text.indexOf(separator); end >= 0; end = text.indexOf(separator, start)) {
      parts.add(wrap.apply(text.substring(start, end)));
      start = end + separator.length();
    }
    parts.add(wrap.apply(text.substring(start)));
    return copyOf(parts);
  }

  public <A> A fold(A initial, BiFunction<? super A, ? super T, ? extends A> step) {
    A result = Valid.value(initial, "initial");
    for (T item : items) result = step.apply(result, item);
    return result;
  }

  public ValueList<T> filter(Predicate<? super T> accepts) {
    return copyOf(items.stream().filter(accepts).toList());
  }

  public String join(String separator, Function<? super T, String> text) {
    return items.stream().map(text).collect(Collectors.joining(separator));
  }

  /** 変更できない List として返す。 */
  public List<T> asList() {
    return items;
  }

  @Override
  public Iterator<T> iterator() {
    return items.iterator();
  }

  @Override
  public boolean equals(Object other) {
    return other instanceof ValueList<?> list && items.equals(list.items);
  }

  @Override
  public int hashCode() {
    return items.hashCode();
  }

  @Override
  public String toString() {
    return items.toString();
  }
}
