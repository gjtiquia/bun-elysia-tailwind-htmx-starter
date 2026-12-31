# Experiments

Read these before repeating a comparison. They record what we tried, not requirements for every project.

- [Schema changes](schema-changes.md): what did push preserve, when could old code write, and how long did writers wait?
- [Image processing](image-processing.md): what did resizing before upload save, and when did it cost more?
- [Browser navigation](browser-navigation.md): when did hover, repeat visits and Back save requests or show old data?
- [Development ports](development-ports.md): how do concurrent checkouts keep their URLs and sessions separate?
- [Route boundaries](route-boundaries.md): which misplaced handlers and schema splits can lint catch?
- [Email sign-in](email-sign-in.md): what did the SDKs, local inbox and real database actually do?
- [SQLite backups](sqlite-backups.md): what survives a live snapshot, interrupted app and restore across machines?
- [Logging](logging.md): where did private data show up, and which layer should report a failure?
- [Removing examples](removing-examples.md): what still needs to work after deleting some or all of the examples?
- [Tool ownership](tool-ownership.md): did moving tests beside commands and rules reduce unrelated edits?
- [Feature extensions](agent-extensions.md): did new checks change what fresh agents submitted?
- [Engineering feedback](engineering-feedback.md): which review corrections can tools and examples prevent?
- [Function names](function-names.md): can a check tell whether a name describes an action?
- [Happy DOM](happy-dom.md): which browser checks could run faster without Chromium?
- [S3 emulators](s3-emulators.md): what does the local S3 suite prove, and why doesn't it require Docker?
- [SQLite drivers](sqlite-drivers.md): which transaction callbacks roll back after an awaited write?
- [Storage abstractions](storage-abstractions.md): what does Bun already handle for local and remote files?

## When to write a note

Keep evidence that could save someone a substantial investigation or explain a surprising result.
A failed prototype can qualify. Skip routine fixes and checks already explained by a focused test.

Put current instructions in the [development guide](../README.md) or [architecture](../architecture.md).
If the result leads to a costly, surprising decision, record the choice in an [ADR](../adr/0001-html-and-json.md)
and link to the evidence here. An experiment doesn't automatically need an ADR.

## What to include

Add a short, descriptive Markdown file here and link it above and from the relevant contributor workflow.

- Start with the question and answer. What would someone do differently because of the result?
- Describe the alternatives, versions and conditions that mattered. Distinguish source review from running code.
- Give the smallest useful way to repeat the check. Link to working tests when possible.
- Record observations before interpreting them. For timings, say what was included and what wasn't.
- State what remains unverified and what change would justify another trial.

Use disposable data and fake credentials. Leave out private project details, local paths and secrets.
For a rerun, note what changed and preserve earlier results when they explain a different conclusion.
