"use client";

import { useRef, useCallback, useState, useEffect } from "react";
import { useVerovio } from "@/hooks/useVerovio";
import { useSelectedMeasure } from "@/hooks/useSelectedMeasure";
import { useMeasureAnnotations } from "@/hooks/useMeasureAnnotations";
import { usePlayback } from "@/hooks/usePlayback";
import ScoreToolbar from "@/components/score/ScoreToolbar";
import ScoreViewer from "@/components/score/ScoreViewer";
import AnnotationPanel from "@/components/score/AnnotationPanel";
import PlaybackControls from "@/components/score/PlaybackControls";
import ScoreLibraryDrawer, { type LibraryEntry } from "@/components/score/ScoreLibraryDrawer";
import { loadScoreFile } from "@/lib/formats";
import { buildTimeline } from "@/lib/playback/timeline/buildTimeline";
import { injectMeasureHitAreas } from "@/lib/verovio/extractMeasures";
import type { ScoreDocument, RendererType } from "@/types/score";
import type { AnnotationType } from "@/types/annotation";

const DEMO_SCORE_ID = "demo-bach-minuet";

export default function AppShell() {
  const svgContainerRef = useRef<HTMLDivElement>(null);
  const scoreScrollRef  = useRef<HTMLDivElement>(null);
  const cursorRef       = useRef<HTMLDivElement>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeRenderer, setActiveRenderer] = useState<RendererType>("verovio");
  const [currentScore, setCurrentScore] = useState<ScoreDocument | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);

  // Keep the raw MEI/score content so we can build a PlaybackTimeline after render
  const scoreContentRef = useRef<string>("");

  const {
    status,
    svgPages,
    measures,
    error: renderError,
    renderScore,
    registerSvgElement,
    rendererRef,
  } = useVerovio();

  const { selectedMeasureId, handleSvgClick } =
    useSelectedMeasure(svgContainerRef);

  const { measureAnnotations, addAnnotation, removeAnnotation } =
    useMeasureAnnotations(
      currentScore?.id ?? DEMO_SCORE_ID,
      selectedMeasureId
    );

  // ── Playback ──────────────────────────────────────────────────────────────
  const playback = usePlayback({
    svgContainerRef: svgContainerRef as React.RefObject<HTMLElement | null>,
    cursorRef,
  });

  // Build + load the PlaybackTimeline once the score has been rendered.
  // We trigger this effect whenever `status` changes to "success" AND
  // we have a rendered renderer instance.
  useEffect(() => {
    if (status !== "success" || !rendererRef.current) return;

    let cancelled = false;
    (async () => {
      try {
        const tk = await rendererRef.current!.getToolkit();
        const measureIds = measures.map((m) => m.measureId);
        const meiSource = scoreContentRef.current;
        const timeline = await buildTimeline(tk, measureIds, meiSource, {
          scoreId: currentScore?.id ?? DEMO_SCORE_ID,
          defaultBpm: 120,
        });
        if (!cancelled) {
          await playback.loadTimeline(timeline);
        }
      } catch (err) {
        console.warn("[AppShell] Timeline build failed:", err);
      }
    })();

    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  // ── Load a ScoreDocument through the correct renderer ──────────────────────
  const handleDocument = useCallback(
    async (doc: ScoreDocument, renderer: RendererType) => {
      setLoadError(null);
      setCurrentScore(doc);
      setActiveRenderer(renderer);
      scoreContentRef.current = doc.content;

      if (renderer === "verovio") {
        await renderScore(doc);
      }
      // alphaTab path: AlphaTabViewer handles its own rendering
    },
    [renderScore]
  );

  // ── Demo score ─────────────────────────────────────────────────────────────
  const handleLoadDemo = useCallback(async () => {
    setLoadError(null);
    try {
      const res = await fetch("/scores/demoScore.mei");
      if (!res.ok) throw new Error(`HTTP ${res.status}: failed to fetch demo score`);
      const content = await res.text();
      const doc: ScoreDocument = {
        id: DEMO_SCORE_ID,
        title: "Bach — Minuet in G (BWV Anh. 114)",
        composer: "J.S. Bach",
        sourceType: "mei",
        content,
      };
      await handleDocument(doc, "verovio");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load demo score.";
      setLoadError(msg);
    }
  }, [handleDocument]);

  // ── Library score ──────────────────────────────────────────────────────────
  const handleLoadLibraryEntry = useCallback(
    async (entry: LibraryEntry) => {
      setLoadError(null);
      try {
        const res = await fetch(entry.file);
        if (!res.ok) throw new Error(`HTTP ${res.status}: could not load ${entry.title}`);
        const content = await res.text();
        const doc: ScoreDocument = {
          id: entry.id,
          title: entry.title,
          composer: entry.composer,
          sourceType: "mei",
          content,
        };
        await handleDocument(doc, "verovio");
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to load score.";
        setLoadError(msg);
      }
    },
    [handleDocument]
  );

  // ── File upload ────────────────────────────────────────────────────────────
  const handleLoadFile = useCallback(
    async (file: File) => {
      setLoadError(null);
      const result = await loadScoreFile(file);
      if (!result.ok) {
        setLoadError(result.error);
        return;
      }
      await handleDocument(result.document, result.renderer);
    },
    [handleDocument]
  );

  const handleSvgMounted = useCallback(
    (svgEl: SVGSVGElement, page: number) => {
      registerSvgElement(svgEl, page);
      // Inject transparent hit-area rects so hovering empty staff space works
      injectMeasureHitAreas(svgEl);
    },
    [registerSvgElement]
  );

  // ── Measure click: select + optional seek ─────────────────────────────────
  const handleMeasureClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      handleSvgClick(e);

      // If a playback cursor is active, seek to the clicked measure
      if (playback.state === "playing" || playback.state === "paused") {
        const target = e.target as SVGElement;
        const measureEl = target.closest("[id]");
        if (measureEl) {
          const id = measureEl.getAttribute("id") ?? "";
          if (id) {
            playback.seekToMeasure(id);
          }
        }
      }
    },
    [handleSvgClick, playback]
  );

  const handleAddAnnotation = useCallback(
    (measureId: string, text: string, type: AnnotationType) => {
      addAnnotation(measureId, text, type);
    },
    [addAnnotation]
  );

  const displayError = loadError ?? renderError;

  const scoreTitle =
    currentScore && status === "success" ? currentScore.title : undefined;

  return (
    <div className="flex flex-col h-screen bg-[#fafaf8]">
      <ScoreToolbar
        onLoadDemo={handleLoadDemo}
        onLoadFile={handleLoadFile}
        onOpenLibrary={() => setLibraryOpen(true)}
        isLoading={status === "loading"}
        scoreTitle={scoreTitle}
        measureCount={measures.length}
        selectedMeasureId={selectedMeasureId}
        activeRenderer={activeRenderer}
        loadError={displayError}
      />

      <div className="flex flex-1 overflow-hidden">
        {/* ── Main score canvas ── */}
        <main className="flex-1 flex flex-col overflow-hidden">
          {/* Score scroll area — cursor overlay is relative to this */}
          <div
            ref={scoreScrollRef}
            className="flex-1 overflow-auto px-8 py-6 relative"
          >
            {/* Noteflight-style playback cursor — position + visibility driven by
               direct DOM writes in usePlayback; starts hidden */}
            <div
              ref={cursorRef}
              className="playback-cursor"
              style={{ display: "none" }}
            />

            <div ref={svgContainerRef} className="score-svg-container">
              <ScoreViewer
                svgPages={svgPages}
                status={status}
                error={renderError}
                onSvgMounted={handleSvgMounted}
                onMeasureClick={handleMeasureClick}
                className="max-w-4xl mx-auto"
              />
            </div>
          </div>
          <PlaybackControls playback={playback} />
        </main>

        {/* ── Annotation panel ── */}
        <AnnotationPanel
          selectedMeasureId={selectedMeasureId}
          annotations={measureAnnotations}
          onAddAnnotation={handleAddAnnotation}
          onDeleteAnnotation={removeAnnotation}
        />
      </div>

      {/* ── Score library drawer ── */}
      <ScoreLibraryDrawer
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        onSelect={handleLoadLibraryEntry}
      />
    </div>
  );
}
