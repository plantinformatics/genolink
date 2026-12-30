import { useEffect, useState } from "react";

const STORAGE_KEY = "genolink.theme";

export function useDarkMode() {
  const [isDark, setIsDark] = useState(
    () => localStorage.getItem(STORAGE_KEY) === "dark",
  );
  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
    localStorage.setItem(STORAGE_KEY, isDark ? "dark" : "light");
  }, [isDark]);
  return { isDark, toggle: () => setIsDark((current) => !current) };
}
