const { issuer, clientId, redirectUri } = document.body.dataset;
const results = document.querySelector("#results");
const storageKey = "saniwa-cors-check";
const discoveryUrl = `${issuer}/.well-known/openid-configuration`;

const show = (line) => {
  const item = document.createElement("li");
  item.textContent = line;
  results.append(item);
};

const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
const bytesOf = (text) => Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (character) => character.charCodeAt(0));
const jsonOf = (part) => JSON.parse(new TextDecoder().decode(bytesOf(part)));
const randomText = () => base64url(crypto.getRandomValues(new Uint8Array(32)));

const membersOf = async (response) => {
  try {
    const body = await response.json();
    return typeof body === "object" && body !== null ? body : {};
  } catch {
    return {};
  }
};

const send = async (target, kind, url, init) => {
  const label = `対象: ${target} / 要求: ${kind}`;
  try {
    const response = await fetch(url, init);
    const body = await membersOf(response);
    const headers = [...response.headers].map(([name, value]) => `${name}: ${value}`).join(", ");
    const error = typeof body.error === "string" ? body.error : "なし";
    show(`${label} / 結果: HTTP ${response.status} / ヘッダー: ${headers || "なし"} / error: ${error}`);
    return { ok: response.ok, body };
  } catch (failure) {
    show(`${label} / 結果: ${failure.name} / ヘッダー: 読み取り不可 / error: 読み取り不可`);
    return undefined;
  }
};

const tokenRequest = (code, verifier) => ({
  method: "POST",
  body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: redirectUri, client_id: clientId, code_verifier: verifier }),
});

const userInfoRequest = (token) => ({ method: "GET", headers: { authorization: `Bearer ${token}` } });

const probe = async () => {
  results.replaceChildren();
  const token = tokenRequest(randomText(), randomText());
  const userInfo = userInfoRequest(randomText());
  await send("Discovery", "GET", discoveryUrl);
  await send("JWKS", "GET", `${issuer}/jwks`);
  await send("トークンエンドポイント", "POST (フォーム形式)", `${issuer}/token`, token);
  await send("UserInfo エンドポイント", "GET (Bearer)", `${issuer}/userinfo`, userInfo);
  await send("トークンエンドポイント", "POST (フォーム形式、credentials: include)", `${issuer}/token`, { ...token, credentials: "include" });
  await send("UserInfo エンドポイント", "GET (Bearer、credentials: include)", `${issuer}/userinfo`, { ...userInfo, credentials: "include" });
  await send("認可エンドポイント", "GET (fetch)", `${issuer}/authorize`);
};

const login = async () => {
  results.replaceChildren();
  const discovery = await send("Discovery", "GET", discoveryUrl);
  if (discovery === undefined) return;
  if (discovery.body.issuer !== issuer) return show("Discovery の issuer が一致しないため、処理を中止しました。");
  const attempt = { state: randomText(), nonce: randomText(), verifier: randomText() };
  const challenge = base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(attempt.verifier))));
  sessionStorage.setItem(storageKey, JSON.stringify(attempt));
  const destination = new URL(discovery.body.authorization_endpoint);
  destination.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid profile",
    state: attempt.state,
    nonce: attempt.nonce,
    code_challenge: challenge,
    code_challenge_method: "S256",
  }).toString();
  location.assign(destination);
};

const signatureVerified = async (header, payload, signature, keys) => {
  const { alg, kid } = jsonOf(header);
  const jwk = keys.find((candidate) => candidate.kid === kid);
  if (alg !== "RS256" || jwk === undefined) return false;
  const algorithm = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
  const key = await crypto.subtle.importKey("jwk", jwk, algorithm, false, ["verify"]);
  return crypto.subtle.verify(algorithm, key, bytesOf(signature), new TextEncoder().encode(`${header}.${payload}`));
};

const verifyIdToken = async (idToken, jwks, nonce) => {
  const label = "対象: ID Token / 要求: 検証";
  try {
    const [header, payload, signature] = idToken.split(".");
    const verified = await signatureVerified(header, payload, signature, jwks.keys);
    const claims = jsonOf(payload);
    const audience = Array.isArray(claims.aud) && claims.aud.length === 1 ? claims.aud[0] : claims.aud;
    const matched = (condition) => (condition ? "一致" : "不一致");
    const issuerMatched = claims.iss === issuer;
    const audienceMatched = audience === clientId;
    const nonceMatched = claims.nonce === nonce;
    const unexpired = typeof claims.exp === "number" && claims.exp > Date.now() / 1000;
    show(`${label} / 結果: 署名の検証 ${verified ? "成功" : "失敗"}, iss ${matched(issuerMatched)}, aud ${matched(audienceMatched)}, nonce ${matched(nonceMatched)}, exp ${unexpired ? "有効期限内" : "有効期限切れ"}`);
    return verified && issuerMatched && audienceMatched && nonceMatched && unexpired ? claims : undefined;
  } catch (failure) {
    show(`${label} / 結果: ${failure.name}`);
    return undefined;
  }
};

const receive = async () => {
  const query = new URLSearchParams(location.search);
  history.replaceState(null, "", location.pathname);
  const attempt = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
  sessionStorage.removeItem(storageKey);
  const stateMatched = attempt !== null && query.get("state") === attempt.state;
  const issuerMatched = query.get("iss") === issuer;
  show(`対象: 認可レスポンス / 要求: 照合 / 結果: state ${stateMatched ? "一致" : "不一致"}, iss ${issuerMatched ? "一致" : "不一致"}`);
  if (!stateMatched || !issuerMatched) return;
  const error = query.get("error");
  if (error !== null) return show(`対象: 認可レスポンス / 要求: 受信 / error: ${error}`);
  const code = query.get("code");
  if (code === null) return show("対象: 認可レスポンス / 要求: 受信 / 結果: code がありません");

  const discovery = await send("Discovery", "GET", discoveryUrl);
  if (discovery === undefined) return;
  if (discovery.body.issuer !== issuer) return show("Discovery の issuer が一致しないため、処理を中止しました。");
  const { token_endpoint: tokenEndpoint, jwks_uri: jwksUri, userinfo_endpoint: userInfoEndpoint } = discovery.body;
  const tokens = await send("トークンエンドポイント", "POST (フォーム形式)", tokenEndpoint, tokenRequest(code, attempt.verifier));
  if (tokens === undefined || !tokens.ok) return;
  const jwks = await send("JWKS", "GET", jwksUri);
  if (jwks === undefined || !jwks.ok) return;
  const claims = await verifyIdToken(tokens.body.id_token, jwks.body, attempt.nonce);
  if (claims === undefined) return;
  const userInfo = await send("UserInfo エンドポイント", "GET (Bearer)", userInfoEndpoint, userInfoRequest(tokens.body.access_token));
  if (userInfo === undefined || !userInfo.ok) return;
  const subjectMatched = typeof claims.sub === "string" && userInfo.body.sub === claims.sub;
  show(`対象: UserInfo / 要求: sub の照合 / 結果: sub ${subjectMatched ? "一致" : "不一致"}`);
};

document.querySelector("#probe").addEventListener("click", probe);
document.querySelector("#login").addEventListener("click", login);
if (location.pathname === new URL(redirectUri).pathname) await receive();
