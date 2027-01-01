# SearchMind interview practice

118 questions for an oral walkthrough. Cover the English paragraph, explain the idea in Hinglish, then point to the code that supports the answer. Treat the English wording as practice. Claim personal work, deployment and measurements only after you have done them yourself.


## Browser fundamentals

### 1. Why use a form?

**Hinglish** — Enter dabane par bhi submit hota hai.

**Interview answer** — A form gives keyboard and button submission one event path. SearchMind handles onSubmit and prevents a page reload.

### 2. What does semantic HTML add?

**Hinglish** — Tag se section ka purpose samajh aata hai.

**Interview answer** — Main, nav and article expose document structure to browsers and assistive technology.

### 3. How do icon buttons get names?

**Hinglish** — Sirf icon ka matlab clear nahi hota.

**Interview answer** — An accessible label or visible text describes the action. I would verify each name with a screen reader.

### 4. How does the sidebar adapt?

**Hinglish** — Chhoti screen par drawer khulta hai.

**Interview answer** — A media query hides the fixed rail below the breakpoint. React state controls the mobile overlay.

### 5. Where is Grid useful?

**Hinglish** — Cards ko rows aur columns mein rakhna hai.

**Interview answer** — Grid lays out suggestions and responsive source cards. Flexbox aligns controls within a row.

### 6. Why CSS variables?

**Hinglish** — Theme ke colors ek jagah badalte hain.

**Interview answer** — Custom properties define reusable colors and a root class overrides them for dark mode.

### 7. Why Tailwind?

**Hinglish** — Spacing aur layout jaldi compose hote hain.

**Interview answer** — Utility classes express common layout rules. Component CSS handles the brand and responsive details.

### 8. What is a closure here?

**Hinglish** — Retry ko pichla sawaal yaad rehta hai.

**Interview answer** — The retry callback captures the question, path and mode from the failed invocation.

### 9. How do map and filter differ?

**Hinglish** — Map badalta hai, filter chunta hai.

**Interview answer** — Map transforms each item into a result. Filter retains matching records, for example bookmarked threads.

### 10. Why check typeof before trim?

**Hinglish** — Request mein object bhi aa sakta hai.

**Interview answer** — The API rejects non-string values before applying string operations or constructing database filters.

### 11. What is a promise?

**Hinglish** — Future ka result ya failure milta hai.

**Interview answer** — A promise represents eventual completion or rejection of an asynchronous operation.

### 12. How does await affect Node?

**Hinglish** — Function rukta hai, poora server nahi.

**Interview answer** — Await suspends the async function until settlement while the event loop can handle other work.

### 13. Why use finally?

**Hinglish** — Failure par bhi lock hatna chahiye.

**Interview answer** — The search controller releases its per-owner guard on both successful and failed requests.

### 14. What is JSON?

**Hinglish** — Data ko text mein exchange karte hain.

**Interview answer** — JSON serializes values such as objects and arrays. Dates arrive as strings and need parsing for local grouping.

### 15. Why use a Set?

**Hinglish** — Active owner jaldi check hota hai.

**Interview answer** — A Set tracks unique owners with in-flight work. Its scope is one process.


## React and HTTP clients

### 16. What is a React component?

**Hinglish** — UI ka reusable hissa hai.

**Interview answer** — A component describes part of the UI. Answer renders one assistant message and its sources.

### 17. What are props?

**Hinglish** — Parent se inputs milte hain.

**Interview answer** — Props carry data and callbacks into a child. The Answer component receives a message and onSave.

### 18. What is state?

**Hinglish** — Badalne par UI dobara banta hai.

**Interview answer** — State holds changing render data such as the current question, mode and selected conversation.

### 19. What is a controlled input?

**Hinglish** — Textbox ki value React sambhalta hai.

**Interview answer** — The value comes from state and onChange updates that state. A suggestion can populate the same field.

### 20. What is the virtual DOM?

**Hinglish** — React pehle UI ka description compare karta hai.

**Interview answer** — React reconciles element trees and commits necessary host updates. Rendering can occur without replacing every DOM node.

