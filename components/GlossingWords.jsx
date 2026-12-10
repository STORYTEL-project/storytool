import { useMemo } from "react";

const LABEL_GAP = 3;
const TRACK_HEIGHT = 48;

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
  const visibleWords =
    windowDuration > 0
      ? timedWords
          .map((word, index) => ({ word, index }))
          .filter(
            ({ word }) =>
              word.end >= windowStart && word.start <= windowEnd,
          )
          .map(({ word, index }) => ({
            word,
            index,
            left: Math.max(
              0,
              ((word.start - windowStart) / windowDuration) * 100,
            ),
          }))
      : [];

  return (
    <div
      style={{
        width: "100%",
        height: TRACK_HEIGHT,
      }}
    >
      <div
        style={{
          position: "relative",
          width: "100%",
          height: TRACK_HEIGHT,
        }}
      >
        {visibleWords.map(({ word, index, left }, visibleIndex) => {
          const nextLeft = visibleWords[visibleIndex + 1]?.left;
          const availableWidth =
            nextLeft === undefined
              ? `max(1px, calc(100% - ${left}% - ${LABEL_GAP}px))`
              : `max(1px, calc(${nextLeft - left}% - ${LABEL_GAP}px))`;
          const isActive = index === activeIndex;
          const { root, tags } = splitGloss(word.gloss);

          return (
            <span
              key={`${word.start}-${word.end}-${index}`}
              onClick={() => onSeek?.(word.start)}
              style={{
                position: "absolute",
                left: `${left}%`,
                top: 0,
                display: "inline-block",
                width: availableWidth,
                boxSizing: "border-box",
                minWidth: 0,
                whiteSpace: "normal",
                overflowWrap: "anywhere",
                wordBreak: "break-word",
                overflow: "hidden",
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
                    <span>
                      <br />
                      {tags.split(".").length > 2 ? (
                        <>
                          {tags.split(".")[0]}.
                          <wbr />
                          {tags.split(".").slice(1).join(".")}
                        </>
                      ) : (
                        tags
                      )}
                    </span>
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
