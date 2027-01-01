import { useContext, useEffect, useRef, useState } from "react";
import {
  Plus,
  Settings,
  Clock3,
  Bookmark,
  Trash2,
  ChevronLeft,
  PanelLeft,
  UserRound,
} from "lucide-react";
import { Brand } from "../components/Brand";
import { UI } from "../context/UI";
import { group } from "../utils/dates";
export default function Sidebar({
  loadMore,
  saved,
  selectHistory,
  rows,
  id,
  go,
  remove,
  open,
  close,
  expand,
  collapsed,
  collapse,
}) {
  const { user, modal } = useContext(UI);
  const [visible, show] = useState(true);
  const groups = Object.groupBy(rows, (r) => group(r.updatedAt));
  const side = useRef();
  useEffect(() => {
    if (!open) return;
    const old = document.activeElement;
    const main = document.querySelector("main");
    main.inert = true;
    side.current.querySelector(".drawerClose").focus();
    return () => {
      main.inert = false;
      old?.focus();
    };
  }, [open]);
  function panel(page) {
    close();
    modal(page);
  }
  return (
    <>
      {open && (
        <button
          className="veil"
          tabIndex={-1}
          aria-label="Close sidebar"
          onClick={close}
        />
      )}
      <aside
        ref={side}
        className={open ? "open" : ""}
        onKeyDown={(e) => {
          if (e.key === "Escape") close();
        }}
      >
        <div className="sideTop">
          <Brand />
          <button
            className="desktop"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={collapse}
          >
            {collapsed ? <PanelLeft /> : <ChevronLeft />}
          </button>
          <button className="drawerClose" aria-label="Close" onClick={close}>
            <ChevronLeft />
          </button>
          <button className="rail" title="Expand sidebar" onClick={expand}>
            <PanelLeft />
          </button>
        </div>
        <button
          className={"nav " + (!id && !saved ? "selected" : "")}
          title="New Chat"
          onClick={() => {
            selectHistory(false);
            show(true);
            go();
          }}
        >
          <Plus />
          <span>New Chat</span>
        </button>
        <button
          className="nav"
          title="History"
          aria-expanded={visible && !saved}
          onClick={() => {
            const opening = !open && matchMedia("(max-width:1023px)").matches;
            if (opening) expand();
            if (collapsed) collapse();
            selectHistory(false);
            show(opening || saved || collapsed || !visible || !rows.length);
          }}
        >
          <Clock3 />
          <span>History</span>
        </button>
        {(user || rows.length > 0 || saved || loadMore) && (
          <button
            className={"nav " + (saved ? "selected" : "")}
            title="Saved searches"
            onClick={() => {
              if (collapsed) collapse();
              if (!open && matchMedia("(max-width:1023px)").matches) expand();
              selectHistory(!saved);
              show(true);
            }}
          >
            <Bookmark />
            <span>Saved searches</span>
          </button>
        )}
        <div className="history">
          {visible && (
            <>
              {rows.length > 0 && !saved && (
                <div className="row">
                  <small>Recent conversations</small>
                  <button title="Clear history" onClick={() => remove()}>
                    <Trash2 />
                  </button>
                </div>
              )}
              {!rows.length && saved && <small>No saved searches yet.</small>}
              {Object.entries(groups).map(([day, items]) => (
                <section key={day}>
                  <small>{day}</small>
                  {items.map((row) => (
                    <div
                      key={row._id}
                      className={"row " + (id === row._id ? "selected" : "")}
                    >
                      <button
                        className="grow min-w-0"
                        onClick={() => go(row._id)}
                      >
                        <span className="truncate">{row.title}</span>
                      </button>
                      <button
                        title="Delete search"
                        onClick={() => remove(row._id)}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  ))}
                </section>
              ))}
              {loadMore && (
                <button onClick={loadMore}>Load older searches</button>
              )}
            </>
          )}
        </div>
        <button
          className="nav"
          title="Settings"
          onClick={() => panel("Settings")}
        >
          <Settings />
          <span>Settings</span>
        </button>
        {user && (
          <button
            className="nav profile"
            title="Profile"
            onClick={() => panel("Settings")}
          >
            <UserRound />
            <span className="truncate">
              {user.name}
              <small className="truncate">{user.email}</small>
            </span>
          </button>
        )}
      </aside>
    </>
  );
}
