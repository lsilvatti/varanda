# Documentation

Much of Varanda is written by coding agents, and an agent starts every session knowing only what the repository tells it. A decision that lives in a conversation is lost when the conversation ends. Documentation is therefore part of the product: a change is finished only when the documents describe the project as it now is.

## Where each thing goes

Each fact has one home. Other documents link to it instead of repeating it, so that it can never disagree with itself.

| What changed or was decided                                | Where it goes               |
| ---------------------------------------------------------- | --------------------------- |
| A word the project uses with a specific meaning            | `GLOSSARY.md`               |
| How the system works now, and why                          | `docs/architecture.md`      |
| A decision that meets the ADR test below                   | A new file in `docs/adr/`   |
| Installing, configuring, updating or recovering Varanda    | `docs/operations.md`        |
| Commands, or the steps to extend the code                  | `docs/development.md`       |
| What to test and how                                       | `docs/testing.md`           |
| A rule every change must follow, or a trap that costs time | `AGENTS.md`                 |
| What Varanda offers to someone who has never seen it       | `README.md`                 |
| Why a particular line of code is the way it is             | A comment next to that line |

Create a new document only when a subject has its own readers or its own moment of use. Then add it to `AGENTS.md`, saying what it holds and when to read it, because agents do not find documents that nothing points to.

## When to write an ADR

Write one when all three are true:

1. **Hard to reverse**: changing it later has a real cost.
2. **Surprising**: someone reading the code would ask why it is done this way.
3. **A trade-off**: there were real alternatives, and one was chosen for specific reasons.

When one of them is missing, a sentence in `docs/architecture.md` is enough.

- Name the file with the next number and the decision itself, such as `0004-core-logic-owns-its-interfaces.md`.
- Start with one short paragraph: the context, the decision and the reason. Add "Considered Options" and "Consequences" only when they tell the reader something more.
- Record rejected options that someone is likely to suggest again.
- Correct wording freely, but never rewrite a decision. When it changes, write a new ADR and add `Superseded by ADR NNNN` at the top of the old one.

## How to write

- Write in English, in short sentences and plain words, using the terms in `GLOSSARY.md`.
- Give the reason along with the rule. A reader who knows why can handle the case the rule did not foresee.
- Describe the present. Mark anything not built yet as "Planned", and leave the history to Git.
- Write down what the code cannot show: reasons, limits, traps and steps outside the repository. Leave out what is quicker to read in the code, such as lists of files or dependencies.
- Be concrete: name the command, the path and the value.
- Run every command and procedure before documenting it.
- Record only reasons that were actually given. When the reason is unknown, ask the maintainer or leave it out.

## Before finishing a change

1. Search the documents for whatever you renamed, moved, added or removed, and correct each mention.
2. Go through the table above and update every row that applies.
3. Turn "Planned" into a description of the present for whatever is now built, including the status at the top of `AGENTS.md` and `README.md`.
4. Follow the links and paths you touched, to confirm that they exist.

A change that needs none of this is fine. In that case, say so when presenting it.
