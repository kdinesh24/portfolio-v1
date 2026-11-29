// The site is dark-only: set the class before first paint so nothing flashes.
(() => {
  try {
    const root = document.documentElement;
    root.classList.remove("light");
    root.classList.add("dark");
  } catch {
    /* ignore */
  }
})();
