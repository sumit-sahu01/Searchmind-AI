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
      url.hostname === "localhost" ||
      url.hostname.endsWith(".localhost") ||
      (ipaddr.isValid(url.hostname.replace(/[[\]]/g, "")) &&
        ipaddr.process(url.hostname.replace(/[[\]]/g, "")).range() !==
          "unicast") ||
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
import { providerPermit } from "../middleware/budget.js";
import { parse, question } from "../middleware/validation.js";
import ipaddr from "ipaddr.js";
export async function retrieve(query, signal) {
  query = parse(question, query);
  await providerPermit();
  const key = process.env.TAVILY_API_KEY;
  if (!key)
    throw fail(503, "Live search needs TAVILY_API_KEY in server/.env.", "WEB");
  try {
    const response = await fetch("https://api.tavily.com/search", {
      method: "POST",
      redirect: "error",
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
    let json = "";
    for await (const part of response.body.pipeThrough(
      new TextDecoderStream(),
    )) {
      json += part;
      if (json.length > 1000000) throw Error();
    }
    const sources = normalize(JSON.parse(json).results);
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
