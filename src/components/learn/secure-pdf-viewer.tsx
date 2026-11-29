"use client";

// View-only PDF viewer (2026-11-29). Notes, DPPs, solutions and resources
// are paid course content, so the web app no longer hands them to the
// browser's own PDF viewer (which has download and print buttons) or links
// to them. The bytes come from the backend (GET /courses/content-file, which
// checks course access; the storage URL never reaches the page) and pdf.js
// draws each page onto a canvas here:
//   - no download / print / open-in-new-tab controls;
//   - right-click, dragging and text selection are off; Ctrl/Cmd+S, P and C
//     are blocked while the viewer is open, and printing shows nothing;
//   - each page carries a faint watermark with the student's name and phone,
//     so a screenshot or photo can be traced back.
// A deterrent, not DRM: devtools and screenshots can't be stopped from a page.
import { useCallback, useEffect, useRef, useState } from "react";
import { FileWarning, Loader2, Minus, Plus } from "lucide-react";
import api from "@/api/axios";
import { useAuthStore } from "@/stores/authStore";
import { Button } from "@/components/ui/button";

type PdfDoc = { numPages: number; getPage: (n: number) => Promise<any>; destroy: () => Promise<void> };

const ZOOMS = [0.75, 1, 1.25, 1.5, 2];

async function loadPdfJs() {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  }
  return pdfjs;
}

function Watermark({ text }: { text: string }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden select-none" aria-hidden>
      <div className="absolute -inset-1/2 flex rotate-[-30deg] flex-wrap content-start gap-x-16 gap-y-20 p-8">
        {Array.from({ length: 60 }).map((_, i) => (
          <span key={i} className="whitespace-nowrap text-sm font-semibold text-neutral-900/[0.07]">
            {text}
          </span>
        ))}
      </div>
    </div>
  );
}

/** One page, drawn when it scrolls near the view (big PDFs stay light). */
function PdfPage({ doc, pageNumber, width, watermark }: { doc: PdfDoc; pageNumber: number; width: number; watermark: string }) {
  const holder = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(pageNumber <= 2);
  const [ratio, setRatio] = useState(1.414); // A4 until the page is known

  useEffect(() => {
    const el = holder.current;
    if (!el || visible) return;
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setVisible(true), { rootMargin: "800px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible || !width) return;
    let cancelled = false;
    let task: any;
    (async () => {
      const page = await doc.getPage(pageNumber);
      if (cancelled) return;
      const base = page.getViewport({ scale: 1 });
      setRatio(base.height / base.width);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = page.getViewport({ scale: (width / base.width) * dpr });
      const c = canvas.current;
      if (!c) return;
      c.width = Math.floor(viewport.width);
      c.height = Math.floor(viewport.height);
      task = page.render({ canvasContext: c.getContext("2d")!, viewport });
      await task.promise.catch(() => {});
    })();
    return () => {
      cancelled = true;
      task?.cancel?.();
    };
  }, [doc, pageNumber, width, visible]);

  return (
    <div ref={holder} className="relative mx-auto bg-white shadow-sm" style={{ width, height: width * ratio }}>
      <canvas ref={canvas} className="block h-full w-full" draggable={false} />
      <Watermark text={watermark} />
    </div>
  );
}

export function SecurePdfViewer({ fileUrl }: { fileUrl: string }) {
  const user = useAuthStore((s) => s.user);
  const watermark = [user?.full_name, user?.phone_number].filter(Boolean).join(" · ") || "NoteSwift";
  const scroller = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<PdfDoc | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fitWidth, setFitWidth] = useState(0);
  const [zoom, setZoom] = useState(1);

  // Load: bytes from the backend, parsed by pdf.js.
  useEffect(() => {
    let cancelled = false;
    let loaded: PdfDoc | null = null;
    setDoc(null);
    setError(null);
    (async () => {
      try {
        const [pdfjs, res] = await Promise.all([
          loadPdfJs(),
          api.get("/courses/content-file", { params: { url: fileUrl }, responseType: "arraybuffer" }),
        ]);
        const pdf = (await pdfjs.getDocument({ data: new Uint8Array(res.data) }).promise) as unknown as PdfDoc;
        if (cancelled) {
          void pdf.destroy();
          return;
        }
        loaded = pdf;
        setDoc(pdf);
      } catch (err: any) {
        if (cancelled) return;
        const status = err?.response?.status;
        setError(status === 403 ? "You don't have access to this file." : status === 413 ? "This file is too large to view here." : "Couldn't load this file.");
      }
    })();
    return () => {
      cancelled = true;
      void loaded?.destroy();
    };
  }, [fileUrl]);

  // Page width follows the viewer's width (minus padding), times the zoom.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const measure = () => setFitWidth(Math.max(240, Math.min(el.clientWidth - 32, 1000)));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // No saving, printing or copying while the viewer is open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && (k === "s" || k === "p" || k === "c")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const style = document.createElement("style");
    style.textContent = "@media print { body { display: none !important; } }";
    document.head.appendChild(style);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      style.remove();
    };
  }, []);

  const zoomBy = useCallback((dir: 1 | -1) => {
    setZoom((z) => ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, ZOOMS.indexOf(z) + dir))]);
  }, []);
  const width = Math.round(fitWidth * zoom);

  return (
    <div
      className="flex h-full min-h-0 flex-col select-none"
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      onCopy={(e) => e.preventDefault()}
    >
      <div className="flex shrink-0 items-center justify-end gap-1 border-b border-border px-3 py-1.5">
        {doc && <span className="mr-auto text-caption text-muted-foreground">{doc.numPages} page{doc.numPages === 1 ? "" : "s"}</span>}
        <Button type="button" variant="ghost" size="icon" className="size-8" onClick={() => zoomBy(-1)} disabled={zoom === ZOOMS[0]} aria-label="Zoom out">
          <Minus className="size-4" />
        </Button>
        <span className="w-12 text-center text-caption tabular-nums text-muted-foreground">{Math.round(zoom * 100)}%</span>
        <Button type="button" variant="ghost" size="icon" className="size-8" onClick={() => zoomBy(1)} disabled={zoom === ZOOMS[ZOOMS.length - 1]} aria-label="Zoom in">
          <Plus className="size-4" />
        </Button>
      </div>
      <div ref={scroller} className="min-h-0 flex-1 overflow-auto bg-secondary p-4">
        {error ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
            <FileWarning className="size-8 text-muted-foreground" />
            <p className="text-body-sm text-muted-foreground">{error}</p>
          </div>
        ) : !doc || !width ? (
          <div className="flex h-full items-center justify-center">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-4">
            {Array.from({ length: doc.numPages }, (_, i) => (
              <PdfPage key={`${fileUrl}-${i}`} doc={doc} pageNumber={i + 1} width={width} watermark={watermark} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
