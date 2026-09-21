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
import { WaveformChart, SpectrogramChart, PitchChart } from "C:\\Users\\crosi\\Desktop\\storytool\\components\\AudioAnalysisViewer.jsx"

const transcriptionFiles = import.meta.glob(
  "../src/transcription/*.json",
  {
    eager: true,
    import: "default",
  }
);
console.log('transcriptionFiles', transcriptionFiles)

const praatFiles = import.meta.glob(
  "../src/praat/*.json",
  {
    eager: true,
    import: "default",
  }
);
function Story() {
  const [isMetadataVisible, setIsMetadataVisible] = useState(false);
  const [audioAnalysis, setAudioAnalysis] = useState(null);
  const [transcription, setTranscription] = useState(null);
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
  const IdForFiles = storyEventId + "_Crop"

useEffect(() => {
  if (!storyId) return;

  const transcriptionFile = Object.entries(transcriptionFiles).find(
    ([path]) => path.includes(`${IdForFiles}_transcription.json`)
  );

  const praatFile = Object.entries(praatFiles).find(
    ([path]) => path.includes(`${IdForFiles}_praat.json`)
  );

  setTranscription(transcriptionFile?.[1] ?? null);
  setAudioAnalysis(praatFile?.[1] ?? null);
}, [IdForFiles]);


  const {
    videoRef,
    isPlaying,
    isPlayingBackwards,
    currentTime,
    duration,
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

  const timelineWindowDuration = Math.min(20, duration);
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
  const timelineMarkers = timelineSeconds.filter((second) => second % 5 === 0);
  const metadataFields = [
    ["Keywords", getMetadataValue(event?.data, "http://schema.org/keywords")],
    ["Place", getMetadataValue(event?.data, "http://schema.org/EventVenue")],
    ["Date", getMetadataValue(event?.data, "http://schema.org/startDate")],
    [
      "Language",
      getMetadataValue(
        event?.data,
        "https://datacite-metadata-schema.readthedocs.io/en/4.7/properties/language/",
      ),
    ],
    [
      "Number of Participants",
      getMetadataValue(event?.data, "http://schema.org/partySize"),
    ],
  ];

  return (
    <>
      <Navbar></Navbar>
      <div className={styles.main}>
        <div className={styles.backTo}>
          <Link to="/">Home</Link> - <Link to="/events">Events</Link> -
          <Link to={`/events/${encodeURIComponent(eventId)}`}>
            {displayName}
          </Link>
        </div>
        <h2>Story: {storyId}</h2>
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
                onLoadedMetadata={handleLoadedMetadata}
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
                    stroke-width="1.5"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
                <div className={styles.track}>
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
                  aria-label={isPlayingBackwards ? "Pause video" : "Play video"}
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
                    ? ((currentTime - timelineStart) / timelineWindowDuration) *
                      100
                    : 0
                }%`,
              }}
            />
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
          <span className={styles.currentTime}>{formatTime(currentTime)}</span>
        </div>
        <div className={styles.annotations}>
          <div className={styles.signalLabel}>Oscillogram</div>
          <div className={styles.signalContent}>
            {audioAnalysis?.waveform ? (
              <WaveformChart waveform={audioAnalysis.waveform} />
            ) : (
              "Oscillogram unavailable"
            )}
          </div>
          <div className={styles.signalLabel}>Spectrogram</div>
          <div className={styles.signalContent}>
            {audioAnalysis?.spectrogram ? (
              <SpectrogramChart spectrogram={audioAnalysis.spectrogram} />
            ) : (
              "Spectrogram unavailable"
            )}
          </div>
          <div className={styles.signalLabel}>F0</div>
          <div className={styles.signalContent}>
            {audioAnalysis?.pitch ? (
              <PitchChart
                pitch={audioAnalysis.pitch}
                duration={audioAnalysis.waveform.duration}
              />
            ) : (
              "F0 unavailable"
            )}
          </div>
          <div className={styles.transcription}>Transcription</div>
          <div className={styles.sectionSpacer} aria-hidden="true" />
          {Array.from({ length: participantCount }, (_, index) => (
            <Fragment key={`participant-${index}`}>
              <div
                className={styles.speakers}
                style={{ color: speakerColors[index % speakerColors.length] }}
              >
                S{index + 1}
              </div>
              <div
                className={styles.timelinedAnnotations}
                style={{ color: speakerColors[index % speakerColors.length] }}
              >
                {index === 0 && transcription?.word_segments ? (
                  <TranscriptionWords
                    words={transcription.word_segments}
                    currentTime={currentTime}
                    onSeek={seekTo}
                    color={speakerColors[index % speakerColors.length]}
                  />
                ) : (
                  `Speaker ${index + 1} transcription not available.`
                )}
              </div>
            </Fragment>
          ))}
        </div>
      </div>
    </>
  );
}

export default Story;
