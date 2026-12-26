/*
  The small interactions of the Aurora look, added once for the whole app:
  - glass panels get a soft light that follows the pointer,
  - primary buttons lean towards the pointer and ripple where they're pressed,
  - cards rise into view as they scroll in.
  Everything is delegated from the document, so pages need no extra code,
  and nothing runs when motion is reduced or another look is chosen.
*/
const GLASS = ".panel, .kpi, .table-card, .export-card, .set-sec, .empty-state, .risk-panel, .ask-a";
const REVEAL = "main .panel, main .kpi, main .table-card, main .export-card, main .set-sec, main .ask-turn";
const BUTTON = ".primary";

const aurora = () => document.documentElement.classList.contains("aurora");
const moving = () => document.documentElement.dataset.motion === "full";

export function installAurora(): () => void {
  const onMove = (e: PointerEvent) => {
    if (!aurora() || e.pointerType === "touch") return;
    const t = e.target as Element | null;
    const panel = t?.closest?.(".glowable") as HTMLElement | null;
    if (panel) {
      const b = panel.getBoundingClientRect();
      panel.style.setProperty("--px", `${e.clientX - b.left}px`);
      panel.style.setProperty("--py", `${e.clientY - b.top}px`);
    }
    if (!moving()) return;
    const btn = t?.closest?.(BUTTON) as HTMLElement | null;
    if (btn && !(btn as HTMLButtonElement).disabled) {
      const b = btn.getBoundingClientRect();
      btn.style.setProperty("--mx", `${((e.clientX - b.left - b.width / 2) * 0.045).toFixed(2)}px`);
      btn.style.setProperty("--my", `${((e.clientY - b.top - b.height / 2) * 0.08).toFixed(2)}px`);
    }
  };
  const onLeave = (e: PointerEvent) => {
    const btn = (e.target as Element | null)?.closest?.(BUTTON) as HTMLElement | null;
    if (btn && !btn.contains(e.relatedTarget as Node | null)) {
      btn.style.removeProperty("--mx");
      btn.style.removeProperty("--my");
    }
  };
  const onDown = (e: PointerEvent) => {
    if (!aurora() || !moving()) return;
    const btn = (e.target as Element | null)?.closest?.(BUTTON) as HTMLElement | null;
    if (!btn || (btn as HTMLButtonElement).disabled) return;
    const b = btn.getBoundingClientRect();
    const r = document.createElement("span");
    r.className = "ripple";
    r.style.left = `${e.clientX - b.left}px`;
    r.style.top = `${e.clientY - b.top}px`;
    btn.append(r);
    r.addEventListener("animationend", () => r.remove(), { once: true });
  };
  document.addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("pointerout", onLeave, { passive: true });
  document.addEventListener("pointerdown", onDown, { passive: true });

  // Scroll reveals. Automated browsers skip them so screenshots and checks see the final page.
  const io = "IntersectionObserver" in window && !navigator.webdriver
    ? new IntersectionObserver(
        (entries) => {
          for (const en of entries)
            if (en.isIntersecting) {
              en.target.classList.add("in");
              io?.unobserve(en.target);
            }
        },
        { rootMargin: "0px 0px -6% 0px" },
      )
    : null;
  const all = (root: ParentNode, sel: string): Element[] => [...(root instanceof Element && root.matches(sel) ? [root] : []), ...(root.querySelectorAll?.(sel) ?? [])];
  const mark = (root: ParentNode) => {
    all(root, GLASS).forEach((el) => el.classList.add("glowable"));
    if (!io || !aurora() || !moving()) return;
    let i = 0;
    all(root, REVEAL).forEach((el) => {
      if (el.classList.contains("rv")) return;
      const box = el.getBoundingClientRect();
      if (box.top < innerHeight && box.bottom > 0) return; // already on screen: leave it be
      el.classList.add("rv");
      (el as HTMLElement).style.setProperty("--rv", String(Math.min(i++ % 6, 6)));
      io.observe(el);
    });
  };
  mark(document);
  const mo = new MutationObserver((list) => {
    for (const m of list) m.addedNodes.forEach((n) => n.nodeType === 1 && mark(n as Element));
  });
  mo.observe(document.body, { childList: true, subtree: true });
  return () => {
    document.removeEventListener("pointermove", onMove);
    document.removeEventListener("pointerout", onLeave);
    document.removeEventListener("pointerdown", onDown);
    mo.disconnect();
    io?.disconnect();
  };
}
