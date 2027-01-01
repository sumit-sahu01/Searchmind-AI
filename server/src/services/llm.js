import * as gemini from "./gemini.service.js";
import { timed } from "./metrics.js";
import { fail } from "../middleware/errors.js";
// Adapters expose check, rewrite and answer. Never switch after emitting text.
export function createLLM(primary, secondary) {
  return {
    model: primary.model,
    check: () => primary.check(),
    rewrite: (...args) => timed("rewrite", () => primary.rewrite(...args)),
    async answer(question, messages, sources, signal, emit) {
      let started = false;
      for (const adapter of [primary, secondary].filter(Boolean)) {
        try {
          const answer = await timed(adapter.model, () =>
            adapter.answer(question, messages, sources, signal, (text) => {
              started = true;
              emit(text);
            }),
          );
          return { ...answer, model: adapter.model };
        } catch (err) {
          if (
            started ||
            adapter === secondary ||
            !secondary ||
            signal.aborted ||
            err.code !== "GEMINI" ||
            err.status !== 503
          )
            throw err;
        }
      }
      throw fail(503, "No response available.");
    },
  };
}
const backup = process.env.GEMINI_FALLBACK_MODEL;
export const llm = createLLM(
  gemini.adapter(gemini.model),
  backup ? gemini.adapter(backup) : null,
);
