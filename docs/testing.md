# Testing

Tests exist to catch broken behavior. Each one should fail for a reason a user or maintainer would care about; coverage is not a target.

| Level      | Tool       | Covers                                                                                   |
| ---------- | ---------- | ---------------------------------------------------------------------------------------- |
| Unit       | Vitest     | Logic: rules, calculations, state transitions                                            |
| API        | Vitest     | Routes against a real temporary SQLite database: validation, access control, persistence |
| UI         | Vitest     | A few simple tests of what a component shows and how it responds                         |
| End-to-end | Playwright | Essential user flows, and that the UI is in place                                        |

## Guidelines

- Write the test first for logic and for bug fixes.
- Test through the public interface, so refactoring leaves tests untouched.
- Test each rule once, at the lowest level that can prove it.
- Let trivial code, such as pass-through functions and static markup, be covered by the tests of whatever uses it.
- Replace only what is outside our control, such as the network and the clock. Routes are tested with the real database, while core rules may use small in-memory versions of their ports. Password hashing is slow on purpose, so other tests use a fast stand-in.

## Shared setup

- `createTestApp` in `apps/server/src/test-app.ts` builds the whole server on a temporary database, with a clock the test moves Checks that always succeed, and a Glances and a Portainer that answer only to the password or key "secret". Every login with a session is refused. Its `logIn` returns the Administrator's cookie.
- `createSelfSignedCertificate` in `apps/server/src/adapters/test-certificate.ts` is for a stand-in that answers over HTTPS. It needs `openssl`.
- End-to-end tests import `test` from `e2e/test.ts`, which answers in place of the collection of icons and of the weather, so that none depends on the internet. `serveIcons` puts icons in it, and `serveWeather` changes the forecast.
- End-to-end tests ask for reduced motion in `playwright.config.ts`, so that positions and colors can be measured at once. `e2e/motion.spec.ts` is the exception, and tests the motion itself.
- `e2e/glances.ts` starts a small stand-in for Glances, whose answers the test changes.
- `openSection` in `e2e/settings.ts` opens a section of the Settings at any width.
- End-to-end tests share one installation, which can be set up only once. `first-visit.spec.ts` does that and always runs first. Every other test logs in with the password in `e2e/administrator.ts`.
- An end-to-end test that changes the Page over the API adds its Blocks to the ones already there, puts the Page back at the end and checks that the answer was successful. Saving a Page without a Block deletes the images, passwords and keys of that Block, so the earlier Page is then refused.
