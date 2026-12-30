// Package entries は、状態を、集合の要素と Map のキーごとに読み書きする保存先である。
//
// 状態遷移が参照した要素だけを読み込み、変わった要素だけを書く。
package entries

import (
	"context"
	"errors"
	"fmt"
	"maps"
	"slices"

	"github.com/iwasa-kosui/saniwa/generated/go/value"
)

// Row は、保存した1つの要素である。キーと値は JSON の文字列である。
type Row struct {
	Key   string
	Value string
}

// EntryTx は、1つのトランザクションの中の読み書きである。
type EntryTx interface {
	// Read は、キーの値を返す。無ければ found を false にする。
	Read(ctx context.Context, table, key string) (stored string, found bool, err error)
	// ReadAll は、表のすべての要素を返す。
	ReadAll(ctx context.Context, table string) ([]Row, error)
	// Write は、キーの値を書く。既にあれば置き換える。
	Write(ctx context.Context, table, key, stored string) error
	// Remove は、キーを除く。無ければ何もしない。
	Remove(ctx context.Context, table, key string) error
}

// EntryDB は、要素ごとの保存先である。
//
// Transaction は、成功したトランザクションを、1つずつ順に実行したときと同じ結果にする (分離レベル SERIALIZABLE)。
// 読んだ値の変更だけでなく、無いと答えたキーと、ReadAll が返した表への、ほかのトランザクションの書き込みも、衝突として扱う。
// READ COMMITTED や REPEATABLE READ では足りない。同じ認可コードを2回交換できてしまう。
//
// run がエラーを返すか panic すれば、書き込みをすべて取り消す。エラーは包んでもよいが、errors.Is で元のエラーを見つけられるようにする。
// 衝突すれば、書き込みを取り消してから、run をもう一度呼び出してよい。
// キーは、大文字と小文字も、Unicode の正規化も区別し、バイトの並びで比べる。
type EntryDB interface {
	Transaction(ctx context.Context, run func(tx EntryTx) error) error
}

// Table は、1つの状態変数を保存する表である。SetTable か MapTable で作る。
type Table[S any] struct {
	name string
	open func() view[S]
}

// view は、1つのトランザクションの中で、1つの表から読み込んだものである。
type view[S any] interface {
	// fill は、読み込んだ要素を、状態に入れる。
	fill(state *S)
	// load は、足りない要素を読み込む。
	load(ctx context.Context, tx EntryTx, missing *value.NotLoaded) error
	// lacks は、next を保存するために足りない要素を返す。
	lacks(next *S) *value.NotLoaded
	// save は、変わった要素を書く。
	save(ctx context.Context, tx EntryTx, next *S) error
}

// loaded は、読み込んだ要素である。rows は、無いと分かったキーを nil で持つ。
type loaded struct {
	name string
	rows map[string]*string
	all  bool
}

var errStuck = errors.New("読み込んだ要素を、読み込んでいないと判定しました")

// fetch は、読み込んだ行を add に渡す。無いと分かったキーは、stored を nil で渡す。
func (l *loaded) fetch(ctx context.Context, tx EntryTx, key string, whole bool, reset func(), add func(key string, stored *string) error) error {
	if whole {
		if l.all {
			return errStuck
		}
		rows, err := tx.ReadAll(ctx, l.name)
		if err != nil {
			return fmt.Errorf("状態変数 %s を読み込めません: %w", l.name, err)
		}
		reset()
		clear(l.rows)
		l.all = true
		for _, row := range rows {
			if _, duplicated := l.rows[row.Key]; duplicated {
				return malformed("状態変数 %s のキーが重複しています", l.name)
			}
			l.rows[row.Key] = &row.Value
			if err := add(row.Key, &row.Value); err != nil {
				return fmt.Errorf("状態変数 %s: %w", l.name, err)
			}
		}
		return nil
	}
	if _, known := l.rows[key]; known || l.all {
		return errStuck
	}
	stored, found, err := tx.Read(ctx, l.name, key)
	if err != nil {
		return fmt.Errorf("状態変数 %s を読み込めません: %w", l.name, err)
	}
	l.rows[key] = nil
	if found {
		l.rows[key] = &stored
	}
	if err := add(key, l.rows[key]); err != nil {
		return fmt.Errorf("状態変数 %s: %w", l.name, err)
	}
	return nil
}

