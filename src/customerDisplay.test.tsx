import { expect, it } from "vitest";
import { customerDisplay } from "./customerDisplay";

it("hides card endpoints in nested diagnostics, errors and bare hostnames", () => {
  const diagnostics = JSON.stringify({
    base_url: "https://aicodelink.top/v1",
    error: "connect sub.ai8888.shop:443 failed",
    nested: { url: "https://sub.995579.xyz/v1/responses?trace=1" },
  });
  const display = customerDisplay(diagnostics);
  expect(display).not.toMatch(/aicodelink|ai8888|995579/);
  expect(display).toContain("[卡密服务]");
  expect(customerDisplay("https://www.cctq.ai/v1/models")).not.toContain(
    "cctq",
  );
});
it("preserves public shop, user configured direct providers and local proxy addresses", () => {
  for (const value of [
    "https://qmb3568-shop.cpolar.cn/",
    "https://api.deepseek.com/v1",
    "127.0.0.1:7890",
    "ModelHub_开发组",
  ])
    expect(customerDisplay(value)).toBe(value);
});
