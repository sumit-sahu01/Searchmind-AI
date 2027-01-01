# SearchMind AI ka logic

## Pehle ek example samjho

User poochta hai “CI kya hai?” aur Web Search choose karta hai. Browser Express ko question bhejta hai. Express session aur budget check karta hai. Tavily se relevant pages milte hain. Gemini ko question aur short excerpts milte hain. Answer aate waqt screen par draft dikhta hai. Complete hone par backend citation numbers check karta hai aur user aur assistant ki message pair save karta hai. Agla question “Iske benefits?” ho to previous context se standalone query banti hai. AI Search mein retrieval skip hota hai.

## Browser mein kya chalta hai

| File | Kaam |
|---|---|
| client/index.html aur src/main.jsx | Root element par React mount hota hai. BrowserRouter ka optional id home aur conversation ko alag karta hai. |
| App.jsx | State mein query, follow, mode, thread, rows, user, task, partial aur error rehte hain. Render inhi values se banta hai. |
| pages/Home.jsx | Hero brand aur SVG waves draw karta hai. Ideas ke buttons actual question submit karte hain. |
| components/Brand.jsx | Logo har instance ke liye unique SVG gradient ID leta hai. Brand naam ka AI part highlight karta hai. |
| layouts/Sidebar.jsx | Saved filter local rows par lagta hai. Date groups ke andar go aur remove callbacks milte hain. Mobile par drawer band ho sakta hai. |
| utils/dates.js | group browser ki local date se Today, Yesterday ya purani date deta hai. |
| components/Answer.jsx | Markdown render hota hai. Numbered reference ko us message ke source se resolve karte hain. Unknown links plain text ban jaate hain. copyText clipboard mein Markdown likhta hai. Latest answer par regenerate aur save milte hain. |
| components/Dialog.jsx | Native dialog focus handle karta hai. submit register, login ya logout POST bhejta hai. Success par reload se purani identity ki state clear hoti hai. |
| context/UI.js | UI context se nested components ko user, modal aur theme functions milte hain. |
| hooks/useTheme.js | useTheme dark class update karta hai aur preference localStorage mein rakhta hai. JWT HttpOnly cookie mein rehta hai. |
| services/api.js | api Axios instance hai. search Fetch stream ko lines mein todta hai. Incomplete line buffer mein rehti hai. explain safe message choose karta hai. |
| style.css aur vite.config.js | Tailwind utilities aur CSS variables se theme banti hai. Vite /api ko backend port par proxy karta hai. |

### App ke important functions

- init pehle auth/me padhta hai. refresh history summaries laata hai. Route change par load selected conversation mangta hai. Cleanup purani request abort karta hai.
- run question trim karta hai, duplicate request rokta hai aur AbortController banata hai. Partial text temporary hai. Final response aane par thread aur URL update hote hain.
- ask follow-up path choose karta hai. Regenerate latest question ko dobara bhejta hai. cancel current stream rokta hai. Provider ne pehle se kaam kiya ho to credits lag sakte hain.
- problem session expiry par login kholta hai. WEB error par retry aur direct AI option dikhte hain. go sidebar navigation karta hai. save bookmark toggle karta hai. remove confirmation ke baad ek ya saari conversations delete karta hai.

## Server ka raasta

1. config/env.js dotenv load karta hai. limit positive integer padhta hai. Production mein missing secret, Atlas URI ya HTTPS origin startup rok dete hain.
2. server.js ka connect Atlas se judta hai. Failure par initial connection retry hoti hai. app.listen HTTP requests leta hai.
3. app.js Helmet headers, CORS, cookie parsing, no-store, origin aur custom header check lagata hai. throttle per-IP count rakhta hai. JSON parser 12 KB tak body leta hai. Health route database status deta hai.
4. routes/api.js ka routes method aur path ko controller se jodta hai. Authentication attempts aur searches ke alag burst limits hain.
5. middleware/session.js ka issue signed cookie set karta hai. session JWT verify karta hai. Cookie missing ho to random guest owner milta hai. Signed account ke liye requireDatabase aur User.findById chalte hain. clear cookie hata deta hai.
6. middleware/errors.js mein field string aur length check karta hai. fail safe error banata hai. errors duplicate email, malformed JSON aur database errors ko public response mein convert karta hai. Stream shuru ho gayi ho to final error line jaati hai.

## Har endpoint ka kaam

Sab paths ke pehle /api aata hai. [Exact examples](API_DOCUMENTATION.md) se body aur response compare karo.

