# Portable packages

This is a personal collection, not a shared folder for application code.
Only add a package here with explicit approval. Keep application helpers with the feature or subsystem that needs them.

Copy the package directory, its tests and any listed dependencies together. Keep sibling directories side by side.
Packages may depend on each other, not on application code or project test helpers.
List dependencies in the package README so another project knows what to copy.

## Runtime compatibility

| Package                                | Server (Bun) | Browser | Purpose                                                                        |
| -------------------------------------- | ------------ | ------- | ------------------------------------------------------------------------------ |
| [bun-storage](bun-storage/README.md)   | Yes          | No      | Opens local/S3 files, lists keys and serves downloads. Requires `try-catch`.   |
| [env](env/index.ts)                    | Yes          | No      | Reads required settings from `process.env`.                                    |
| [logger](logger/index.ts)              | Yes          | Yes     | Marks operational messages and forwards the original arguments to the console. |
| [resend-email](resend-email/README.md) | Yes          | No      | Sends HTML and plain text with Resend. Requires `try-catch`.                   |
| [try-catch](try-catch/index.ts)        | Yes          | Yes     | Adapts throwing APIs to errors as values.                                      |

For example, in a browser you can check `const { error } = await tryCatchAsync(() => image.decode())` before showing a preview.

Run the colocated examples with Bun, for example `bun test ./src/lib/logger`.
