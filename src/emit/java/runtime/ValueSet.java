package saniwa.runtime;

import java.util.Collection;
import java.util.Collections;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.BiFunction;
import java.util.function.Function;
import java.util.function.Predicate;

/** 変更できない集合。内容で比較し、null を拒否する。 */
public final class ValueSet<T> implements Iterable<T> {
  private final Set<T> items;

  private ValueSet(Set<T> items) {
    this.items = Collections.unmodifiableSet(items);
  }

  @SafeVarargs
  public static <T> ValueSet<T> of(T... items) {
    Set<T> copy = new LinkedHashSet<>();
    for (T item : items) copy.add(Objects.requireNonNull(item, "item"));
    return new ValueSet<>(copy);
  }

  public static <T> ValueSet<T> copyOf(Collection<? extends T> items) {
    Set<T> copy = new LinkedHashSet<>();
    for (T item : items) copy.add(Objects.requireNonNull(item, "item"));
    return new ValueSet<>(copy);
  }

  public long size() {
    return items.size();
  }

  public boolean contains(T item) {
    return items.contains(Objects.requireNonNull(item, "item"));
  }

  public ValueSet<T> union(ValueSet<? extends T> other) {
    Set<T> joined = new LinkedHashSet<>(items);
    joined.addAll(other.items);
    return new ValueSet<>(joined);
  }

  public ValueSet<T> exclude(ValueSet<? extends T> other) {
    Set<T> kept = new LinkedHashSet<>(items);
    kept.removeAll(other.items);
    return new ValueSet<>(kept);
  }

  public ValueSet<T> filter(Predicate<? super T> condition) {
    return copyOf(items.stream().filter(condition).toList());
  }

  public <U> ValueSet<U> map(Function<? super T, ? extends U> convert) {
    return copyOf(items.stream().map(convert).toList());
  }

  public boolean anyMatch(Predicate<? super T> condition) {
    return items.stream().anyMatch(condition);
  }

  public boolean allMatch(Predicate<? super T> condition) {
    return items.stream().allMatch(condition);
  }

  public <A> A fold(A initial, BiFunction<? super A, ? super T, ? extends A> step) {
    A result = Objects.requireNonNull(initial, "initial");
    for (T item : items) result = step.apply(result, item);
    return result;
  }

  /** 各要素をキーとし、関数の結果を値とする Map を作る。 */
  public <V> ValueMap<T, V> associateWith(Function<? super T, ? extends V> valueOf) {
    Map<T, V> entries = new LinkedHashMap<>();
    for (T item : items) entries.put(item, valueOf.apply(item));
    return ValueMap.copyOf(entries);
  }

  /** 変更できない Set として返す。 */
  public Set<T> asSet() {
    return items;
  }

  @Override
  public Iterator<T> iterator() {
    return items.iterator();
  }

  @Override
  public boolean equals(Object other) {
    return other instanceof ValueSet<?> set && items.equals(set.items);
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