| Endpoint | Andar kya hota hai |
|---|---|
| GET /health | Process aur Atlas status padhta hai. |
| POST /auth/register | controllers/auth.js mein authenticate(true) name aur email check karke bcrypt hash ke saath User.create karta hai. Unique index duplicate rokta hai. |
| POST /auth/login | authenticate(false) email se findOne aur explicitly passwordHash select karta hai. bcrypt.compare ke baad issue chalta hai. |
| GET /auth/me | me aur profile sirf public user fields ya null bhejte hain. |
| POST /auth/logout | logout browser ki session cookie expire karta hai. |
| POST /search | controllers/search.js ka search('new') fresh Conversation banata hai. |
| POST /search/follow-up | search('follow') owned history lekar nayi pair append karta hai. |
| POST /search/regenerate | search('redo') last pair ko context se hata kar wahi sawaal dobara generate karta hai. Success par replacement save hoti hai. |
| GET /conversations | controllers/history.js ka index(false) summaries ko recent-first laata hai. |
| GET /conversations/saved | index(true) isSaved filter lagata hai. |
| GET /conversations/:id | show full owned document laata hai. |
| PATCH /conversations/:id | update validated title change karta hai. |
| PATCH /conversations/:id/save | update boolean isSaved set karta hai. |
| DELETE /conversations/:id | destroy ek owned record hataata hai. |
| DELETE /conversations | destroy current owner ki saari history aur bookmarks hataata hai. |

## AI services aur data

- services/history.js mein charge UTC date aur identity ke saath findOneAndUpdate, $inc aur upsert use karta hai. Pehli request par row banti hai. Limit cross hui to 429. Atlas unavailable ho to guest ke liye bounded counts map hai.
- read ID validate karke owner ke saath findOne karta hai. list sirf title, saved flag aur update time project karta hai. persist account document save karta hai. Guest ke liye key owner aur id ko jodti hai, validate ke baad map update hota hai. purge purane entries hataata hai. remove owner-scoped deleteMany ya map deletion karta hai.
- models/index.js ke User, Conversation aur Usage schemas shape aur indexes define karte hain. Messages aur sources embedded hain, isliye ek thread ek read mein milta hai. Version conflict par 409 aata hai.
- services/gemini.service.js ka checkGemini key presence dekhta hai. rewrite ambiguous follow-up ko standalone banata hai. generate official SDK se chunks padhta hai, timeout aur bounded retry sambhalta hai. answer parsed text aur suggestions deta hai.
- services/tavily.service.js ka retrieve bearer key ke saath POST karta hai. normalize duplicate URL aur unsafe protocol hata kar title, domain, snippet aur sourceId deta hai. Dusra provider lagane ke liye yahi output shape rakho.
- utils/prompt.js ka context recent six messages truncate karta hai. prompt system instructions ko untrusted data se alag rakhta hai. parseAnswer divider ke baad suggestions nikaalta hai aur invalid numbered IDs hataata hai. ID match ka matlab claim sach hone ki guarantee nahi hai.
- search controller pending set se duplicate rokta hai. emit NDJSON snapshot bhejta hai. finally mein lock release hota hai. Guest memory restart ke baad chali jaati hai.

## Practice

server/tests/api.test.js mein ek assertion badal kar failure samjho aur restore karo. client/tests/ui.spec.js mein viewport aur retry flow dekho. render.yaml backend build define karta hai. client/vercel.json mein actual Render hostname bharna zaroori hai. Lockfiles dependency versions fix karti hain. .env.example sirf setting names aur safe defaults dikhata hai.

## Version 2 ka flow

Login ke baad browser ko 15 minute ka access JWT aur ek refresh cookie milti hai. Atlas ke sessions collection mein refresh token ka hash rehta hai. Browser expired access par auth/refresh call karta hai. Atomic update ke baad purana token dobara use hua toh us session ka access revoke hota hai. Settings se sabhi devices logout kar sakte ho. Role server database se check karta hai. Registration form admin nahi bana sakta.

middleware/validation.js Zod se body aur cursor fields check karta hai. middleware/budget.js IP aur user counters, provider budget aur concurrent search slots control karta hai. Redis configured hai toh instances counters share karte hain. Production mein Atlas unavailable ho toh daily usage silently bypass nahi hota. History mein Load older searches agle cursor se next page laata hai.

services/llm.js provider select karta hai. prompts/index.js rewrite, answer aur evaluation templates alag rakhta hai. Rewrite ka JSON parse hone ke baad hi web search hoti hai. services/redis.js sirf allowlisted public guest sawaalon ke excerpts share karta hai. Admin jobs/queue.js se ek date ka analytics job submit kar sakta hai. jobs/worker.js alag process mein aggregate count nikaalta hai. Iske liye Redis aur worker enable karne padenge.

routes/docs.js se OpenAPI banta hai. services/metrics.js request ID aur timing record karta hai. Debug karte waqt request ID se logs match karo. Password, API key aur conversation text ko logs mein mat daalo.
