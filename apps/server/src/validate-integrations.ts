import { createExpressions } from "./adapters/expressions.ts";
import { validateReadyMadeIntegrations } from "./integrations/validate-ready-made.ts";

const report = await validateReadyMadeIntegrations({ readAnswers: createExpressions() });

for (const error of report.registryErrors) {
  console.error(`FAIL [registry]: ${error}`);
}

for (const result of report.results) {
  if (result.ok) {
    console.log(`PASS ${result.id}`);
  } else {
    console.error(`FAIL ${result.id}`);
    for (const error of result.errors) {
      console.error(`  - ${error}`);
    }
  }
}

if (!report.ok) {
  process.exitCode = 1;
}
