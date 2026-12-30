//! DSL から生成した OpenID Provider の規則。手で編集しない。DSL を変更し、pnpm gen で再生成する。
#![forbid(unsafe_code)]
// 畳み込みと場合分けは、DSL に書いた形のまま出力する
#![allow(clippy::manual_map, clippy::manual_try_fold, clippy::unnecessary_fold)]
// 操作の結果は1つずつ返し、多くを並べて持つことはないので、構成子の大きさの差を許す
#![allow(clippy::large_enum_variant)]

pub mod collections;
pub mod runtime;
pub mod session;
