// The few behaviours the house system needs. Load it as a module at the end of the page:
//   <script type="module" src="house/house.js"></script>
// Everything works without it except the phone menu; nothing is hidden if it fails to load.

const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
document.documentElement.classList.remove("cr-no-js");

// The phone menu: <button class="cr-menu" data-cr-menu aria-controls="menu">Menu</button>
// opens <nav class="cr-sheet" id="menu">. Escape closes it and gives the button focus back.
for (const button of document.querySelectorAll("[data-cr-menu]")) {
  const sheet = document.getElementById(button.getAttribute("aria-controls"));
  if (!sheet) continue;
  const set = (open) => {
    sheet.classList.toggle("is-open", open);
    button.setAttribute("aria-expanded", String(open));
    button.textContent = open ? "Close" : "Menu";
    document.documentElement.classList.toggle("cr-menu-open", open);
  };
  set(false);
  button.addEventListener("click", () => set(!sheet.classList.contains("is-open")));
  sheet.addEventListener("click", (e) => e.target.closest("a") && set(false));
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && sheet.classList.contains("is-open")) {
      set(false);
      button.focus();
    }
  });
}

// Tabs: the arrow keys move between them, Home and End jump to the ends.
for (const strip of document.querySelectorAll(".cr-tabs-in")) {
  strip.addEventListener("keydown", (e) => {
    const tabs = [...strip.querySelectorAll(".cr-tab")];
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    tabs[(to + tabs.length) % tabs.length].focus();
  });
}

// [data-cr-in]: its children come in once, in order, when it first shows. Use it for marks
// that resolve as the product finishes each record, never as decoration on text.
export function comeIn(root = document) {
  const groups = root.querySelectorAll("[data-cr-in]");
  const show = (group) => [...group.children].forEach((child, i) => {
    child.style.setProperty("--i", i);
    child.classList.add("is-in");
  });
  if (still || !("IntersectionObserver" in window)) return groups.forEach(show);
  const seen = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        show(entry.target);
        seen.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -8% 0px" },
  );
  groups.forEach((group) => seen.observe(group));
}
comeIn();
