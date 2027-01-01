import { useContext, useState } from "react";
import {
  Plus,
  Settings,
  Clock3,
  Bookmark,
  Trash2,
  MessageSquareText,
  X,
  LogIn,
} from "lucide-react";
import { Brand, Logo } from "../components/Brand";
import { UI } from "../context/UI";
import { group } from "../utils/dates";
export default function Sidebar({
  loadMore,
  rows,
  id,
  go,
  remove,
  open,
  close,
}) {
  const { user, modal } = useContext(UI);
  const [saved, setSaved] = useState(false);
  const groups = Object.groupBy(
    rows.filter((r) => !saved || r.isSaved),
    (r) => group(r.updatedAt),
  );
  return (
    <>
      {open && (
        <button aria-label="Close sidebar" className="veil" onClick={close} />
      )}
      <aside className={open ? "open" : ""}>
        <div className="flex items-center gap-2 px-1">
          <Logo />
          <div>
            <strong>
              <Brand />
            </strong>
            <small>AI-Powered Search Engine</small>
          </div>
          <button className="mobile ml-auto" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        <button
          className="new"
          onClick={() => {
            setSaved(false);
            go();
          }}
        >
          <Plus size={21} />
          New Search
        </button>
        <button
          className={"nav " + (saved ? "selected" : "")}
          onClick={() => setSaved(!saved)}
        >
          <Bookmark />
          Saved searches
          {rows.some((r) => r.isSaved) && (
            <small className="ml-auto">
              {rows.filter((r) => r.isSaved).length}
            </small>
          )}
        </button>
        <div className="rule" />
        <div className="flex items-center">
          <button className="nav" onClick={() => setSaved(false)}>
            <Clock3 />
            {saved ? "Saved history" : "Search History"}
          </button>
          {rows.length > 0 && !saved && (
            <button
              title="Clear history"
              className="ml-auto muted mr-2"
              onClick={() => remove()}
            >
              <Trash2 size={17} />
            </button>
          )}
        </div>
        <div className="grow overflow-auto">
          {!Object.keys(groups).length && (
            <p className="empty">
              {saved
                ? "Save a search to find it here."
                : "Your searches will appear here."}
            </p>
          )}
          {Object.entries(groups).map(([day, items]) => (
            <section key={day}>
              <small className="m-3">{day}</small>
              {items.map((row) => (
                <div
                  className={"row " + (row._id === id ? "selected" : "")}
                  key={row._id}
                >
                  <button className="min-w-0 grow" onClick={() => go(row._id)}>
                    <MessageSquareText size={16} />
                    <span className="truncate">{row.title}</span>
                  </button>
                  <button title="Delete search" onClick={() => remove(row._id)}>
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </section>
          ))}
          {loadMore && (
            <button className="nav" onClick={loadMore}>
              Load older searches
            </button>
          )}
        </div>
        {!user && (
          <button className="login" onClick={() => modal("Login")}>
            <LogIn size={17} />
            Log in
          </button>
        )}
        <div className="rule" />
        <div className="flex gap-3 items-center px-1">
          <button
            className="min-w-0 text-left"
            onClick={() => modal(user ? "Settings" : "Login")}
          >
            <i className="avatar">{user?.name[0].toUpperCase() || "G"}</i>
            <span className="truncate">
              <b>{user?.name || "Guest"}</b>
              <small className="truncate">
                {user?.email || "Temporary history"}
              </small>
            </span>
          </button>
          <button
            title="Settings"
            className="ml-auto muted"
            onClick={() => modal("Settings")}
          >
            <Settings size={21} />
          </button>
        </div>
      </aside>
    </>
  );
}
