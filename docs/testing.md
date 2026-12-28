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
- Replace only what is outside our control, such as the network and the clock. Use the real database. Password hashing is slow on purpose, so other tests use a fast stand-in.
