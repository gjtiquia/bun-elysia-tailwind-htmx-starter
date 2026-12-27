# Portable packages

This is a personal collection, not a shared folder for application code.
Only add a package here with explicit approval. Keep application helpers with the feature or subsystem that needs them.

Copy a package directory, including its tests, into another project. Import from the directory.
Each package stands alone without the rest of the starter or its dependencies.

- [env](env/index.ts) reads required settings from `process.env`.
- [logger](logger/index.ts) marks operational messages and forwards the original arguments to the console.
- [try-catch](try-catch/index.ts) adapts throwing APIs to errors as values.

Run the colocated examples with Bun, for example `bun test ./src/lib/logger`.
