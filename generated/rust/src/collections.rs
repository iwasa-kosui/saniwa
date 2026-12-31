//! 不変の集合と Map。内容で比較する。
//!
//! 全体を持つもののほかに、参照した要素だけを [`Source`] から読み込むものがある。規則はどちらも同じに扱う。

use crate::runtime::{Int, ParseError};
use std::cmp::Ordering;
use std::collections::{BTreeMap, btree_map};
use std::fmt;
use std::hash::{Hash, Hasher};
use std::ops::Index;
use std::sync::{Arc, OnceLock};

/// 参照した要素だけを読み込む集合と Map の、読み込み元。集合は、値が `()` の Map として扱う。
///
/// 規則は純粋関数で、途中で失敗を返せない。読み込みに失敗したら、実装は、失敗を覚えてから、値が無いものとして返す。
/// 呼び出し側は、失敗を覚えていれば、規則の結果を使わずに捨てる。結果を捨てずに「無い」と扱ってはならない
pub trait Source<K, V>: Send + Sync {
    /// `key` の値。無いことを確かめたら `None`
    fn read(&self, key: &K) -> Option<V>;

    /// すべてのキーと値
    fn read_all(&self) -> BTreeMap<K, V>;
}

/// 読み込んだ値の置き場。一度読み込んだ値は、移さず消さないので、`&self` から借りられる
struct Base<K, V> {
    source: Box<dyn Source<K, V>>,
    all: OnceLock<BTreeMap<K, V>>,
    root: Link<K, V>,
}

/// 1つずつ読み込んだ値の、二分探索木の枝
type Link<K, V> = OnceLock<Box<Node<K, V>>>;

struct Node<K, V> {
    key: K,
    value: Option<V>,
    less: Link<K, V>,
    greater: Link<K, V>,
}

impl<K: Ord + Clone, V> Base<K, V> {
    fn new(source: impl Source<K, V> + 'static) -> Self {
        Self { source: Box::new(source), all: OnceLock::new(), root: OnceLock::new() }
    }

    /// `key` を読み込んだ節。無ければ、つなぐ枝
    fn place(&self, key: &K) -> Result<&Node<K, V>, &Link<K, V>> {
        let mut link = &self.root;
        while let Some(node) = link.get() {
            link = match key.cmp(&node.key) {
                Ordering::Less => &node.less,
                Ordering::Greater => &node.greater,
                Ordering::Equal => return Ok(node),
            };
        }
        Err(link)
    }

    /// 読み込んでいれば、その値。無いことを確かめていれば `Some(None)`
    fn known(&self, key: &K) -> Option<Option<&V>> {
        match self.all.get() {
            Some(all) => Some(all.get(key)),
            None => self.place(key).ok().map(|node| node.value.as_ref()),
        }
    }

    fn find(&self, key: &K) -> Option<&V> {
        loop {
            if let Some(known) = self.known(key) {
                return known;
            }
            let value = self.source.read(key);
            let node = Node { key: key.clone(), value, less: OnceLock::new(), greater: OnceLock::new() };
            if let Err(link) = self.place(key) {
                // ほかのスレッドが先につないでいれば、探し直す
                let _ = link.set(Box::new(node));
            }
        }
    }

    fn all(&self) -> &BTreeMap<K, V> {
        self.all.get_or_init(|| self.source.read_all())
    }
}

impl<K, V> Base<K, V> {
    fn loaded(&self) -> impl Iterator<Item = &Node<K, V>> {
        let mut rest: Vec<_> = self.root.get().into_iter().collect();
        std::iter::from_fn(move || {
            let node = rest.pop()?;
            rest.extend([&node.less, &node.greater].into_iter().filter_map(OnceLock::get));
            Some(node.as_ref())
        })
    }
}

/// 木が深くても、入れ子に解放してスタックを使い切ることがないようにする
impl<K, V> Drop for Base<K, V> {
    fn drop(&mut self) {
        let mut rest: Vec<_> = self.root.take().into_iter().collect();
        while let Some(mut node) = rest.pop() {
            rest.extend([&mut node.less, &mut node.greater].into_iter().filter_map(OnceLock::take));
        }
    }
}

/// Map のキーの集合を、同じ読み込み元から読む
struct Keys<K, V>(Arc<Base<K, V>>);

