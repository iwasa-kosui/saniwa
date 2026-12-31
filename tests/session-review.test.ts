import { describe, expect, it } from "vitest";
import { sessionModule } from "../models/session/index.ts";
import { analyzeJudgement } from "../src/check/judgement.ts";
import { check } from "../src/check/check.ts";
import { collectConstraints, isApplied } from "../src/ir/constraints.ts";
import type { ConstraintUse } from "../src/ir/constraints.ts";
import { Requirement } from "../src/ir/provenance.ts";
import type { BasisItem, UnaddressedDef } from "../src/ir/provenance.ts";

const uses = collectConstraints(sessionModule);
const useOf = (id: string): ConstraintUse | undefined => uses.find((u) => u.meta.id === id);
const requirementIdsIn = (basis: readonly BasisItem[]): readonly string[] =>
  basis.flatMap((b): readonly string[] => (b.kind === "requirement" ? [b.id] : []));
const decisionIdsIn = (basis: readonly BasisItem[]): readonly string[] =>
  basis.flatMap((b): readonly string[] => (b.kind === "decision" ? [b.id] : []));
const requirementIdsOf = (id: string): readonly string[] => requirementIdsIn(useOf(id)?.meta.basis ?? []);
const decisionIdsOf = (id: string): readonly string[] => decisionIdsIn(useOf(id)?.meta.basis ?? []);
const requirement = (id: string) => sessionModule.requirements.find((r) => r.id === id);

const cannotRequirements = [
  "oidc-core/prompt-login/error-if-cannot",
  "oidc-core/prompt-consent/error-if-cannot",
  "oidc-core/prompt-select-account/error-if-cannot",
];

describe("セッションのモデル: エラーコードの根拠", () => {
  it("prompt=none のときだけ実行する errorFor は、再認証・同意・選択ができなければエラーを返す要求を適用済みにしない", () => {
    for (const id of ["session/error-code/account-selection-required", "session/error-code/login-required", "session/error-code/consent-required"]) {
      expect(useOf(id), id).toBeDefined();
      for (const cannot of cannotRequirements) expect(requirementIdsOf(id), `${id} ${cannot}`).not.toContain(cannot);
    }
  });

  it("取り消しは access_denied を返す。規格が例示する login_required などの語は義務ではないため、設計判断と一部だけの適用で結ぶ", () => {
    const cancel = uses.find((u) => u.host === "関数 cancelRequest" && u.kind === "branch");
    expect(cancel).toBeDefined();
    const basis = cancel?.meta.basis ?? [];
    const partials = basis.flatMap((b): readonly string[] => (b.kind === "requirement" && b.treatment.kind === "partial" ? [b.id] : []));
    for (const cannot of cannotRequirements) expect(partials).toContain(cannot);
    expect(requirementIdsIn(basis)).toContain("rfc6749/error-response/access-denied");
    expect(decisionIdsIn(basis)).toContain("saniwa/cancel/access-denied");
  });

  it("id_token_hint の不一致で login_required の失敗にする判定を、再認証できない要求に一部だけの適用で結ぶ", () => {
    const basis = useOf("session/hint/subject-mismatch")?.meta.basis ?? [];
    const treatment = basis.flatMap((b) => (b.kind === "requirement" && b.id === "oidc-core/prompt-login/error-if-cannot" ? [b.treatment.kind] : []));
    expect(treatment).toEqual(["partial"]);
  });
});

describe("セッションのモデル: 認可コードの有効期限", () => {
  it("失効させる MUST と最長10分の推奨を要求として登録している", () => {
    expect(requirement("rfc6749/code/expire-shortly")).toMatchObject({ keyword: "MUST", section: "4.1.2" });
    expect(requirement("rfc6749/code/max-lifetime")).toMatchObject({ keyword: "RECOMMENDED", section: "4.1.2" });
  });

  it("有効期間の定数、期限の判定、交換の不変条件は規格の要求を根拠にし、設計判断は検査用の2秒の選択だけに残す", () => {
    expect(requirementIdsOf("session/code/lifetime")).toEqual(expect.arrayContaining(["rfc6749/code/expire-shortly", "rfc6749/code/max-lifetime"]));
    expect(decisionIdsOf("session/code/lifetime")).toContain("saniwa/code/lifetime");
    expect(requirementIdsOf("session/exchange/not-expired")).toContain("rfc6749/code/expire-shortly");
    expect(decisionIdsOf("session/exchange/not-expired")).toEqual([]);
    expect(requirementIdsOf("session/invariant/exchange-bound")).toContain("rfc6749/code/expire-shortly");
    expect(decisionIdsOf("session/invariant/exchange-bound")).toEqual([]);
  });

  it("有効期間の定数は、推奨の最長である10分 (600秒) 以下である", () => {
    const lifetime = sessionModule.consts.find((c) => c.name === "codeLifetime");
    expect(lifetime?.value).toMatchObject({ kind: "durationLit" });
    const seconds = lifetime?.value.kind === "durationLit" ? lifetime.value.seconds : Number.POSITIVE_INFINITY;
    expect(seconds).toBeGreaterThan(0);
    expect(seconds).toBeLessThanOrEqual(600);
  });
});

