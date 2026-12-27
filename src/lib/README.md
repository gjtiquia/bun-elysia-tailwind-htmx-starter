# Portable packages

This is a personal collection, not a shared folder for application code.
Only add a package here with explicit approval. Keep application helpers with the feature or subsystem that needs them.

Copy the package directory, its tests and any listed dependencies together. Keep sibling directories side by side.
Packages may depend on each other, not on application code or project test helpers.
List dependencies in the package README so another project knows what to copy.

- [bun-storage](bun-storage/README.md) opens local and S3 files, lists keys and serves downloads. Requires `try-catch`.
- [env](env/index.ts) reads required settings from `process.env`.
- [logger](logger/index.ts) marks operational messages and forwards the original arguments to the console.
- [try-catch](try-catch/index.ts) adapts throwing APIs to errors as values.

Run the colocated examples with Bun, for example `bun test ./src/lib/logger`.
