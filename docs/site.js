const root = document.documentElement;
const language = document.querySelector("#language");
const nav = document.querySelector("#nav");
const menu = document.querySelector("#menu");

// Keep the site's preference separate from other projects on the same Pages origin.
const languageKey = "shrink-shrimp.language";
const translations = [];
for (const [selector, property, english] of [
  ["[data-en]", "textContent", "en"],
  ["[data-alt-en]", "alt", "altEn"],
  ["[data-label-en]", "ariaLabel", "labelEn"]
]) {
  for (const element of document.querySelectorAll(selector)) {
    translations.push({ element, property, zh: element[property], en: element.dataset[english] });
  }
}
translations.push(
  { element: document, property: "title", zh: document.title, en: "Shrink Shrimp · Batch compression for scanned PDFs" },
  { element: document.querySelector('meta[name="description"]'), property: "content",
    zh: document.querySelector('meta[name="description"]').content,
    en: "Compress scanned PDFs locally with Ghostscript. Watch the demo and download Shrink Shrimp for Windows, macOS or Linux." }
);

function setLanguage(lang) {
  root.lang = lang === "en" ? "en" : "zh-CN";
  for (const entry of translations) {
    entry.element[entry.property] = entry[lang];
  }
}

function initialLanguage() {
  const requested = new URLSearchParams(location.search).get("lang");
  if (requested === "en") return "en";
  if (requested === "zh" || requested === "zh-CN") return "zh";
  try {
    // On first visit, follow the homepage if the user already chose English there.
    return (localStorage.getItem(languageKey) || localStorage.getItem("language")) === "en" ? "en" : "zh";
  } catch {
    return "zh";
  }
}

setLanguage(initialLanguage());
language.hidden = false;
language.addEventListener("click", () => {
  const lang = root.lang === "en" ? "zh" : "en";
  setLanguage(lang);
  try { localStorage.setItem(languageKey, lang); } catch { /* Storage can be disabled. */ }
  if (location.protocol !== "file:") {
    const url = new URL(location.href);
    url.searchParams.set("lang", lang);
    history.replaceState(null, "", url);
  }
  highlightSection();
});

function toggleMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  nav.classList.toggle("open", open);
}
menu.addEventListener("click", event => {
  const opening = !nav.classList.contains("open");
  toggleMenu(opening);
  if (opening && event.detail === 0) nav.querySelector("a").focus();
});
document.addEventListener("click", event => {
  if (!menu.contains(event.target)) toggleMenu(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && nav.classList.contains("open")) {
    toggleMenu(false);
    menu.focus();
  }
});
document.querySelector("header").addEventListener("focusout", event => {
  if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) toggleMenu(false);
});

const links = [...nav.querySelectorAll("a")];
const sections = links.map(link => document.querySelector(link.hash));
function highlightSection() {
  const atEnd = Math.ceil(scrollY + innerHeight) >= root.scrollHeight - 1;
  let active = 0;
  sections.forEach((section, index) => {
    if (atEnd || section.getBoundingClientRect().top <= innerHeight * 0.3) active = index;
  });
  if (!links[active].hasAttribute("aria-current")) {
    for (const link of links) link.removeAttribute("aria-current");
    links[active].setAttribute("aria-current", "location");
  }
}
window.addEventListener("scroll", highlightSection, { passive: true });
window.addEventListener("resize", highlightSection);
window.addEventListener("load", highlightSection);
root.classList.add("js");

// Links still open the original screenshots and GIF without JavaScript.
const steps = document.querySelectorAll(".steps a");
const shots = document.querySelectorAll(".shot");
steps.forEach((step, index) => {
  step.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    steps.forEach(item => item.removeAttribute("aria-current"));
    step.setAttribute("aria-current", "step");
    shots.forEach((shot, i) => { shot.hidden = i !== index; });
    if (window.matchMedia("(max-width: 760px)").matches) {
      step.scrollIntoView({ block: "nearest" });
    }
  });
});

const player = document.querySelector("#player");
const recording = player.querySelector("img");
if (typeof player.showModal === "function") {
  document.querySelectorAll("#demo, .watch").forEach(link => {
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      recording.src = link.href;
      player.showModal();
    });
  });
  player.addEventListener("click", event => {
    if (event.target === player) player.close();
  });
  player.addEventListener("close", () => recording.removeAttribute("src"));
}
