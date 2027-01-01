#!/usr/bin/env bash
# 標準入力の変更ファイルから、CI の実行範囲を1語で出力する。分類できないファイルは generation とする
set -euo pipefail

scope=site
count=0
while IFS= read -r file || [ -n "$file" ]; do
  count=$((count + 1))
  case "$file" in
    site/* | tests/site.test.ts | tests/site-*.test.ts | CLAUDE.md | LICENSE) ;;
    examples/* | conformance-suite/* | tests/example-*.test.ts | tests/conformance-suite.test.ts | tests/support/example-*.ts | tests/support/throttle-store.ts)
      scope=example
      ;;
    *)
      echo generation
      exit 0
      ;;
  esac
done
if [ "$count" -eq 0 ]; then
  scope=generation
fi
echo "$scope"
