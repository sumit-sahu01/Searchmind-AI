import { z } from "zod";
import { metrics, event } from "./metrics.js";
import { providerPermit } from "../middleware/budget.js";
import { version, rewritePrompt } from "../prompts/index.js";
import { GoogleGenAI } from "@google/genai";
import { setTimeout as delay } from "node:timers/promises";
import { limit } from "../config/env.js";
import { fail } from "../middleware/errors.js";
import { prompt, context, divider, parseAnswer } from "../utils/prompt.js";
export const model = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";
export function checkGemini() {
  if (!process.env.GEMINI_API_KEY)
    throw fail(
      503,
      "Gemini is not configured. Set GEMINI_API_KEY in server/.env and restart the API.",
      "GEMINI",
    );
}
async function generate(
  model,
  { contents, systemInstruction, schema },
  signal,
  emit,
) {
  checkGemini();
  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { timeout: 30000, retryOptions: { attempts: 1 } },
  });
  // Conservative byte budget for the input text.
  if (
    Buffer.byteLength(contents + systemInstruction) >
    limit("MAX_INPUT_TOKENS", 20000)
  )
    throw fail(400, "Context too large. Start a shorter search.");
  let raw = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    await providerPermit();
    try {
      let usage;
      const stream = await ai.models.generateContentStream({
        model,
        contents,
        config: {
          systemInstruction,
          ...(schema
            ? {
                responseMimeType: "application/json",
                responseJsonSchema: z.toJSONSchema(schema),
              }
            : {}),
          abortSignal: signal,
          maxOutputTokens: emit ? limit("MAX_OUTPUT_TOKENS", 2048) : 256,
        },
      });
      for await (const chunk of stream) {
        usage = chunk.usageMetadata || usage;
        raw += chunk.text || "";
        if (raw.length > 64000) throw fail(502, "Answer too long.");
        if (emit) emit(raw.split(divider)[0].replace(/<[^>]*>*$/, ""));
      }
      if (!raw.trim())
        throw fail(502, "Gemini returned no text. Try a different question.");
      if (usage) {
        const input = usage.promptTokenCount || 0,
          output = Math.max(0, (usage.totalTokenCount || input) - input);
        metrics.inputTokens += input;
        metrics.outputTokens += output;
        event({ model, input, output, promptVersion: version });
      }
      if (schema) {
        let parsed;
        try {
          parsed = schema.parse(JSON.parse(raw));
        } catch {
          throw fail(502, "Invalid query rewrite. Retry.");
        }
        return parsed;
      }
      return raw;
    } catch (e) {
      if (e.messageSafe) throw e;
      if (signal.aborted) throw fail(504, "Search timed out. Please retry.");
      if ([400, 401, 403, 404].includes(e.status))
        throw fail(503, "Check the Gemini key and model access.", "GEMINI");
      if (e.status === 429)
        throw fail(429, "Gemini quota reached. Try again later.", "QUOTA");
      if (raw || attempt)
        throw fail(
          503,
          "Gemini connection failed or timed out. Retry shortly.",
          "GEMINI",
        );
      await delay(400);
    }
  }
}
export function adapter(model) {
  return {
    model,
    check: checkGemini,
    async rewrite(question, messages, signal) {
      const result = await generate(
        model,
        rewritePrompt(question, context(messages)),
        signal,
      );
      return result.query;
    },
    async answer(question, messages, sources, signal, emit) {
      const parsed = parseAnswer(
        await generate(
          model,
          prompt(question, messages, sources),
          signal,
          emit,
        ),
        sources,
      );
      if (!parsed.content) throw fail(502, "No usable answer. Please retry.");
      return parsed;
    },
  };
}