### 21. Why do keys matter?

**Hinglish** — React ko item ki pehchaan chahiye.

**Interview answer** — Stable IDs preserve list identity across sorting. Message indices are acceptable here only while prior positions stay fixed.

### 22. What does useEffect do?

**Hinglish** — Render ke baad external kaam hota hai.

**Interview answer** — Effects synchronize state with external systems such as the current route, network or document theme.

### 23. Why return cleanup?

**Hinglish** — Purana response naya page na badle.

**Interview answer** — Cleanup cancels route-specific work when the selected ID changes or the component unmounts.

### 24. What is useRef useful for?

**Hinglish** — Value badalne par render zaroori nahi.

**Interview answer** — Refs hold mutable handles such as the active AbortController or an input DOM node.

### 25. Why use context?

**Hinglish** — Har layer se props pass nahi karne padte.

**Interview answer** — The UI context shares account and theme actions across the sidebar and dialog.

### 26. What does a custom hook isolate?

**Hinglish** — Theme ka logic alag hai.

**Interview answer** — useTheme groups state, persistence and the toggle function in a reusable unit.

### 27. How is routing implemented?

**Hinglish** — URL mein conversation id hoti hai.

**Interview answer** — BrowserRouter maps an optional ID to App. useParams reads it and useNavigate updates browser history.

### 28. Why lazy-load Markdown?

**Hinglish** — Home screen ko parser abhi nahi chahiye.

**Interview answer** — React.lazy defers Answer and its parser until a result appears. Suspense handles the loading interval.

### 29. How do events trigger searches?

**Hinglish** — Click ya Enter se run call hota hai.

**Interview answer** — The submit handler prevents default navigation and sends the controlled value through run.

### 30. Why both Axios and Fetch?

**Hinglish** — JSON aur streaming ki needs alag hain.

**Interview answer** — Axios centralizes regular API defaults. Fetch exposes a readable stream for incremental text.

### 31. How do HTTP failures differ?

**Hinglish** — Fetch mein status khud dekhna padta hai.

**Interview answer** — Axios normally rejects unsuccessful status codes. Fetch resolves HTTP errors, so the search client reads the server error envelope.

### 32. How do you prevent double clicks?

**Hinglish** — Busy flag aur active ref dono hain.

**Interview answer** — The active ref blocks immediate repeats and disabled controls provide feedback. The server adds a separate owner lock.

### 33. Why keep theme in localStorage?

**Hinglish** — Refresh par preference bachti hai.

**Interview answer** — Theme is a non-sensitive preference. Session tokens stay in HttpOnly cookies.

### 34. Why use useId in the logo?

**Hinglish** — Do SVG mein same ID se problem hui.

**Interview answer** — A hidden sidebar gradient conflicted with the hero on mobile. Unique SVG identifiers fixed the reference.


## Node and REST

### 35. What does Node.js provide?

**Hinglish** — Browser ke bahar JavaScript chalti hai.

**Interview answer** — Node provides the server runtime, asynchronous networking, streams and built-in test runner.

### 36. What is Express?

**Hinglish** — Request ko route aur function se jodta hai.

**Interview answer** — Express organizes handlers and middleware around HTTP methods and paths.

### 37. What is middleware?

**Hinglish** — Controller se pehle common checks hote hain.

**Interview answer** — A middleware function can modify the request, finish the response or pass control to the next handler.

### 38. Why does middleware order matter?

**Hinglish** — Owner check pehle hona chahiye.

**Interview answer** — Parsing and session checks precede protected handlers. Error middleware follows routes so it can receive failures.

### 39. How does this relate to MVC?

**Hinglish** — Data aur UI ka kaam alag hai.

**Interview answer** — React acts as the view, Express controllers coordinate requests, services implement workflows and Mongoose models represent records.

### 40. What makes the API resource-oriented?

**Hinglish** — Conversation ka apna URL hai.

**Interview answer** — Collection and item URLs expose stored conversations while search endpoints represent generation actions.

### 41. Why POST a search?

**Hinglish** — Search se record aur usage badalte hain.

