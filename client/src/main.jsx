import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import App from "./App";
import "./style.css";
// Only production builds on Vercel aliases should move to the trusted origin.
if (
  import.meta.env.PROD &&
  location.hostname.endsWith(".vercel.app") &&
  location.hostname !== "searchmind-ai.vercel.app"
) {
  location.replace(
    "https://searchmind-ai.vercel.app" +
      location.pathname +
      location.search +
      location.hash,
  );
} else
  createRoot(document.querySelector("#root")).render(
    <BrowserRouter>
      <Routes>
        <Route path="/:id?" element={<App />} />
      </Routes>
    </BrowserRouter>,
  );
