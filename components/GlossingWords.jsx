import { useLayoutEffect, useMemo, useRef, useState } from "react";

const LINE_HEIGHT = 32;
const LABEL_GAP = 3;

function splitGloss(gloss) {
  const parts = gloss.split(".");
  let tagStart = parts.length;

  while (tagStart > 0 && /^[A-Z0-9]+$/.test(parts[tagStart - 1])) {
    tagStart -= 1;
  }

  return {
    root: parts.slice(0, tagStart).join("."),
    tags: parts.slice(tagStart).join("."),
  };
}

function GlossingWords({
  words,
  currentTime,
  onSeek,
  color,
  windowStart = 0,
  windowDuration,
}) {
  const containerRef = useRef(null);
  const wordRefs = useRef(new Map());
  const [layout, setLayout] = useState({
    lanes: [],
    tops: [],
    height: LINE_HEIGHT,
  });
  const [fixedLaneCount, setFixedLaneCount] = useState(1);
  const timedWords = useMemo(
    () =>
      words.filter(
        (word) =>
          Number.isFinite(word.start) &&
          Number.isFinite(word.end) &&
          word.end > word.start &&
          typeof word.gloss === "string",
      ),
    [words],
  );
  const activeIndex = timedWords.findIndex(
    (word) => currentTime >= word.start && currentTime < word.end,
  );
  const windowEnd = windowStart + (windowDuration || 0);
  const fixedHeight = fixedLaneCount * LINE_HEIGHT;

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const updateFixedLaneCount = () => {
      const containerWidth = container.clientWidth;
      if (containerWidth <= 0 || windowDuration <= 0) return;

      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");
      if (!context) return;
      const { fontFamily } = getComputedStyle(container);
      context.font = `400 13px ${fontFamily}`;

      const candidateStarts = new Set([0]);
      timedWords.forEach((word) => {
        candidateStarts.add(Math.max(0, word.start));
        candidateStarts.add(Math.max(0, word.end));
        candidateStarts.add(Math.max(0, word.start - windowDuration));
        candidateStarts.add(Math.max(0, word.end - windowDuration));
      });

      let maxLanes = 1;
      for (const start of candidateStarts) {
        const laneEnds = [];
        const visibleWords = timedWords
          .filter(
            (word) =>
              word.end >= start && word.start <= start + windowDuration,
          )
          .map((word) => {
            const left = Math.max(
              0,
              ((word.start - start) / windowDuration) * containerWidth,
            );
            const { root, tags } = splitGloss(word.gloss);
            const naturalWidth = root
              ? Math.max(
                  context.measureText(root).width,
                  context.measureText(tags).width,
                )
              : context.measureText(word.gloss).width;
            return {
              left,
              width: Math.min(naturalWidth, containerWidth - left),
            };
          })
          .sort((a, b) => a.left - b.left);

        visibleWords.forEach(({ left, width }) => {
          let lane = laneEnds.findIndex(
            (right) => left >= right + LABEL_GAP,
          );
          if (lane < 0) lane = laneEnds.length;
          laneEnds[lane] = left + width;
        });
        maxLanes = Math.max(maxLanes, laneEnds.length);
      }

      setFixedLaneCount((previous) =>
        previous === maxLanes ? previous : maxLanes,
      );
    };

    const updateLayout = () => {
      const positionedWords = [...wordRefs.current.entries()]
        .map(([index, element]) => ({
          index,
          left: element.offsetLeft,
          width: element.getBoundingClientRect().width,
          height: element.getBoundingClientRect().height,
        }))
        .sort((a, b) => a.left - b.left || a.index - b.index);
      const laneEnds = [];
      const laneHeights = [];
      const lanes = [];

      positionedWords.forEach(({ index, left, width, height }) => {
        let lane = laneEnds.findIndex(
          (right) => left >= right + LABEL_GAP,
        );
        if (lane < 0) lane = laneEnds.length;

        laneEnds[lane] = left + width;
        laneHeights[lane] = Math.max(
          laneHeights[lane] || LINE_HEIGHT,
          height,
        );
        lanes[index] = lane;
      });

      const tops = [];
      let totalHeight = 0;
      laneHeights.forEach((laneHeight, index) => {
        tops[index] = totalHeight;
        totalHeight += laneHeight + LABEL_GAP;
      });
      totalHeight = Math.max(LINE_HEIGHT, totalHeight - LABEL_GAP);

      setLayout((previous) => {
        if (
          previous.height === totalHeight &&
          previous.lanes.length === lanes.length &&
          previous.lanes.every((lane, index) => lane === lanes[index]) &&
          previous.tops.length === tops.length &&
          previous.tops.every((top, index) => top === tops[index])
        ) {
          return previous;
        }
        return { lanes, tops, height: totalHeight };
      });
    };

    updateFixedLaneCount();
    updateLayout();
    const observer = new ResizeObserver(() => {
      updateFixedLaneCount();
      updateLayout();
    });
    observer.observe(container);
    wordRefs.current.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [timedWords, windowStart, windowDuration, activeIndex]);

  return (
    <div
      style={{
        width: "100%",
        height: fixedHeight,
      }}
    >
      <div
        ref={containerRef}
        style={{
          position: "relative",
          width: "100%",
          height: fixedHeight,
        }}
      >
        {windowDuration > 0 &&
          timedWords.map((word, index) => {
            if (word.end < windowStart || word.start > windowEnd) {
              return null;
            }

            const left = Math.max(
              0,
              ((word.start - windowStart) / windowDuration) * 100,
            );
            const isActive = index === activeIndex;
            const { root, tags } = splitGloss(word.gloss);

            return (
              <span
                key={`${word.start}-${word.end}-${index}`}
                ref={(element) => {
                  if (element) wordRefs.current.set(index, element);
                  else wordRefs.current.delete(index);
                }}
                onClick={() => onSeek?.(word.start)}
                style={{
                  position: "absolute",
                  left: `${left}%`,
                  top: layout.tops[layout.lanes[index]] || 0,
                  display: "inline-block",
                  whiteSpace: "nowrap",
                  color,
                  fontSize: 13,
                  lineHeight: "1rem",
                  cursor: onSeek ? "pointer" : "default",
                  fontWeight: isActive ? 700 : 400,
                  textDecoration: isActive ? "underline" : "none",
                  opacity: activeIndex >= 0 && index < activeIndex ? 0.6 : 1,
                }}
              >
                {root ? (
                  <>
                    <span>{root}</span>
                    {tags && (
                      <>
                        <br />
                        <span>{tags}</span>
                      </>
                    )}
                  </>
                ) : (
                  word.gloss
                )}
              </span>
            );
          })}
      </div>
    </div>
  );
}

export default GlossingWords;