**Interview answer** — A search creates side effects, consumes quota and carries question text in the body. Repeating it may incur additional usage.

### 42. Why PATCH a bookmark?

**Hinglish** — Sirf saved flag badalta hai.

**Interview answer** — An explicit boolean partially updates the resource. Repeating the same desired value leaves the same bookmark state.

### 43. What does DELETE remove?

**Hinglish** — Owner ki selected history hatti hai.

**Interview answer** — An item route deletes one owned record. The collection route clears all owned conversations, including bookmarks.

### 44. When use 200 versus 201?

**Hinglish** — Naya account bana to 201.

**Interview answer** — Registration signals resource creation with 201. Successful reads and search operations return 200.

### 45. When use 400 versus 409?

**Hinglish** — Input galat hai ya current state se takraata hai.

**Interview answer** — Malformed fields produce 400. Duplicate email and concurrent operations can produce 409.

### 46. How do 401 and 403 differ?

**Hinglish** — Login problem aur permission problem alag hain.

**Interview answer** — Invalid credentials produce 401. A request failing the origin or custom header requirement receives 403.

### 47. Why return 404 for another owner?

**Hinglish** — Dusre record ka hona reveal nahi karna.

**Interview answer** — An owner-filtered lookup returns the same missing response for absent and inaccessible conversations.

### 48. What do 429 and 503 mean?

**Hinglish** — Limit ya temporarily unavailable service.

**Interview answer** — 429 indicates throttling or quota exhaustion. 503 indicates an unavailable dependency or missing setup.

### 49. What is NDJSON?

**Hinglish** — Har line ek JSON object hai.

**Interview answer** — Newline-delimited JSON frames independent values. The client buffers partial lines across network chunks.

### 50. Why send cumulative drafts?

**Hinglish** — Latest text se preview replace hota hai.

**Interview answer** — Snapshots simplify client updates. They repeat earlier text and can use more bandwidth than deltas.

### 51. Can a streaming response change status?

**Hinglish** — Headers pehle hi ja chuke hote hain.

**Interview answer** — After headers are sent, a final error frame communicates failure and the client discards the draft.

### 52. How do timeouts interact?

**Hinglish** — Har dependency ko time budget milta hai.

**Interview answer** — Tavily has a ten-second deadline and Gemini has a request timeout. The overall search signal limits chained work.


## MongoDB and identity

### 53. Why MongoDB Atlas?

**Hinglish** — Managed cloud database hai.

**Interview answer** — Atlas hosts MongoDB independently of the development machine. Accounts persist across API process restarts.

### 54. What makes MongoDB NoSQL?

**Hinglish** — Rows ki jagah documents hain.

**Interview answer** — MongoDB stores BSON documents and supports nested arrays, which fit ordered conversation turns.

### 55. Why Mongoose?

**Hinglish** — Schema aur validation ek jagah milte hain.

**Interview answer** — Mongoose defines model constraints, query methods, version checks and index declarations.

### 56. Which collections exist?

**Hinglish** — Users, conversations aur usage.

**Interview answer** — Users hold credentials, conversations embed turns and usage stores daily counters by identity.

### 57. Why embed messages?

**Hinglish** — Ek read mein thread milta hai.

**Interview answer** — Embedding supports reading and updating a short thread together. A 20-pair limit bounds document growth.

### 58. Where is CRUD implemented?

**Hinglish** — Create, read, update aur delete dekho.

**Interview answer** — Search creates a conversation, history reads it, PATCH updates it and DELETE removes it.

### 59. What is a database index?

**Hinglish** — Lookup ke liye extra structure hai.

**Interview answer** — An index speeds selected lookups and sorts while adding storage and write overhead.

### 60. Why use a compound history index?

**Hinglish** — Pehle owner phir latest update.

**Interview answer** — An index on userId and descending updatedAt supports owner filtering with recent-first ordering.

### 61. Why a second saved index?

**Hinglish** — Saved filter bhi query ka part hai.

**Interview answer** — The saved query adds equality on isSaved before ordering by updatedAt.

### 62. How are duplicate accounts handled?

