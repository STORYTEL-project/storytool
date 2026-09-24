import { useRef, useMemo, useState, useLayoutEffect } from "react";

// Binary search — words must be sorted by `start`. Skips entries with no timing.
function findActiveWordIndex(words, timeSec) {
  let lo = 0, hi = words.length - 1, result = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const w = words[mid];
    if (w.start == null || w.end == null) {
      // Shouldn't happen since we filter these out before passing in, but just in case
      lo = mid + 1;
      continue;
    }
    if (timeSec < w.start) {
      hi = mid - 1;
    } else if (timeSec >= w.end) {
      lo = mid + 1;
    } else {
      result = mid;
      break;
    }
  }
  return result;
}

const BASE_FONT_PX = 13;

function TranscriptionWords({ words, currentTime, onSeek, color, windowStart = 0, windowDuration }) {
  const containerRef = useRef(null);
  const [containerWidth, setContainerWidth] = useState(0);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => setContainerWidth(entries[0].contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Filter out words WhisperX couldn't align (no start/end)
  const timedWords = useMemo(
    () => words.filter((w) => w.start != null && w.end != null),
    [words],
  );

  const activeIndex = useMemo(
    () => findActiveWordIndex(timedWords, currentTime),
    [timedWords, currentTime],
  );

  const winStart = windowStart ?? 0;
  const winEnd = winStart + (windowDuration || 0);

  // Position every word by its real timestamp (same mapping the timeline/oscillogram use).
  // Dense speech may visually overlap rather than shrinking text or hiding words.
  const positioned = [];
  if (windowDuration && containerWidth > 0) {
    for (let i = 0; i < timedWords.length; i++) {
      const w = timedWords[i];
      if (w.end < winStart || w.start > winEnd) continue;
      const leftPx = ((w.start - winStart) / windowDuration) * containerWidth;
      positioned.push({ w, i, leftPx });
    }
  }

  return (
    <div ref={containerRef} style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden" }}>
      {positioned.map(({ w, i, leftPx }) => {
        const isActive = i === activeIndex;
        return (
          <span
            key={i}
            onClick={() => onSeek?.(w.start)}
            style={{
              position: "absolute",
              left: leftPx,
              top: 0,
              whiteSpace: "nowrap",
              color,
              fontSize: BASE_FONT_PX,
              lineHeight: "2rem",
              cursor: onSeek ? "pointer" : "default",
              fontWeight: isActive ? 700 : 400,
              textDecoration: isActive ? "underline" : "none",
              opacity: i < activeIndex ? 0.6 : 1,
            }}
          >
            {w.word}
          </span>
        );
      })}
    </div>
  );
}

export default TranscriptionWords;