import axios from "axios";
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
  headers: { "X-SearchMind": "1" },
  timeout: 85000,
});
export function explain(e) {
  return (
    e.response?.data?.error ||
    e.detail ||
    "Cannot reach SearchMind. Check your connection and API server."
  );
}
export async function search(path, data, signal, show) {
  const response = await fetch(api.defaults.baseURL + "/search" + path, {
    method: "POST",
    body: JSON.stringify(data),
    signal: AbortSignal.any([signal, AbortSignal.timeout(90000)]),
    headers: {
      "X-SearchMind": "1",
      "Content-Type": "application/json",
      Accept: "application/x-ndjson",
    },
  });
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    buffer += value || "";
    const lines = buffer.split("\n");
    buffer = done ? "" : lines.pop();
    for (const line of lines.filter(Boolean)) {
      const item = JSON.parse(line);
      if (item.error)
        throw Object.assign(new Error(), {
          detail: item.error,
          code: item.code,
          status: response.status,
        });
      if (item.conversation) return item.conversation;
      show(item.partial);
    }
    if (done) throw Error();
  }
}
