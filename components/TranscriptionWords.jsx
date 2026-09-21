import { useRef, useEffect, useMemo } from "react";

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

function TranscriptionWords({ words, currentTime, onSeek, color }) {
  const wordRefs = useRef([]);

  // Filter out words WhisperX couldn't align (no start/end)
  const timedWords = useMemo(
    () => words.filter((w) => w.start != null && w.end != null),
    [words],
  );

  const activeIndex = useMemo(
    () => findActiveWordIndex(timedWords, currentTime),
    [timedWords, currentTime],
  );

  useEffect(() => {
    if (activeIndex >= 0 && wordRefs.current[activeIndex]) {
      wordRefs.current[activeIndex].scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center",
      });
    }
  }, [activeIndex]);

  return (
    <span style={{ color }}>
      {timedWords.map((w, i) => (
        <span
          key={i}
          ref={(el) => (wordRefs.current[i] = el)}
          onClick={() => onSeek?.(w.start)}
          style={{
            cursor: onSeek ? "pointer" : "default",
            fontWeight: i === activeIndex ? 700 : 400,
            textDecoration: i === activeIndex ? "underline" : "none",
            opacity: i < activeIndex ? 0.6 : 1,
          }}
        >
          {w.word}{" "}
        </span>
      ))}
    </span>
  );
}

export default TranscriptionWords;