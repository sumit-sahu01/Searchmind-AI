import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import App from "./App";
import "./style.css";
createRoot(document.querySelector("#root")).render(
  <BrowserRouter>
    <Routes>
      <Route path="/:id?" element={<App />} />
    </Routes>
  </BrowserRouter>,
);
