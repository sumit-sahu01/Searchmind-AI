# API reference

All paths below follow /api. Use same-origin requests and retain the HttpOnly session cookie. Send Content-Type application/json, X-SearchMind with value 1 and the exact frontend Origin for writes, including DELETE. Browsers set Origin automatically. GET auth/me establishes a guest session. Registration and login replace the session. History uses the current guest or account identity. No client-provided owner ID is accepted.

## Local smoke test

```sh
curl -i http://localhost:5173/api/health
curl -i -H 'Origin: http://localhost:5173' -H 'X-SearchMind: 1' -H 'Content-Type: application/json' -d '{"question":"Explain CI","searchMode":"ai"}' http://localhost:5173/api/search
```

The second call can consume credits. Keep response cookies private.

## Contracts

Examples are abbreviated to relevant fields. Replace :id and the sample ObjectId with the returned _id. For login and registration substitute a private password. All successful responses use HTTP 200 except registration.

| Method and path | Example request body | Example response |
|---|---|---|
| POST /auth/register | `{"name":"Sam","email":"sam@example.org","password":"<your password>"}` | 201 `{"user":{"id":"675120000000000000000001","name":"Sam","email":"sam@example.org"}}` |
| POST /auth/login | `{"email":"sam@example.org","password":"<your password>"}` | `{"user":{"name":"Sam","email":"sam@example.org"}}` |
| POST /auth/logout | `{}` | `{"user":null}` |
| GET /auth/me | none | `{"user":null}` for a guest, otherwise login shape |
| POST /search | `{"question":"Explain CI","searchMode":"web"}` | `{"conversation":{"_id":"675120000000000000000002","title":"Explain CI","isSaved":false,"messages":[{"role":"user","content":"Explain CI"},{"role":"assistant","content":"<generated Markdown>"}]}}` |
| POST /search/follow-up | `{"conversationId":"675120000000000000000002","question":"What about deployment?","searchMode":"ai"}` | `{"conversation":{"title":"Explain CI","messages":[{"role":"user","content":"Explain CI"},{"role":"assistant","content":"<first>"},{"role":"user","content":"What about deployment?"},{"role":"assistant","content":"<next>"}]}}` |
| POST /search/regenerate | `{"conversationId":"675120000000000000000002","searchMode":"ai"}` | `{"conversation":{"messages":[{"role":"user","content":"Explain CI"},{"role":"assistant","content":"<replacement>"}]}}` |
| GET /conversations | none | `{"conversations":[{"_id":"675120000000000000000002","title":"Explain CI","isSaved":false,"updatedAt":"2026-01-01T12:00:00Z"}]}` |
| GET /conversations/saved | none | `{"conversations":[]}` |
| GET /conversations/:id | none | `{"conversation":{"title":"Explain CI","isSaved":false}}` with messages |
| PATCH /conversations/:id | `{"title":"CI notes"}` | `{"conversation":{"title":"CI notes"}}` |
| PATCH /conversations/:id/save | `{"isSaved":true}` | `{"conversation":{"isSaved":true}}` |
| DELETE /conversations/:id | none | `{"ok":true}` |
| DELETE /conversations | none | `{"ok":true}` |
| GET /health | none | `{"ok":true,"database":"connected"}` or database offline |

Questions are 1–500 characters. Modes are ai and web (default). Regeneration replaces the last pair. Each returned message also contains searchMode, model, createdAt, suggestions and sources. Example source shape is `{"sourceId":1,"title":"<page>","url":"https://example.org/","domain":"example.org","snippet":"<excerpt>"}`. IDs restart on each turn. Use that message's source array.

For streaming send `Accept: application/x-ndjson`. A line such as `{"partial":"<draft so far>"}` replaces the previous draft. The final line is the normal conversation envelope or an error. Read across chunk boundaries. HTTP status cannot change once streaming starts.

## Failures

Example `{"error":"Conversation missing or expired.","code":"REQUEST_FAILED"}`. WEB allows an explicit switch to ai. QUOTA signals Gemini quota. RATE_LIMIT indicates burst throttling. Use the status and message for other errors.

| Status | Meaning |
|---|---|
| 400 / 413 | Invalid input or oversized body |
| 401 / 403 | Invalid credentials or session / origin or header rejected |
| 404 / 409 | Unknown or unowned record / duplicate email, conflicting update or busy session |
| 429 | Provider, burst or daily limit |
| 500 / 502 | Internal failure / unusable answer |
| 503 / 504 | Provider, configuration or database unavailable / request deadline |
