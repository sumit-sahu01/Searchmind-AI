import { useContext, useRef, useEffect, useState } from "react";
import { UI } from "../context/UI";
import { X } from "lucide-react";
import { api, explain } from "../services/api";
export default function Dialog({ page }) {
  const { modal, user, dark, toggle } = useContext(UI);
  const ref = useRef();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const register = page === "Register";
  useEffect(() => {
    ref.current.showModal();
  }, []);
  async function submit(action, data = {}) {
    setBusy(true);
    try {
      await api.post("/auth/" + action, data);
      location.replace("/");
    } catch (e) {
      setError(explain(e));
      setBusy(false);
    }
  }
  return (
    <dialog ref={ref} onClose={() => modal("")}>
      <div className="flex items-center justify-between mb-5">
        <h2>{page === "Login" ? "Log in" : page}</h2>
        <button disabled={busy} aria-label="Close" onClick={() => modal("")}>
          <X size={20} />
        </button>
      </div>
      {page === "Settings" ? (
        <>
          <button className="nav" onClick={toggle}>
            Switch to {dark ? "light" : "dark"} mode
          </button>
          <p className="my-4 muted">
            {user
              ? user.email
              : "Guest searches expire after one hour of inactivity. Sign in to keep future searches."}
          </p>
          <button
            disabled={busy}
            className="primary"
            onClick={() => (user ? submit("logout") : modal("Login"))}
          >
            {user ? "Log out" : "Log in"}
          </button>
          {user && (
            <button
              className="nav mt-3"
              disabled={busy}
              onClick={() => submit("logout-all")}
            >
              Log out on all devices
            </button>
          )}
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(
              page.toLowerCase(),
              Object.fromEntries(new FormData(e.target)),
            );
          }}
        >
          {register && (
            <label>
              Name
              <input name="name" required maxLength="80" />
            </label>
          )}
          <label>
            Email
            <input type="email" name="email" required maxLength="254" />
          </label>
          <label>
            Password
            <input
              type="password"
              name="password"
              required
              minLength="8"
              autoComplete={register ? "new-password" : "current-password"}
            />
          </label>
          <button className="primary w-full" disabled={busy}>
            {register ? "Create account" : "Log in"}
          </button>
          <button
            type="button"
            className="accent mx-auto mt-4"
            onClick={() => modal(register ? "Login" : "Register")}
          >
            {register ? "Already registered? Log in" : "Create an account"}
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </dialog>
  );
}
