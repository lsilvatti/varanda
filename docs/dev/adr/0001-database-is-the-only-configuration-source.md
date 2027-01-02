# The database is the only configuration source

Many homelab dashboards are configured through versionable YAML files. Varanda is configured through its UI and stored in SQLite, because keeping files and a UI in sync creates conflicts with no obvious winner. Backup and migration are covered by a JSON Export that can be imported again.

## Considered Options

- **YAML files as the source**: works well with Git, but rules out UI editing or forces Varanda to rewrite hand-edited files.
- **Files and database, synchronized**: every divergence needs a conflict rule that users have to learn.

## Consequences

- An Export is a snapshot. Editing the file changes nothing until it is imported.
- An Import replaces the whole Configuration, because merging would create duplicates and conflicts. The database is copied first.
- JSON was chosen over YAML because it needs no extra parser and is validated by the same schemas as the API.
