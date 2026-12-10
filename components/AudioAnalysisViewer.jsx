import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./FullVideo.module.css";
import {
  drawPitch,
  drawSpectrogram,
  drawWaveform,
  findF0AtTime,
  preparePitch,
  prepareSpectrogram,
  prepareWaveform,
} from "./audioRenderers.js";

const colors = {
  bg: "#0f1117",
  panel: "#171a23",
  border: "#262b3a",
  text: "#e6e8ef",
  textDim: "#8b90a3",
  accent: "red",
};

export default function AudioAnalysisViewer({ analysisData }) {
  if (!analysisData) {
    return (
      <div
        style={{
          background: colors.bg,
          minHeight: "100vh",
          color: colors.textDim,
          fontFamily: "system-ui, sans-serif",
          padding: 24,
        }}
      >
        Nessun dato di analisi disponibile.
      </div>
    );
  }

  return (
    <div
      style={{
        background: colors.bg,
        minHeight: "100vh",
        color: colors.text,
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div style={{ display: "flex", height: "100vh" }}>
        <div style={{ flex: 1, padding: 24, overflowY: "auto" }}>
          <h1 style={{ fontSize: 18, fontWeight: 600, marginBottom: 4 }}>
            {analysisData.filename}
          </h1>
          <p style={{ color: colors.textDim, fontSize: 13, marginBottom: 24 }}>
            {analysisData.waveform.duration.toFixed(2)}s · {analysisData.sr} Hz
          </p>

          <Panel title="Waveform">
            <WaveformChart
              waveform={analysisData.waveform}
              duration={analysisData.waveform.duration}
            />
          </Panel>

          <Panel title="Spettrogram">
            <SpectrogramChart
              spectrogram={analysisData.spectrogram}
              duration={analysisData.waveform.duration}
            />
          </Panel>

          <Panel title="Pitch (F0)">
            <PitchChart
              pitch={analysisData.pitch}
              duration={analysisData.waveform.duration}
            />
          </Panel>
        </div>
      </div>
    </div>
  );
}

function Panel({ title, children }) {
  return (
    <div
      style={{
        background: colors.panel,
        border: `1px solid ${colors.border}`,
        borderRadius: 10,
        padding: 16,
        marginBottom: 20,
      }}
    >
      <p style={{ fontSize: 13, color: colors.textDim, marginBottom: 10 }}>
        {title}
      </p>
      <div style={{ height: 160 }}>{children}</div>
    </div>
  );
}

function AudioChart({
  data,
  draw,
  label,
  currentTime,
  windowStart = 0,
  windowDuration,
  duration,
  onSeek,
}) {
  const canvasRef = useRef(null);
  const [size, setSize] = useState(null);
  const visibleDuration = windowDuration ?? duration;
  const validWindow = visibleDuration > 0;
  const playhead = (currentTime - windowStart) / visibleDuration;

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width, height, dpr: Math.min(window.devicePixelRatio || 1, 2) });
    });
    observer.observe(canvasRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!size?.width || !size.height) return;
    const canvas = canvasRef.current;
    const { width, height, dpr } = size;
    const pixelWidth = Math.max(1, Math.round(width * dpr));
    const pixelHeight = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, pixelWidth, pixelHeight);
    if (data && validWindow) {
      draw(ctx, data, { start: windowStart, duration: visibleDuration }, dpr);
    }
  }, [data, draw, size, validWindow, visibleDuration, windowStart]);

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={label}
        style={{ width: "100%", height: "100%", display: "block" }}
        onClick={onSeek && validWindow ? (event) => {
          const bounds = event.currentTarget.getBoundingClientRect();
          if (!bounds.width) return;
          const fraction = Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width));
          onSeek(windowStart + fraction * visibleDuration);
        } : undefined}
      />
      {currentTime != null && playhead >= 0 && playhead <= 1 && (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: `${playhead * 100}%`,
            width: 1.5,
            background: colors.accent,
            pointerEvents: "none",
          }}
        />
      )}
    </div>
  );
}

export function WaveformChart({ waveform, duration = waveform.duration, ...viewport }) {
  const data = useMemo(() => prepareWaveform(waveform), [waveform]);
  return <AudioChart {...viewport} duration={duration} data={data} draw={drawWaveform} label="Oscillogram" />;
}

export function SpectrogramChart({ spectrogram, duration, ...viewport }) {
  const mediaDuration = duration ?? spectrogram.times?.at(-1) ??
    ((spectrogram.start ?? 0) + spectrogram.step * spectrogram.n_frames);
  const data = useMemo(() => prepareSpectrogram(spectrogram, mediaDuration), [spectrogram, mediaDuration]);
  return <AudioChart {...viewport} duration={mediaDuration} data={data} draw={drawSpectrogram} label="Spectrogram" />;
}

export function PitchChart({ pitch, ...viewport }) {
  const data = useMemo(() => preparePitch(pitch), [pitch]);
  if (!pitch.f0.length) {
    return <p style={{ color: colors.textDim, fontSize: 13 }}>Nessun pitch rilevato.</p>;
  }

  return <AudioChart {...viewport} data={data} draw={drawPitch} label="Pitch in hertz" />;
}

