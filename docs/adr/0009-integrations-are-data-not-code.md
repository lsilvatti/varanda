# Integrations are data, not code

An Integration reads figures from the program behind a Service. Programs differ in how they are asked and in how they answer, and there are too many for one maintainer to write code for each. An Integration is therefore a definition in JSON: where the key goes, which routes to ask, and expressions in [JMESPath](https://jmespath.org) that take the figures and one list from the answers. Whoever runs something else can write one without waiting for a release, and whoever receives one can read what it asks before giving it a key.

## Considered Options

- **Code for each Service**: covers any API, but everything depends on a release and on the maintainer. Homepage works this way, and 50 of its 165 widgets have their own way of reaching the API.
- **Plugins in JavaScript**: no limits, but it is code from strangers running beside every key.
- **Clicks only, without expressions**: the simplest, but filtering and calculating a progress would need code.
- **JSONata for the expressions**: easier to read, but it had critical advisories for running code from an expression, and an endless expression blocked the process in a trial.
- **CEL for the expressions**: counts and filters, but has no sum without an extension.

## Consequences

- The definitions that come with Varanda and those of the Administrator have the same format and the same rules. The one exception is a login with a session, which needs code of Varanda. Only a ready-made definition can name one, and a definition from outside that calls itself ready-made is refused.
- The danger is a valid definition that asks for the wrong thing, so the format has little room for it: only `GET`, paths below the address of the Service, one header at most and only for the key, and none that disguises a request. An unknown property refuses the whole definition instead of being ignored.
- These rules cannot tell whether a `GET` causes an action in some program. A person has to read the routes, so they are always shown.
- An expression in JMESPath can define neither loops nor functions. No advisory was found for it, which does not prove that it is safe, so expressions have a maximum length, must run in a thread of their own that is stopped when it takes too long, and never see the key.
- What the format cannot express is not supported: actions, charts, images and links. If a common Service needs code of its own, the format is reviewed first.
- Changing the format or the language of the expressions later would break the definitions people share. A definition says its `integrationFormat`, and a newer one is refused.
