import { expect, test } from "vitest";
import { modelName } from "./model-name.ts";

test.each([
  ["Intel(R) Core(TM) i7-8700K CPU @ 3.70GHz", "Intel Core i7-8700K"],
  ["Intel(R) Xeon(R) CPU           E5-2670 0 @ 2.60GHz", "Intel Xeon E5-2670 0"],
  ["AMD Ryzen 7 5800X 8-Core Processor", "AMD Ryzen 7 5800X"],
  ["AMD Ryzen(TM) 5 5600G with Radeon Graphics", "AMD Ryzen 5 5600G with Radeon Graphics"],
  ["ARMv7 Processor rev 3 (v7l)", "ARMv7 Processor rev 3 (v7l)"],
  ["  Cortex-A76  ", "Cortex-A76"],
])("cleans %s", (written, clean) => {
  expect(modelName(written)).toBe(clean);
});

test.each(["", "   ", "CPU @ 2.00GHz"])("finds no model in %j", (written) => {
  expect(modelName(written)).toBeNull();
});