export function AnnotationPlayhead({
  currentTime,
  windowStart = 0,
  windowDuration,
  pitch,
  words,
  translation,
  glossing,
}) {
  const width = 1000;
  const height = 1000;
  const [playheadPopup, setPlayheadPopup] = useState(false);
  const [popupLeft, setPopupLeft] = useState(0);
  const [popupTop, setPopupTop] = useState(8);
  const [popupMaxHeight, setPopupMaxHeight] = useState(0);
  const [popupMaxWidth, setPopupMaxWidth] = useState(0);
  const [popupAnchor, setPopupAnchor] = useState({ x: 8, y: 8 });
  const playheadRef = useRef(null);
  const popupRef = useRef(null);
  const playheadX = windowDuration
    ? (((currentTime ?? windowStart) - windowStart) / windowDuration) * width
    : null;

  useLayoutEffect(() => {
    if (!playheadPopup) return undefined;

    const updatePopupPosition = () => {
      const popupBounds = popupRef.current?.getBoundingClientRect();
      const popupHeight = popupBounds?.height ?? 160;
      const availableHeight = Math.max(0, window.innerHeight - 16);
      const availableWidth = Math.max(0, window.innerWidth - 16);
      const popupWidth = Math.min(popupBounds?.width ?? 158, availableWidth);

      setPopupTop(
        Math.max(
          8,
          Math.min(popupAnchor.y - 31, window.innerHeight - popupHeight - 8),
        ),
      );
      const overlayBounds = playheadRef.current?.getBoundingClientRect();
      const lineX = overlayBounds
        ? overlayBounds.left + ((playheadX ?? 0) / width) * overlayBounds.width
        : popupAnchor.x;
      setPopupLeft(
        Math.max(
          8,
          Math.min(
            lineX > window.innerWidth * 0.75
              ? lineX - popupWidth - 8
              : lineX + 8,
            window.innerWidth - popupWidth - 8,
          ),
        ),
      );
      setPopupMaxHeight(availableHeight);
      setPopupMaxWidth(availableWidth);
    };

    updatePopupPosition();
    window.addEventListener("resize", updatePopupPosition);
    return () => {
      window.removeEventListener("resize", updatePopupPosition);
    };
  }, [playheadPopup, popupAnchor, playheadX]);

  if (playheadX == null) return null;

  const f0AtTime = playheadPopup
    ? findF0AtTime(pitch, currentTime ?? windowStart)
    : null;
  const transcription = playheadPopup
    ? findWordAtTime(words, currentTime ?? windowStart)
    : null;
  const translatedText = playheadPopup
    ? findWordAtTime(translation, currentTime ?? windowStart)
    : null;
  const glossText = playheadPopup
    ? findGlossAtTime(glossing, currentTime ?? windowStart)
    : null;

  return (
    <div ref={playheadRef} className={styles.annotationPlayhead}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        style={{
          width: "100%",
          height: "100%",
          display: "block",
          overflow: "visible",
        }}
      >
        <rect
          x={playheadX - 8}
          y={0}
          width={16}
          height={height}
          fill="transparent"
          style={{ cursor: "pointer" }}
          onPointerDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setPopupAnchor({ x: event.clientX, y: event.clientY });
            setPlayheadPopup((isOpen) => !isOpen);
          }}
        />
        <line
          x1={playheadX}
          y1={0}
          x2={playheadX}
          y2={height}
          stroke={colors.accent}
          strokeWidth={1.5}
          pointerEvents="none"
        />
      </svg>

      {playheadPopup &&
        createPortal(
          <div
            ref={popupRef}
            className={`${styles.playhead} ${styles.annotationPlayheadPopup}`}
            style={{
              left: `${popupLeft}px`,
              top: `${popupTop}px`,
              maxHeight: `${popupMaxHeight}px`,
              maxWidth: `${popupMaxWidth}px`,
              overflowY: "auto",
              visibility: popupMaxHeight > 0 ? "visible" : "hidden",
            }}
          >
            <div className={styles.playheadTop}>
              <span>{formatClock(currentTime ?? windowStart)}</span>
              <span className={styles.playheadSpeaker}>S1</span>
            </div>
            <div className={styles.playheadTitle}>Acoustic</div>
            <div className={styles.playheadLabel}>F0:</div>
            <div>{f0AtTime != null ? `${f0AtTime.toFixed(1)} Hz` : "—"}</div>
            <div className={styles.playheadTitle}>Speech</div>
            <div className={styles.playheadLabel}>Transcription:</div>
            <div>{transcription ?? "—"}</div>
            <div className={styles.playheadLabel}>Translation:</div>
            <div>{translatedText ?? "—"}</div>
            <div className={styles.playheadLabel}>Glossing:</div>
            <div>{glossText ?? "—"}</div>
          </div>,
          document.body,
        )}
    </div>
  );
}

function formatClock(time) {
  const totalMs = Math.max(0, Math.round((time ?? 0) * 1000));
  const minutes = Math.floor(totalMs / 60000);
  const seconds = Math.floor((totalMs % 60000) / 1000);
  const ms = totalMs % 1000;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}:${String(ms).padStart(3, "0")}`;
}

function findWordAtTime(words, time) {
  if (!words?.length) return null;

  const match = words.find(
    (w) => w.start != null && w.end != null && time >= w.start && time < w.end,
  );
  return match?.word ?? match?.text ?? null;
}

function findGlossAtTime(words, time) {
  if (!words?.length) return null;

  const match = words.find(
    (word) =>
      word.start != null &&
      word.end != null &&
      time >= word.start &&
      time < word.end,
  );
  return match?.gloss ?? null;
}
