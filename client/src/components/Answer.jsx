import Markdown from "react-markdown";
import {
  Sparkles,
  ExternalLink,
  Link2,
  Copy,
  RefreshCw,
  Bookmark,
  ArrowUpRight,
} from "lucide-react";
import { useState } from "react";
export default function Answer({
  message,
  last,
  saved,
  onSave,
  ask,
  redo,
  busy,
}) {
  const { content, sources = [], suggestions = [], searchMode } = message;
  const [copy, setCopy] = useState("Copy");
  async function copyText() {
    try {
      await navigator.clipboard.writeText(content);
      setCopy("Copied");
    } catch {
      setCopy("Select text to copy");
    }
    setTimeout(() => setCopy("Copy"), 2000);
  }
  const linked = content.replace(/\[(\d+)\]/g, (match, n) =>
    sources[n - 1] ? match + "(#ref-" + n + ")" : "",
  );
  return (
    <>
      <article className="panel">
        <div className="flex items-center gap-2 flex-wrap">
          <Sparkles className="accent" fill="currentColor" /> <h2>AI Answer</h2>
          <small className="badge ml-auto">
            {searchMode === "web"
              ? "Live web · Gemini"
              : "Gemini · No live search"}
          </small>
        </div>
        <div className="prose">
          <Markdown
            skipHtml
            components={{
              img: () => null,
              a: ({ href, children }) => {
                const source = sources.find(
                  (s) => href === "#ref-" + s.sourceId,
                );
                return source ? (
                  <a
                    className="citation"
                    target="_blank"
                    rel="noopener noreferrer"
                    href={source.url}
                    title={source.title}
                  >
                    {source.sourceId}
                  </a>
                ) : (
                  children
                );
              },
            }}
          >
            {linked}
          </Markdown>
        </div>
        <div className="actions">
          <button onClick={copyText}>
            <Copy />
            {copy}
          </button>
          {last && (
            <>
              <button disabled={busy} onClick={redo}>
                <RefreshCw />
                Regenerate
              </button>
              <button disabled={busy} onClick={onSave}>
                <Bookmark fill={saved ? "currentColor" : "none"} />
                {saved ? "Saved" : "Save"}
              </button>
            </>
          )}
        </div>
      </article>
      {sources.length > 0 && (
        <section className="my-6">
          <h3>
            <Link2 className="accent" /> Sources ({sources.length})
          </h3>
          <div className="sources">
            {sources.map((s) => (
              <a
                className="panel"
                key={s.url}
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink size={16} className="float-right" />
                <b>
                  {s.sourceId}. {s.title}
                </b>
                <p className="line-clamp-2">{s.snippet}</p>
                <small>{s.domain}</small>
              </a>
            ))}
          </div>
        </section>
      )}
      {last &&
        !busy &&
        suggestions.map((q) => (
          <button className="suggest" key={q} onClick={() => ask(q)}>
            {q}
            <ArrowUpRight size={16} />
          </button>
        ))}
    </>
  );
}
