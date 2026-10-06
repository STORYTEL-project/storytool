import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./Story.module.css";

const colors = {
  bg: "#0f1117",
  panel: "#171a23",
  border: "#262b3a",
  text: "#e6e8ef",
  textDim: "#8b90a3",
  waveform: "#5eb1ff",
  pitch: "#ff9d5e",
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

          <Panel title="Spettrogramma">
            <SpectrogramChart spectrogram={analysisData.spectrogram} />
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
      {children}
    </div>
  );
}

/* ---------------- Waveform / Oscillogram (interactive SVG, min/max fill) ---------------- */

export function WaveformChart({
  waveform,
  duration,
  currentTime,
  windowStart = 0,
  windowDuration,
}) {
  const width = 1000;
  const height = 140;
  const mid = height / 2;
  const svgRef = useRef(null);
  const [hover, setHover] = useState(null); // { x, time }
  const [playheadPopup, setPlayheadPopup] = useState(null); // { x, time }

  const { min, max } = waveform;
  const n = min.length;
  const effectiveDuration = duration ?? waveform.duration;
  const times =
    waveform.times ??
    Array.from({ length: n }, (_, i) => (i / n) * effectiveDuration);
  const winDuration = windowDuration ?? effectiveDuration;
  const winStart = windowStart ?? 0;

  const timeToX = (t) =>
    winDuration ? ((t - winStart) / winDuration) * width : 0;

  // visible sample range, padded by one point on each side so the fill doesn't clip abruptly at the edges
  let lo = 0;
  while (lo < n && times[lo] < winStart) lo++;
  let hi = n - 1;
  while (hi >= 0 && times[hi] > winStart + winDuration) hi--;
  lo = Math.max(0, lo - 1);
  hi = Math.min(n - 1, hi + 1);

  const path = (() => {
    if (hi < lo) return "";
    let d = "";
    for (let i = lo; i <= hi; i++) {
      const x = timeToX(times[i]);
      const y = mid - max[i] * mid;
      d += i === lo ? `M${x},${y}` : `L${x},${y}`;
    }
    for (let i = hi; i >= lo; i--) {
      const x = timeToX(times[i]);
      const y = mid - min[i] * mid;
      d += `L${x},${y}`;
    }
    return d + "Z";
  })();

  const playheadX = winDuration ? timeToX(currentTime ?? winStart) : null;

  const togglePlayheadPopup = () => {
    if (playheadX == null) return;

    setPlayheadPopup((popup) =>
      popup
        ? null
        : {
            x: playheadX,
            time: currentTime ?? winStart,
          },
    );
  };

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        style={{ width: "100%", height: "100%", display: "block" }}
      >
        <line
          x1={0}
          y1={mid}
          x2={width}
          y2={mid}
          stroke={colors.border}
          strokeWidth={1}
        />
        <path d={path} fill={colors.waveform} />
        {playheadX !== null && (
          <line
            x1={playheadX}
            y1={0}
            x2={playheadX}
            y2={height}
            stroke={colors.accent}
            strokeWidth={1.5}
          />
        )}
        {hover && (
          <>
            <line
              x1={hover.x}
              y1={0}
              x2={hover.x}
              y2={height}
              stroke={colors.textDim}
              strokeWidth={1}
              strokeDasharray="3,3"
            />
            <rect
              x={Math.min(Math.max(hover.x + 4, 2), width - 62)}
              y={2}
              width={58}
              height={14}
              fill={colors.panel}
              stroke={colors.border}
            />
            <text
              x={Math.min(Math.max(hover.x + 7, 5), width - 59)}
              y={12}
              fontSize={11}
              fill={colors.text}
            >
              {hover.time.toFixed(3)}s
            </text>
          </>
        )}
        {/* transparent overlay on top guarantees hit-testing across the whole area, not just painted pixels */}
        <rect
          x={0}
          y={0}
          width={width}
          height={height}
          fill="transparent"
          style={{ pointerEvents: "none" }}
          onMouseLeave={() => {
            setHover(null);
          }}
        />
      </svg>

      {playheadPopup &&
        Math.abs(playheadPopup.x - (playheadX ?? playheadPopup.x)) < 0.1 && (
          <div
            className={styles.playhead}
            style={{
              position: "absolute",
              left: `${Math.min(Math.max((playheadX / width) * 100, 8), 84)}%`,
              transform: "translateX(-50%)",
              top: "8px",
              minWidth: "138px",
            }}
          >
            <div className={styles.playheadTop}>
              <span>{formatClock(playheadPopup.time)}</span>
              <span>S1</span>
            </div>
            
          </div>
        )}
    </div>
  );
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

/* ---------------- Spettrogramma (canvas heatmap) ---------------- */

