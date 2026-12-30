import { expect, it } from "vitest";
import { httpKeys, httpScenarios, observeHttp, referenceServer } from "./support/http-cases.ts";

it("HTTP の適合検査の表は、基準とする TypeScript のサーバーの応答と一致し、同じ入力に同じ応答を返す", async () => {
  const keys = httpKeys();
  const server = await referenceServer(keys);
  try {
    const seen = await observeHttp(server.port, keys);
    expect(Object.keys(seen).length).toBe(httpScenarios.flatMap((x) => [x, ...x.steps.filter((given) => given.front !== true && given.mayClose !== true)]).length);
    expect(await observeHttp(server.port, keys)).toEqual(seen);
    const optional = httpScenarios.flatMap((x) => x.steps.filter((given) => given.undecodable === true)).length;
    expect(optional).toBeGreaterThan(5);
    expect(Object.keys(await observeHttp(server.port, keys, httpScenarios, { mayRefuseUndecodable: true })).length).toBe(Object.keys(seen).length - optional);
  } finally {
    await server.close();
  }
});