// store は、読み込んだ値と違う要素を書き、無くなった要素を除く。
func (l *loaded) store(ctx context.Context, tx EntryTx, present []Row, absent []string) error {
	kept := make(map[string]bool, len(present))
	for _, row := range present {
		kept[row.Key] = true
		if before := l.rows[row.Key]; before != nil && *before == row.Value {
			continue
		}
		if err := tx.Write(ctx, l.name, row.Key, row.Value); err != nil {
			return fmt.Errorf("状態変数 %s に書けません: %w", l.name, err)
		}
	}
	for _, key := range slices.Sorted(maps.Keys(l.rows)) {
		if !kept[key] {
			absent = append(absent, key)
		}
	}
	removed := make(map[string]bool, len(absent))
	for _, key := range absent {
		before, known := l.rows[key]
		if removed[key] || known && before == nil {
			continue
		}
		removed[key] = true
		if err := tx.Remove(ctx, l.name, key); err != nil {
			return fmt.Errorf("状態変数 %s から除けません: %w", l.name, err)
		}
	}
	return nil
}

// lacking は、next の残りが、読み込んでいない要素と一致しなければ、足りないものを返す。
// 遷移が、集合か Map をまるごと別の値に置き換えると、残りが無くなるか、別の表の残りになる。
func (l *loaded) lacking(rest string) *value.NotLoaded {
	switch {
	case rest == l.name:
		return nil
	case rest != "":
		return &value.NotLoaded{Table: rest, Whole: true}
	case !l.all:
		return &value.NotLoaded{Table: l.name, Whole: true}
	default:
		return nil
	}
}

type setView[S, T any] struct {
	loaded
	element         Codec[T]
	at              func(*S) *value.Set[T]
	present, absent []T
}

// SetTable は、at が指す集合を、要素をキーとして保存する。値は true にする。
func SetTable[S, T any](name string, element Codec[T], at func(*S) *value.Set[T]) Table[S] {
	return Table[S]{name: name, open: func() view[S] {
		return &setView[S, T]{loaded: loaded{name: name, rows: map[string]*string{}}, element: element, at: at}
	}}
}

func (v *setView[S, T]) fill(state *S) {
	if v.all {
		*v.at(state) = value.SetOf(v.present...)
	} else {
		*v.at(state) = value.PartialSet(v.name, v.present, v.absent)
	}
}

func (v *setView[S, T]) load(ctx context.Context, tx EntryTx, missing *value.NotLoaded) error {
	key := ""
	if !missing.Whole {
		key = v.element.Encode(missing.Key.(T))
	}
	reset := func() { v.present, v.absent = nil, nil }
	return v.fetch(ctx, tx, key, missing.Whole, reset, func(key string, stored *string) error {
		item, err := decodeKey(v.element, key)
		switch {
		case err != nil:
			return err
		case stored == nil:
			v.absent = append(v.absent, item)
		case *stored != "true":
			return malformed("集合の要素の値が true ではありません")
		default:
			v.present = append(v.present, item)
		}
		return nil
	})
}

func (v *setView[S, T]) lacks(next *S) *value.NotLoaded { return v.lacking(v.at(next).Known().Table) }

func (v *setView[S, T]) save(ctx context.Context, tx EntryTx, next *S) error {
	known := v.at(next).Known()
	present := make([]Row, len(known.Present))
	for i, item := range known.Present {
		present[i] = Row{Key: v.element.Encode(item), Value: "true"}
	}
	return v.store(ctx, tx, present, encodeAll(v.element, known.Absent))
}

type mapView[S, K, V any] struct {
	loaded
	key     Codec[K]
	item    Codec[V]
	at      func(*S) *value.Map[K, V]
	present []value.Entry[K, V]
	absent  []K
}

// MapTable は、at が指す Map を、キーごとに保存する。
func MapTable[S, K, V any](name string, key Codec[K], item Codec[V], at func(*S) *value.Map[K, V]) Table[S] {
	return Table[S]{name: name, open: func() view[S] {
		return &mapView[S, K, V]{loaded: loaded{name: name, rows: map[string]*string{}}, key: key, item: item, at: at}
	}}
}

