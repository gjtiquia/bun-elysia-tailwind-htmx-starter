# code conventions

## general

- user experience guides all decisions
- avoid over-engineering
- keep things minimal and simple
- start with the library's official getting-started guide and integration for this framework
    - check the full workflow it already provides before writing our own wrappers or endpoints
    - override defaults for a concrete reason, explain workarounds and revisit them on upgrades
- code should read cleanly when reading top-to- bottom, or when tracing the flow
- use browser defaults and server rendering as much as possible, followed by htmx, followed by frontend js
    - tho user experience is king. eg. a UI loading state if needs frontend js, then let it be
- Locality of Behaviour (LoB)
    - https://htmx.org/essays/locality-of-behaviour/
    - enables a programmer to understand that source by looking at only a small portion of it.

## tests

- show normal usage and common failures beside the implementation, with the same name
    - [connection.test.ts](src/db/connection.test.ts) shows how to open a database
- put specialized cases in a local `tests/` folder and name the suite for the behavior
    - [connection-paths.test.ts](src/db/tests/connection-paths.test.ts) covers symlinks and unusual filenames
- use the root `tests/` for broader behavior like [HTTP requests](tests/http/) and [browser interactions](tests/browser/)

## ui changes

- verify visual changes in the rendered UI, dont rely on reading the code alone
- check relevant viewport sizes, interaction states, and content variations
- when fixing alignment, understand the containing box and actual rendered geometry before adding offsets
- preserve existing copy, line breaks, overflow, and responsive behavior unless the change calls for it

## typescript

- function ordering, as pragmatic as possible, order from high level to low level functions, so it reads nicely
- avoid try catch, prefer never throwing, prefer explicit handling, Golang-type error handling
- functions describe actions, variables describe values: `const session = await getSessionAsync(auth, request)`
    - choose a verb that says what happens, like read, create, send or revoke
    - keep framework conventions like JSX components and HTTP handlers
- hint at the kind of value to expect without spelling out the TypeScript type
    - phrase booleans and predicates as yes/no questions: `isNetworkMode`, `hasSession`, `canUpload`, `shouldRetry`, `wasDeleted`
    - distinguish a single item, collection, count and lookup: `user`, `users`, `userCount`, `usersById`
    - include units when they matter: `timeoutMs`, `sizeBytes`. keep short names when context is clear
- add "Async" suffix for async methods so we will not forget to await it
- ternary operations are great when short, avoid when hurts readability
- if statements if its too convoluted and long, consider splitting into different bools

### frontend scripts

- reference [rsjs - Reasonable System for JavaScript Structure](https://ricostacruz.com/rsjs/)
- use kebab-case for script filenames and `data-js-*` hooks
    - eg. `example-form.ts` uses `data-js-example-form`
    - the root hook and script filename should match

## html

- keep things simple, dont overengineer
- dont add attributes and elements unless discussed

## tailwind classes

- prefer simple solutions, dont over engineer
- avoid margins as much as pragmatically possible
- avoid custom numbers as much as possible, use tailwind defaults first
- flexboxes are a great default for most cases
- dont add unspecified behavior unless agreed before hand
- keep text variants a limited set, be consistent with text size
- use consistent colors, eg. consistent shades of gray
- prefer tailwind utilities directly on the relevant element for Locality of Behaviour
- add custom component css only when utilities are not pragmatic or the style is a stable repeated abstraction
- dont create a custom class just to shorten one element's class list

## docs

- docs that are written well and easy to read for humans are also easy to read for AI
- dont duplicate docs
    - eg. code architecture does not necessarily need to be written, if it is hard to understand the code architecture then its a problem with folder structuring and file naming
    - eg. concerns that are not trivially self-documented by the code should be written as comments near relevant code (kind-of Locality of Behaviour)
- docs rationale is that any human / agent can easily onboard and get productive instantly
- docs are often written by one person but read by many, respect the reader's time, longer is not better ([ref](https://x.com/NCResq/status/2087040147091308711))