impl<K: Ord + Clone + Send + Sync, V: Send + Sync> Source<K, ()> for Keys<K, V> {
    fn read(&self, key: &K) -> Option<()> {
        self.0.find(key).map(|_| ())
    }

    fn read_all(&self) -> BTreeMap<K, ()> {
        self.0.all().keys().map(|key| (key.clone(), ())).collect()
    }
}

/// 読み込み元の内容に、変更を重ねたもの。変更の `None` は、除いたことを表す
struct Partial<K, V> {
    base: Arc<Base<K, V>>,
    changes: BTreeMap<K, Option<V>>,
    whole: OnceLock<BTreeMap<K, V>>,
}

impl<K: Ord, V> Partial<K, V> {
    /// 読み込んだか加えたもの
    fn known(&self) -> BTreeMap<&K, &V> {
        let loaded = self.base.loaded().filter_map(|node| Some((&node.key, node.value.as_ref()?)));
        let mut known: BTreeMap<&K, &V> = self.base.all.get().into_iter().flatten().chain(loaded).collect();
        for (key, changed) in &self.changes {
            match changed {
                Some(value) => known.insert(key, value),
                None => known.remove(key),
            };
        }
        known
    }
}

impl<K: Clone, V: Clone> Clone for Partial<K, V> {
    fn clone(&self) -> Self {
        Self { base: Arc::clone(&self.base), changes: self.changes.clone(), whole: OnceLock::new() }
    }
}

#[derive(Clone)]
enum Entries<K, V> {
    Whole(BTreeMap<K, V>),
    // 全体を持つ値を大きくしないように、別に置く
    Partial(Box<Partial<K, V>>),
}

impl<K: Ord + Clone, V: Clone> Entries<K, V> {
    fn partial(base: Base<K, V>, changes: BTreeMap<K, Option<V>>) -> Self {
        Self::Partial(Box::new(Partial { base: Arc::new(base), changes, whole: OnceLock::new() }))
    }

    fn find(&self, key: &K) -> Option<&V> {
        match self {
            Self::Whole(entries) => entries.get(key),
            Self::Partial(partial) => match partial.changes.get(key) {
                Some(changed) => changed.as_ref(),
                None => partial.base.find(key),
            },
        }
    }

    /// 全体。一部だけを読み込んでいれば、残りをすべて読み込む
    fn whole(&self) -> &BTreeMap<K, V> {
        match self {
            Self::Whole(entries) => entries,
            Self::Partial(partial) => partial.whole.get_or_init(|| {
                let mut entries = partial.base.all().clone();
                for (key, changed) in &partial.changes {
                    match changed {
                        Some(value) => entries.insert(key.clone(), value.clone()),
                        None => entries.remove(key),
                    };
                }
                entries
            }),
        }
    }

    fn changed(&self, changes: impl IntoIterator<Item = (K, Option<V>)>) -> Self {
        let mut next = self.clone();
        for (key, changed) in changes {
            match (&mut next, changed) {
                (Self::Partial(partial), changed) => {
                    partial.changes.insert(key, changed);
                }
                (Self::Whole(entries), Some(value)) => {
                    entries.insert(key, value);
                }
                (Self::Whole(entries), None) => {
                    entries.remove(&key);
                }
            }
        }
        next
    }
}

impl<K: Ord + Clone, V: Clone + PartialEq> Entries<K, V> {
    /// `before` を `self` にするために書くキーと値。`None` は、除くことを表す
    fn changes_from(&self, before: &Self) -> Vec<(K, Option<V>)> {
        let (next, before) = match (self, before) {
            (Self::Partial(next), Self::Partial(before))
                if Arc::ptr_eq(&next.base, &before.base) && before.changes.is_empty() =>
            {
                let is_new = |(key, changed): &(&K, &Option<V>)| next.base.known(key) != Some(changed.as_ref());
                let changes = next.changes.iter().filter(is_new);
                return changes.map(|(key, changed)| (key.clone(), changed.clone())).collect();
            }
            _ => (self.whole(), before.whole()),
        };
        let removed = before.keys().filter(|key| !next.contains_key(key)).map(|key| (key.clone(), None));
        let written = next.iter().filter(|(key, value)| before.get(key) != Some(value));
        removed.chain(written.map(|(key, value)| (key.clone(), Some(value.clone())))).collect()
    }
}

