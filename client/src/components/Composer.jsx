import { useState, useRef, useEffect } from "react";
import { Globe, Sparkles, SendHorizontal, X, Square } from "lucide-react";
export default function Composer({
  follow,
  value,
  change,
  input,
  submit,
  mode,
  select,
  task,
  cancel,
}) {
  const [menu, setMenu] = useState(false);
  const trigger = useRef();
  useEffect(() => {
    if (task) setMenu(false);
  }, [task]);
  return (
    <form
      className="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (!task) submit();
      }}
    >
      <textarea
        ref={input}
        rows={1}
        aria-label={follow ? "Follow-up question" : "Search question"}
        placeholder={
          follow
            ? "Ask a follow-up question..."
            : "Ask a question or search anything..."
        }
        value={value}
        onChange={(e) => change(e.target.value)}
        maxLength={500}
        disabled={!!task}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            e.currentTarget.form.requestSubmit();
          }
        }}
      />
      {value && !task && (
        <button
          type="button"
          title="Clear question"
          onClick={(e) => {
            change("");
            e.currentTarget.form.querySelector("textarea").focus();
          }}
        >
          <X />
        </button>
      )}
      <div
        className="mode"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setMenu(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setMenu(false);
            trigger.current.focus();
          }
        }}
      >
        <button
          type="button"
          disabled={!!task}
          ref={trigger}
          aria-expanded={menu}
          title={mode === "web" ? "Web Search" : "AI Search"}
          aria-label="Search mode"
          onClick={() => setMenu(!menu)}
        >
          {mode === "web" ? <Globe /> : <Sparkles />}
        </button>
        {menu && (
          <div className="choices">
            {["web", "ai"].map((m) => (
              <button
                type="button"
                key={m}
                aria-pressed={mode === m}
                onClick={() => {
                  select(m);
                  setMenu(false);
                  trigger.current.focus();
                }}
              >
                {m === "web" ? <Globe /> : <Sparkles />}
                {m === "web" ? "Web Search" : "AI Search"}
              </button>
            ))}
          </div>
        )}
      </div>
      {task ? (
        <button
          type="button"
          key="stop"
          title="Stop"
          onClick={(e) => {
            e.preventDefault();
            cancel();
          }}
        >
          <Square />
          Stop
        </button>
      ) : (
        <button
          type="submit"
          key="send"
          title={follow ? "Send follow-up" : "Search"}
          aria-label={follow ? "Send follow-up" : "Search"}
        >
          <SendHorizontal />
        </button>
      )}
    </form>
  );
}
