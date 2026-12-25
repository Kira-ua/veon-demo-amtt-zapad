// Home page behaviour: one state (system, size, area, city) drives the ceiling, the price, the sum and the messages.
import { company } from "../data/company";
import { Ceiling } from "./ceiling";
import { drawingText, findSize, hryvnias, mail, parseArea, perMetre, quoteText, total, whatsapp, type Kind, type Quote } from "./quote";

const $ = <T extends HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel)!;
const $$ = <T extends HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll<T>(sel)];
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

/* ---------- state ---------- */
const state: Quote = { kind: "g", size: "100", area: "", city: "" };
const lastSize: Record<"g" | "k", string> = { g: "100", k: "40" };
let touched = false;

const area = $<HTMLInputElement>("#area");
const city = $<HTMLInputElement>("#city");
const areaError = $("#area-error");
const heroCeiling = new Ceiling($("[data-ceiling=hero]"));
const calcCeiling = new Ceiling($("[data-ceiling=calc]"));

/** New text replaces the old one at once; the short fade only confirms the change. */
function swap(el: HTMLElement, text: string) {
  if (el.textContent === text) return;
  el.textContent = text;
  if (!reduced.matches) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: "ease-out" });
}

function check(name: string, value: string) {
  $$<HTMLInputElement>(`input[name="${name}"]`).forEach((i) => { i.checked = i.value === value; });
}

/* ---------- ceiling and price ---------- */
function showCeiling(animate: boolean) {
  const size = findSize(state.kind, state.size);
  const motion = animate && !reduced.matches;
  const rail = state.kind === "k";
  // Undecided size or another system: the drawing stays as an example and says so.
  const cell = findSize("g", lastSize.g)!;
  const shape = { rail, mm: rail ? 100 : Number(cell.id) };
  const name = rail ? "Схема кубоподібної стелі, паралельні рейки" : `Схема стелі грильято, комірка ${cell.id} на ${cell.id} мм`;
  heroCeiling.show(shape, name, motion);
  calcCeiling.show(shape, name, motion);
  const drawn = rail ? "рейки кубоподібної стелі" : `грильято ${cell.label} мм`;
  $("#calc-caption").textContent = size ? `Схематично: ${drawn}` : `Для прикладу: ${drawn}`;
}

function showHeroPrice() {
  check("hero-cell", state.kind === "g" ? lastSize.g : state.kind === "k" ? "" : lastSize.g);
  // The line above the price always names what the price is for; undecided keeps the last chosen size.
  const family = state.kind === "k" ? "k" : "g";
  const shown = findSize(family, lastSize[family])!;
  $("#hero-system").textContent = `${family === "k" ? "Кубоподібна, профіль" : "Грильято, комірка"} ${shown.label} мм`;
  swap($("#hero-price"), perMetre(shown.kop));
}

/* ---------- sum ---------- */
let sayTimer = 0;
function say(text: string) {
  window.clearTimeout(sayTimer);
  sayTimer = window.setTimeout(() => { $("#calc-live").textContent = text; }, 700);
}

function showSum() {
  const size = findSize(state.kind, state.size);
  const parsed = parseArea(state.area);
  const sum = total(state);
  const bad = parsed.state === "bad" || (parsed.state === "empty" && touched);
  const huge = parsed.state === "huge";

  areaError.textContent = bad
    ? "Вкажіть площу більше 0, наприклад 250. Без площі повідомлення теж можна надіслати"
    : huge ? "Перевірте площу або надішліть креслення — порахуємо окремо" : "";
  area.setAttribute("aria-invalid", String(bad || huge));

  $("#calc-note").hidden = !size;
  $("#calc-note-other").hidden = Boolean(size);

  const big = $("#calc-sum");
  const text = !size
    ? "Для цієї системи ціну назве менеджер"
    : sum !== null ? hryvnias(sum)
    : huge ? "Таку площу порахуємо окремо" : "Вкажіть площу — покажемо орієнтовну суму";
  big.classList.toggle("is-sum", sum !== null);
  swap(big, text);
  swap($("#calc-rate"), size ? `${perMetre(size.kop)}, ${state.kind === "g" ? "комірка" : "профіль"} ${size.label}` : "");
  say(sum !== null ? `Орієнтовна сума ${hryvnias(sum)}` : size ? "" : text);
}

/* ---------- messages ---------- */
let contactSystem = "";
const texts: Record<string, (forMail?: boolean) => string> = {
  calc: (m) => quoteText(state, m),
  contacts: (m) => drawingText(contactSystem, m),
};

