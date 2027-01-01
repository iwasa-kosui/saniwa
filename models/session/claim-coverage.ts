import { unaddressed } from "../../src/dsl/core.ts";
import * as rq from "./requirements.ts";

const byHost = "値は組み込む側が登録する。組み込む側は、この要求を満たす値だけを渡す。";

export const claimUnaddressed = [
  unaddressed(rq.coreClaimEmailSyntax, "制約と不変条件", `EmailAddress は文字集合と長さだけを検査し、addr-spec の構文を検査しない。${byHost}`),
  unaddressed(rq.coreClaimVerifiedPhoneFormat, "制約と不変条件", `PhoneNumber は文字集合と長さだけを検査し、確認済みの場合も E.164 と RFC 3966 の形式を検査しない。${byHost}`),
  unaddressed(rq.coreClaimPictureImage, "制約と不変条件", `WebUri はスキームと URI の文字だけを検査し、参照先が画像であるかを検査しない。${byHost}`),
] as const;
