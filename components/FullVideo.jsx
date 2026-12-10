import Navbar from "./Navbar.jsx";
import TranscriptionWords from "./TranscriptionWords.jsx";
import TranslationPhrase from "./TranslationPhrase.jsx";
import { LacVideo } from "./LacCollection";
import { useParams, Link, Navigate } from "react-router-dom";
import { Fragment, useState } from "react";
import { useEffect } from "react";
import {
  getEventById,
  getEventGroup,
  getEventPath,
  getMetadataValue,
  getVideoPath,
} from "../src/eventsData.js";
import { useVideoPlayer } from "../src/useVideoPlayer.js";
import styles from "./FullVideo.module.css";
import {
  AnnotationPlayhead,
  WaveformChart,
  SpectrogramChart,
  PitchChart,
} from "./AudioAnalysisViewer.jsx";
import GlossingWords from "./GlossingWords.jsx";
import { buildElan, saveFile } from "./downloads.js";

const transcriptionFiles = import.meta.glob("../src/transcription/*.json", {
  eager: true,
  import: "default",
});
const translationFiles = import.meta.glob("../src/translation/*.json", {
  eager: true,
  import: "default",
});

const glossingFiles = import.meta.glob("../src/glossing/*.json", {
  eager: true,
  import: "default",
});

const audioAnalysisFiles = import.meta.glob(
  ["../src/praat/*.json", "!../src/praat/index.json"],
  { eager: true, query: "?url", import: "default" },
);
const praatCsvFiles = import.meta.glob("../src/praat/*.csv", {
  eager: true,
  query: "?raw",
  import: "default",
});
const bookmarkColors = [
  "#DC2626",
  "#EA580C",
  "#CA8A04",
  "#16A34A",
  "#2563EB",
  "#9333EA",
];
function FullVideo() {
  const { eventId, videoId } = useParams();
  const event = getEventGroup(eventId);
  if (!event) return <Navigate to="/events" replace />;
  const video = event.videos.find((item) => item.id === videoId);
  if (!video) {
    const legacyVideo = event.videos.find(
      (item) => item.metadataId && `${eventId}_video` === videoId,
    );
    const path = legacyVideo ? getVideoPath(eventId, legacyVideo.id) : getEventPath(eventId);
    return <Navigate to={path} replace />;
  }

  return <VideoPlayer key={video.id} event={event} video={video} />;
}

