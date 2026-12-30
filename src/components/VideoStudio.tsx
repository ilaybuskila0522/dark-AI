import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  Download,
  Film,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sliders,
  Trash2,
  Upload,
} from "lucide-react";
import type { SavedVideoScene, VideoEditPreset } from "../types.ts";
import { generateEditPreset, generateVideoScene } from "../lib/api.ts";
import { loadVideoScenes, saveVideoScenes } from "../lib/storage.ts";

const DEFAULT_PRESET: VideoEditPreset = {
  name: "רגיל",
  note: "",
  grayscale: 100,
  contrast: 115,
  brightness: 100,
  saturate: 0,
  sepia: 0,
  blur: 0,
  vignette: 35,
  speed: 1,
  zoom: 1,
  overlayTitle: "",
  overlaySubtitle: "",
};

const VIDEO_STARTERS = [
  "אדיט קצבי שחור-לבן למותג DRAK עם זומים וגלים",
  "אינטרו קולנועי קצר לטיקטוק עם טקסט מונפש",
  "ויזואליזציה של קווי קצב וחלקיקים לבנים על רקע שחור",
  "ספירה לאחור דרמטית מ-5 עד 1 עם הבזקים",
];

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function VideoStudio() {
  const [tab, setTab] = useState<"create" | "edit">("create");

  // --- AI Motion Video / Edit Generator ---
  const [prompt, setPrompt] = useState("");
  const [aspect, setAspect] = useState<"16:9" | "9:16">("16:9");
  const [durationSec, setDurationSec] = useState(8);
  const [tweakText, setTweakText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scenes, setScenes] = useState<SavedVideoScene[]>(() => loadVideoScenes());
  const [activeSceneId, setActiveSceneId] = useState<string | null>(null);
  const [iframeKey, setIframeKey] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);

  // --- Real Media Editor (upload video or image + AI preset + export) ---
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<"video" | "image" | null>(null);
  const [mediaName, setMediaName] = useState("");
  const [editPrompt, setEditPrompt] = useState("");
  const [preset, setPreset] = useState<VideoEditPreset>(DEFAULT_PRESET);
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    saveVideoScenes(scenes);
  }, [scenes]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = preset.speed;
    }
  }, [preset.speed, mediaUrl]);

  const activeScene = scenes.find((s) => s.id === activeSceneId) || scenes[0] || null;

  const handleGenerateScene = async (overridePrompt?: string) => {
    const text = (overridePrompt ?? prompt).trim();
    if (!text || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await generateVideoScene({
        prompt: text,
        aspect,
        durationSec,
      });
      const item: SavedVideoScene = {
        id: makeId(),
        title: res.title,
        description: res.description,
        prompt: text,
        aspect,
        html: res.html,
        createdAt: Date.now(),
      };
      setScenes((prev) => [item, ...prev]);
      setActiveSceneId(item.id);
      setIframeKey((k) => k + 1);
      if (!overridePrompt) setPrompt("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "לא הצלחנו להכין את הווידאו הפעם.");
    } finally {
      setLoading(false);
    }
  };

  const handleTweakScene = async () => {
    const text = tweakText.trim();
    if (!text || !activeScene || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await generateVideoScene({
        prompt: activeScene.prompt,
        aspect: activeScene.aspect,
        durationSec,
        previousHtml: activeScene.html,
        tweak: text,
      });
      setScenes((prev) =>
        prev.map((s) =>
          s.id === activeScene.id
            ? { ...s, title: res.title || s.title, description: res.description, html: res.html }
            : s,
        ),
      );
      setTweakText("");
      setIframeKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "לא הצלחנו לעדכן את האדיט.");
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadHtml = () => {
    if (!activeScene) return;
    const blob = new Blob([activeScene.html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeScene.title.replace(/[^\u0590-\u05FFa-zA-Z0-9_-]+/g, "_") || "drak-video"}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleFilePick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (mediaUrl) URL.revokeObjectURL(mediaUrl);
    const url = URL.createObjectURL(file);
    setMediaUrl(url);
    setMediaName(file.name);
    setMediaType(file.type.startsWith("video/") ? "video" : "image");
    setEditError(null);
  };

  const handleApplyAiPreset = async () => {
    const text = editPrompt.trim();
    if (!text || editLoading) return;
    setEditLoading(true);
    setEditError(null);
    try {
      const next = await generateEditPreset(text);
      setPreset(next);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "שגיאה בעריכה.");
    } finally {
      setEditLoading(false);
    }
  };

  const filterCss = `grayscale(${preset.grayscale}%) contrast(${preset.contrast}%) brightness(${preset.brightness}%) saturate(${preset.saturate}%) sepia(${preset.sepia}%) blur(${preset.blur}px)`;

  const drawOverlayAndFrame = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    source: HTMLVideoElement | HTMLImageElement,
  ) => {
    ctx.save();
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, w, h);
    ctx.filter = filterCss;
    const sw = w * preset.zoom;
    const sh = h * preset.zoom;
    ctx.drawImage(source, (w - sw) / 2, (h - sh) / 2, sw, sh);
    ctx.restore();

    if (preset.vignette > 0) {
      const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.22, w / 2, h / 2, w * 0.72);
      grad.addColorStop(0, "rgba(0,0,0,0)");
      grad.addColorStop(1, `rgba(0,0,0,${(preset.vignette / 100) * 0.85})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    if (preset.overlayTitle) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.fillStyle = "#FFFFFF";
      ctx.shadowColor = "rgba(0,0,0,0.75)";
      ctx.shadowBlur = 16;
      ctx.font = `700 ${Math.round(w * 0.055)}px Heebo, system-ui, sans-serif`;
      ctx.fillText(preset.overlayTitle, w / 2, h * 0.82);
      if (preset.overlaySubtitle) {
        ctx.font = `400 ${Math.round(w * 0.028)}px Rubik, system-ui, sans-serif`;
        ctx.fillStyle = "rgba(255,255,255,0.88)";
        ctx.fillText(preset.overlaySubtitle, w / 2, h * 0.89);
      }
      ctx.restore();
    }
  };

  const handleExportEdited = async () => {
    if (!mediaUrl || !mediaType) return;

    if (mediaType === "image" && imageRef.current) {
      const img = imageRef.current;
      const w = img.naturalWidth || 1280;
      const h = img.naturalHeight || 720;
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      drawOverlayAndFrame(ctx, w, h, img);
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `drak-edit-${Date.now()}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      }, "image/png");
      return;
    }

    if (mediaType === "video" && videoRef.current && !recording) {
      const video = videoRef.current;
      const w = Math.min(video.videoWidth || 1280, 1280);
      const h = Math.min(video.videoHeight || 720, 1280);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const stream = canvas.captureStream(30);
      const recorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
          ? "video/webm;codecs=vp9"
          : "video/webm",
      });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        setRecording(false);
        const blob = new Blob(chunks, { type: "video/webm" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `drak-edit-${Date.now()}.webm`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      };

      setRecording(true);
      video.currentTime = 0;
      await video.play();
      recorder.start();

      const maxMs = Math.min((video.duration || 6) * 1000 / preset.speed, 12_000);
      const started = performance.now();

      const tick = () => {
        drawOverlayAndFrame(ctx, w, h, video);
        if (performance.now() - started >= maxMs || video.ended) {
          recorder.stop();
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="animate-view max-w-5xl mx-auto px-5 md:px-10 py-7 md:py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-[clamp(1.75rem,3vw,2.4rem)] font-semibold tracking-[-0.025em] text-black dark:text-white">
              וידאו ואדיטים
            </h1>
            <p className="mt-1.5 text-sm text-neutral-500 dark:text-neutral-400">
              צור וידאו מונפש עם אנימציות ל-WebM, או העלה קובץ לעריכת AI חיה בשחור-לבן ועוד.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 shrink-0">
            <button
              type="button"
              onClick={() => setTab("create")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                tab === "create"
                  ? "bg-black text-white dark:bg-white dark:text-black"
                  : "text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white"
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              <span>יצירת וידאו</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("edit")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                tab === "edit"
                  ? "bg-black text-white dark:bg-white dark:text-black"
                  : "text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white"
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>עורך אדיטים</span>
            </button>
          </div>
        </div>

        {tab === "create" ? (
          <div className="space-y-5 animate-view">
            <div className="composer-shell rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0A0A0A] p-4 space-y-3.5">
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleGenerateScene();
                    }
                  }}
                  placeholder="תאר את הווידאו או האדיט... (למשל: אדיט שחור לבן קצבי עם טקסט מונפש)"
                  className="flex-1 h-11 px-4 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm text-black dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-black dark:focus:border-white"
                />
                <button
                  type="button"
                  onClick={() => void handleGenerateScene()}
                  disabled={!prompt.trim() || loading}
                  className="btn-shine h-11 px-5 rounded-xl bg-black text-white dark:bg-white dark:text-black text-xs font-medium disabled:opacity-35 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {loading ? "מכין..." : "צור וידאו"}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-neutral-100 dark:bg-neutral-900">
                  {(["16:9", "9:16"] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setAspect(r)}
                      className={`px-3 py-1 rounded-md font-mono font-medium cursor-pointer transition-colors ${
                        aspect === r
                          ? "bg-white dark:bg-black text-black dark:text-white"
                          : "text-neutral-500 dark:text-neutral-400"
                      }`}
                    >
                      {r === "16:9" ? "16:9 רוחבי" : "9:16 אנכי"}
                    </button>
                  ))}
                </div>

                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-neutral-100 dark:bg-neutral-900">
                  {[5, 8, 12, 16].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setDurationSec(sec)}
                      className={`px-2.5 py-1 rounded-md font-mono tabular-nums cursor-pointer transition-colors ${
                        durationSec === sec
                          ? "bg-white dark:bg-black text-black dark:text-white"
                          : "text-neutral-500 dark:text-neutral-400"
                      }`}
                    >
                      {sec}ש׳
                    </button>
                  ))}
                </div>
              </div>

              {error && <p className="text-xs text-black dark:text-white underline">{error}</p>}
            </div>

            <div className="flex flex-wrap gap-2">
              {VIDEO_STARTERS.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setPrompt(s);
                    void handleGenerateScene(s);
                  }}
                  className="studio-card px-3.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0A0A0A] text-xs text-neutral-700 dark:text-neutral-300 hover:border-black dark:hover:border-white cursor-pointer"
                >
                  {s}
                </button>
              ))}
            </div>

            {loading && (
              <div className="animate-pop rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0A0A0A] p-12 flex flex-col items-center justify-center text-center">
                <div className="relative h-12 w-12 mb-4">
                  <div className="orbit-outer absolute inset-0 rounded-full border-2 border-transparent border-t-black dark:border-t-white" />
                  <div className="orbit-inner absolute inset-2 rounded-full border-2 border-transparent border-b-neutral-400 dark:border-b-neutral-500" />
                </div>
                <p className="text-sm font-medium text-black dark:text-white">
                  מייצר את סצנת הווידאו והאדיט...
                </p>
              </div>
            )}

            {scenes.length > 0 && !loading && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {scenes.map((s) => (
                  <div
                    key={s.id}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs whitespace-nowrap shrink-0 ${
                      activeScene?.id === s.id
                        ? "border-black dark:border-white bg-black text-white dark:bg-white dark:text-black"
                        : "border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSceneId(s.id);
                        setIframeKey((k) => k + 1);
                      }}
                      className="cursor-pointer"
                    >
                      {s.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => setScenes((prev) => prev.filter((item) => item.id !== s.id))}
                      className="opacity-60 hover:opacity-100 cursor-pointer"
                      aria-label={`מחק ${s.title}`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {activeScene && !loading && (
              <div
                className={`animate-pop rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-black overflow-hidden ${
                  fullscreen ? "animate-zoom-modal fixed inset-3 z-50 flex flex-col" : ""
                }`}
              >
                <div className="px-4 py-2.5 border-b border-neutral-800 bg-neutral-950 text-white flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{activeScene.title}</div>
                    <div className="text-[11px] text-neutral-400 truncate">{activeScene.description}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setIframeKey((k) => k + 1)}
                      className="h-8 px-2.5 rounded-lg border border-neutral-700 text-[11px] hover:bg-neutral-800 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>הפעל</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadHtml}
                      className="h-8 px-2.5 rounded-lg border border-neutral-700 text-[11px] hover:bg-neutral-800 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>HTML</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFullscreen((f) => !f)}
                      className="h-8 w-8 rounded-lg bg-white text-black inline-flex items-center justify-center cursor-pointer"
                    >
                      {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div className={fullscreen ? "flex-1 min-h-0" : "h-[500px]"}>
                  <iframe
                    key={`${activeScene.id}-${iframeKey}`}
                    title={activeScene.title}
                    sandbox="allow-scripts allow-downloads"
                    srcDoc={activeScene.html}
                    className="w-full h-full border-0 bg-black"
                  />
                </div>

                {!fullscreen && (
                  <div className="p-3 border-t border-neutral-800 bg-neutral-950 flex items-center gap-2">
                    <input
                      type="text"
                      value={tweakText}
                      onChange={(e) => setTweakText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void handleTweakScene();
                        }
                      }}
                      placeholder="שדרג את האדיט: הוסף קצב מהיר יותר, שנה טקסט..."
                      className="flex-1 h-9 px-3 rounded-lg bg-neutral-900 border border-neutral-800 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-white"
                    />
                    <button
                      type="button"
                      onClick={() => void handleTweakScene()}
                      disabled={!tweakText.trim() || loading}
                      className="h-9 px-4 rounded-lg bg-white text-black text-xs font-medium disabled:opacity-35 cursor-pointer"
                    >
                      עדכן
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-view">
            {/* Preview canvas */}
            <div className="lg:col-span-7 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-950 overflow-hidden flex flex-col min-h-[380px]">
              <div className="relative flex-1 flex items-center justify-center overflow-hidden p-3">
                {!mediaUrl ? (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="flex flex-col items-center gap-3 text-neutral-400 hover:text-white transition-colors cursor-pointer p-10"
                  >
                    <Upload className="w-7 h-7" />
                    <span className="text-sm font-medium">העלה וידאו או תמונה לעריכה</span>
                    <span className="text-xs text-neutral-500">MP4 / WebM / PNG / JPG</span>
                  </button>
                ) : mediaType === "video" ? (
                  <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
                    <video
                      ref={videoRef}
                      src={mediaUrl}
                      controls
                      loop
                      style={{
                        filter: filterCss,
                        transform: `scale(${preset.zoom})`,
                      }}
                      className="max-h-[420px] max-w-full rounded-lg transition-transform duration-300"
                    />
                    {preset.vignette > 0 && (
                      <div
                        className="pointer-events-none absolute inset-0"
                        style={{
                          background: `radial-gradient(circle, transparent 35%, rgba(0,0,0,${(preset.vignette / 100) * 0.85}) 100%)`,
                        }}
                      />
                    )}
                    {preset.overlayTitle && (
                      <div className="pointer-events-none absolute inset-x-0 bottom-12 text-center px-4 text-white drop-shadow-lg">
                        <div className="text-2xl font-bold">{preset.overlayTitle}</div>
                        {preset.overlaySubtitle && (
                          <div className="text-xs opacity-85 mt-1">{preset.overlaySubtitle}</div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
                    <img
                      ref={imageRef}
                      src={mediaUrl}
                      alt={mediaName}
                      style={{
                        filter: filterCss,
                        transform: `scale(${preset.zoom})`,
                      }}
                      className="max-h-[420px] max-w-full rounded-lg object-contain transition-transform duration-300"
                    />
                    {preset.vignette > 0 && (
                      <div
                        className="pointer-events-none absolute inset-0"
                        style={{
                          background: `radial-gradient(circle, transparent 35%, rgba(0,0,0,${(preset.vignette / 100) * 0.85}) 100%)`,
                        }}
                      />
                    )}
                    {preset.overlayTitle && (
                      <div className="pointer-events-none absolute inset-x-0 bottom-8 text-center px-4 text-white drop-shadow-lg">
                        <div className="text-2xl font-bold">{preset.overlayTitle}</div>
                        {preset.overlaySubtitle && (
                          <div className="text-xs opacity-85 mt-1">{preset.overlaySubtitle}</div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <input
                ref={fileRef}
                type="file"
                accept="video/*,image/*"
                onChange={handleFilePick}
                className="hidden"
              />

              <div className="px-4 py-3 border-t border-neutral-800 flex items-center justify-between gap-2 text-xs text-neutral-300">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg border border-neutral-700 hover:bg-neutral-800 cursor-pointer"
                >
                  {mediaUrl ? "החלף קובץ" : "בחר קובץ"}
                </button>
                <button
                  type="button"
                  disabled={!mediaUrl || recording}
                  onClick={() => void handleExportEdited()}
                  className="btn-shine px-4 py-1.5 rounded-lg bg-white text-black font-medium disabled:opacity-35 cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    {recording
                      ? "מייצא וידאו..."
                      : mediaType === "video"
                        ? "הורד אדיט (WEBM)"
                        : "הורד תמונה"}
                  </span>
                </button>
              </div>
            </div>

            {/* AI Edit prompt + live sliders */}
            <div className="lg:col-span-5 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0A0A0A] p-4 space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-semibold text-black dark:text-white">
                  תאר ל-AI איזה אדיט בא לך
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editPrompt}
                    onChange={(e) => setEditPrompt(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void handleApplyAiPreset();
                      }
                    }}
                    placeholder="למשל: נואר דרמטי שחור לבן עם כותרת 'DRAK'"
                    className="flex-1 h-10 px-3 rounded-lg bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs text-black dark:text-white focus:outline-none focus:border-black dark:focus:border-white"
                  />
                  <button
                    type="button"
                    onClick={() => void handleApplyAiPreset()}
                    disabled={!editPrompt.trim() || editLoading}
                    className="btn-shine h-10 px-4 rounded-lg bg-black text-white dark:bg-white dark:text-black text-xs font-medium disabled:opacity-35 cursor-pointer whitespace-nowrap"
                  >
                    {editLoading ? "מעבד..." : "החל"}
                  </button>
                </div>
                {preset.note && (
                  <p className="text-[11.5px] text-neutral-500 dark:text-neutral-400">
                    {preset.name} · {preset.note}
                  </p>
                )}
                {editError && <p className="text-xs underline">{editError}</p>}
              </div>

              <div className="space-y-3 pt-2 border-t border-neutral-100 dark:border-neutral-800 text-xs">
                {[
                  { key: "grayscale", label: "שחור-לבן", min: 0, max: 100, step: 1 },
                  { key: "contrast", label: "קונטרסט", min: 50, max: 200, step: 1 },
                  { key: "brightness", label: "בהירות", min: 50, max: 160, step: 1 },
                  { key: "vignette", label: "וינייט", min: 0, max: 100, step: 1 },
                  { key: "zoom", label: "זום", min: 1, max: 1.35, step: 0.01 },
                  { key: "speed", label: "מהירות וידאו", min: 0.5, max: 2, step: 0.1 },
                ].map((s) => (
                  <div key={s.key} className="space-y-1">
                    <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
                      <span>{s.label}</span>
                      <span className="font-mono tabular-nums">
                        {preset[s.key as keyof VideoEditPreset]}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={s.min}
                      max={s.max}
                      step={s.step}
                      value={Number(preset[s.key as keyof VideoEditPreset])}
                      onChange={(e) =>
                        setPreset((prev) => ({
                          ...prev,
                          [s.key]: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-black dark:accent-white"
                    />
                  </div>
                ))}

                <div className="space-y-2 pt-2">
                  <input
                    type="text"
                    value={preset.overlayTitle}
                    onChange={(e) => setPreset((prev) => ({ ...prev, overlayTitle: e.target.value }))}
                    placeholder="כותרת על הווידאו / תמונה"
                    className="w-full h-9 px-3 rounded-lg bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs text-black dark:text-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setPreset(DEFAULT_PRESET)}
                    className="text-[11px] text-neutral-500 hover:text-black dark:hover:text-white underline cursor-pointer"
                  >
                    אפס הגדרות
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