**Hinglish** — Same normalized email dobara reject hota hai.

**Interview answer** — A unique database index resolves concurrent registrations. The API maps duplicate key errors to conflict.

### 63. How is daily usage counted?

**Hinglish** — Har UTC din ek counter hai.

**Interview answer** — An upsert locates or creates an identity-date record and an atomic increment counts each admitted attempt.

### 64. What does TTL do?

**Hinglish** — Purane counters khud clean hote hain.

**Interview answer** — MongoDB asynchronously expires usage records after seven days from update. A new date selects a fresh bucket.

### 65. What is optimistic concurrency?

**Hinglish** — Stale save detect hota hai.

**Interview answer** — Mongoose checks the document version on save. A conflicting version returns a reload-and-retry response.

### 66. Where are guest threads stored?

**Hinglish** — Server memory mein temporary data hai.

**Interview answer** — Configured Redis holds temporary threads by owner. Without Redis an owner-keyed Map holds up to ten conversations per guest and 300 overall, with expiry after about an hour since update.

### 67. What happens on an Atlas outage?

**Hinglish** — Account operations temporarily rukte hain.

**Interview answer** — Account operations depend on Atlas. Production search fails closed when durable usage accounting is unavailable. Development guests have a local fallback.

### 68. What is authentication?

**Hinglish** — User kaun hai verify karna.

**Interview answer** — Login verifies a password against the stored hash and issues a signed identity cookie.

### 69. What is authorization?

**Hinglish** — Kis record ka access hai check karna.

**Interview answer** — Queries combine the requested ID with the verified owner. Knowledge of an ID alone grants no access.

### 70. What does a JWT contain here?

**Hinglish** — Signed identity aur expiry hoti hai.

**Interview answer** — The payload contains a subject, guest flag and timing claims. A signature protects integrity and payload contents remain readable.

### 71. Why use bcrypt?

**Hinglish** — Password ka slow hash store hota hai.

**Interview answer** — Registration uses bcrypt with cost 12 and an automatically generated salt. Login compares the submitted password with the hash.

### 72. Why limit password bytes?

**Hinglish** — Unicode character multiple bytes le sakta hai.

**Interview answer** — The API enforces a 72-byte ceiling to avoid bcrypt truncation and requires at least eight trimmed characters.

### 73. Does logout revoke every token?

**Hinglish** — Browser cookie clear hoti hai.

**Interview answer** — Logout revokes the current Atlas session. Logout-all revokes the owner's active sessions. A replayed refresh token invalidates its session.

### 74. What does HttpOnly protect?

**Hinglish** — JavaScript cookie value nahi padh sakti.

**Interview answer** — HttpOnly limits direct script access to the token. An injected script could still issue authenticated requests.

### 75. How is CSRF mitigated?

**Hinglish** — Origin aur custom header dono check hote hain.

**Interview answer** — Mutations require an exact allowed Origin and a custom header. SameSite cookies add another layer.

### 76. What is CORS?

**Hinglish** — Browser cross-origin reading control karta hai.

**Interview answer** — The server permits credentialed browser access from the configured frontend origin. Authentication still applies.

### 77. How do you limit NoSQL injection?

**Hinglish** — Raw body database filter mein nahi jaati.

**Interview answer** — Controllers validate primitive inputs and construct explicit query fields and update operators.

### 78. Why use environment variables?

**Hinglish** — Secrets code se bahar rehte hain.

**Interview answer** — Server configuration varies across environments. Client VITE variables are public and must never contain provider credentials.


## AI and evidence

### 79. What does Gemini do?

**Hinglish** — Model jawab likhta hai.

**Interview answer** — The official Google GenAI SDK streams generated text. The application calls a hosted model and performs no training or fine-tuning.

### 80. How do you select a model?

**Hinglish** — Project ki access pehle dekho.

**Interview answer** — GEMINI_MODEL selects the deployment's model. I would verify the current model list, streaming support and rate limits for the actual account.

### 81. What is a large language model?

**Hinglish** — Text patterns se next token predict hota hai.