function VideoPlayer({ event, video }) {
  const playbackSpeeds = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
  const [isMetadataVisible, setIsMetadataVisible] = useState(false);
  const [isBookmarksVisible, setIsBookmarksVisible] = useState(false);
  const [isAddBookmarkVisible, setIsAddBookmarkVisible] = useState(false);
  const [bookmarkTime, setBookmarkTime] = useState("");
  const [bookmarkLabel, setBookmarkLabel] = useState("");
  const [bookmarkColor, setBookmarkColor] = useState("");
  const [bookmarks, setBookmarks] = useState([]);
  const [isDownloadVisible, setIsDownloadVisible] = useState(false);
  const [isFiltersVisible, setIsFiltersVisible] = useState(false);
  // Only one left-side popup may be open at a time.
  const togglePanel = (panel) => {
    const open = {
      filters: isFiltersVisible,
      metadata: isMetadataVisible,
      bookmarks: isBookmarksVisible,
      download: isDownloadVisible,
    }[panel];
    setIsFiltersVisible(panel === "filters" && !open);
    setIsMetadataVisible(panel === "metadata" && !open);
    setIsBookmarksVisible(panel === "bookmarks" && !open);
    setIsDownloadVisible(panel === "download" && !open);
    if (panel !== "bookmarks") setIsAddBookmarkVisible(false);
  };
  const [hiddenSpeakers, setHiddenSpeakers] = useState([]);
  const [showAcousticAnnotations, setShowAcousticAnnotations] = useState(true);
  const [showTranscription, setShowTranscription] = useState(true);
  const [showTranslation, setShowTranslation] = useState(true);
  const [showGlossing, setShowGlossing] = useState(true);
  const [loadedAnalysis, setLoadedAnalysis] = useState(null);
  const [transcription, setTranscription] = useState(null);
  const [translation, setTranslation] = useState(null);
  const [glossing, setGlossing] = useState(null);
  const [activeInfoPopup, setActiveInfoPopup] = useState(null);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isSpeedMenuOpen, setIsSpeedMenuOpen] = useState(false);
  const [customPlaybackRate, setCustomPlaybackRate] = useState("");
  const [speedError, setSpeedError] = useState("");
  const videoId = video.id;
  const videoTitle = video.filename ? event.displayName : video.metadataId ?? videoId;
  const baseVideoId = (video.metadataId ?? videoId).replace(/(?:_Video|-Video)$/i, "");
  const audioAnalysisUrl =
    audioAnalysisFiles[`../src/praat/${videoId}.json`] ??
    audioAnalysisFiles[`../src/praat/${baseVideoId}.json`] ??
    audioAnalysisFiles[`../src/praat/${baseVideoId}_Video.json`] ??
    audioAnalysisFiles[`../src/praat/${baseVideoId}-Video.json`] ??
    (video.analysisFile && audioAnalysisFiles[`../src/praat/${video.analysisFile}`]);
  const audioAnalysis = loadedAnalysis?.url === audioAnalysisUrl
    ? loadedAnalysis?.data
    : null;
  const metadata = video.metadataId ? getEventById(video.metadataId)?.data : null;
  const seekTo = (startSec) => {
    if (videoRef.current) {
      videoRef.current.currentTime = startSec;
    }
  };

  useEffect(() => {
    const transcriptionFile = Object.entries(transcriptionFiles).find(
      ([path]) => path.includes(`${baseVideoId}.json`),
    );

    const translationFile = Object.entries(translationFiles).find(([path]) =>
      path.includes(`${baseVideoId}.json`),
    );
    const glossingFile = Object.entries(glossingFiles).find(([path]) =>
      path.includes(`${baseVideoId}.json`),
    );

    setTranscription(transcriptionFile?.[1] ?? null);
    setTranslation(translationFile?.[1] ?? null);
    setGlossing(glossingFile?.[1] ?? null);
  }, [baseVideoId]);

  useEffect(() => {
    if (!audioAnalysisUrl) return undefined;

    const controller = new AbortController();
    fetch(audioAnalysisUrl, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then((data) => {
        if (!controller.signal.aborted) setLoadedAnalysis({ url: audioAnalysisUrl, data });
      })
      .catch((error) => {
        if (!controller.signal.aborted) console.warn("Audio analysis unavailable", error);
      });

    return () => controller.abort();
  }, [audioAnalysisUrl]);

  const downloadTranscription = () => {
    if (!transcription) return;
    saveFile(
      JSON.stringify(transcription, null, 2),
      `${baseVideoId}_transcription.json`,
      "application/json",
    );
  };

  const praatCsv = Object.entries(praatCsvFiles).find(([path]) =>
    path.includes(`${baseVideoId}.csv`),
  )?.[1];

  const downloadPraat = () => {
    if (!praatCsv) return;
    saveFile(praatCsv, `${baseVideoId}_praat.csv`, "text/csv");
  };

  const downloadElan = () => {
    const toItems = (words) =>
      words
        .filter((w) => Number.isFinite(w.start) && Number.isFinite(w.end))
        .map((w) => ({ start: w.start, end: w.end, text: w.word }));

    const transcriptionWords =
      transcription?.word_segments ??
      transcription?.segments?.flatMap((s) => s.words ?? []) ??
      [];
    const glossItems = (glossing?.segments?.flatMap((s) => s.words ?? []) ?? [])
      .filter((w) => Number.isFinite(w.start) && Number.isFinite(w.end))
      .map((w) => ({ start: w.start, end: w.end, text: w.gloss ?? "" }));
    saveFile(
      buildElan({
        name: String(videoId),
        tiers: [
          { id: "Transcription", items: toItems(transcriptionWords) },
          {
            id: "Translation",
            items: toItems(
              translation?.segments?.flatMap((s) => s.words ?? []) ?? [],
            ),
          },
          { id: "Glossing", items: glossItems },
        ],
      }),
      `${baseVideoId}.eaf`,
      "application/xml",
    );
  };
  const {
    videoRef,
    isPlaying,
    isPlayingBackwards,
    currentTime,
    duration,
    volumeMute,
    isMuted,
    volume,
    setVolume,
    togglePlayback,
    skipBackward,
    skipForward,
    skipBackwardFrame,
    skipFrameForward,
    handleLoadedMetadata,
    handleDurationChange,
    handleTimeUpdate,
    handlePlay,
    handlePause,
    togglePlaybackwards,
  } = useVideoPlayer();
  const saveBookmark = () => {
    const bookmark = {
      time: bookmarkTime,
      label: bookmarkLabel,
      color: bookmarkColor,
    };
    setBookmarks((current) => [...current, bookmark]);
    setBookmarkLabel("");
    setBookmarkColor("");
    setIsAddBookmarkVisible(false);
  };
  const addBookmark = () => {
    const now = videoRef.current?.currentTime ?? currentTime;
    setBookmarkTime(formatTime(now));
    setIsAddBookmarkVisible(true);
  };
  const participantCount = Math.max(
    0,
    Number.parseInt(
      getMetadataValue(metadata, "http://schema.org/partySize"),
      10,
    ) || 0,
  );

  const selectPlaybackRate = (rate) => {
    videoRef.current.playbackRate = rate;
    setPlaybackRate(rate);
    setIsSpeedMenuOpen(false);
    setSpeedError("");
  };

  const applyCustomPlaybackRate = () => {
    const rate = Number(customPlaybackRate);
    if (!Number.isFinite(rate) || rate < 0.1 || rate > 4) {
      setSpeedError("Enter a speed between 0.1x and 4x.");
      return;
    }
    selectPlaybackRate(rate);
  };

  const visibleSpeakerIndexes = Array.from(
    { length: participantCount },
    (_, index) => index,
  ).filter((index) => !hiddenSpeakers.includes(index));
  const lastVisibleSpeaker =
    visibleSpeakerIndexes[visibleSpeakerIndexes.length - 1];
  const toggleSpeaker = (index) =>
    setHiddenSpeakers((current) =>
      current.includes(index)
        ? current.filter((item) => item !== index)
        : [...current, index],
    );

  const speakerColors = ["rgba(139, 92, 246, 1)", "#DB2777", "#CA8A04"];
  const formatTime = (time) => {
    const totalMs = Math.max(0, Math.round(time * 1000));
    const minutes = Math.floor(totalMs / 60000);
    const seconds = Math.floor((totalMs % 60000) / 1000);
    const milliseconds = totalMs % 1000;

    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}:${String(milliseconds).padStart(3, "0")}`;
  };

  const parseTime = (text) => {
    const match = /^(\d+):(\d{1,2}):(\d{1,3})$/.exec(String(text).trim());
    if (!match) return null;
    return Number(match[1]) * 60 + Number(match[2]) + Number(match[3]) / 1000;
  };

  const timelineDuration = duration || audioAnalysis?.waveform?.duration || 0;
  const timelineWindowDuration = Math.min(5, timelineDuration);
  const timelineStart =
    timelineDuration > timelineWindowDuration
      ? Math.min(
          Math.max(currentTime - timelineWindowDuration / 2, 0),
          timelineDuration - timelineWindowDuration,
        )
      : 0;
  const timelineEnd = timelineStart + timelineWindowDuration;
  const timelineSeconds = timelineWindowDuration
    ? Array.from(
        {
          length: Math.floor(timelineEnd) - Math.ceil(timelineStart) + 1,
        },
        (_, index) => Math.ceil(timelineStart) + index,
      )
    : [];
  const timelineMarkers = timelineSeconds;
  const timelineMillisStep = 0.1;
  const timelineMillis = timelineWindowDuration
    ? (() => {
        const start =
          Math.ceil(timelineStart / timelineMillisStep) * timelineMillisStep;
        const ticks = [];
        for (let t = start; t <= timelineEnd + 1e-6; t += timelineMillisStep) {
          const rounded = Math.round(t * 1000) / 1000;
          if (Math.abs(rounded - Math.round(rounded)) > 1e-6) {
            ticks.push(rounded);
          }
        }
        return ticks;
      })()
    : [];

  const metadataFields = [
    ["Keywords", getMetadataValue(metadata, "http://schema.org/keywords")],
    ["Place", getMetadataValue(metadata, "http://schema.org/EventVenue")],
    ["Date", getMetadataValue(metadata, "http://schema.org/startDate")],
    [
      "Language",
      getMetadataValue(metadata, "http://purl.org/dc/terms/language"),
    ],
    [
      "Number of Participants",
      getMetadataValue(metadata, "http://schema.org/partySize"),
    ],
  ];

  const translationWords =
    translation?.segments?.flatMap((segment) => segment.words ?? []) ?? [];

  const glossingWords =
    glossing?.segments?.flatMap((segment) => segment.words ?? []) ?? [];

  return (
    <>
      <div className={styles.stickyHeader}>
        <Navbar></Navbar>
        <div className={styles.main}>
          <div className={styles.backTo}>
            <Link to="/">Home</Link>
            <span className={styles.separator}>›</span>
            <Link to="/events">Events</Link>
            <span className={styles.separator}>›</span>
            <span className={styles.current}>{videoTitle}</span>
          </div>

          <div className={styles.upperPart}>
            <div className={styles.buttonArea}>
              <button>Search</button>
              <button type="button" onClick={() => togglePanel("filters")}>
                Filters
              </button>
              {isFiltersVisible && (
                <div className={`${styles.Leftpopup} ${styles.filtersPopup}`}>
                  <h3>Filters</h3>
                  <p>Speaker:</p>
                  {Array.from({ length: participantCount }, (_, index) => (
                    <div
                      key={`participant-${index}`}
                      className={`${styles.speakersPopup} ${index === participantCount - 1 ? styles.speakersLast : ""}`}
                    >
                      <button
                        type="button"
                        className={styles.speakerLabel}
                        aria-pressed={!hiddenSpeakers.includes(index)}
                        onClick={() => toggleSpeaker(index)}
                        style={{
                          backgroundColor:
                            speakerColors[index % speakerColors.length],
                          color: "white",
                          border: "none",
                          cursor: "pointer",
                          fontWeight: "bold",
                          fontSize: "0.7rem",
                          height: "fit-content",
                          opacity: hiddenSpeakers.includes(index) ? 0.3 : 1,
                        }}
                      >
                        S{index + 1}
                      </button>
                    </div>
                  ))}
                  <p>Analysis:</p>
                  <label>
                    <input
                      type="checkbox"
                      checked={showAcousticAnnotations}
                      onChange={(event) =>
                        setShowAcousticAnnotations(event.target.checked)
                      }
                    />{" "}
                    Acoustic
                  </label>
                  <br />
                  <label>
                    <input
                      type="checkbox"
                      checked={showTranscription}
                      onChange={(event) =>
                        setShowTranscription(event.target.checked)
                      }
                    />{" "}
                    Transcription
                  </label>
                  <br />
                  <label>
                    <input
                      type="checkbox"
                      checked={showTranslation}
                      onChange={(event) =>
                        setShowTranslation(event.target.checked)
                      }
                    />{" "}
                    Translation
                  </label>
                  <br />
                  <label>
                    <input
                      type="checkbox"
                      checked={showGlossing}
                      onChange={(event) =>
                        setShowGlossing(event.target.checked)
                      }
                    />{" "}
                    Glossing
                  </label>
                  <br />
                </div>
              )}
              <button type="button" onClick={() => togglePanel("metadata")}>
                Metadata
              </button>
              {isMetadataVisible && (
                <div className={`${styles.Leftpopup} ${styles.metadataPopup}`}>
                  <h3> Metadata</h3>
                  {metadataFields.map(([label, value]) => (
                    <p key={label}>
                      <strong>{label}:</strong>{" "}
                      {value || `no ${label.toLowerCase()}`}
                    </p>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setIsAddBookmarkVisible(false);
                  togglePanel("bookmarks");
                }}
              >
                Bookmarks
              </button>
              {isBookmarksVisible && (
                <div className={`${styles.Leftpopup} ${styles.BookmarksPopup}`}>
                  <h3>{isAddBookmarkVisible ? "Add Bookmark" : "Bookmarks"}</h3>
                  {!isAddBookmarkVisible &&
                    bookmarks.map((bookmark, index) => (
                      <div
                        key={index}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          marginBottom: 6,
                        }}
                      >
                        <span
                          style={{
                            display: "inline-block",
                            flex: "0 0 12px",
                            width: 12,
                            height: 12,
                            borderRadius: "50%",
                            background: bookmark.color || "#ccc",
                          }}
                        />
                        <span>{bookmark.time}</span>
                        <span>{bookmark.label}</span>
                      </div>
                    ))}
                  {!isAddBookmarkVisible && (
                    <button type="button" onClick={addBookmark}>
                      Add Bookmark
                    </button>
                  )}
                  {isAddBookmarkVisible && (
                    <div>
                      <input
                        type="text"
                        placeholder="time"
                        value={bookmarkTime}
                        onChange={(e) => setBookmarkTime(e.target.value)}
                      />
                      <input
                        type="text"
                        placeholder="label"
                        value={bookmarkLabel}
                        onChange={(e) => setBookmarkLabel(e.target.value)}
                      />
                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          gap: 6,
                          margin: "8px 0",
                        }}
                      >
                        {bookmarkColors.map((color) => (
                          <button
                            key={color}
                            type="button"
                            aria-label={color}
                            onClick={() => setBookmarkColor(color)}
                            style={{
                              width: 20,
                              height: 20,
                              minWidth: 20,
                              flex: "0 0 20px",
                              aspectRatio: "1 / 1",
                              borderRadius: "50%",
                              background: color,
                              border:
                                bookmarkColor === color
                                  ? "3px solid black"
                                  : "1px solid #ccc",
                              cursor: "pointer",
                              padding: 0,
                            }}
                          />
                        ))}
                      </div>
                      <button type="button" onClick={saveBookmark}>
                        Save
                      </button>
                    </div>
                  )}
                </div>
              )}

              <button type="button" onClick={() => togglePanel("download")}>
                Download
              </button>
              {isDownloadVisible && (
                <div className={`${styles.Leftpopup} ${styles.DownloadPopup}`}>
                  <h3>Download</h3>
                  <div className={styles.downloadButtons}>
                    <button
                      type="button"
                      onClick={downloadElan}
                      disabled={!transcription}
                    >
                      <svg
                        width="15"
                        height="15"
                        viewBox="0 0 15 15"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                      >
                        <path
                          d="M0.75 9.75V12.75C0.75 13.1478 0.908035 13.5294 1.18934 13.8107C1.47064 14.092 1.85217 14.25 2.25 14.25H12.75C13.1478 14.25 13.5294 14.092 13.8107 13.8107C14.092 13.5294 14.25 13.1478 14.25 12.75V9.75M3.75 6L7.5 9.75L11.25 6M7.5 9.75V0.75"
                          stroke="white"
                          stroke-width="1.5"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                        />
                      </svg>
                      <p>ELAN file (.eaf)</p>
                    </button>
                    <button
                      type="button"
                      onClick={downloadTranscription}
                      disabled={!transcription}
                    >
                      <svg
                        width="15"
                        height="15"
                        viewBox="0 0 15 15"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                      >
                        <path
                          d="M0.75 9.75V12.75C0.75 13.1478 0.908035 13.5294 1.18934 13.8107C1.47064 14.092 1.85217 14.25 2.25 14.25H12.75C13.1478 14.25 13.5294 14.092 13.8107 13.8107C14.092 13.5294 14.25 13.1478 14.25 12.75V9.75M3.75 6L7.5 9.75L11.25 6M7.5 9.75V0.75"
                          stroke="white"
                          stroke-width="1.5"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                        />
                      </svg>
                      <p>Transcription (.json)</p>
                    </button>
                    <button
                      type="button"
                      onClick={downloadPraat}
                      disabled={!praatCsv}
                    >
                      <svg
                        width="15"
                        height="15"
                        viewBox="0 0 15 15"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                      >
                        <path
                          d="M0.75 9.75V12.75C0.75 13.1478 0.908035 13.5294 1.18934 13.8107C1.47064 14.092 1.85217 14.25 2.25 14.25H12.75C13.1478 14.25 13.5294 14.092 13.8107 13.8107C14.092 13.5294 14.25 13.1478 14.25 12.75V9.75M3.75 6L7.5 9.75L11.25 6M7.5 9.75V0.75"
                          stroke="white"
                          stroke-width="1.5"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                        />
                      </svg>
                      <p>Praat acoustic analysis (.csv)</p>
                    </button>
                  </div>
                </div>
              )}
            </div>
            <div className={styles.videoContainer}>
              <LacVideo
                resourceId={videoId}
                ref={videoRef}
                className={styles.video}
                playsInline
                onClick={togglePlayback}
                onPlay={handlePlay}
                onPause={handlePause}
                onLoadedMetadata={(event) => {
                  event.currentTarget.playbackRate = playbackRate;
                  handleLoadedMetadata(event);
                }}
                onDurationChange={handleDurationChange}
                onTimeUpdate={handleTimeUpdate}
              >
                Your browser does not support the video tag.
              </LacVideo>
              <div className={styles.controlBar}>
                <div className={styles.upperControls}>
                  <div className={styles.upperSide}>
                    <span className={styles.currentTime}>
                      {formatTime(currentTime)} /{" "}
                      {duration ? formatTime(duration) : "--:--"}
                    </span>
                    <div className={styles.volumeControl}>
                      <button
                        type="button"
                        aria-label={isMuted ? "Unmute" : "Mute"}
                        onClick={volumeMute}
                        className={styles.volumeControlButton}
                      >
                        {isMuted ? (
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="20"
                            height="20"
                            viewBox="0 0 20 20"
                            fill="none"
                          >
                            <path
                              d="M13 6L17 14M17 6L13 14M9.1665 4.16673L4.99984 7.50007H1.6665V12.5001H4.99984L9.1665 15.8334V4.16673Z"
                              stroke="black"
                              strokeWidth="1.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        ) : (
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="20"
                            height="20"
                            viewBox="0 0 20 20"
                            fill="none"
                          >
                            <path
                              d="M15.8915 4.1084C17.4538 5.67113 18.3314 7.79036 18.3314 10.0001C18.3314 12.2098 17.4538 14.329 15.8915 15.8917M12.9498 7.05007C13.731 7.83143 14.1698 8.89105 14.1698 9.9959C14.1698 11.1007 13.731 12.1604 12.9498 12.9417M9.1665 4.16673L4.99984 7.50007H1.6665V12.5001H4.99984L9.1665 15.8334V4.16673Z"
                              stroke="black"
                              strokeWidth="1.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        )}
                      </button>
                      <input
                        type="range"
                        className={styles.volumeSlider}
                        min="0"
                        max="1"
                        step="0.01"
                        value={isMuted ? 0 : volume}
                        aria-label="Volume"
                        onChange={(event) =>
                          setVolume(Number(event.target.value))
                        }
                      />
                    </div>
                  </div>
                  <div
                    className={styles.track}
                    onClick={(event) => {
                      if (!duration) return;
                      const rect = event.currentTarget.getBoundingClientRect();
                      const fraction = Math.min(
                        Math.max((event.clientX - rect.left) / rect.width, 0),
                        1,
                      );
                      seekTo(fraction * duration);
                    }}
                  >
                    <div
                      className={styles.trackProgress}
                      style={{
                        width: `${duration ? (currentTime / duration) * 100 : 0}%`,
                      }}
                    />
                  </div>
                  <div className={`${styles.upperSide} ${styles.upperSideEnd}`}>
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="14"
                      height="14"
                      viewBox="0 0 14 14"
                      fill="none"
                    >
                      <path d="M1 1H5.5V2.5H2.5V5.5H1V1Z" fill="black" />
                      <path d="M8.5 1H13V5.5H11.5V2.5H8.5V1Z" fill="black" />
                      <path d="M1 8.5H2.5V11.5H5.5V13H1V8.5Z" fill="black" />
                      <path
                        d="M11.5 8.5H13V13H8.5V11.5H11.5V8.5Z"
                        fill="black"
                      />
                    </svg>
                  </div>
                </div>
                <div className={styles.lowerControls}>
                  <button
                    type="button"
                    className={`${styles.controlButton} ${styles.frameControl}`}
                    aria-label="Rewind 1 frame"
                    onClick={skipBackwardFrame}
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="16"
                      height="16"
                      viewBox="0 0 16 16"
                      fill="none"
                    >
                      <path d="M0 0V16H2.90909V0H0Z" fill="#333333" />
                      <path d="M16 0L4.36364 8L16 16V0Z" fill="#333333" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className={styles.controlButton}
                    aria-label="Rewind 1 second"
                    onClick={skipBackward}
                  >
                    <span>1s</span>
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="20"
                      height="18"
                      viewBox="0 0 20 18"
                      fill="none"
                    >
                      <path
                        d="M10 17L1 9L10 1M1 9H19"
                        stroke="#333333"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>{" "}
                  <button
                    type="button"
                    className={styles.controlButton}
                    aria-label={
                      isPlayingBackwards ? "Pause video" : "Play video"
                    }
                    onClick={(event) => {
                      event.stopPropagation();
                      void togglePlaybackwards();
                    }}
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="16"
                      height="16"
                      viewBox="0 0 16 16"
                      fill="none"
                    >
                      {" "}
                      {isPlayingBackwards ? (
                        <path d="M2 1H5V15H2V1ZM11 1H14V15H11V1Z" />
                      ) : (
                        <path d="M16 0L0 8L16 16V0Z" fill="#333333" />
                      )}
                    </svg>
                  </button>
                  <button
                    type="button"
                    className={styles.controlButton}
                    aria-label={isPlaying ? "Pause video" : "Play video"}
                    onClick={(event) => {
                      event.stopPropagation();
                      void togglePlayback();
                    }}
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="16"
                      height="16"
                      viewBox="0 0 16 16"
                      fill="none"
                    >
                      {isPlaying ? (
                        <path
                          d="M2 1H5V15H2V1ZM11 1H14V15H11V1Z"
                          fill="#333333"
                        />
                      ) : (
                        <path d="M0 0L16 8L0 16V0Z" fill="#333333" />
                      )}
                    </svg>
                  </button>
                  <button
                    type="button"
                    className={styles.controlButton}
                    aria-label="Forward 1 second"
                    onClick={skipForward}
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="20"
                      height="18"
                      viewBox="0 0 20 18"
                      fill="none"
                    >
                      <path
                        d="M10 17L19 9L10 1M19 9H1"
                        stroke="#333333"
                        stroke-width="2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                      />
                    </svg>
                    <span>1s</span>
                  </button>
                  <button
                    type="button"
                    className={styles.controlButton}
                    aria-label="Forward 1 frame"
                    onClick={skipFrameForward}
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="16"
                      height="16"
                      viewBox="0 0 16 16"
                      fill="none"
                    >
                      <path d="M0 0L11.6364 8L0 16V0Z" fill="#333333" />
                      <path d="M13.0909 0V16H16V0H13.0909Z" fill="#333333" />
                    </svg>
                  </button>
                  <div className={styles.playbackSpeed}>
                    <button
                      type="button"
                      className={styles.speedMenuToggle}
                      aria-haspopup="true"
                      aria-expanded={isSpeedMenuOpen}
                      onClick={() => setIsSpeedMenuOpen((open) => !open)}
                    >
                      <span>{playbackRate}x</span>
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="12"
                        height="12"
                        viewBox="0 0 12 12"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M3 4.5L6 7.5L9 4.5"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      </svg>
                    </button>
                    {isSpeedMenuOpen && (
                      <div
                        className={styles.speedMenu}
                        role="menu"
                        aria-label="Playback speed"
                      >
                        <div className={styles.speedOptions}>
                          {playbackSpeeds.map((rate) => (
                            <button
                              type="button"
                              role="menuitemradio"
                              aria-checked={playbackRate === rate}
                              className={
                                playbackRate === rate
                                  ? styles.selectedSpeed
                                  : ""
                              }
                              key={rate}
                              onClick={() => selectPlaybackRate(rate)}
                            >
                              {rate}x
                            </button>
                          ))}
                        </div>
                        <label className={styles.customSpeed}>
                          Custom speed
                          <span>
                            <input
                              type="number"
                              min="0.1"
                              max="4"
                              step="0.1"
                              value={customPlaybackRate}
                              aria-label="Custom playback speed"
                              aria-invalid={Boolean(speedError)}
                              onChange={(event) => {
                                setCustomPlaybackRate(event.target.value);
                                setSpeedError("");
                              }}
                            />
                            <span>x</span>
                            <button
                              type="button"
                              onClick={applyCustomPlaybackRate}
                            >
                              Apply
                            </button>
                          </span>
                        </label>
                        {speedError && (
                          <p className={styles.speedError} role="alert">
                            {speedError}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className={styles.timeline}>
            <div className={styles.timelineTrack}>
              <div
                className={styles.timelineProgress}
                style={{
                  width: `${
                    timelineWindowDuration
                      ? ((currentTime - timelineStart) /
                          timelineWindowDuration) *
                        100
                      : 0
                  }%`,
                }}
              />
              {timelineMillis.map((millisTick) => (
                <span
                  className={styles.timelineMillisecond}
                  key={millisTick}
                  style={{
                    left: `${
                      timelineWindowDuration
                        ? ((millisTick - timelineStart) /
                            timelineWindowDuration) *
                          100
                        : 0
                    }%`,
                  }}
                />
              ))}

              {timelineSeconds.map((second) => (
                <span
                  className={styles.timelineSecond}
                  key={second}
                  style={{
                    left: `${
                      timelineWindowDuration
                        ? ((second - timelineStart) / timelineWindowDuration) *
                          100
                        : 0
                    }%`,
                  }}
                >
                  |
                </span>
              ))}
              {bookmarks.map((bookmark, index) => {
                const seconds = parseTime(bookmark.time);
                if (
                  seconds === null ||
                  !timelineWindowDuration ||
                  seconds < timelineStart ||
                  seconds > timelineStart + timelineWindowDuration
                ) {
                  return null;
                }
                return (
                  <span
                    key={`bookmark-${index}`}
                    title={`${bookmark.time} ${bookmark.label}`}
                    style={{
                      position: "absolute",
                      top: "50%",
                      left: `${((seconds - timelineStart) / timelineWindowDuration) * 100}%`,
                      width: 12,
                      height: 12,
                      borderRadius: "50%",
                      background: bookmark.color || "#ccc",
                      transform: "translate(-50%, -50%)",
                      zIndex: 2,
                    }}
                  />
                );
              })}
              {timelineMarkers.map((marker) => (
                <span
                  className={styles.timelineMarker}
                  key={marker}
                  style={{
                    left: `${
                      timelineWindowDuration
                        ? ((marker - timelineStart) / timelineWindowDuration) *
                          100
                        : 0
                    }%`,
                  }}
                >
                  {formatTime(marker)}
                </span>
              ))}
            </div>
            <span className={styles.currentTime}>
              {formatTime(currentTime)}
            </span>
          </div>
        </div>
      </div>
      <div className={styles.main}>
        <div className={styles.annotationsScroll}>
          <div className={styles.annotations}>
            {showAcousticAnnotations && (
              <>
                <div
                  className={`${styles.signalLabel} ${styles.signalLabelFirst}`}
                >
                  Oscillogram
                  <button
                    type="button"
                    className={styles.infoButton}
                    onClick={() =>
                      setActiveInfoPopup((current) =>
                        current === "oscillogram" ? null : "oscillogram",
                      )
                    }
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 10 10"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M4.54809 7.33154V3.46754H5.34009V7.33154H4.54809ZM4.94409 2.91554C4.78409 2.91554 4.66409 2.87554 4.58409 2.79554C4.50409 2.71554 4.46409 2.59954 4.46409 2.44754C4.46409 2.28754 4.50409 2.17154 4.58409 2.09954C4.66409 2.01954 4.78409 1.97954 4.94409 1.97954C5.07209 1.97954 5.18009 2.01954 5.26809 2.09954C5.36409 2.17154 5.41209 2.28754 5.41209 2.44754C5.41209 2.60754 5.36409 2.72754 5.26809 2.80754C5.18009 2.87954 5.07209 2.91554 4.94409 2.91554ZM4.94409 9.88754C4.26409 9.88754 3.62409 9.75954 3.02409 9.50354C2.42409 9.24754 1.89609 8.89554 1.44009 8.44754C0.992092 7.99154 0.640092 7.46354 0.384092 6.86354C0.128092 6.26354 9.18806e-05 5.62354 9.18806e-05 4.94354C9.18806e-05 4.25554 0.128092 3.61554 0.384092 3.02354C0.640092 2.42354 0.992092 1.89954 1.44009 1.45154C1.89609 0.995539 2.42409 0.639539 3.02409 0.383538C3.62409 0.127538 4.26409 -0.000461578 4.94409 -0.000461578C5.63209 -0.000461578 6.27209 0.127538 6.86409 0.383538C7.46409 0.639539 7.98809 0.995539 8.43609 1.45154C8.89209 1.89954 9.24809 2.42354 9.50409 3.02354C9.76009 3.61554 9.88809 4.25554 9.88809 4.94354C9.88809 5.62354 9.76009 6.26354 9.50409 6.86354C9.24809 7.46354 8.89209 7.99154 8.43609 8.44754C7.98809 8.89554 7.46409 9.24754 6.86409 9.50354C6.27209 9.75954 5.63209 9.88754 4.94409 9.88754ZM4.94409 9.21554C5.53609 9.21554 6.08809 9.10754 6.60009 8.89154C7.12009 8.66754 7.57609 8.35954 7.96809 7.96754C8.36009 7.57554 8.66409 7.12354 8.88009 6.61154C9.10409 6.09154 9.21609 5.53554 9.21609 4.94354C9.21609 4.35154 9.10409 3.79954 8.88009 3.28754C8.66409 2.76754 8.36009 2.31154 7.96809 1.91954C7.57609 1.52754 7.12009 1.22354 6.60009 1.00754C6.08809 0.783538 5.53609 0.671538 4.94409 0.671538C4.35209 0.671538 3.79609 0.783538 3.27609 1.00754C2.76409 1.22354 2.31209 1.52754 1.92009 1.91954C1.52809 2.31154 1.22009 2.76754 0.996092 3.28754C0.780092 3.79954 0.672092 4.35154 0.672092 4.94354C0.672092 5.53554 0.780092 6.09154 0.996092 6.61154C1.22009 7.12354 1.52809 7.57554 1.92009 7.96754C2.31209 8.35954 2.76409 8.66754 3.27609 8.89154C3.79609 9.10754 4.35209 9.21554 4.94409 9.21554Z"
                        fill="#808080"
                      />
                    </svg>
                  </button>
                  {activeInfoPopup === "oscillogram" && (
                    <div className={styles.infoPopup}>
                      Oscillogram represents the waveform of the audio signal.
                    </div>
                  )}
                </div>
                <div
                  className={`${styles.signalContent} ${styles.oscillogramContent}`}
                >
                  {audioAnalysis?.waveform ? (
                    <WaveformChart
                      waveform={audioAnalysis.waveform}
                      duration={audioAnalysis.waveform?.duration ?? duration}
                      currentTime={currentTime}
                      onSeek={seekTo}
                      windowStart={timelineStart}
                      windowDuration={timelineWindowDuration}
                    />
                  ) : (
                    "Oscillogram unavailable"
                  )}
                </div>
                <div className={styles.signalLabel}>
                  Spectrogram
                  <button
                    type="button"
                    className={styles.infoButton}
                    onClick={() =>
                      setActiveInfoPopup((current) =>
                        current === "spectrogram" ? null : "spectrogram",
                      )
                    }
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 10 10"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M4.54809 7.33154V3.46754H5.34009V7.33154H4.54809ZM4.94409 2.91554C4.78409 2.91554 4.66409 2.87554 4.58409 2.79554C4.50409 2.71554 4.46409 2.59954 4.46409 2.44754C4.46409 2.28754 4.50409 2.17154 4.58409 2.09954C4.66409 2.01954 4.78409 1.97954 4.94409 1.97954C5.07209 1.97954 5.18009 2.01954 5.26809 2.09954C5.36409 2.17154 5.41209 2.28754 5.41209 2.44754C5.41209 2.60754 5.36409 2.72754 5.26809 2.80754C5.18009 2.87954 5.07209 2.91554 4.94409 2.91554ZM4.94409 9.88754C4.26409 9.88754 3.62409 9.75954 3.02409 9.50354C2.42409 9.24754 1.89609 8.89554 1.44009 8.44754C0.992092 7.99154 0.640092 7.46354 0.384092 6.86354C0.128092 6.26354 9.18806e-05 5.62354 9.18806e-05 4.94354C9.18806e-05 4.25554 0.128092 3.61554 0.384092 3.02354C0.640092 2.42354 0.992092 1.89954 1.44009 1.45154C1.89609 0.995539 2.42409 0.639539 3.02409 0.383538C3.62409 0.127538 4.26409 -0.000461578 4.94409 -0.000461578C5.63209 -0.000461578 6.27209 0.127538 6.86409 0.383538C7.46409 0.639539 7.98809 0.995539 8.43609 1.45154C8.89209 1.89954 9.24809 2.42354 9.50409 3.02354C9.76009 3.61554 9.88809 4.25554 9.88809 4.94354C9.88809 5.62354 9.76009 6.26354 9.50409 6.86354C9.24809 7.46354 8.89209 7.99154 8.43609 8.44754C7.98809 8.89554 7.46409 9.24754 6.86409 9.50354C6.27209 9.75954 5.63209 9.88754 4.94409 9.88754ZM4.94409 9.21554C5.53609 9.21554 6.08809 9.10754 6.60009 8.89154C7.12009 8.66754 7.57609 8.35954 7.96809 7.96754C8.36009 7.57554 8.66409 7.12354 8.88009 6.61154C9.10409 6.09154 9.21609 5.53554 9.21609 4.94354C9.21609 4.35154 9.10409 3.79954 8.88009 3.28754C8.66409 2.76754 8.36009 2.31154 7.96809 1.91954C7.57609 1.52754 7.12009 1.22354 6.60009 1.00754C6.08809 0.783538 5.53609 0.671538 4.94409 0.671538C4.35209 0.671538 3.79609 0.783538 3.27609 1.00754C2.76409 1.22354 2.31209 1.52754 1.92009 1.91954C1.52809 2.31154 1.22009 2.76754 0.996092 3.28754C0.780092 3.79954 0.672092 4.35154 0.672092 4.94354C0.672092 5.53554 0.780092 6.09154 0.996092 6.61154C1.22009 7.12354 1.52809 7.57554 1.92009 7.96754C2.31209 8.35954 2.76409 8.66754 3.27609 8.89154C3.79609 9.10754 4.35209 9.21554 4.94409 9.21554Z"
                        fill="#808080"
                      />
                    </svg>
                  </button>
                  {activeInfoPopup === "spectrogram" && (
                    <div className={styles.infoPopup}>
                      Spectrogram represents the frequency content of the audio
                      over time.
                    </div>
                  )}
                </div>
                <div
                  className={`${styles.signalContent} ${styles.spectrogramContent}`}
                >
                  {audioAnalysis?.spectrogram ? (
                    <SpectrogramChart
                      spectrogram={audioAnalysis.spectrogram}
                      duration={audioAnalysis.waveform?.duration ?? duration}
                      currentTime={currentTime}
                      windowStart={timelineStart}
                      windowDuration={timelineWindowDuration}
                    />
                  ) : (
                    "Spectrogram unavailable"
                  )}
                </div>
                <div
                  className={`${styles.signalLabel} ${styles.signalLabelLast}`}
                >
                  F0
                  <button
                    type="button"
                    className={styles.infoButton}
                    onClick={() =>
                      setActiveInfoPopup((current) =>
                        current === "f0" ? null : "f0",
                      )
                    }
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 10 10"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M4.54809 7.33154V3.46754H5.34009V7.33154H4.54809ZM4.94409 2.91554C4.78409 2.91554 4.66409 2.87554 4.58409 2.79554C4.50409 2.71554 4.46409 2.59954 4.46409 2.44754C4.46409 2.28754 4.50409 2.17154 4.58409 2.09954C4.66409 2.01954 4.78409 1.97954 4.94409 1.97954C5.07209 1.97954 5.18009 2.01954 5.26809 2.09954C5.36409 2.17154 5.41209 2.28754 5.41209 2.44754C5.41209 2.60754 5.36409 2.72754 5.26809 2.80754C5.18009 2.87954 5.07209 2.91554 4.94409 2.91554ZM4.94409 9.88754C4.26409 9.88754 3.62409 9.75954 3.02409 9.50354C2.42409 9.24754 1.89609 8.89554 1.44009 8.44754C0.992092 7.99154 0.640092 7.46354 0.384092 6.86354C0.128092 6.26354 9.18806e-05 5.62354 9.18806e-05 4.94354C9.18806e-05 4.25554 0.128092 3.61554 0.384092 3.02354C0.640092 2.42354 0.992092 1.89954 1.44009 1.45154C1.89609 0.995539 2.42409 0.639539 3.02409 0.383538C3.62409 0.127538 4.26409 -0.000461578 4.94409 -0.000461578C5.63209 -0.000461578 6.27209 0.127538 6.86409 0.383538C7.46409 0.639539 7.98809 0.995539 8.43609 1.45154C8.89209 1.89954 9.24809 2.42354 9.50409 3.02354C9.76009 3.61554 9.88809 4.25554 9.88809 4.94354C9.88809 5.62354 9.76009 6.26354 9.50409 6.86354C9.24809 7.46354 8.89209 7.99154 8.43609 8.44754C7.98809 8.89554 7.46409 9.24754 6.86409 9.50354C6.27209 9.75954 5.63209 9.88754 4.94409 9.88754ZM4.94409 9.21554C5.53609 9.21554 6.08809 9.10754 6.60009 8.89154C7.12009 8.66754 7.57609 8.35954 7.96809 7.96754C8.36009 7.57554 8.66409 7.12354 8.88009 6.61154C9.10409 6.09154 9.21609 5.53554 9.21609 4.94354C9.21609 4.35154 9.10409 3.79954 8.88009 3.28754C8.66409 2.76754 8.36009 2.31154 7.96809 1.91954C7.57609 1.52754 7.12009 1.22354 6.60009 1.00754C6.08809 0.783538 5.53609 0.671538 4.94409 0.671538C4.35209 0.671538 3.79609 0.783538 3.27609 1.00754C2.76409 1.22354 2.31209 1.52754 1.92009 1.91954C1.52809 2.31154 1.22009 2.76754 0.996092 3.28754C0.780092 3.79954 0.672092 4.35154 0.672092 4.94354C0.672092 5.53554 0.780092 6.09154 0.996092 6.61154C1.22009 7.12354 1.52809 7.57554 1.92009 7.96754C2.31209 8.35954 2.76409 8.66754 3.27609 8.89154C3.79609 9.10754 4.35209 9.21554 4.94409 9.21554Z"
                        fill="#808080"
                      />
                    </svg>
                  </button>
                  {activeInfoPopup === "f0" && (
                    <div className={styles.infoPopup}>
                      F0 represents the fundamental frequency of the audio
                      signal.
                    </div>
                  )}
                </div>
                <div
                  className={`${styles.signalContent} ${styles.pitchContent}`}
                >
                  {audioAnalysis?.pitch ? (
                    <PitchChart
                      pitch={audioAnalysis.pitch}
                      duration={audioAnalysis.waveform?.duration ?? duration}
                      currentTime={currentTime}
                      windowStart={timelineStart}
                      windowDuration={timelineWindowDuration}
                    />
                  ) : (
                    "F0 unavailable"
                  )}
                </div>
              </>
            )}
            {showTranscription && (
              <>
                <div className={styles.transcription}>
                  Transcription
                  <button
                    type="button"
                    className={styles.infoButton}
                    onClick={() =>
                      setActiveInfoPopup((current) =>
                        current === "transcription" ? null : "transcription",
                      )
                    }
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 10 10"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M4.54809 7.33154V3.46754H5.34009V7.33154H4.54809ZM4.94409 2.91554C4.78409 2.91554 4.66409 2.87554 4.58409 2.79554C4.50409 2.71554 4.46409 2.59954 4.46409 2.44754C4.46409 2.28754 4.50409 2.17154 4.58409 2.09954C4.66409 2.01954 4.78409 1.97954 4.94409 1.97954C5.07209 1.97954 5.18009 2.01954 5.26809 2.09954C5.36409 2.17154 5.41209 2.28754 5.41209 2.44754C5.41209 2.60754 5.36409 2.72754 5.26809 2.80754C5.18009 2.87954 5.07209 2.91554 4.94409 2.91554ZM4.94409 9.88754C4.26409 9.88754 3.62409 9.75954 3.02409 9.50354C2.42409 9.24754 1.89609 8.89554 1.44009 8.44754C0.992092 7.99154 0.640092 7.46354 0.384092 6.86354C0.128092 6.26354 9.18806e-05 5.62354 9.18806e-05 4.94354C9.18806e-05 4.25554 0.128092 3.61554 0.384092 3.02354C0.640092 2.42354 0.992092 1.89954 1.44009 1.45154C1.89609 0.995539 2.42409 0.639539 3.02409 0.383538C3.62409 0.127538 4.26409 -0.000461578 4.94409 -0.000461578C5.63209 -0.000461578 6.27209 0.127538 6.86409 0.383538C7.46409 0.639539 7.98809 0.995539 8.43609 1.45154C8.89209 1.89954 9.24809 2.42354 9.50409 3.02354C9.76009 3.61554 9.88809 4.25554 9.88809 4.94354C9.88809 5.62354 9.76009 6.26354 9.50409 6.86354C9.24809 7.46354 8.89209 7.99154 8.43609 8.44754C7.98809 8.89554 7.46409 9.24754 6.86409 9.50354C6.27209 9.75954 5.63209 9.88754 4.94409 9.88754ZM4.94409 9.21554C5.53609 9.21554 6.08809 9.10754 6.60009 8.89154C7.12009 8.66754 7.57609 8.35954 7.96809 7.96754C8.36009 7.57554 8.66409 7.12354 8.88009 6.61154C9.10409 6.09154 9.21609 5.53554 9.21609 4.94354C9.21609 4.35154 9.10409 3.79954 8.88009 3.28754C8.66409 2.76754 8.36009 2.31154 7.96809 1.91954C7.57609 1.52754 7.12009 1.22354 6.60009 1.00754C6.08809 0.783538 5.53609 0.671538 4.94409 0.671538C4.35209 0.671538 3.79609 0.783538 3.27609 1.00754C2.76409 1.22354 2.31209 1.52754 1.92009 1.91954C1.52809 2.31154 1.22009 2.76754 0.996092 3.28754C0.780092 3.79954 0.672092 4.35154 0.672092 4.94354C0.672092 5.53554 0.780092 6.09154 0.996092 6.61154C1.22009 7.12354 1.52809 7.57554 1.92009 7.96754C2.31209 8.35954 2.76409 8.66754 3.27609 8.89154C3.79609 9.10754 4.35209 9.21554 4.94409 9.21554Z"
                        fill="#808080"
                      />
                    </svg>
                  </button>
                  {activeInfoPopup === "transcription" && (
                    <div className={styles.infoPopup}>
                      Transcription has been done automatically using
                      AI-assisted tools. Each speaker has a different color to
                      represent turns.
                    </div>
                  )}
                </div>
                <div className={styles.sectionSpacer} aria-hidden="true" />
                {visibleSpeakerIndexes.map((index) => (
                  <Fragment key={`participant-${index}`}>
                    <div
                      className={`${styles.speakers} ${index === lastVisibleSpeaker ? styles.speakersLast : ""}`}
                    >
                      <span
                        className={styles.speakerLabel}
                        style={{
                          backgroundColor:
                            speakerColors[index % speakerColors.length],
                        }}
                      >
                        S{index + 1}
                      </span>
                    </div>
                    <div
                      className={`${styles.timelinedAnnotations} ${index === lastVisibleSpeaker ? styles.timelinedAnnotationsLast : ""}`}
                      style={{
                        color: speakerColors[index % speakerColors.length],
                      }}
                    >
                      {index === 0 && transcription?.word_segments ? (
                        <TranscriptionWords
                          words={transcription.word_segments}
                          currentTime={currentTime}
                          onSeek={seekTo}
                          color={speakerColors[index % speakerColors.length]}
                          windowStart={timelineStart}
                          windowDuration={timelineWindowDuration}
                        />
                      ) : (
                        `Speaker ${index + 1} transcription not available.`
                      )}
                    </div>
                  </Fragment>
                ))}
              </>
            )}{" "}
            {showTranslation && (
              <>
                <div className={styles.translation}>
                  Translation
                  <button
                    type="button"
                    className={styles.infoButton}
                    onClick={() =>
                      setActiveInfoPopup((current) =>
                        current === "translation" ? null : "translation",
                      )
                    }
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 10 10"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M4.54809 7.33154V3.46754H5.34009V7.33154H4.54809ZM4.94409 2.91554C4.78409 2.91554 4.66409 2.87554 4.58409 2.79554C4.50409 2.71554 4.46409 2.59954 4.46409 2.44754C4.46409 2.28754 4.50409 2.17154 4.58409 2.09954C4.66409 2.01954 4.78409 1.97954 4.94409 1.97954C5.07209 1.97954 5.18009 2.01954 5.26809 2.09954C5.36409 2.17154 5.41209 2.28754 5.41209 2.44754C5.41209 2.60754 5.36409 2.72754 5.26809 2.80754C5.18009 2.87954 5.07209 2.91554 4.94409 2.91554ZM4.94409 9.88754C4.26409 9.88754 3.62409 9.75954 3.02409 9.50354C2.42409 9.24754 1.89609 8.89554 1.44009 8.44754C0.992092 7.99154 0.640092 7.46354 0.384092 6.86354C0.128092 6.26354 9.18806e-05 5.62354 9.18806e-05 4.94354C9.18806e-05 4.25554 0.128092 3.61554 0.384092 3.02354C0.640092 2.42354 0.992092 1.89954 1.44009 1.45154C1.89609 0.995539 2.42409 0.639539 3.02409 0.383538C3.62409 0.127538 4.26409 -0.000461578 4.94409 -0.000461578C5.63209 -0.000461578 6.27209 0.127538 6.86409 0.383538C7.46409 0.639539 7.98809 0.995539 8.43609 1.45154C8.89209 1.89954 9.24809 2.42354 9.50409 3.02354C9.76009 3.61554 9.88809 4.25554 9.88809 4.94354C9.88809 5.62354 9.76009 6.26354 9.50409 6.86354C9.24809 7.46354 8.89209 7.99154 8.43609 8.44754C7.98809 8.89554 7.46409 9.24754 6.86409 9.50354C6.27209 9.75954 5.63209 9.88754 4.94409 9.88754ZM4.94409 9.21554C5.53609 9.21554 6.08809 9.10754 6.60009 8.89154C7.12009 8.66754 7.57609 8.35954 7.96809 7.96754C8.36009 7.57554 8.66409 7.12354 8.88009 6.61154C9.10409 6.09154 9.21609 5.53554 9.21609 4.94354C9.21609 4.35154 9.10409 3.79954 8.88009 3.28754C8.66409 2.76754 8.36009 2.31154 7.96809 1.91954C7.57609 1.52754 7.12009 1.22354 6.60009 1.00754C6.08809 0.783538 5.53609 0.671538 4.94409 0.671538C4.35209 0.671538 3.79609 0.783538 3.27609 1.00754C2.76409 1.22354 2.31209 1.52754 1.92009 1.91954C1.52809 2.31154 1.22009 2.76754 0.996092 3.28754C0.780092 3.79954 0.672092 4.35154 0.672092 4.94354C0.672092 5.53554 0.780092 6.09154 0.996092 6.61154C1.22009 7.12354 1.52809 7.57554 1.92009 7.96754C2.31209 8.35954 2.76409 8.66754 3.27609 8.89154C3.79609 9.10754 4.35209 9.21554 4.94409 9.21554Z"
                        fill="#808080"
                      />
                    </svg>
                  </button>
                  {activeInfoPopup === "translation" && (
                    <div className={styles.infoPopup}>
                      Translation has been done automatically using AI-assisted
                      tools. Each speaker has a different color to represent
                      turns.
                    </div>
                  )}
                </div>
                <div className={styles.sectionSpacer} aria-hidden="true" />

                {visibleSpeakerIndexes.map((index) => (
                  <Fragment key={`participant-${index}`}>
                    <div
                      className={`${styles.speakers} ${index === lastVisibleSpeaker ? styles.speakersLast : ""}`}
                    >
                      <span
                        className={styles.speakerLabel}
                        style={{
                          backgroundColor:
                            speakerColors[index % speakerColors.length],
                        }}
                      >
                        S{index + 1}
                      </span>
                    </div>
                    <div
                      className={`${styles.timelinedAnnotations} ${index === lastVisibleSpeaker ? styles.timelinedAnnotationsLast : ""}`}
                      style={{
                        color: speakerColors[index % speakerColors.length],
                      }}
                    >
                      {index === 0 && translationWords.length > 0 ? (
                        <TranslationPhrase
                          words={translationWords}
                          currentTime={currentTime}
                          onSeek={seekTo}
                          color={speakerColors[index % speakerColors.length]}
                          windowStart={timelineStart}
                          windowDuration={timelineWindowDuration}
                        />
                      ) : (
                        `Speaker ${index + 1} translation not available.`
                      )}
                    </div>
                  </Fragment>
                ))}
              </>
            )}{" "}
            {showGlossing && (
              <>
                <div className={styles.glossing}>
                  Glossing
                  <button
                    type="button"
                    className={styles.infoButton}
                    onClick={() =>
                      setActiveInfoPopup((current) =>
                        current === "glossing" ? null : "glossing",
                      )
                    }
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 10 10"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M4.54809 7.33154V3.46754H5.34009V7.33154H4.54809ZM4.94409 2.91554C4.78409 2.91554 4.66409 2.87554 4.58409 2.79554C4.50409 2.71554 4.46409 2.59954 4.46409 2.44754C4.46409 2.28754 4.50409 2.17154 4.58409 2.09954C4.66409 2.01954 4.78409 1.97954 4.94409 1.97954C5.07209 1.97954 5.18009 2.01954 5.26809 2.09954C5.36409 2.17154 5.41209 2.28754 5.41209 2.44754C5.41209 2.60754 5.36409 2.72754 5.26809 2.80754C5.18009 2.87954 5.07209 2.91554 4.94409 2.91554ZM4.94409 9.88754C4.26409 9.88754 3.62409 9.75954 3.02409 9.50354C2.42409 9.24754 1.89609 8.89554 1.44009 8.44754C0.992092 7.99154 0.640092 7.46354 0.384092 6.86354C0.128092 6.26354 9.18806e-05 5.62354 9.18806e-05 4.94354C9.18806e-05 4.25554 0.128092 3.61554 0.384092 3.02354C0.640092 2.42354 0.992092 1.89954 1.44009 1.45154C1.89609 0.995539 2.42409 0.639539 3.02409 0.383538C3.62409 0.127538 4.26409 -0.000461578 4.94409 -0.000461578C5.63209 -0.000461578 6.27209 0.127538 6.86409 0.383538C7.46409 0.639539 7.98809 0.995539 8.43609 1.45154C8.89209 1.89954 9.24809 2.42354 9.50409 3.02354C9.76009 3.61554 9.88809 4.25554 9.88809 4.94354C9.88809 5.62354 9.76009 6.26354 9.50409 6.86354C9.24809 7.46354 8.89209 7.99154 8.43609 8.44754C7.98809 8.89554 7.46409 9.24754 6.86409 9.50354C6.27209 9.75954 5.63209 9.88754 4.94409 9.88754ZM4.94409 9.21554C5.53609 9.21554 6.08809 9.10754 6.60009 8.89154C7.12009 8.66754 7.57609 8.35954 7.96809 7.96754C8.36009 7.57554 8.66409 7.12354 8.88009 6.61154C9.10409 6.09154 9.21609 5.53554 9.21609 4.94354C9.21609 4.35154 9.10409 3.79954 8.88009 3.28754C8.66409 2.76754 8.36009 2.31154 7.96809 1.91954C7.57609 1.52754 7.12009 1.22354 6.60009 1.00754C6.08809 0.783538 5.53609 0.671538 4.94409 0.671538C4.35209 0.671538 3.79609 0.783538 3.27609 1.00754C2.76409 1.22354 2.31209 1.52754 1.92009 1.91954C1.52809 2.31154 1.22009 2.76754 0.996092 3.28754C0.780092 3.79954 0.672092 4.35154 0.672092 4.94354C0.672092 5.53554 0.780092 6.09154 0.996092 6.61154C1.22009 7.12354 1.52809 7.57554 1.92009 7.96754C2.31209 8.35954 2.76409 8.66754 3.27609 8.89154C3.79609 9.10754 4.35209 9.21554 4.94409 9.21554Z"
                        fill="#808080"
                      />
                    </svg>
                  </button>
                  {activeInfoPopup === "glossing" && (
                    <div className={styles.infoPopup}>
                      Glossing has been done automatically using AI-assisted
                      tools.
                    </div>
                  )}
                </div>
                <div className={styles.sectionSpacer} aria-hidden="true" />
                {visibleSpeakerIndexes.map((index) => (
                  <Fragment key={`participant-${index}`}>
                    <div
                      className={`${styles.speakers} ${index === lastVisibleSpeaker ? styles.speakersLast : ""}`}
                    >
                      <span
                        className={styles.speakerLabel}
                        style={{
                          backgroundColor:
                            speakerColors[index % speakerColors.length],
                        }}
                      >
                        S{index + 1}
                      </span>
                    </div>
                    <div
                      className={`${styles.timelinedAnnotations} ${styles.glossingAnnotations} ${index === lastVisibleSpeaker ? styles.timelinedAnnotationsLast : ""}`}
                    >
                      {index === 0 && glossingWords.length > 0 ? (
                        <GlossingWords
                          words={glossingWords}
                          currentTime={currentTime}
                          onSeek={seekTo}
                          windowStart={timelineStart}
                          windowDuration={timelineWindowDuration}
                        />
                      ) : (
                        `Speaker ${index + 1} glossing not available.`
                      )}
                    </div>
                  </Fragment>
                ))}
              </>
            )}
            <AnnotationPlayhead
              currentTime={currentTime}
              windowStart={timelineStart}
              windowDuration={timelineWindowDuration}
              pitch={audioAnalysis?.pitch}
              words={transcription?.word_segments}
              translation={translationWords}
              glossing={glossingWords}
            />
          </div>
        </div>
      </div>
    </>
  );
}

export default FullVideo;