func (v *mapView[S, K, V]) fill(state *S) {
	if v.all {
		*v.at(state) = value.MapOf(v.present...)
	} else {
		*v.at(state) = value.PartialMap(v.name, v.present, v.absent)
	}
}

func (v *mapView[S, K, V]) load(ctx context.Context, tx EntryTx, missing *value.NotLoaded) error {
	key := ""
	if !missing.Whole {
		key = v.key.Encode(missing.Key.(K))
	}
	reset := func() { v.present, v.absent = nil, nil }
	return v.fetch(ctx, tx, key, missing.Whole, reset, func(key string, stored *string) error {
		name, err := decodeKey(v.key, key)
		if err != nil {
			return err
		}
		if stored == nil {
			v.absent = append(v.absent, name)
			return nil
		}
		item, err := v.item.Decode(*stored)
		if err != nil {
			return err
		}
		v.present = append(v.present, value.EntryOf(name, item))
		return nil
	})
}

func (v *mapView[S, K, V]) lacks(next *S) *value.NotLoaded {
	return v.lacking(v.at(next).Known().Table)
}

func (v *mapView[S, K, V]) save(ctx context.Context, tx EntryTx, next *S) error {
	known := v.at(next).Known()
	present := make([]Row, len(known.Present))
	for i, entry := range known.Present {
		present[i] = Row{Key: v.key.Encode(entry.Key), Value: v.item.Encode(entry.Value)}
	}
	return v.store(ctx, tx, present, encodeAll(v.key, known.Absent))
}

func encodeAll[T any](c Codec[T], items []T) []string {
	texts := make([]string, len(items))
	for i, item := range items {
		texts[i] = c.Encode(item)
	}
	return texts
}

// Store は、必要な要素だけを読み込み、変わった要素だけを書く保存先である。NewStore で作る。
type Store[S any] struct {
	db     EntryDB
	empty  S
	tables []Table[S]
}

// NewStore は、保存先を作る。empty は、表に保存しないものの値を決める。
func NewStore[S any](db EntryDB, empty S, tables ...Table[S]) *Store[S] {
	if db == nil {
		panic("EntryDB がありません")
	}
	value.MustBeSet(empty)
	return &Store[S]{db: db, empty: empty, tables: tables}
}

// Update は、run を、必要な要素がそろうまで繰り返し呼び出してから、変わった要素を書く。run は純粋でなければならない。
//
// run が受け取る状態と返す状態は、一部だけを読み込んだものである。
// Update が終わってから、読み込んでいない要素を参照すると、*value.NotLoaded の値で panic する。
func (s *Store[S]) Update(ctx context.Context, run func(state S) (next S, save bool)) error {
	return s.db.Transaction(ctx, func(tx EntryTx) error {
		views := make([]view[S], len(s.tables))
		for i, table := range s.tables {
			views[i] = table.open()
		}
		for {
			if err := ctx.Err(); err != nil {
				return err
			}
			next, save, missing := attempt(s.empty, views, run)
			if missing == nil {
				if !save {
					return nil
				}
				value.MustBeSet(next)
				for _, view := range views {
					if err := view.save(ctx, tx, &next); err != nil {
						return err
					}
				}
				return nil
			}
			if err := s.load(ctx, tx, views, missing); err != nil {
				return err
			}
		}
	})
}

func attempt[S any](state S, views []view[S], run func(S) (S, bool)) (next S, save bool, missing *value.NotLoaded) {
	for _, view := range views {
		view.fill(&state)
	}
	if missing = value.Attempt(func() { next, save = run(state) }); missing != nil || !save {
		return next, save, missing
	}
	for _, view := range views {
		if missing = view.lacks(&next); missing != nil {
			return next, save, missing
		}
	}
	return next, save, nil
}

func (s *Store[S]) load(ctx context.Context, tx EntryTx, views []view[S], missing *value.NotLoaded) error {
	for i, table := range s.tables {
		if table.name == missing.Table {
			return views[i].load(ctx, tx, missing)
		}
	}
	return fmt.Errorf("状態変数 %s がありません", missing.Table)
}
