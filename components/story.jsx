import Navbar from "./Navbar.jsx";
import TranscriptionWords from "./TranscriptionWords.jsx";
import { useParams, Link } from "react-router-dom";
import { Fragment, useState } from "react";
import { useEffect } from "react";
import {
  getEventById,
  getVideoById,
  getMetadataValue,
} from "../src/eventsData.js";
import { useVideoPlayer } from "../src/useVideoPlayer.js";
import styles from "./Story.module.css";
import {
  AnnotationPlayhead,
  WaveformChart,
  SpectrogramChart,
  PitchChart,
} from "C:\\Users\\crosi\\Desktop\\storytool\\components\\AudioAnalysisViewer.jsx";

const transcriptionFiles = import.meta.glob("../src/transcription/*.json", {
  eager: true,
  import: "default",
});

const praatFiles = import.meta.glob("../src/praat/*.json", {
  eager: true,
  import: "default",
});
function Story() {
  const [isMetadataVisible, setIsMetadataVisible] = useState(false);
  const [audioAnalysis, setAudioAnalysis] = useState(null);
  const [transcription, setTranscription] = useState(null);
  const [activeInfoPopup, setActiveInfoPopup] = useState(null);
  const { eventId, storyId } = useParams();
  const displayName = decodeURIComponent(eventId || "");
  const storyEventId = storyId?.replace(/(?:_story|-story)$/i, "");
  const event = getEventById(storyEventId);
  const video = getVideoById(storyId);
  const seekTo = (startSec) => {
    if (videoRef.current) {
      videoRef.current.currentTime = startSec;
    }
  };

  useEffect(() => {
    if (!storyId) return;

    const transcriptionFile = Object.entries(transcriptionFiles).find(
      ([path]) => path.includes(`${storyEventId}.json`),
    );

    const praatFile = Object.entries(praatFiles).find(([path]) =>
      path.includes(`${storyEventId}.json`),
    );

    setTranscription(transcriptionFile?.[1] ?? null);
    setAudioAnalysis(praatFile?.[1] ?? null);
  }, [storyEventId]);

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
  const participantCount = Math.max(
    0,
    Number.parseInt(
      getMetadataValue(event?.data, "http://schema.org/partySize"),
      10,
    ) || 0,
  );

  const speakerColors = ["#005176", "#a33f2b", "#2f6f4e"];
  const formatTime = (time) => {
    const totalMs = Math.max(0, Math.round(time * 1000));
    const minutes = Math.floor(totalMs / 60000);
    const seconds = Math.floor((totalMs % 60000) / 1000);
    const milliseconds = totalMs % 1000;

    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}:${String(milliseconds).padStart(3, "0")}`;
  };

  const timelineWindowDuration = Math.min(5, duration);
  const timelineStart =
    duration > timelineWindowDuration
      ? Math.min(
          Math.max(currentTime - timelineWindowDuration / 2, 0),
          duration - timelineWindowDuration,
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
        const start = Math.ceil(timelineStart / timelineMillisStep) * timelineMillisStep;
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
    ["Keywords", getMetadataValue(event?.data, "http://schema.org/keywords")],
    ["Place", getMetadataValue(event?.data, "http://schema.org/EventVenue")],
    ["Date", getMetadataValue(event?.data, "http://schema.org/startDate")],
    [
      "Language",
      getMetadataValue(
        event?.data,
        "http://purl.org/dc/terms/language",
      ),
    ],
    [
      "Number of Participants",
      getMetadataValue(event?.data, "http://schema.org/partySize"),
    ],
  ];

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
            <Link to={`/events/${encodeURIComponent(eventId)}`}>
              {displayName}
            </Link><span className={styles.separator}>›</span>
            <span className={styles.current}>
            {storyId}
          </span>
          </div>
          
          <div className={styles.upperPart}>
            <div className={styles.buttonArea}>
              <button>Search</button>
              <button>Filters</button>
              <button
                type="button"
                onClick={() => setIsMetadataVisible((visible) => !visible)}
              >
                Metadata
              </button>
              {isMetadataVisible && (
                <div className={styles.metadataPopup}>
                  <h3>Video Metadata</h3>
                  {metadataFields.map(([label, value]) => (
                    <p key={label}>
                      <strong>{label}:</strong>{" "}
                      {value || `no ${label.toLowerCase()}`}
                    </p>
                  ))}
                </div>
              )}
              <button>Bookmarks</button>
              <button>Download</button>
            </div>
            <div className={styles.videoContainer}>
              {video ? (
                <video
                  ref={videoRef}
                  className={styles.video}
                  src={video}
                  playsInline
                  onClick={togglePlayback}
                  onPlay={handlePlay}
                  onPause={handlePause}
                  onLoadedMetadata={(event) => {
                    handleLoadedMetadata(event);
                  }}
                  onDurationChange={handleDurationChange}
                  onTimeUpdate={handleTimeUpdate}
                >
                  Your browser does not support the video tag.
                </video>
              ) : (
                <p>Video not found for this story.</p>
              )}
              <div className={styles.controlBar}>
                <div className={styles.upperControls}>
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
                    <path d="M11.5 8.5H13V13H8.5V11.5H11.5V8.5Z" fill="black" />
                  </svg>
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
                  <span>1x</span>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="12"
                    height="12"
                    viewBox="0 0 12 12"
                    fill="none"
                  >
                    <path
                      d="M3 4.5L6 7.5L9 4.5"
                      stroke="black"
                      stroke-width="2"
                      stroke-linecap="round"
                    />
                  </svg>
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
            <div className={`${styles.signalLabel} ${styles.signalLabelFirst}`}>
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
                  duration={audioAnalysis.waveform.duration}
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
                  Spectrogram represents the frequency content of the audio over
                  time.
                </div>
              )}
            </div>
            <div
              className={`${styles.signalContent} ${styles.spectrogramContent}`}
            >
              {audioAnalysis?.spectrogram ? (
                <SpectrogramChart
                  spectrogram={audioAnalysis.spectrogram}
                  duration={audioAnalysis.waveform.duration}
                  currentTime={currentTime}
                  windowStart={timelineStart}
                  windowDuration={timelineWindowDuration}
                />
              ) : (
                "Spectrogram unavailable"
              )}
            </div>
            <div className={`${styles.signalLabel} ${styles.signalLabelLast}`}>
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
                  F0 represents the fundamental frequency of the audio signal.
                </div>
              )}
            </div>
            <div className={`${styles.signalContent} ${styles.pitchContent}`}>
              {audioAnalysis?.pitch ? (
                <PitchChart
                  pitch={audioAnalysis.pitch}
                  duration={audioAnalysis.waveform.duration}
                  currentTime={currentTime}
                  windowStart={timelineStart}
                  windowDuration={timelineWindowDuration}
                />
              ) : (
                "F0 unavailable"
              )}
            </div>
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
                  Transcription has been done automatically using AI-assisted
                  tools. Each speaker has a different color to represent turns.
                </div>
              )}
            </div>
            <div className={styles.sectionSpacer} aria-hidden="true" />
            {Array.from({ length: participantCount }, (_, index) => (
              <Fragment key={`participant-${index}`}>
                <div
                  className={`${styles.speakers} ${index === participantCount - 1 ? styles.speakersLast : ""}`}
                  style={{ color: speakerColors[index % speakerColors.length] }}
                >
                  S{index + 1}
                </div>
                <div
                  className={`${styles.timelinedAnnotations} ${index === participantCount - 1 ? styles.timelinedAnnotationsLast : ""}`}
                  style={{ color: speakerColors[index % speakerColors.length] }}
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
            <AnnotationPlayhead
              currentTime={currentTime}
              windowStart={timelineStart}
              windowDuration={timelineWindowDuration}
              pitch={audioAnalysis?.pitch}
              words={transcription?.word_segments}
            />
          </div>
        </div>
      </div>
    </>
  );
}

export default Story;
