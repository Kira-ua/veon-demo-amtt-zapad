// Opens [data-reveal] photos once, when they enter the viewport and their file is ready.
// Content stays visible without JS and with prefers-reduced-motion.
const items = document.querySelectorAll<HTMLElement>("[data-reveal]");
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if (reduce || !("IntersectionObserver" in window)) {
  items.forEach((el) => el.classList.add("is-visible"));
} else {
  const once = (rootMargin: string, threshold: number, run: (el: HTMLElement) => void) => {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        run(e.target as HTMLElement);
      }
    }, { rootMargin, threshold });
    items.forEach((el) => io.observe(el));
  };
  // A fully clipped lazy image does not start loading by itself: ask for it one screen ahead.
  once("900px 0px", 0, (el) => { el.querySelector("img")!.loading = "eager"; });
  once("0px 0px -10% 0px", 0.12, (el) => {
    const img = el.querySelector("img")!;
    const open = () => el.classList.add("is-visible");
    if (img.complete && img.naturalWidth) open();
    else ["load", "error"].forEach((type) => img.addEventListener(type, open, { once: true }));
  });
}
