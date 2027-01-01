# Publish from GitHub

The existing repository, Vercel project, Render service and Atlas cluster are already linked. Use [the release checklist](OPERATIONS.md) for upgrades. The instructions below cover provisioning a separate installation. Never create a second service or add a remote if the existing one is correct.

## GitHub

Git is initialized locally. Create an empty private repository on GitHub without an initial README. From searchmind-ai run these commands after reviewing the files. Replace the uppercase account name.

```sh
git status --short
git check-ignore server/.env client/.env
git add .gitignore README.md client server docs render.yaml
git diff --cached --stat
git diff --cached --name-only
git commit -m "Build SearchMind AI search and conversation app"
git remote add origin https://github.com/YOUR_ACCOUNT/searchmind-ai.git
git push -u origin main
```

Only .env.example files should appear among environment files. If credentials ever enter history, revoke and replace them before sharing.

## Render API

1. Choose New Web Service, connect GitHub, select the repository and main branch, Node runtime and server root. Use `npm ci` and `npm start`. Select a free instance if available. Alternatively import render.yaml as a Blueprint after reviewing its plan.
2. Set NODE_ENV=production, Node 24, GEMINI_API_KEY, GEMINI_MODEL, TAVILY_API_KEY, MONGODB_URI and a fresh JWT_SECRET. Use the exact planned Vercel HTTPS origin for CLIENT_URL without a slash. Update it after Vercel assigns the actual domain. Use the example daily limits and token settings as needed. Let Render inject PORT.
3. Allow Render outbound ranges in Atlas. Deploy and inspect /api/health at the assigned HTTPS URL. Require database connected for account tests. Health also reports offline when the process is running without a usable database.
4. Copy the actual API hostname. For a new installation replace searchmind-api-gwh6.onrender.com in client/vercel.json and update the canonical frontend host in client/src/main.jsx, preserving /api/:path*. Commit and push that public routing change. See [Render Express](https://render.com/docs/deploy-node-express-app).

## Vercel UI

Import the GitHub project, choose client as root, Vite preset, npm ci, npm run build and dist. Set only VITE_API_BASE_URL=/api. Deploy. The first [rewrite](https://vercel.com/docs/rewrites) forwards API calls. The second serves index.html for history links. Check the production domain and update Render CLIENT_URL exactly. Redeploy the API if needed. Production bundles opened through Vercel aliases navigate to the configured canonical site before any API requests. Raw requests from other browser origins are rejected.

## Acceptance

- Open /api/health on Vercel. Verify JSON rather than the SPA document.
- In DevTools check register, login, me and logout. Verify Secure, HttpOnly, SameSite=Lax on the production session cookie. Ensure no API responses are cached.
- Run both modes and watch stream delivery. Hosting may buffer streams or impose deadlines. Check a deep link after refresh and history after signing back in.
- Test isolation using two browsers. Verify IP throttling works through the actual proxy chain. Review trust proxy if the host changes.
- Stop the development servers and repeat from another device. A sleeping free service may have a slow first request. Check provider dashboards before retrying because a timeout may still incur usage.
