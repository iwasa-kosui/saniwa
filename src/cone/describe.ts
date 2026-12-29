import type { ReduceError } from "./reduce.ts";

export const describeConeError = (e: ReduceError): string => {
  switch (e.kind) {
    case "unknownInvariant":
      return `不変条件 ${e.name} がありません`;
    case "unknownReach":
      return `到達確認 ${e.name} がありません`;
    case "emptyCone":
      return "対象の式が状態変数を読まないため、縮約できません";
    case "untyped":
      return `式の型を決められないため、レコードの項目を縮約できません (${e.where})`;
    case "invalidName":
      return `項目の名前を作れません (${e.text})`;
    case "notConverged":
      return "縮約が収束しません";
  }
};
