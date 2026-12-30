import type { SlideDeck } from "../types.ts";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const THEME_PALETTES = {
  mono: { bg: "#FAFAFA", card: "#FFFFFF", text: "#000000", muted: "#525252", accent: "#000000" },
  dark: { bg: "#000000", card: "#0D0D0D", text: "#FFFFFF", muted: "#A3A3A3", accent: "#FFFFFF" },
  silver: { bg: "#E5E5E5", card: "#F5F5F5", text: "#0A0A0A", muted: "#525252", accent: "#171717" },
  contrast: { bg: "#171717", card: "#FFFFFF", text: "#000000", muted: "#404040", accent: "#000000" },
};

export function buildStandaloneDeckHtml(deck: SlideDeck): string {
  const palette = THEME_PALETTES[deck.theme] || THEME_PALETTES.mono;
  const slidesJson = JSON.stringify(deck.slides).replace(/</g, "\\u003c");

  return `<!doctype html>
<html lang="he" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(deck.deckTitle)}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      background: ${palette.bg};
      color: ${palette.text};
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    .stage {
      width: 100%;
      max-width: 980px;
      aspect-ratio: 16 / 9;
      background: ${palette.card};
      border: 1px solid rgba(128,128,128,0.22);
      border-radius: 20px;
      padding: clamp(28px, 6vw, 68px);
      display: flex;
      flex-direction: column;
      justify-content: center;
      position: relative;
      overflow: hidden;
      animation: fadeSlide 0.36s cubic-bezier(0.16, 1, 0.3, 1);
    }
    @keyframes fadeSlide {
      from { opacity: 0; transform: translateX(-28px) scale(0.98); }
      to { opacity: 1; transform: translateX(0) scale(1); }
    }
    .kicker { font-size: 13px; font-weight: 600; color: ${palette.muted}; margin-bottom: 12px; }
    h1 { font-size: clamp(28px, 4.5vw, 52px); line-height: 1.12; margin-bottom: 18px; }
    .body { font-size: clamp(16px, 2vw, 22px); color: ${palette.muted}; line-height: 1.6; max-width: 720px; }
    .stat { font-size: clamp(48px, 8vw, 96px); font-weight: 800; color: ${palette.accent}; margin: 16px 0; }
    ul { margin-top: 22px; list-style: none; display: grid; gap: 12px; }
    li { font-size: clamp(15px, 1.8vw, 20px); line-height: 1.5; padding-right: 18px; position: relative; }
    li::before { content: ""; position: absolute; right: 0; top: 0.6em; width: 6px; height: 6px; border-radius: 50%; background: ${palette.accent}; }
    .controls {
      margin-top: 18px;
      width: 100%;
      max-width: 980px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 13px;
      color: ${palette.muted};
    }
    button {
      background: ${palette.accent};
      color: ${palette.accent === "#FFFFFF" ? "#000000" : "#FFFFFF"};
      border: 0;
      border-radius: 8px;
      padding: 9px 18px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    button:disabled { opacity: 0.3; cursor: default; }
  </style>
</head>
<body>
  <div id="stage" class="stage"></div>
  <div class="controls">
    <button id="prev">הקודם</button>
    <span id="counter"></span>
    <button id="next">הבא</button>
  </div>
  <script>
    const slides = ${slidesJson};
    let idx = 0;
    const stage = document.getElementById("stage");
    const counter = document.getElementById("counter");
    const prev = document.getElementById("prev");
    const next = document.getElementById("next");
    function render() {
      const s = slides[idx];
      stage.style.animation = "none";
      stage.offsetHeight;
      stage.style.animation = "fadeSlide 0.36s cubic-bezier(0.16, 1, 0.3, 1)";
      stage.innerHTML = "";
      if (s.kicker) {
        const k = document.createElement("div");
        k.className = "kicker";
        k.textContent = s.kicker;
        stage.appendChild(k);
      }
      const h = document.createElement("h1");
      h.textContent = s.title;
      stage.appendChild(h);
      if (s.layout === "stat" && s.highlightStat) {
        const st = document.createElement("div");
        st.className = "stat";
        st.textContent = s.highlightStat;
        stage.appendChild(st);
      }
      if (s.body) {
        const p = document.createElement("p");
        p.className = "body";
        p.textContent = s.body;
        stage.appendChild(p);
      }
      if (Array.isArray(s.bullets) && s.bullets.length) {
        const ul = document.createElement("ul");
        s.bullets.forEach((b) => {
          const li = document.createElement("li");
          li.textContent = b;
          ul.appendChild(li);
        });
        stage.appendChild(ul);
      }
      counter.textContent = (idx + 1) + " / " + slides.length;
      prev.disabled = idx === 0;
      next.disabled = idx === slides.length - 1;
    }
    prev.onclick = () => { if (idx > 0) { idx--; render(); } };
    next.onclick = () => { if (idx < slides.length - 1) { idx++; render(); } };
    window.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") next.click();
      if (e.key === "ArrowRight") prev.click();
    });
    render();
  </script>
</body>
</html>`;
}
