import { expect, it } from "vitest";
import { httpKeys, httpScenarios, observeHttp, referenceServer } from "./support/http-cases.ts";

it("HTTP の適合検査の表は、基準とする TypeScript のサーバーの応答と一致し、同じ入力に同じ応答を返す", async () => {
  const keys = httpKeys();
  const server = await referenceServer(keys);
  try {
    const seen = await observeHttp(server.port, keys);
    expect(Object.keys(seen).length).toBe(httpScenarios.flatMap((x) => [x, ...x.steps.filter((given) => given.front !== true)]).length);
    expect(await observeHttp(server.port, keys)).toEqual(seen);
  } finally {
    await server.close();
  }
});
