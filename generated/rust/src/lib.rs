//! DSL から生成した OpenID Provider の規則。手で編集しない。DSL を変更し、pnpm gen で再生成する。
#![forbid(unsafe_code)]
// 畳み込みは、DSL に書いたとおり、最後の要素まで続ける
#![allow(clippy::manual_try_fold)]

pub mod runtime;
pub mod session;
