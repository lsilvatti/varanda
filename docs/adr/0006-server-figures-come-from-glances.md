# Server figures come from Glances

The Page will show processor, memory, GPU and disk figures for any GPU vendor. Varanda reads them from the HTTP API of [Glances](https://glances.readthedocs.io), which the Administrator runs on the server being observed. Glances already supports NVIDIA, AMD and Intel GPUs, works when Varanda runs on another machine, and keeps access to the host out of the Varanda container, which also holds the passwords and keys. As with every outside tool, the core declares the interface it needs and Glances is one adapter ([ADR 0004](0004-core-logic-owns-its-interfaces.md)).

## Considered Options

- **Varanda reads the host itself**: one container fewer, but every GPU vendor needs its own code and extra privileges, and only the machine running Varanda could be shown.
- **Beszel**: also covers the three vendors, but it documents no dedicated API and warns that the structure other programs read may change in minor releases.

## Consequences

- The figures are optional: without Glances, the rest of the Page works.
- Glances does not need the Docker socket for these figures, so the instructions must leave it out ([ADR 0003](0003-no-docker-socket-access.md)).
- Glances only sees disks that are mounted into its container.
- The Glances API has no password by default, so the instructions must say how to protect it.
