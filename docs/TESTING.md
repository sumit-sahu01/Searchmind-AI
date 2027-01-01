# Verification

Use Node 24. Run `npm test` and `npm run lint` inside server. The tests start ephemeral listeners. They replace provider calls and database operations, exercising real Express middleware, bcrypt, JWT and Mongoose document validation. They do not prove Atlas connectivity or provider compatibility.

Inside client run `npm run lint` and `npm run build`. Start both development servers, install Google Chrome and run `npm test` in client. Playwright opens isolated Chrome sessions at 1440 and 390 pixels. UI tests intercept search responses for deterministic rendering. The proxy smoke test sends invalid input before any provider call.

## Manual end-to-end checklist

- [ ] Start without keys. Check guest state and missing configuration messages. Add credentials privately and restart.
- [ ] Register, try the same email twice, use a wrong password, log in and inspect cookie flags. Check an expired session.
- [ ] Ask a direct question. Verify no Tavily usage, no evidence cards and a visible direct-answer label.
- [ ] Ask a current question in Web Search. Inspect real domains, snippets, each citation URL and factual support. Compare provider usage.
- [ ] Ask an ambiguous follow-up. Check the answer uses prior context. Switch modes, regenerate and confirm message count stays fixed.
- [ ] Copy an answer. Save, filter, reload, unsave, delete one and clear all. Check Atlas after each operation.
- [ ] Use another account to request the same conversation ID. Expect 404 on read and mutation.
- [ ] Cancel a slow request, retry after a network failure and simulate a bad Tavily configuration. Require explicit fallback.
- [ ] Lower daily caps in a test environment and verify 429. Verify invalid IDs, oversized input and duplicate submission handling.
- [ ] Test keyboard navigation, sidebar dismissal, long code blocks, dark mode persistence and small-screen follow-up input.
- [ ] Verify stale guest history expires and new guest identity cannot access previous history.
- [ ] Follow the deployment checks on a separate device after stopping the development servers.

## Version 2 verification

Use Node 24 and npm ci in each package. Server npm test runs the original Node/Supertest suite followed by Vitest tests for session replay, RBAC, OpenAPI validation and route coverage, pagination, safety, cache behavior and provider doubles. Run client npm test with both dev servers running. Its pretest rebuilds dist. Chrome intercepts production alias requests using only those local assets. No hosted model calls are needed.

Run an isolated Redis 7 instance with no production data. From server, use `REDIS_URL=redis://127.0.0.1:6379/15 npm run test:redis`. The integration test writes real keys and processes a BullMQ job on that disposable instance. Use a separate server from production and never repoint the test at a shared database. CI provides a disposable service. For a worker smoke test, start a dedicated queue and worker against a staging Atlas database, submit a completed date, check status, terminate with SIGTERM and verify graceful completion.

Before production, use synthetic staging accounts to check session revocation in two browsers. Test a second page containing equal timestamps, missing Redis, concurrent searches, provider latency and timeouts, model eligibility, shared NAT throttling and login after a rolling release. Check the mobile drawer, form error fallback and the production alias redirect. Verify HTTPS response cookies and cache headers on the canonical domain.
