# Connect the services

Create server/.env from server/.env.example if it does not already exist. Open it locally in an editor. Put each value after its matching equals sign on one line. Restart Express after changes and restart Vite after changing PORT. Keep keys out of screenshots, chat, browser code, commits and logs. Anyone with a provider key can consume credits. A leaked database password exposes records. A leaked signing secret lets someone forge sessions.

## Gemini

1. Sign in to [Google AI Studio](https://aistudio.google.com/apikey) with Google. Choose or create an eligible project. Create an API key for that project and copy it once.
2. Set GEMINI_API_KEY in server/.env. Set GEMINI_MODEL to `gemini-3.1-flash-lite` if available for that project. This is also the default. Check [model pricing](https://ai.google.dev/gemini-api/docs/pricing) and the project's usage and rate limits in AI Studio. Select an available text model supporting generateContent streaming. Availability and free allowances vary. Leave billing disabled if you want free access only.
3. Choose AI Search and ask a short question. Expect streaming text and a no-live-search label. Check the usage dashboard. A key or model error means checking the project, key restrictions and model name. For a quota error wait for reset. See [generation API](https://ai.google.dev/api/generate-content).

## Tavily

1. Register at the [Tavily dashboard](https://app.tavily.com/). Open API keys, create or copy a key and set TAVILY_API_KEY in server/.env.
2. Check usage and remaining credits before testing. Avoid enabling automatic top-ups. Review the [search contract](https://docs.tavily.com/documentation/api-reference/endpoint/search).
3. Choose Web Search and ask about a recent event. Inspect the returned domains, open each citation and compare its claim with the source. Follow-ups can send a rewritten query to Tavily. Failed retrieval should offer an explicit direct-answer option.

## Database and session signing

Complete [Atlas setup](DATABASE_GUIDE.md) and set MONGODB_URI. Generate a random server-only value for signing and verifying JWTs with the following command in a private terminal.

```sh
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Paste its output into JWT_SECRET locally. Generate a separate production value on deployment. Rotating it invalidates all sessions. Development generates a transient secret if empty. Production requires an explicit value.

## Other settings

CLIENT_URL must match the frontend origin exactly without a trailing slash. Use http://localhost:5173 locally. NODE_ENV is development locally and production on Render. Set DAILY_SEARCH_LIMIT and GUEST_DAILY_SEARCH_LIMIT to positive integers, initially 20 and 5. MAX_INPUT_TOKENS is a conservative byte ceiling on prompt text, initially 20000. MAX_OUTPUT_TOKENS defaults to 2048. The rewrite has its own 256-token cap. The client needs only VITE_API_BASE_URL=/api. Never prefix a secret with VITE_.
