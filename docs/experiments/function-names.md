# Can a check tell whether a function name says what it does?

Keep action names a review question. The existing `Async` suffix check has a mechanical answer; it doesn't say what gets awaited.
At the call site, `createBackupFilename()` tells us a new name is generated. The result can still be `filename`.

## What we tried

We read named callables across the starter, including scripts, ESLint rules, tests and configuration.
In a scratch TypeScript 5.9.3 AST prototype, we paired eight rename cases with thirteen names to keep.
We used the observed `sessionAsync` and recreated the earlier `authConfig()` spelling from `createAuthConfig()`.
Other cases included `s3Options`, `enclosingFunction`, and an image lookup wrapped in a factory call.

- The existing async-declaration selector caught neither auth example.
  `sessionAsync` already ends in `Async` and `authConfig()` is synchronous.
- Matching an exact callable name in its owning file caught both and missed the other six rename cases by design.
  The `authConfig` result variable and the same-named method on an external adapter didn't match.
- An advisory first-word list stripped `Async` or `Sync`.
  It found seven of the eight rename cases, missing the factory-wrapped callable.
  It flagged five names to keep: `storage.file`, `router`, `logger.error`, `requiredEnv`, and the adapter method.
  On the starter it also flagged `backupDatabaseAsync`, where “backup” reads as the action.
  HTTP handlers and JSX components weren't candidates.

## Decision

Ship neither prototype. The exact match blocks only two old spellings, not the next unclear helper.
The advisory list can't tell a noun from a verb in context or tell when a framework owns the name.
Use call-site review to distinguish reading settings, generating a value, finding an optional match, and validating untrusted input.
For example, `tryDetectImageExtensionAsync(file)` makes it clear we don't just read the filename suffix.
Keep established interfaces and conventions, including HTTP handlers, JSX components, `router`, and `storage.file`.
Revisit enforcement if a recurring mistake has a structural marker we can test against valid neighbors.