function showLinks() {
  for (const box of $$("[data-channels]")) {
    const text = texts[box.dataset.channels!];
    $<HTMLAnchorElement>("[data-ch=wa]", box).href = whatsapp(company.phone, text());
    $<HTMLAnchorElement>("[data-ch=mail]", box).href = mail(company.email, text(true));
    $("[data-ch-status]", box).textContent = "";
    $("[data-ch-manual]", box).hidden = true;
  }
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

for (const box of $$("[data-channels]")) {
  const status = $("[data-ch-status]", box);
  const manual = $("[data-ch-manual]", box);
  const field = $<HTMLTextAreaElement>("textarea", manual);
  const run = async (done: string, focusField: boolean) => {
    const text = texts[box.dataset.channels!]();
    const ok = await copy(text);
    status.textContent = ok ? done : "Скопіюйте текст із поля нижче";
    manual.hidden = ok;
    if (!ok) {
      field.value = text;
      if (focusField) { field.focus(); field.select(); }
    }
  };
  // The link itself opens the chat: the text is copied alongside.
  $("[data-ch=viber]", box).addEventListener("click", () => { void run("Текст скопійовано, вставте його в чат", false); });
  $("[data-ch=copy]", box).addEventListener("click", () => { void run("Текст скопійовано", true); });
}

/* ---------- inputs ---------- */
function update(animate = true) {
  $$("[data-sizes]").forEach((el) => { el.hidden = el.dataset.sizes !== state.kind; });
  showCeiling(animate);
  showHeroPrice();
  showSum();
  showLinks();
}

function pick(kind: Kind, size?: string) {
  state.kind = kind;
  if (kind !== "o") {
    state.size = size ?? lastSize[kind];
    if (findSize(kind, state.size)) lastSize[kind] = state.size;
    check(`size-${kind}`, state.size);
  }
  check("kind", kind);
  update();
}

document.addEventListener("change", (e) => {
  const input = e.target as HTMLInputElement;
  if (input.name === "hero-cell") pick("g", input.value);
  else if (input.name === "kind") pick(input.value as Kind);
  else if (input.name === "size-g") pick("g", input.value);
  else if (input.name === "size-k") pick("k", input.value);
});
area.addEventListener("input", () => { state.area = area.value; showSum(); showLinks(); });
area.addEventListener("blur", () => { if (state.area !== "" || touched) { touched = true; showSum(); } });
area.addEventListener("input", () => { touched = true; }, { once: true });
city.addEventListener("input", () => { state.city = city.value; showLinks(); });

$$("[data-pick]").forEach((a) => a.addEventListener("click", () => pick(a.dataset.pick as Kind)));
$$("[data-ask]").forEach((a) => a.addEventListener("click", () => {
  contactSystem = a.dataset.ask!;
  $("#contact-system").textContent = `У тексті повідомлення вже вказано: ${contactSystem}.`;
  showLinks();
}));

// Any other way to the contacts starts from the default text.
$$('a[href="#kontakty"]:not([data-ask])').forEach((a) => a.addEventListener("click", () => {
  contactSystem = "";
  $("#contact-system").textContent = "";
  showLinks();
}));

/* ---------- menu ---------- */
const toggle = $<HTMLButtonElement>("#menu-toggle");
const menu = $("#menu");
function setMenu(open: boolean, focusBack = false) {
  toggle.setAttribute("aria-expanded", String(open));
  menu.classList.toggle("is-open", open);
  if (focusBack) toggle.focus();
}
toggle.addEventListener("click", () => setMenu(toggle.getAttribute("aria-expanded") !== "true"));
menu.addEventListener("click", (e) => { if ((e.target as HTMLElement).closest("a")) setMenu(false); });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") setMenu(false, true);
});
document.addEventListener("click", (e) => {
  if (!(e.target as HTMLElement).closest("#site-header")) setMenu(false);
});

/* ---------- mobile bar: hidden where the same actions are already on screen ---------- */
const bar = $("#mobile-bar");
const seen = new Set<Element>();
const watcher = new IntersectionObserver((entries) => {
  entries.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
  bar.classList.toggle("is-on", seen.size === 0);
}, { rootMargin: "-72px 0px 0px" }); // a block that only shows under the sticky header is not on screen
["#hero", "#rozrahunok", "#kontakty"].forEach((id) => watcher.observe($(id)));

/* ---------- start ---------- */
// Browsers may restore fields after Back: read what is really on the page.
const restored = $<HTMLInputElement>('input[name="kind"]:checked');
state.area = area.value;
state.city = city.value;
if (restored && restored.value !== "g") pick(restored.value as Kind, $<HTMLInputElement>(`input[name="size-${restored.value}"]:checked`)?.value);
else {
  const cell = $<HTMLInputElement>('input[name="size-g"]:checked')?.value ?? "100";
  state.size = cell;
  if (findSize("g", cell)) lastSize.g = cell;
  update(false);
}
