package saniwa.runtime;

import java.util.Collection;
import java.util.Collections;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;
import java.util.function.BiFunction;
import java.util.function.Function;
import java.util.function.Predicate;

/**
 * 変更できない集合。内容で比較し、null を拒否する。
 *
 * <p>lazy で作った集合は、参照した要素だけを読み込む。全体を使う操作は、すべての要素を読み込む。
 */
public final class ValueSet<T> implements Iterable<T> {
  /** 読み込み元に加える要素と、読み込み元から除く要素。 */
  public record Changes<T>(Set<T> added, Set<T> removed) {
    public Changes {
      added = Collections.unmodifiableSet(new LinkedHashSet<>(added));
      removed = Collections.unmodifiableSet(new LinkedHashSet<>(removed));
    }
  }

  private final Set<T> items;
  private final Set<T> removed;
  private final EntrySource<T, ?> rest;

  private ValueSet(Set<T> items) {
    this(items, Set.of(), Complete.source());
  }

  private ValueSet(Set<T> items, Set<T> removed, EntrySource<T, ?> rest) {
    this.items = Collections.unmodifiableSet(items);
    this.removed = Collections.unmodifiableSet(removed);
    this.rest = rest;
  }

  /** 要素を、必要になったときに source から読み込む集合。source のキーを要素とする。 */
  public static <T> ValueSet<T> lazy(EntrySource<T, ?> source) {
    return new ValueSet<>(Set.of(), Set.of(), Valid.value(source, "source"));
  }

  @SafeVarargs
  public static <T> ValueSet<T> of(T... items) {
    Set<T> copy = new LinkedHashSet<>();
    for (T item : items) copy.add(Valid.value(item, "item"));
    return new ValueSet<>(copy);
  }

  public static <T> ValueSet<T> copyOf(Collection<? extends T> items) {
    Set<T> copy = new LinkedHashSet<>();
    for (T item : items) copy.add(Valid.value(item, "item"));
    return new ValueSet<>(copy);
  }

  /** この集合が source から作ったものなら、source からの変更を返す。 */
  public Option<Changes<T>> changesTo(EntrySource<T, ?> source) {
    return rest == source ? Option.some(new Changes<>(items, removed)) : Option.none();
  }

  private Set<T> all() {
    if (Complete.is(rest)) return items;
    Set<T> found = new LinkedHashSet<>(rest.findAll().keySet());
    found.removeAll(removed);
    found.addAll(items);
    return Collections.unmodifiableSet(found);
  }

  public long size() {
    return all().size();
  }

  public boolean contains(T item) {
    return items.contains(Valid.value(item, "item")) || (!removed.contains(item) && rest.find(item) instanceof Option.Some);
  }

  public ValueSet<T> union(ValueSet<? extends T> other) {
    Set<? extends T> added = other.all();
    Set<T> joined = new LinkedHashSet<>(items);
    joined.addAll(added);
    Set<T> stillRemoved = new LinkedHashSet<>(removed);
    stillRemoved.removeAll(added);
    return new ValueSet<>(joined, stillRemoved, rest);
  }

  public ValueSet<T> exclude(ValueSet<? extends T> other) {
    Set<? extends T> excluded = other.all();
    Set<T> kept = new LinkedHashSet<>(items);
    kept.removeAll(excluded);
    if (Complete.is(rest)) return new ValueSet<>(kept);
    Set<T> allRemoved = new LinkedHashSet<>(removed);
    allRemoved.addAll(excluded);
    return new ValueSet<>(kept, allRemoved, rest);
  }

  public ValueSet<T> filter(Predicate<? super T> condition) {
    return copyOf(all().stream().filter(condition).toList());
  }

  public <U> ValueSet<U> map(Function<? super T, ? extends U> convert) {
    return copyOf(all().stream().map(convert).toList());
  }

  public boolean anyMatch(Predicate<? super T> condition) {
    return all().stream().anyMatch(condition);
  }

  public boolean allMatch(Predicate<? super T> condition) {
    return all().stream().allMatch(condition);
  }

  public <A> A fold(A initial, BiFunction<? super A, ? super T, ? extends A> step) {
    A result = Valid.value(initial, "initial");
    for (T item : all()) result = step.apply(result, item);
    return result;
  }

  /** 各要素をキーとし、関数の結果を値とする Map を作る。 */
  public <V> ValueMap<T, V> associateWith(Function<? super T, ? extends V> valueOf) {
    Map<T, V> entries = new LinkedHashMap<>();
    for (T item : all()) entries.put(item, valueOf.apply(item));
    return ValueMap.copyOf(entries);
  }

  /** 変更できない Set として返す。 */
  public Set<T> asSet() {
    return all();
  }

  @Override
  public Iterator<T> iterator() {
    return all().iterator();
  }

  @Override
  public boolean equals(Object other) {
    return other instanceof ValueSet<?> set && all().equals(set.all());
  }

  @Override
  public int hashCode() {
    return all().hashCode();
  }

  /** 読み込んでいない要素を読み込まずに、残りがあることだけを示す。 */
  @Override
  public String toString() {
    return Complete.is(rest) ? items.toString() : items + " と、保存先にある要素";
  }
}
