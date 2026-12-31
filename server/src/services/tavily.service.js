import { fail } from "../middleware/errors.js";
export function normalize(results) {
  const unique = new Map();
  for (const row of results) {
    if (
      !URL.canParse(row?.url) ||
      typeof row.content !== "string" ||
      !row.content.trim()
    )
      continue;
    const url = new URL(row.url);
    url.hash = "";
    if (
      !["https:", "http:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.href.length > 2048 ||
      unique.has(url.href)
    )
      continue;
    unique.set(url.href, {
      sourceId: unique.size + 1,
      url: url.href,
      domain: url.hostname,
      title: String(row.title || url.hostname).slice(0, 180),
      snippet: row.content.slice(0, 850),
    });
    if (unique.size === 5) break;
  }
  return [...unique.values()];
}
export async function retrieve(query, signal) {
  const key = process.env.TAVILY_API_KEY;
  if (!key)
    throw fail(503, "Live search needs TAVILY_API_KEY in server/.env.", "WEB");
  try {
    const response = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query, max_results: 5, search_depth: "basic" }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
    });
    if ([429, 432].includes(response.status))
      throw fail(429, "Live search limit reached.", "WEB");
    if (!response.ok) throw Error();
    const sources = normalize((await response.json()).results);
    if (!sources.length) throw Error();
    return sources;
  } catch (e) {
    if (e.messageSafe) throw e;
    throw fail(
      503,
      "Live search unavailable or no usable sources found.",
      "WEB",
    );
  }
}
