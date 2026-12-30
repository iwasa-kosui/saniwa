# CLAUDE.md

## 概要

- saniwa は、OpenID Connect の規格を TypeScript に埋め込んだ DSL で記述します。
- saniwa は、この DSL から Quint のモデルと、Java、TypeScript、Go、Rust の OpenID Provider の実装を生成します。
- TypeScript は、規則 (純粋関数) と型だけを生成します。Java、Go、Rust の生成は未実装です。

## 構成の原則

- DSL を正本とします。
- 生成は、DSL から Quint への生成と、DSL から実装への生成の2方向に分かれます。実装は Quint を経由しません。
- DSL の表現力を Quint に合わせて制限しません。Quint で表せないものには、検査用の抽象を DSL で宣言します。宣言が無ければ、生成は失敗します。
- 生成物を手で編集しません。DSL を変更し、`pnpm gen` で再生成します。
- 生成する OpenID Provider はヘッドレスです。データベース、画面、署名、時刻、乱数はプラグインが担います。
- 規則と不変条件には出典を付けます。規格に根拠が無いものは、設計判断と記録します。

## Pull Request

- PR の description は、英語と日本語の両方で書きます。
- 英語版を先に書き、日本語版は details 要素で畳みます。両方の内容を一致させます。
- 形は次のとおりです。

```
<英語の本文>

<details>
<summary>日本語</summary>

<日本語の本文>

</details>
```

- モデル検査の結果を書くときは、確認した範囲と、確認していない範囲を区別します。
- PR は小さく分けます。CI とセルフレビューが通った PR から順に merge します。
