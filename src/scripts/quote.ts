// Pure logic of the estimate: prices in kopiykas, area parsing, message text and channel links.
// Used at build time (static links work without JS) and in the browser.
import prices from "../data/prices.json";

export type Kind = "g" | "k" | "o";
export interface Quote { kind: Kind; size: string; area: string; city: string }
export type Area = { state: "empty" | "bad" | "huge" } | { state: "ok"; hundredths: number };

const NB = "\u00A0";
const group = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, NB);

export const hryvnias = (n: number) => `${group(n)}${NB}₴`;
export const perMetre = (kop: number) => `${group(Math.floor(kop / 100))},${String(kop % 100).padStart(2, "0")}${NB}₴/м²`;
export const findSize = (kind: Kind, id: string) => (kind === "o" ? undefined : prices[kind].find((s) => s.id === id));

/** Accepts «250», «1 250», «250,5» and «250.5». */
export function parseArea(raw: string): Area {
  const s = raw.replace(/[\s\u00A0]/g, "");
  if (!s) return { state: "empty" };
  if (!/^\d+([.,]\d+)?$/.test(s)) return { state: "bad" };
  const hundredths = Math.round(parseFloat(s.replace(",", ".")) * 100);
  if (hundredths <= 0) return { state: "bad" };
  return hundredths > 100_000 * 100 ? { state: "huge" } : { state: "ok", hundredths };
}

/** Whole hryvnias, or null when there is nothing to calculate. */
export function total(q: Quote): number | null {
  const size = findSize(q.kind, q.size);
  const area = parseArea(q.area);
  return size && area.state === "ok" ? Math.round((size.kop * area.hundredths) / 10_000) : null;
}

export function systemName(q: Quote): string {
  const size = findSize(q.kind, q.size);
  if (q.kind === "g") return size ? `грильято, оцинкована сталь, комірка ${size.label}` : "грильято, комірку ще не визначено";
  if (q.kind === "k") return size ? `кубоподібна стеля, профіль ${size.label}` : "кубоподібна стеля, профіль ще не визначено";
  return "інша, потрібна порада менеджера";
}

export function quoteText(q: Quote, mail = false): string {
  const area = parseArea(q.area);
  const sum = total(q);
  return [
    "Вітаю! Прошу прорахувати стелю.",
    `Система: ${systemName(q)}`,
    area.state === "ok" || area.state === "huge" ? `Площа: ${q.area.trim()} м²` : "",
    q.city.trim() ? `Місто: ${q.city.trim()}` : "",
    sum === null ? "" : `Орієнтовно на сайті: ${hryvnias(sum)}`,
    mail ? "Креслення додам до цього листа." : "Креслення додам у цьому чаті.",
  ].filter(Boolean).join("\n").replaceAll(NB, " ");
}

export const drawingText = (system: string, mail = false) =>
  [
    "Вітаю! Прошу прорахувати стелю за кресленням.",
    system ? `Система: ${system}` : "",
    mail ? "Креслення додам до цього листа." : "Креслення додам у цьому чаті.",
  ].filter(Boolean).join("\n");

export const whatsapp = (phone: string, text: string) => `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
export const viber = (phone: string) => `viber://chat?number=${encodeURIComponent(phone)}`;
export const mail = (to: string, text: string) =>
  `mailto:${to}?subject=${encodeURIComponent("Прорахунок підвісної стелі")}&body=${encodeURIComponent(text.replaceAll("\n", "\r\n"))}`;