describe("セッションのモデル: 箇条書きの項目と元の文", () => {
  it("交換時の client_id と redirect_uri の項目は、項目自体の語を持たず、リスト冒頭の MUST から強さを導く", () => {
    for (const id of ["rfc6749/token-request/client-id-match", "rfc6749/token-request/redirect-uri-match"]) {
      const r = requirement(id);
      expect(r?.keyword, id).toBe("語なし");
      expect(r?.leadIn, id).toBe("rfc6749/token-request/lead-in");
      expect(r === undefined ? undefined : Requirement.effectiveObligation(sessionModule.requirements, r), id).toBe("必須");
    }
    expect(requirement("rfc6749/token-request/lead-in")).toMatchObject({ keyword: "MUST", quote: "The authorization server MUST:" });
  });

  it("元の文だけを根拠にした制約を残さず、項目の要求に結ぶ", () => {
    const leads = new Set<string>(sessionModule.requirements.flatMap((r): readonly string[] => (r.leadIn === undefined ? [] : [r.leadIn])));
    expect(leads.size).toBeGreaterThan(0);
    for (const u of uses) {
      for (const id of requirementIdsIn(u.meta.basis)) expect(leads.has(id), `${u.meta.id} ${id}`).toBe(false);
    }
  });

  it("クライアント認証を求める要求は、制約と不変条件を持ち、未対応の一覧に載せない。OpenID Connect の認証リクエストに対するコードの確認と、HTTP と総当たり攻撃の要求は、理由つきで載せる", () => {
    const listed = new Map<string, UnaddressedDef>(sessionModule.unaddressed.map((u): [string, UnaddressedDef] => [u.requirement, u]));
    for (const id of [
      "rfc6749/token-request/require-client-auth",
      "rfc6749/token-request/authenticate-client",
      "oidc-core/token-request/client-auth",
    ]) {
      expect(listed.has(id), id).toBe(false);
      expect(uses.some((u) => requirementIdsIn(u.meta.basis).includes(id) && isApplied(u)), id).toBe(true);
      expect(uses.some((u) => requirementIdsIn(u.meta.basis).includes(id) && u.kind === "invariant"), id).toBe(true);
    }
    for (const id of [
      "oidc-core/token-request/oidc-request",
      "rfc6749/token-error/invalid-client-401-must",
      "rfc6749/client-password/brute-force",
      "rfc6749/client-password/not-in-uri",
      "rfc6749/client-password/basic-support",
    ]) {
      expect(listed.get(id), id).toBeDefined();
      expect(listed.get(id)?.reason.length, id).toBeGreaterThan(10);
    }
  });
});

