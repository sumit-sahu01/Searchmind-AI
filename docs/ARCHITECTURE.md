# Design notes

## Boundaries

The browser owns form state and the current route. Theme is the only preference written to local storage. Axios handles ordinary JSON. Fetch exposes a readable response stream for search. Vite reads only the server port for local proxy configuration. Vercel routes production API requests through the frontend origin.

Express is stateless for account conversations apart from a local in-flight guard and burst counters. The router chooses a controller. Controllers validate primitive fields, invoke services and shape responses. Mongoose models define storage and indexes. Account paths filter by verified owner. Search has a test seam in app.locals. The deployed process binds no doubles.

## Turn lifecycle

1. Check the exact Origin and custom header on mutations, verify a signed cookie and validate the mode and question.
2. Reserve one in-flight slot per owner. Retrieve the owned document for follow-up or regeneration. Regeneration works from a copy without the previous pair.
3. Check configuration and increment a UTC usage bucket. A follow-up rewrite and final synthesis share one application attempt, although providers may meter each separately.
4. Use up to six prior messages of 600 characters each. Web retrieval uses basic search and up to five snippets of 850 characters each. URLs are normalized and fragments removed. Pages remain untrusted.
5. Send system instructions separately from JSON data. Reject oversized text with a conservative UTF-8 byte budget. Output uses the configured model token limit. One temporary retry is possible before any output.
6. Show provisional plain text only. Parse suggestions separately, drop unknown numbered references and commit the complete pair. Each answer carries its own sources. Optimistic version checks reduce conflicting account edits.
7. Release the slot in finally. Errors before streaming use HTTP status. After headers are sent an error frame ends the stream. An aborted request may already have consumed provider credits.

## Failure and trust boundaries

The server never fetches user-supplied source URLs. It accepts only HTTP(S) source links without embedded credentials. The client disables raw HTML and images and renders only citation targets resolved from evidence. A linked site can still be harmful. Retrieved instructions can still influence a model. Reference membership does not prove entailment.

Helmet sets API headers. Serve the UI over HTTPS. Require an exact production origin and keep the API private configuration on Render. Validate proxy hop counts in the deployed environment. A shared proxy IP can cause unrelated users to share burst limits. Avoid globally trusting forwarded IPs.

Without Redis, guest documents expire after about one hour since update, with ten per identity and 300 total per process. Guest cookies last a day. Account access lasts 15 minutes with rotating refresh up to seven days. Atlas verifies account sessions. Redis can share guest records, expiring concurrency leases and counters. See [operations](OPERATIONS.md) for failure behavior and deployment requirements.
