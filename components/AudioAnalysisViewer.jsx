import { useEffect, useRef } from "react";



const colors = {
  bg: "#0f1117",
  panel: "#171a23",
  border: "#262b3a",
  text: "#e6e8ef",
  textDim: "#8b90a3",
  waveform: "#5eb1ff",
  pitch: "#ff9d5e",
  accent: "#7c9eff",
};

export default function AudioAnalysisViewer({ analysisData }) {
  if (!analysisData) {
    return (
      <div style={{ background: colors.bg, minHeight: "100vh", color: colors.textDim, fontFamily: "system-ui, sans-serif", padding: 24 }}>
        Nessun dato di analisi disponibile.
      </div>
    );
  }

  return (
    <div style={{ background: colors.bg, minHeight: "100vh", color: colors.text, fontFamily: "system-ui, sans-serif" }}>
      <div style={{ display: "flex", height: "100vh" }}>
        <div style={{ flex: 1, padding: 24, overflowY: "auto" }}>
          <h1 style={{ fontSize: 18, fontWeight: 600, marginBottom: 4 }}>{analysisData.filename}</h1>
          <p style={{ color: colors.textDim, fontSize: 13, marginBottom: 24 }}>
            {analysisData.waveform.duration.toFixed(2)}s · {analysisData.sr} Hz
          </p>

          <Panel title="Waveform">
            <WaveformChart waveform={analysisData.waveform} />
          </Panel>

          <Panel title="Spettrogramma">
            <SpectrogramChart spectrogram={analysisData.spectrogram} />
          </Panel>

          <Panel title="Pitch (F0)">
            <PitchChart pitch={analysisData.pitch} duration={analysisData.waveform.duration} />
          </Panel>
        </div>
      </div>
    </div>
  );
}

function Panel({ title, children }) {
  return (
    <div style={{ background: colors.panel, border: `1px solid ${colors.border}`, borderRadius: 10, padding: 16, marginBottom: 20 }}>
      <p style={{ fontSize: 13, color: colors.textDim, marginBottom: 10 }}>{title}</p>
      {children}
    </div>
  );
}

/* ---------------- Waveform (canvas, min/max fill) ---------------- */

export function WaveformChart({ waveform }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const { width, height } = canvas;
    ctx.clearRect(0, 0, width, height);

    const { min, max } = waveform;
    const n = min.length;
    const mid = height / 2;

    ctx.fillStyle = colors.waveform;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const x = (i / n) * width;
      const yMax = mid - max[i] * mid;
      ctx.lineTo(x, yMax);
    }
    for (let i = n - 1; i >= 0; i--) {
      const x = (i / n) * width;
      const yMin = mid - min[i] * mid;
      ctx.lineTo(x, yMin);
    }
    ctx.closePath();
    ctx.fill();
  }, [waveform]);

  return <canvas ref={canvasRef} width={1000} height={140} style={{ width: "100%", height: "100%", display: "block" }} />;
}

/* ---------------- Spettrogramma (canvas heatmap) ---------------- */

export function SpectrogramChart({ spectrogram }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const { matrix, db_min, db_max } = spectrogram;
    const nFreq = matrix.length;
    const nTime = matrix[0].length;
    const { width, height } = canvas;

    const cellW = width / nTime;
    const cellH = height / nFreq;
    const range = db_max - db_min || 1;

    for (let f = 0; f < nFreq; f++) {
      for (let t = 0; t < nTime; t++) {
        const norm = (matrix[f][t] - db_min) / range; // 0..1
        ctx.fillStyle = dbToColor(norm);
        // riga 0 = frequenza più bassa -> disegna dal basso verso l'alto
        ctx.fillRect(t * cellW, height - (f + 1) * cellH, cellW + 1, cellH + 1);
      }
    }
  }, [spectrogram]);

  return <canvas ref={canvasRef} width={1000} height={220} style={{ width: "100%", height: "100%", display: "block" }} />;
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

export function PitchChart({ pitch, duration }) {
  const width = 1000;
  const height = 160;
  const { times, f0 } = pitch;

  if (!f0.length) {
    return <p style={{ color: colors.textDim, fontSize: 13 }}>Nessun pitch rilevato.</p>;
  }

  const fMin = Math.min(...f0);
  const fMax = Math.max(...f0);
  const range = fMax - fMin || 1;

  const points = times.map((t, i) => {
    const x = (t / duration) * width;
    const y = height - ((f0[i] - fMin) / range) * height;
    return `${x},${y}`;
  });

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: "100%", height:"100%", display: "block" }}>
      <polyline points={points.join(" ")} fill="none" stroke={colors.pitch} strokeWidth={1.5} />
    </svg>
  );
}