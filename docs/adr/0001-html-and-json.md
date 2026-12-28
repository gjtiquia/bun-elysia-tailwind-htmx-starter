# Return HTML for UI updates and JSON for data consumers

An API-only server would make the browser reconstruct markup already rendered on the server.
We keep HTML fragments and JSON on separate routes so the UI can reuse server components and data consumers get a stable format.
This costs an extra handler when both representations are useful, not a second implementation of the business rule.

Pages are GET-only. A native form can POST to an API and receive a redirect without the API rendering HTML.
For replacement markup, use a fragment instead. See [both flows](../experiments/email-sign-in.md#forms-and-redirects).

## File responses

The distinction is UI versus data, not HTML versus JSON alone.
`/images` renders the page, `/fragments/images/upload` updates the gallery and `/api/images/:id` serves a file or signed redirect.