**Interview answer** — An LLM generates sequences using learned statistical relationships. Fluent output can still be wrong.

### 82. What are tokens?

**Hinglish** — Text ke chhote processing units hain.

**Interview answer** — A tokenizer splits text into units used for model context and billing. Character counts are only approximations.

### 83. How does the input budget work?

**Hinglish** — Bytes ka conservative check hai.

**Interview answer** — The server bounds history and snippets and checks UTF-8 bytes before sending text. Exact accounting would use the provider tokenizer.

### 84. What does Tavily provide?

**Hinglish** — Relevant pages aur excerpts milte hain.

**Interview answer** — A server-side bearer-authenticated request returns ranked results. The adapter normalizes up to five usable excerpts.

### 85. How are duplicate sources removed?

**Hinglish** — URL ka fragment hata kar compare hota hai.

**Interview answer** — A Map keyed by normalized URL retains the first usable result. Different tracking parameters may still create duplicates.

### 86. How do AI and Web modes differ?

**Hinglish** — AI direct hai, Web pehle search karta hai.

**Interview answer** — Direct mode supplies conversation context to Gemini. Web mode adds current retrieved evidence and reference identifiers.

### 87. What is search grounding?

**Hinglish** — Answer ko evidence milta hai.

**Interview answer** — Grounding supplies external information to guide generation. It reduces dependence on model memory without guaranteeing accuracy.

### 88. Is this RAG?

**Hinglish** — Retrieve karke prompt mein context diya hai.

**Interview answer** — Web mode implements retrieval-augmented generation using a search service. It has no custom embedding pipeline or vector index.

### 89. What is prompt engineering?

**Hinglish** — Model ko clear task aur format dena.

**Interview answer** — The system instruction specifies scope, uncertainty, citation syntax and a delimiter for suggested questions.

### 90. How is prompt injection addressed?

**Hinglish** — Retrieved text ko instruction nahi maana jaata.

**Interview answer** — The prompt labels external text as untrusted data and separates it from system instructions. This mitigation is imperfect.

### 91. What is hallucination?

**Hinglish** — Confident par galat answer ho sakta hai.

**Interview answer** — A hallucination is unsupported generated content. Readers should inspect primary sources for important claims.

### 92. How do citations work?

**Hinglish** — Number ko actual source se match karte hain.

**Interview answer** — Each response has local source IDs. The parser removes unmatched numeric markers and the renderer resolves links through the stored array.

### 93. Does validation prove correctness?

**Hinglish** — Sahi ID se claim prove nahi hota.

**Interview answer** — Validation proves reference membership. Checking whether evidence supports a claim requires separate evaluation.

### 94. How is context bounded?

**Hinglish** — Recent six messages ka short text jaata hai.

**Interview answer** — The context helper takes the last six messages and truncates each to 600 characters. Earlier details can be lost.

### 95. Why rewrite follow-ups?

**Hinglish** — Iska matlab jaise sawaal akela unclear hai.

**Interview answer** — Web follow-ups use Gemini to turn references into standalone search queries. This adds a model call and can introduce ambiguity.

### 96. How does regeneration work?

**Hinglish** — Last pair replace hoti hai.

**Interview answer** — The controller excludes the final pair, reuses its question and commits the replacement after generation succeeds.

### 97. What if Tavily fails?

**Hinglish** — User fallback khud choose karta hai.

**Interview answer** — A WEB error offers retry or explicit direct AI. The interface identifies answers generated without live evidence.

### 98. Why bound retries?

**Hinglish** — Repeated calls credits kharch karte hain.

**Interview answer** — Generation can retry once before any text arrives. Credential and quota failures surface directly.

### 99. How would you change the search provider?

**Hinglish** — Adapter ka output same rakho.

**Interview answer** — A replacement retrieve function should accept a query and signal and return the same normalized source contract.


## Engineering and deployment

### 100. What do the rate limits protect?

**Hinglish** — Burst aur daily budget alag hain.

**Interview answer** — IP limits reduce rapid requests. Daily identity counters bound attempts. Guest cookie resets and distributed traffic remain limitations.

