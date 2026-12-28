/* TBJ app chrome: theme toggle and version label. Vanilla JS, no dependencies.
   Keep in <head> so the theme applies before first paint. */
(function () {
  var KEY = "tbj-theme";
  var root = document.documentElement;
  var media = window.matchMedia ? window.matchMedia("(prefers-color-scheme: light)") : null;

  function stored() {
    try {
      var v = localStorage.getItem(KEY);
      return v === "dark" || v === "light" ? v : null;
    } catch (e) {
      return null;
    }
  }

  function current() {
    var s = stored();
    if (s) return s;
    return media && media.matches ? "light" : "dark";
  }

  function apply(theme) {
    root.setAttribute("data-theme", theme);
    var btn = document.getElementById("tbj-theme-toggle");
    if (btn) {
      var next = theme === "dark" ? "light" : "dark";
      btn.textContent = next === "light" ? "Light" : "Dark";
      btn.setAttribute("aria-label", "Switch to " + next + " mode");
      btn.setAttribute("title", "Switch to " + next + " mode");
      btn.setAttribute("aria-pressed", theme === "light" ? "true" : "false");
    }
  }

  function toggle() {
    var next = current() === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(KEY, next);
    } catch (e) {
      /* storage blocked: the switch still works for this page view */
    }
    apply(next);
  }

  function version() {
    var meta = document.querySelector('meta[name="tbj-version"]');
    if (!meta) return;
    var v = "v" + meta.getAttribute("content");
    var slots = document.querySelectorAll("[data-tbj-version]");
    for (var i = 0; i < slots.length; i++) slots[i].textContent = v;
  }

  apply(current());

  if (media && media.addEventListener) {
    media.addEventListener("change", function () {
      if (!stored()) apply(current());
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    var btn = document.getElementById("tbj-theme-toggle");
    if (btn) btn.addEventListener("click", toggle);
    apply(current());
    version();
  });
})();
