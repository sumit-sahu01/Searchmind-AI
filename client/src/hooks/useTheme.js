import { useState, useEffect } from "react";
export function useTheme() {
  const [dark, set] = useState(localStorage.theme === "dark");
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.theme = dark ? "dark" : "light";
  }, [dark]);
  return { dark, toggle: () => set(!dark) };
}