### 101. How do you render Markdown safely?

**Hinglish** — Raw HTML aur remote images disable hain.

**Interview answer** — The renderer skips raw HTML, suppresses images and allows only resolved citation links. Source pages remain external.

### 102. Why use Helmet?

**Hinglish** — Common response headers set hote hain.

**Interview answer** — Helmet sets defensive API headers. The separately hosted frontend needs its own hosting security review.

### 103. How are errors centralized?

**Hinglish** — Internal details browser tak nahi jaate.

**Interview answer** — Express error middleware converts known failures into safe envelopes and hides unexpected internal messages.

### 104. How do you test without credits?

**Hinglish** — Provider calls replace karte hain.

**Interview answer** — Supertest exercises real routes with injected provider doubles. Playwright intercepts search responses for predictable UI checks.

### 105. What is mocked in registration tests?

**Hinglish** — Database replace hai, hash real hai.

**Interview answer** — Test doubles replace persistence and connection readiness while bcrypt and JWT operations run normally.

### 106. What did browser testing reveal?

**Hinglish** — Mobile logo blank tha.

**Interview answer** — A screenshot exposed a duplicate gradient ID that functional assertions missed. Unique IDs restored the icon and the mobile image was rechecked.

### 107. How would you debug a 403?

**Hinglish** — Origin aur header compare karo.

**Interview answer** — Inspect the browser request Origin and X-SearchMind header, then compare the configured frontend origin and proxy route.

### 108. Why use Git and GitHub?

**Hinglish** — Local history aur hosted collaboration milti hai.

**Interview answer** — Git records changes locally. GitHub hosts reviewed commits and can trigger cloud builds after a push.

### 109. How do you keep secrets out of Git?

**Hinglish** — Staged files check karo.

**Interview answer** — Ignore actual environment files and inspect the staged diff. Rotate any exposed credential even if a later commit removes it.

### 110. What does Vercel host?

**Hinglish** — Built frontend serve hota hai.

**Interview answer** — Vercel builds the client root and serves dist. Rewrites route API requests externally and SPA routes to index.html.

### 111. What does Render host?

**Hinglish** — Express process cloud mein chalta hai.

**Interview answer** — Render installs server dependencies and runs npm start on its assigned port. Atlas access must allow the service's outbound addresses.

### 112. Why a same-origin proxy?

**Hinglish** — Browser ek hi origin ko call karta hai.

**Interview answer** — A frontend proxy simplifies cookie delivery across hosting providers. Its destination must be configured before publishing.

### 113. What is a cold start?

**Hinglish** — Idle service ko wake hone mein time lagta hai.

**Interview answer** — A sleeping host may need to restart its process and reconnect to Atlas before answering the first request.

### 114. How would you scale this service?

**Hinglish** — Shared state aur pagination chahiye.

**Interview answer** — Enable Redis for shared guest storage, locks and counters. Verify cursor indexes with explain and monitor provider capacity.

### 115. How would you measure performance?

**Hinglish** — Pehle actual timings collect karo.

**Interview answer** — Measure retrieval latency, time to first text, full response duration and error rate separately. Report only observed values.

### 116. What are the privacy limits?

**Hinglish** — Question third-party provider tak jaata hai.

**Interview answer** — Gemini receives selected history and the question. Tavily receives a search query that may include contextual details.

### 117. What would you improve first?

**Hinglish** — Evidence quality aur abuse control check karunga.

**Interview answer** — I would evaluate claim support on a reviewed question set and strengthen abuse prevention before public launch.

### 118. How should I describe Codex use?

**Hinglish** — Jo khud verify kiya wahi bolo.

**Interview answer** — Codex assisted with scaffolding, implementation, tests and documentation. I would distinguish generated work from my own review and describe only the changes and checks I personally performed.

## Demonstration exercise

Trace one web follow-up through App.run, the search controller, rewrite, retrieve, answer and persist. Then explain which calls disappear in AI mode. Show a real test, change one expectation and explain the failure. If you have no live keys, demonstrate the local error path and label any mocked test output explicitly.
