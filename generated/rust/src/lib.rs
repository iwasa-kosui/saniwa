//! DSL から生成した OpenID Provider の規則。手で編集しない。DSL を変更し、pnpm gen で再生成する。
#![forbid(unsafe_code)]
// 畳み込みは、DSL に書いたとおり、最後の要素まで続ける
#![allow(clippy::manual_try_fold)]
// 操作の結果は1つずつ返し、多くを並べて持つことはないので、構成子の大きさの差を許す
#![allow(clippy::large_enum_variant)]

pub mod collections;
pub mod runtime;
pub mod session;
