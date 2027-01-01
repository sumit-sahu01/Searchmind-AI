import { Conversation } from "../models/index.js";
import { read, charge, persist } from "../services/history.js";
import { field, fail } from "../middleware/errors.js";
import { llm } from "../services/llm.js";
import { reserve } from "../middleware/budget.js";
import { metrics, timed } from "../services/metrics.js";
import { publicResults } from "../services/redis.js";
import { retrieve } from "../services/tavily.service.js";

export function search(action) {
  return async (req, res) => {
    const { conversationId, searchMode = "web" } = req.body;
    if (!["ai", "web"].includes(searchMode))
      throw fail(400, "Invalid search mode.");
    const release = await reserve(req.owner);
    const controller = new AbortController();
    res.on("close", () => controller.abort());
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(75000),
    ]);
    try {
      const previous =
        action === "new" ? null : await read(req, conversationId);
      const messages =
        previous?.messages.slice(0, action === "redo" ? -2 : undefined) || [];
      if (messages.length >= 40)
        throw fail(400, "Start a new conversation after 20 questions.");
      const question =
        action === "redo"
          ? previous.messages.at(-2).content
          : field(req.body.question);
      const provider = req.app.locals.provider || llm;
      provider.check();
      if (
        searchMode === "web" &&
        !process.env.TAVILY_API_KEY &&
        !req.app.locals.retrieve
      )
        throw fail(
          503,
          "Configure TAVILY_API_KEY to enable live search.",
          "WEB",
        );
      await charge(req);
      metrics.searches++;
      let sources = [];
      if (searchMode === "web") {
        const query = messages.length
          ? await provider.rewrite(question, messages, signal)
          : question;
        const fetchSources = () =>
          timed("tavily", () =>
            (req.app.locals.retrieve || retrieve)(query, signal),
          );
        sources =
          messages.length || req.user
            ? await fetchSources()
            : await publicResults(query, fetchSources);
      }
      const streaming = req.get("Accept") === "application/x-ndjson";
      const emit = (text) => {
        if (streaming && !signal.aborted) {
          if (!res.headersSent) res.type("application/x-ndjson");
          res.write(JSON.stringify({ partial: text }) + "\n");
        }
      };
      const result = await provider.answer(
        question,
        messages,
        sources,
        signal,
        emit,
      );
      if (signal.aborted) throw fail(504, "Request cancelled or expired.");
      if (previous && !req.user) await read(req, conversationId);
      const row =
        previous ||
        new Conversation({ userId: req.owner, title: question.slice(0, 120) });
      const meta = { searchMode, model: result.model || provider.model };
      row.messages = [
        ...messages,
        { role: "user", content: question, ...meta },
        { role: "assistant", ...result, sources, ...meta },
      ];
      const data = { conversation: await persist(req, row) };
      if (streaming) {
        if (!res.headersSent) res.type("application/x-ndjson");
        res.end(JSON.stringify(data) + "\n");
      } else res.json(data);
    } finally {
      release();
    }
  };
}