describe("セッションのモデル: 判断の根拠と適用しない要求", () => {
  it("prompt の未知の値の拒否は、エラーか無視かを選ばせる MAY の要求と、拒否を選ぶ設計判断を根拠にする", () => {
    expect(requirementIdsOf("session/prompt/unknown-value-rejected")).toContain("oidc-core/prompt/unknown-value");
    expect(decisionIdsOf("session/prompt/unknown-value-rejected")).toEqual(["saniwa/prompt/reject-unknown-value"]);
    expect(useOf("session/prompt/unknown-value-rejected")?.kind).toBe("match");
  });

  it("状態が違うリクエストの拒否は、match 全体の根拠として設計判断に結ぶ", () => {
    for (const id of ["session/operation/pending-only", "session/cancel/pending-only", "session/complete/pending-only"]) {
      expect(useOf(id)?.kind, id).toBe("match");
      expect(decisionIdsOf(id), id).toEqual(["saniwa/request/pending-only"]);
    }
  });

  it("適用しない要求の一覧に載せた要求は、OP が主体か主体が明示されていない必須の要求ではなく、どの制約も参照しない", () => {
    expect(sessionModule.notApplied.length).toBeGreaterThan(0);
    const referenced = new Set(uses.flatMap((u) => requirementIdsIn(u.meta.basis)));
    for (const n of sessionModule.notApplied) {
      const r = requirement(n.requirement);
      expect(r !== undefined && Requirement.needsAddressing(sessionModule.requirements, r), n.requirement).toBe(false);
      expect(referenced.has(n.requirement), n.requirement).toBe(false);
      expect(n.reason.length, n.requirement).toBeGreaterThan(10);
    }
  });

  it("適用しない要求の一覧から1件外すと、参照されない要求として検査に失敗する", () => {
    const [, ...rest] = sessionModule.notApplied;
    const r = check({ ...sessionModule, notApplied: rest });
    expect(r.ok ? [] : r.error.map((e) => e.kind)).toContain("unreferencedRequirement");
  });

  it("主体が明示されていない必須の要求は、原文の主体のまま、制約と不変条件か理由つきの未対応の一覧で扱う", () => {
    const unstated = sessionModule.requirements.filter((r) => r.subject === "明示なし" && Requirement.needsAddressing(sessionModule.requirements, r));
    expect(unstated.map((r) => r.id).sort()).toEqual(
      expect.arrayContaining([
        "oidc-core/redirect-uri/exact-match",
        "rfc6749/code/expire-shortly",
        "rfc6749/error-response/error-code",
        "rfc6749/redirect-endpoint/no-fragment",
        "rfc9700/authorization-response/no-unencrypted",
      ]),
    );
    const listed = new Set<string>(sessionModule.unaddressed.map((u) => u.requirement));
    for (const r of unstated) {
      const handled = uses.some((u) => requirementIdsIn(u.meta.basis).includes(r.id)) || listed.has(r.id);
      expect(handled, r.id).toBe(true);
    }
  });
});

describe("セッションのモデル: 適用の見直し", () => {
  it("判断の例外は、検査用の履歴を作る関数だけである", () => {
    expect(analyzeJudgement(sessionModule).exceptions.map((e) => e.fn).sort()).toEqual(["eventsOf", "issuanceOf"]);
  });

  it("コードの交換の検証は、トークンリクエストの検証全体を要求どおりには適用しない。認証済みのクライアントへの発行の確認は要求どおりに適用し、公開クライアントの client_id への発行の確認は一部の適用にとどめる", () => {
    for (const id of ["session/exchange/client-id-match", "session/exchange/redirect-uri-match", "session/exchange/verifier-match"]) {
      for (const b of useOf(id)?.meta.basis ?? []) {
        if (b.kind === "requirement") expect(b.id, id).not.toBe("oidc-core/token-request/validate");
      }
    }
    const client = useOf("session/exchange/client-id-match")?.meta.basis ?? [];
    const treatment = client.flatMap((b) => (b.kind === "requirement" && b.id === "oidc-core/token-request/code-issued-to-client" ? [b.treatment.kind] : []));
    expect(treatment).toEqual(["asRequired"]);
    const publicClient = useOf("session/exchange/public-client-id-match")?.meta.basis ?? [];
    expect(requirementIdsIn(publicClient)).not.toContain("oidc-core/token-request/code-issued-to-client");
    const publicTreatment = publicClient.flatMap((b) => (b.kind === "requirement" && b.id === "rfc6749/token-request/client-id-match" ? [b.treatment.kind] : []));
    expect(publicTreatment).toEqual(["partial"]);
  });

  it("code_challenge の紐づけは、code_challenge_method を保持しないため、一部の適用にとどめる", () => {
    const bound = useOf("session/invariant/exchange-bound")?.meta.basis ?? [];
    const binding = bound.flatMap((b) => (b.kind === "requirement" && b.id === "rfc7636/code-challenge/bind-to-code" ? [b.treatment.kind] : []));
    expect(binding).toEqual(["partial"]);
  });

  it("prompt=none のエラーの不変条件は、エラーを返したことまで確認する", () => {
    const inv = sessionModule.invariants.find((i) => i.name === "nonePendingNever");
    expect(JSON.stringify(inv?.formula)).toContain("Redirected");
  });

  it("適用する制約に数えるのは、規則・アクション・型・定数・外部関数にある制約だけである", () => {
    for (const u of uses) {
      if (u.kind === "invariant" || u.kind === "typeAbstraction" || u.kind === "fnAbstraction") expect(isApplied(u), u.meta.id).toBe(false);
    }
    expect(uses.filter(isApplied).every((u) => ["rule", "action", "type", "constant", "extern"].includes(u.site))).toBe(true);
  });

  it("モデル全体が静的検査を通る", () => {
    const r = check(sessionModule);
    expect(r.ok ? [] : r.error.map((e) => `${e.kind} ${e.location}: ${e.message}`)).toEqual([]);
  });
});
