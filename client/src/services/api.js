import axios from "axios";
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
  headers: { "X-SearchMind": "1" },
  withCredentials: true,
  timeout: 85000,
});
export function explain(e) {
  const message = e?.response?.data?.error ?? e?.detail;
  return (
    (typeof message === "string" && message) ||
    "Cannot reach SearchMind. Check your connection and API server."
  );
}
export async function search(path, data, signal, show, retried = false) {
  const response = await fetch(api.defaults.baseURL + "/search" + path, {
    credentials: "same-origin",
    method: "POST",
    body: JSON.stringify(data),
    signal: AbortSignal.any([signal, AbortSignal.timeout(90000)]),
    headers: {
      "X-SearchMind": "1",
      "Content-Type": "application/json",
      Accept: "application/x-ndjson",
    },
  });
  if (response.status === 401 && !retried) {
    const info = await response.clone().json();
    if (info.code === "ACCESS_EXPIRED") {
      await renew();
      return search(path, data, signal, show, true);
    }
  }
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

// A single rotation covers concurrent failures. Recheck after acquiring the
// browser lock in case another tab has already replaced both cookies.
let renewal;
async function renew() {
  if (renewal) return renewal;
  const rotate = async () => {
    const probe = await fetch(api.defaults.baseURL + "/auth/me", {
      credentials: "same-origin",
      signal: AbortSignal.timeout(15000),
    });
    if (probe.ok && (await probe.json()).user) return;
    if (probe.status !== 401)
      throw Object.assign(new Error(), {
        status: probe.ok ? 401 : probe.status,
      });
    await api.post("/auth/refresh");
  };
  renewal = (
    navigator.locks
      ? navigator.locks.request("searchmind-session", rotate)
      : rotate()
  ).finally(() => {
    renewal = null;
  });
  return renewal;
}
api.interceptors.response.use(undefined, async (error) => {
  const config = error.config;
  if (
    config &&
    !config.retried &&
    error.response?.data?.code === "ACCESS_EXPIRED"
  ) {
    config.retried = true;
    await renew();
    return api.request(config);
  }
  throw error;
});
