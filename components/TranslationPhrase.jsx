function TranslationPhrase({
  words,
  currentTime,
  onSeek,
  color,
  windowStart = 0,
  windowDuration,
}) {
  const timedWords = words.filter(
    (word) =>
      Number.isFinite(word.start) &&
      Number.isFinite(word.end) &&
      word.end > word.start &&
      typeof word.word === "string",
  );
  const activeIndex = timedWords.findIndex(
    (word) => currentTime >= word.start && currentTime < word.end,
  );
  const windowEnd = windowStart + (windowDuration || 0);

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        overflow: "hidden",
      }}
    >
      {windowDuration > 0 &&
        timedWords.map((word, index) => {
          if (word.end < windowStart || word.start > windowEnd) {
            return null;
          }

          const left = ((word.start - windowStart) / windowDuration) * 100;
          const isActive = index === activeIndex;

          return (
            <span
              key={`${word.start}-${word.end}-${index}`}
              onClick={() => onSeek?.(word.start)}
              style={{
                position: "absolute",
                left: `${left}%`,
                top: 0,
                whiteSpace: "nowrap",
                color,
                fontSize: 13,
                lineHeight: "2rem",
                cursor: onSeek ? "pointer" : "default",
                fontWeight: isActive ? 700 : 400,
                textDecoration: isActive ? "underline" : "none",
                opacity: activeIndex >= 0 && index < activeIndex ? 0.6 : 1,
              }}
            >
              {word.word}
            </span>
          );
        })}
    </div>
  );
}

export default TranslationPhrase;