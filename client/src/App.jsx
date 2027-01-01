import "@fontsource-variable/inter";
import { useEffect, useRef, useState, lazy, Suspense } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Sun, Moon, UserRound, Menu, LoaderCircle } from "lucide-react";
import { Hero } from "./pages/Home";
import Composer from "./components/Composer";
import Sidebar from "./layouts/Sidebar";
import Dialog from "./components/Dialog";
import { UI } from "./context/UI";
import { useTheme } from "./hooks/useTheme";
import { api, search, explain } from "./services/api";
const Answer = lazy(() => import("./components/Answer"));
// Match only complete social greetings, never a question that starts with one.
function isGreeting(text) {
  const phrase = text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[.,!?।…]+/gu, " ")
    .trim()
    .replace(/\s+/gu, " ");
  return /^(?:(?:hi|hey|hello|namaste|नमस्ते|नमस्कार)(?: there)?|good (?:morning|afternoon|evening)|(?:(?:hi|hey|hello) )?(?:how (?:are|r) (?:you|u)(?: doing| today)?|hru|kaise ho|kya haal hai|कैसे हो|क्या हाल है))$/u.test(
    phrase,
  );
}
export default function App() {
  const { id } = useParams(),
    navigate = useNavigate();
  const theme = useTheme();
  const [page, modal] = useState(""),
    [open, setOpen] = useState(false);
  const [user, setUser] = useState(null),
    [rows, setRows] = useState([]),
    [thread, setThread] = useState(null);
  const [query, setQuery] = useState(""),
    [follow, setFollow] = useState(""),
    [mode, setMode] = useState("web");
  const [task, setTask] = useState(null),
    [error, setError] = useState(null),
    [partial, show] = useState("");
  const active = useRef(),
    input = useRef(),
    bottom = useRef();
  const current = thread?._id === id ? thread : null;
  function cancel() {
    active.current?.abort();
    finish();
  }
  function finish() {
    active.current = null;
    setTask(null);
    show("");
  }
  function problem(e, retry, fallback) {
    if (e.status === 401 || e.response?.status === 401) {
      setUser(null);
      setThread(null);
      setRows([]);
      navigate("/");
      modal("Login");
      return;
    }
    setError({
      text: explain(e),
      retry,
      fallback: e.code === "WEB" ? fallback : null,
    });
  }
  const [cursor, setCursor] = useState(null);
  const [saved, setSaved] = useState(false);
  // Reads that finish after a view change must not replace the newer page.
  const historyView = useRef({ saved: false, request: 0 });
  function selectHistory(onlySaved) {
    if (onlySaved === historyView.current.saved) return;
    historyView.current.saved = onlySaved;
    setSaved(onlySaved);
    setRows([]);
    setCursor(null);
    refresh();
  }
  async function refresh(after = null) {
    const request = ++historyView.current.request;
    const path = historyView.current.saved
      ? "/conversations/saved"
      : "/conversations";
    try {
      const { data } = await api.get(path, {
        params: after ? { cursor: after } : undefined,
      });
      if (request !== historyView.current.request) return;
      if (!Array.isArray(data?.conversations))
        throw new Error("Invalid history response");
      setCursor(data.nextCursor);
      setRows((old) =>
        after
          ? [
              ...old,
              ...data.conversations.filter(
                (item) => !old.some((r) => r._id === item._id),
              ),
            ]
          : data.conversations,
      );
    } catch (e) {
      if (request === historyView.current.request)
        problem(e, () => refresh(after));
    }
  }
  async function init() {
    try {
      setUser((await api.get("/auth/me")).data.user);
      await refresh();
    } catch (e) {
      problem(e, init);
    }
  }
  useEffect(() => {
    init();
  }, []);
  useEffect(() => {
    setOpen(false);
    setError(null);
    setFollow("");
    bottom.current?.parentElement?.scrollTo(0, 0);
    if (!id) {
      setThread(null);
      setQuery("");
      return;
    }
    if (current) return;
    const controller = new AbortController();
    async function load() {
      try {
        const { data } = await api.get(
          "/conversations/" + encodeURIComponent(id),
          { signal: controller.signal },
        );
        setThread(data.conversation);
        setQuery(data.conversation.messages[0].content);
        const lastQuestion = data.conversation.messages.at(-2)?.content;
        if (!isGreeting(lastQuestion || ""))
          setMode(data.conversation.messages.at(-1).searchMode);
      } catch (e) {
        if (!controller.signal.aborted) problem(e, load);
      }
    }
    load();
    return () => controller.abort();
  }, [id]);
  useEffect(() => () => cancel(), [id]);
  const [focusRequested, requestFocus] = useState(false);
  useEffect(() => {
    if (focusRequested && !open && !id && !task && input.current) {
      input.current.focus();
      requestFocus(false);
    }
  }, [focusRequested, open, id, task]);
  function go(next) {
    cancel();
    setError(null);
    setOpen(false);
    navigate(next ? "/" + next : "/");
    if (!next) {
      setQuery("");
      setThread(null);
      requestFocus(true);
    }
  }
  async function remove(key) {
    if (
      !confirm(
        key
          ? "Delete this search?"
          : "Delete all history, including saved searches?",
      )
    )
      return;
    try {
      await api.delete("/conversations" + (key ? "/" + key : ""));
      if (!key || id === key) go();
      await refresh();
    } catch (e) {
      problem(e, () => remove(key));
    }
  }
  async function save() {
    try {
      const { data } = await api.patch("/conversations/" + id + "/save", {
        isSaved: !current.isSaved,
      });
      setThread(data.conversation);
      await refresh();
    } catch (e) {
      problem(e, save);
    }
  }
  async function run(text, path = "", searchMode = mode) {
    if (active.current) return;
    const question = text.trim();
    if (!question || question.length > 500) {
      setError({ text: "Enter a question between 1 and 500 characters." });
      return;
    }
    setError(null);
    show("");
    setMode(searchMode);
    if (!path) setQuery(question);
    const controller = new AbortController();
    active.current = controller;
    const requestMode = isGreeting(question) ? "ai" : searchMode;
    setTask({ question, path, requestMode });
    if (path) setTimeout(() => bottom.current?.scrollIntoView(), 50);
    try {
      const result = await search(
        path,
        { question, searchMode: requestMode, conversationId: id },
        controller.signal,
        show,
      );
      if (controller.signal.aborted) return;
      setThread(result);
      setFollow("");
      navigate("/" + result._id);
      refresh();
      if (path) setTimeout(() => bottom.current?.scrollIntoView(), 100);
    } catch (e) {
      if (!controller.signal.aborted)
        problem(
          e,
          () => run(question, path, searchMode),
          () => run(question, path, "ai"),
        );
    } finally {
      if (active.current === controller) finish();
    }
  }

  const [collapsed, collapse] = useState(false);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const resetDrawer = () => setOpen(false);
    desktop.addEventListener("change", resetDrawer);
    return () => desktop.removeEventListener("change", resetDrawer);
  }, []);
  const home = !id && !task;
  return (
    <UI.Provider value={{ user, modal }}>
      <div className={collapsed ? "shell collapsed" : "shell"}>
        <Sidebar
          collapsed={collapsed}
          collapse={() => collapse(!collapsed)}
          expand={() => setOpen(true)}
          loadMore={cursor ? () => refresh(cursor) : null}
          {...{ rows, id, go, remove, open, saved, selectHistory }}
          close={() => setOpen(false)}
        />
        <main className={open ? "obscured" : ""}>
          <nav>
            <button
              className="mobile"
              title="Menu"
              onClick={() => setOpen(true)}
            >
              <Menu />
            </button>
            <div className="grow" />
            <button title="Toggle theme" onClick={theme.toggle}>
              {theme.dark ? <Moon /> : <Sun />}
            </button>
            <button
              title="Account"
              onClick={() => modal(user ? "Settings" : "Login")}
            >
              <UserRound />
            </button>
          </nav>
          <div className={home ? "home" : "results"}>
            {home && <Hero />}
            {home && (
              <Composer
                input={input}
                value={query}
                change={setQuery}
                submit={() => run(query)}
                mode={mode}
                select={(m) => {
                  setMode(m);
                  setError(null);
                }}
              />
            )}
            <div className="thread">
              {current && (!task || task.path) && (
                <Suspense fallback={<p>Loading answers…</p>}>
                  {current.messages.map((m, i) =>
                    m.role === "user" ? (
                      <h2 className="question" key={i}>
                        {m.content}
                      </h2>
                    ) : (
                      <Answer
                        key={i}
                        message={m}
                        last={i === current.messages.length - 1}
                        saved={current.isSaved}
                        onSave={save}
                        busy={!!task}
                        redo={() =>
                          run(current.messages.at(-2).content, "/regenerate")
                        }
                      />
                    ),
                  )}
                </Suspense>
              )}
              {task && (
                <section className="panel mt-6">
                  <h3>
                    <LoaderCircle className="animate-spin accent" />
                    {task.requestMode === "web"
                      ? "Searching the web and writing…"
                      : "Generating answer…"}
                  </h3>
                  <b>{task.question}</b>
                  <p className="whitespace-pre-wrap">{partial}</p>
                </section>
              )}
              {error && (
                <section role="alert" className="panel mt-5">
                  {error.text}
                  <div className="flex gap-4 mt-2 accent">
                    {error.retry && (
                      <button
                        onClick={() => {
                          setError(null);
                          error.retry();
                        }}
                      >
                        Retry
                      </button>
                    )}
                    {error.fallback && (
                      <button onClick={error.fallback}>
                        Continue without live search
                      </button>
                    )}
                  </div>
                </section>
              )}
              <div ref={bottom} />
            </div>
            {!home && (
              <footer>
                <Composer
                  follow={!!current}
                  value={current ? follow : query}
                  change={current ? setFollow : setQuery}
                  submit={() =>
                    current ? run(follow, "/follow-up") : run(query)
                  }
                  mode={mode}
                  select={(m) => {
                    setMode(m);
                    setError(null);
                  }}
                  task={task}
                  cancel={cancel}
                />
              </footer>
            )}
          </div>
        </main>
      </div>
      {page && <Dialog page={page} key={page} />}
    </UI.Provider>
  );
}