// 比較とハッシュは、全体の内容で決まる
impl<K: Ord + Clone, V: Clone + PartialEq> PartialEq for Entries<K, V> {
    fn eq(&self, other: &Self) -> bool {
        self.whole() == other.whole()
    }
}

impl<K: Ord + Clone, V: Clone + Eq> Eq for Entries<K, V> {}

impl<K: Ord + Clone, V: Clone + PartialOrd> PartialOrd for Entries<K, V> {
    fn partial_cmp(&self, other: &Self) -> Option<Ordering> {
        self.whole().partial_cmp(other.whole())
    }
}

impl<K: Ord + Clone, V: Clone + Ord> Ord for Entries<K, V> {
    fn cmp(&self, other: &Self) -> Ordering {
        self.whole().cmp(other.whole())
    }
}

impl<K: Ord + Clone + Hash, V: Clone + Hash> Hash for Entries<K, V> {
    fn hash<H: Hasher>(&self, state: &mut H) {
        self.whole().hash(state);
    }
}

/// 不変の集合
#[derive(Clone, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Set<T: Ord + Clone>(Entries<T, ()>);

impl<T: Ord + Clone> Set<T> {
    pub const fn new() -> Self {
        Self(Entries::Whole(BTreeMap::new()))
    }

    /// 参照した要素だけを `source` から読み込む集合
    pub fn partial(source: impl Source<T, ()> + 'static) -> Self {
        Self(Entries::partial(Base::new(source), BTreeMap::new()))
    }

    pub fn iter(&self) -> btree_map::Keys<'_, T, ()> {
        self.0.whole().keys()
    }

    pub fn is_empty(&self) -> bool {
        self.0.whole().is_empty()
    }

    /// 要素の数
    pub fn size(&self) -> Int {
        size_of(self.0.whole().len())
    }

    pub fn contains(&self, item: &T) -> bool {
        self.0.find(item).is_some()
    }

    pub fn union(&self, other: &Self) -> Self {
        Self(self.0.changed(other.iter().map(|item| (item.clone(), Some(())))))
    }

    /// すべての集合の和集合
    pub fn union_all<const N: usize>(sets: [Self; N]) -> Self {
        sets.into_iter().reduce(|found, set| found.union(&set)).unwrap_or_default()
    }

    /// `other` に含まれない要素だけを残す
    pub fn exclude(&self, other: &Self) -> Self {
        Self(self.0.changed(other.iter().map(|item| (item.clone(), None))))
    }

    pub fn filter(&self, keep: impl Fn(&T) -> bool) -> Self {
        self.iter().filter(|item| keep(item)).cloned().collect()
    }

    pub fn map<U: Ord + Clone>(&self, f: impl Fn(&T) -> U) -> Set<U> {
        self.iter().map(f).collect()
    }

    /// 各要素をキーとし、`f` の結果を値とする Map
    pub fn to_map<V: Clone>(&self, f: impl Fn(&T) -> V) -> Map<T, V> {
        Map(Entries::Whole(self.iter().map(|item| (item.clone(), f(item))).collect()))
    }

    /// `before` をこの集合にするために書く要素。`None` は、除くことを表す
    pub fn changes_from(&self, before: &Self) -> Vec<(T, Option<()>)> {
        self.0.changes_from(&before.0)
    }
}

impl<T: Ord + Clone> Default for Set<T> {
    fn default() -> Self {
        Self::new()
    }
}

/// 一部だけを読み込んでいれば、残りを読み込まずに `..` で示す
impl<T: Ord + Clone + fmt::Debug> fmt::Debug for Set<T> {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match &self.0 {
            Entries::Whole(entries) => f.debug_set().entries(entries.keys()).finish(),
            Entries::Partial(partial) => f.debug_set().entries(partial.known().keys()).finish_non_exhaustive(),
        }
    }
}

impl<T: Ord + Clone, const N: usize> From<[T; N]> for Set<T> {
    fn from(items: [T; N]) -> Self {
        items.into_iter().collect()
    }
}

impl<T: Ord + Clone> FromIterator<T> for Set<T> {
    fn from_iter<I: IntoIterator<Item = T>>(items: I) -> Self {
        Self(Entries::Whole(items.into_iter().map(|item| (item, ())).collect()))
    }
}