function formatClock(time) {
  const totalMs = Math.max(0, Math.round((time ?? 0) * 1000));
  const minutes = Math.floor(totalMs / 60000);
  const seconds = Math.floor((totalMs % 60000) / 1000);
  const ms = totalMs % 1000;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}:${String(ms).padStart(3, "0")}`;
}

function findF0AtTime(pitch, time) {
  if (!pitch?.times?.length) return null;

  let closestIndex = 0;
  let closestDiff = Infinity;
  for (let i = 0; i < pitch.times.length; i++) {
    const diff = Math.abs(pitch.times[i] - time);
    if (diff < closestDiff) {
      closestDiff = diff;
      closestIndex = i;
    }
  }
  return pitch.f0[closestIndex] ?? null;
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

export function SpectrogramChart({
  spectrogram,
  duration,
  currentTime,
  windowStart = 0,
  windowDuration,
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const [size, setSize] = useState({ width: 1000, height: 220 });
  const { matrix, times, db_min, db_max } = spectrogram;
  const effectiveDuration =
    duration ?? (times.length ? times[times.length - 1] : 0);
  const winDuration = windowDuration ?? effectiveDuration;
  const winStart = windowStart ?? 0;

  // track the actual on-screen size so the canvas can be rendered at native resolution
  // instead of being stretched from a fixed 1000px buffer (which looks blurry/blocky on large screens)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) {
        setSize((prev) =>
          prev.width === width && prev.height === height
            ? prev
            : { width, height },
        );
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { width, height } = size;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const nFreq = matrix.length;
    const nTime = times.length;
    const range = db_max - db_min || 1;
    const step = nTime > 1 ? times[1] - times[0] : winDuration || 1;
    const cellH = height / nFreq;
    const snapDown = (value) => Math.floor(value * dpr) / dpr;
    const snapUp = (value) => Math.ceil(value * dpr) / dpr;

    for (let t = 0; t < nTime; t++) {
      const time = times[t];
      const leftTime =
        t === 0 ? time - step / 2 : (times[t - 1] + time) / 2;
      const rightTime =
        t === nTime - 1 ? time + step / 2 : (time + times[t + 1]) / 2;
      if (rightTime < winStart || leftTime > winStart + winDuration) continue;
      const left = snapDown(
        Math.max(0, ((leftTime - winStart) / winDuration) * width),
      );
      const right = snapUp(
        Math.min(width, ((rightTime - winStart) / winDuration) * width),
      );
      for (let f = 0; f < nFreq; f++) {
        const norm = (matrix[f][t] - db_min) / range; // 0..1
        ctx.fillStyle = dbToColor(norm);
        // riga 0 = frequenza più bassa -> disegna dal basso verso l'alto
        const top = snapDown(height - (f + 1) * cellH);
        const bottom = snapUp(height - f * cellH);
        ctx.fillRect(left, top, right - left, bottom - top);
      }
    }
  }, [spectrogram, winStart, winDuration, size]);

  const playheadPct = winDuration
    ? (((currentTime ?? winStart) - winStart) / winDuration) * 100
    : 0;

  return (
    <div
      ref={containerRef}
      style={{ position: "relative", width: "100%", height: "100%" }}
    >
      <canvas
        ref={canvasRef}
        style={{ width: "100%", height: "100%", display: "block" }}
      />
      {currentTime != null && (
        <div
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: `${playheadPct}%`,
            width: 1.5,
            background: colors.accent,
          }}
        />
      )}
    </div>
  );
}

// colormap semplice blu -> viola -> arancio -> giallo (stile "magma"-ish)
function dbToColor(t) {
  const stops = [
    [15, 17, 35],
    [70, 30, 110],
    [190, 60, 90],
    [250, 150, 60],
    [255, 240, 150],
  ];
  const scaled = Math.min(Math.max(t, 0), 1) * (stops.length - 1);
  const i = Math.floor(scaled);
  const frac = scaled - i;
  const a = stops[i];
  const b = stops[Math.min(i + 1, stops.length - 1)];
  const r = Math.round(a[0] + (b[0] - a[0]) * frac);
  const g = Math.round(a[1] + (b[1] - a[1]) * frac);
  const bl = Math.round(a[2] + (b[2] - a[2]) * frac);
  return `rgb(${r},${g},${bl})`;
}

/* ---------------- Pitch (SVG line chart) ---------------- */

export function PitchChart({
  pitch,
  duration,
  currentTime,
  windowStart = 0,
  windowDuration,
}) {
  const width = 1000;
  const height = 160;
  const { times, f0 } = pitch;

  if (!f0.length) {
    return (
      <p style={{ color: colors.textDim, fontSize: 13 }}>
        Nessun pitch rilevato.
      </p>
    );
  }

  const winDuration = windowDuration ?? duration;
  const winStart = windowStart ?? 0;

  // keep the vertical scale stable across the whole recording so the curve doesn't jump while scrolling
  const fMin = Math.min(...f0);
  const fMax = Math.max(...f0);
  const range = fMax - fMin || 1;

  const timeToX = (t) =>
    winDuration ? ((t - winStart) / winDuration) * width : 0;

  let lo = 0;
  while (lo < times.length && times[lo] < winStart) lo++;
  let hi = times.length - 1;
  while (hi >= 0 && times[hi] > winStart + winDuration) hi--;
  lo = Math.max(0, lo - 1);
  hi = Math.min(times.length - 1, hi + 1);

  const points = [];
  for (let i = lo; i <= hi; i++) {
    const x = timeToX(times[i]);
    const y = height - ((f0[i] - fMin) / range) * height;
    points.push(`${x},${y}`);
  }

  const playheadX = winDuration ? timeToX(currentTime ?? winStart) : null;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      style={{ width: "100%", height: "100%", display: "block" }}
    >
      <polyline
        points={points.join(" ")}
        fill="none"
        stroke={colors.pitch}
        strokeWidth={1.5}
      />
      {playheadX !== null && (
        <line
          x1={playheadX}
          y1={0}
          x2={playheadX}
          y2={height}
          stroke={colors.accent}
          strokeWidth={1.5}
        />
      )}
    </svg>
  );
}
