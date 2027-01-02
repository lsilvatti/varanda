# Testing

Tests exist to catch broken behavior. Each one should fail for a reason a user or maintainer would care about; coverage is not a target.

| Level      | Tool       | Covers                                                                                                                                                |
| ---------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit       | Vitest     | Logic: rules, calculations, state transitions                                                                                                         |
| API        | Vitest     | Routes against a real temporary SQLite database: validation, access control, persistence                                                              |
| UI         | Vitest     | Focused tests of what a component shows and how it responds                                                                                           |
| Contract   | Vitest/CLI | `customization.test.ts` (CSS variables and `varanda-` classes vs `docs/wiki/customization.md`) and `pnpm validate:integrations` (fixtures + JMESPath) |
| End-to-end | Playwright | Essential user flows, layout invariants across viewports/200% zoom, and that the UI is in place                                                       |

## Guidelines

- Write the test first for logic and for bug fixes.
- Test through the public interface, so refactoring leaves tests untouched.
- Test each rule once, at the lowest level that can prove it.
- Let trivial code, such as pass-through functions and static markup, be covered by the tests of whatever uses it.
- Replace only what is outside our control, such as the network and the clock. Routes are tested with the real database, while core rules may use small in-memory versions of their ports. Password hashing is slow on purpose, so other tests use a fast stand-in.
- Respect the Biome import boundary in server tests: `.test.ts` files inside `apps/server/src/<module>/` cannot import adapters or `@jmespath-community/jmespath`. Put worker/adapter integration tests in `apps/server/src/adapters/`.

## Shared setup

- `createTestApp` in `apps/server/src/test-app.ts` builds the whole server on a temporary database, with a clock the test moves, Checks that always succeed, and a Glances and a Portainer that answer only to the password or key `"secret"`. Every login with a session is refused. Its `logIn` returns the Administrator's cookie, and `app` takes whoever sends it as having given the Editing Password. `lockedApp` does not.
- `createSelfSignedCertificate` in `apps/server/src/adapters/test-certificate.ts` is for a stand-in that answers over HTTPS. It needs `openssl`.
- End-to-end tests import `test` from `e2e/test.ts`, which answers in place of the collection of icons and of the weather, so that none depends on the internet. `serveIcons` puts icons in it, and `serveWeather` changes the forecast.
- End-to-end tests ask for reduced motion in `playwright.config.ts`, so that positions and colors can be measured at once. `e2e/motion.spec.ts` is the exception, and tests the motion itself.
- `e2e/glances.ts` starts a small stand-in for Glances, whose answers the test changes.
- `openSection` in `e2e/settings.ts` opens a section of the Settings at any width.
- End-to-end tests share one installation, which can be set up only once. `first-visit.spec.ts` does that and always runs first. Every other test uses `logIn` from `e2e/administrator.ts`, which also unlocks editing, and sends `editingHeaders` with the changes it requests by itself.

## End-to-end pitfalls

- **New required fields on `serviceSchema` or `groupSchema`**: `e2e/collapse.spec.ts`, `e2e/custom-code.spec.ts` and `e2e/motion.spec.ts` construct Services by hand and send `PUT /api/page` without type-checking the literal. When a field becomes required, the `PUT` fails with `400` and the spec fails later on an empty Page; update those payloads first (`grep -rn checkAddress e2e`).
- **Hidden Settings sections stay in the DOM**: all 7 sections remain mounted while one is open (`e2e/settings.spec.ts` checks the link count). A screen-wide locator such as `.varanda-choice-option` also matches controls inside hidden sections whose height is `0`; scope to the open panel or add `:visible`.
- **Single shared port (`3100`)**: `playwright.config.ts` and several specs use port `3100` with a single worker, so two runs in the same checkout collide.
- **Hosts without Chromium system libraries (`libnspr4.so`)**: never skip `pnpm test:e2e`; run Playwright inside `mcr.microsoft.com/playwright:v1.66.1-noble` as shown in [Development](development.md#running-the-e2e-tests).