impl<'a, T: Ord + Clone> IntoIterator for &'a Set<T> {
    type Item = &'a T;
    type IntoIter = btree_map::Keys<'a, T, ()>;

    fn into_iter(self) -> Self::IntoIter {
        self.iter()
    }
}

/// 不変の Map。`map[&key]` は、キーが無ければ panic する
#[derive(Clone, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub struct Map<K: Ord + Clone, V: Clone>(Entries<K, V>);

impl<K: Ord + Clone, V: Clone> Map<K, V> {
    pub const fn new() -> Self {
        Self(Entries::Whole(BTreeMap::new()))
    }

    /// 参照したキーの値だけを `source` から読み込む Map
    pub fn partial(source: impl Source<K, V> + 'static) -> Self {
        Self(Entries::partial(Base::new(source), BTreeMap::new()))
    }

    /// キーと値の組から作る。キーが重複していれば失敗する
    pub fn parse(entries: impl IntoIterator<Item = (K, V)>) -> Result<Self, ParseError> {
        let mut found = BTreeMap::new();
        for (key, value) in entries {
            if found.insert(key, value).is_some() {
                return Err(ParseError::new("Map", "キーが重複しています"));
            }
        }
        Ok(Self(Entries::Whole(found)))
    }

    pub fn iter(&self) -> btree_map::Iter<'_, K, V> {
        self.0.whole().iter()
    }

    pub fn is_empty(&self) -> bool {
        self.0.whole().is_empty()
    }

    /// 組の数
    pub fn size(&self) -> Int {
        size_of(self.0.whole().len())
    }

    pub fn contains_key(&self, key: &K) -> bool {
        self.0.find(key).is_some()
    }

    pub fn get(&self, key: &K) -> Option<&V> {
        self.0.find(key)
    }

    /// `key` の値を `value` にした、新しい Map
    pub fn put(&self, key: K, value: V) -> Self {
        Self(self.0.changed([(key, Some(value))]))
    }
}

impl<K: Ord + Clone + Send + Sync + 'static, V: Clone + Send + Sync + 'static> Map<K, V> {
    pub fn keys(&self) -> Set<K> {
        match &self.0 {
            Entries::Whole(entries) => entries.keys().cloned().collect(),
            Entries::Partial(partial) => {
                let changes = partial.changes.iter().map(|(key, changed)| (key.clone(), changed.as_ref().map(|_| ())));
                Set(Entries::partial(Base::new(Keys(Arc::clone(&partial.base))), changes.collect()))
            }
        }
    }
}

impl<K: Ord + Clone, V: Clone + PartialEq> Map<K, V> {
    /// `before` をこの Map にするために書くキーと値。`None` は、除くことを表す
    pub fn changes_from(&self, before: &Self) -> Vec<(K, Option<V>)> {
        self.0.changes_from(&before.0)
    }
}

impl<K: Ord + Clone, V: Clone> Default for Map<K, V> {
    fn default() -> Self {
        Self::new()
    }
}

/// 一部だけを読み込んでいれば、残りを読み込まずに `..` で示す
impl<K: Ord + Clone + fmt::Debug, V: Clone + fmt::Debug> fmt::Debug for Map<K, V> {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match &self.0 {
            Entries::Whole(entries) => entries.fmt(f),
            Entries::Partial(partial) => f.debug_map().entries(partial.known()).finish_non_exhaustive(),
        }
    }
}

impl<K: Ord + Clone, V: Clone> Index<&K> for Map<K, V> {
    type Output = V;

    /// # Panics
    ///
    /// キーが無ければ panic する
    fn index(&self, key: &K) -> &V {
        match self.get(key) {
            Some(value) => value,
            None => panic!("Map にキーがありません"),
        }
    }
}

impl<'a, K: Ord + Clone, V: Clone> IntoIterator for &'a Map<K, V> {
    type Item = (&'a K, &'a V);
    type IntoIter = btree_map::Iter<'a, K, V>;

    fn into_iter(self) -> Self::IntoIter {
        self.iter()
    }
}

fn size_of(length: usize) -> Int {
    match i64::try_from(length) {
        Ok(length) => Int::new(length),
        Err(_) => panic!("要素が多すぎます"),
    }
}
