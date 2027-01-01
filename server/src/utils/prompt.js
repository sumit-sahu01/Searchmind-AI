import { answerPrompt } from "../prompts/index.js";
export function context(messages) {
  return messages
    .slice(-6)
    .map(({ role, content }) => ({ role, content: content.slice(0, 600) }));
}
export function prompt(question, messages, sources) {
  return answerPrompt(question, context(messages), sources);
}
export const divider = "<<<QUESTIONS>>>";
export function parseAnswer(raw, sources) {
  const [answer, questions = ""] = raw.split(divider);
  const content = answer
    .replace(/\[([\d, ]+)\]/g, (_, ids) =>
      ids
        .split(",")
        .map(Number)
        .filter((id) => sources.some((s) => s.sourceId === id))
        .map((id) => "[" + id + "]")
        .join(""),
    )
    .trim();
  return {
    content,
    suggestions: questions
      .split("\n")
      .map((q) => q.trim())
      .filter((q) => q && q.length <= 180)
      .slice(0, 2),
  };
}
