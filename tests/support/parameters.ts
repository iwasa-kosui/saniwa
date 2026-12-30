import * as $ from "../../generated/typescript/runtime.ts";
import * as s from "../../generated/typescript/session.ts";

/** 認可リクエストのうち、試験で変えないパラメーター */
export const plainParameters = {
  nonce: $.some(s.Nonce.from("n-1")),
  clientState: $.some(s.ClientState.from("state-1")),
  challengeMethod: s.ChallengeMethodParam.from("S256"),
  responseType: s.ResponseTypeParam.from("code"),
  scope: s.ScopeParam.from("openid"),
  requestObject: s.RequestObjectUse.Absent,
  malformed: false,
};
