import Navbar from "./Navbar.jsx";
import { Link, useParams } from "react-router-dom";
import { Fragment, useState } from "react";
import {
  events,
  filesByID,
  getMetadataValue,
  getMetadataValues,
} from "../src/eventsData.js";
import { isAuthenticated } from "../src/auth.js";
import styles from "./SingleEvent.module.css";

function SingleEvent() {
  const [isMetadataVisible, setIsMetadataVisible] = useState(true);
  const { eventId } = useParams();
  const authenticated = isAuthenticated();
  const decodedId = decodeURIComponent(eventId || "");

  const group =
    filesByID.find((item) => item.displayName === decodedId) ||
    filesByID.find((item) => item.id === decodedId) ||
    null;

  const displayName = group?.id || decodedId;
  const event = events.find((item) => item.fileName === group?.fileNames?.[0]) || null;

  const storyFiles = (group?.fileNames ?? [])
    .map((fileName) => events.find((item) => item.fileName === fileName))
    .filter(Boolean);

  const keywords = [
    ...new Set(
      storyFiles.flatMap((storyEvent) =>
        getMetadataValues(storyEvent?.data, "http://schema.org/keywords"),
      ),
    ),
  ];

  const storyStartEnd = (storyEvent) => [
    [
      "Start",
      getMetadataValue(storyEvent?.data?.story, "https://schema.org/startTime"),
    ],
    [
      "End",
      getMetadataValue(storyEvent?.data?.story, "https://schema.org/endTime"),
    ],
  ];

  const metadataFields = [
    ["Keywords", keywords.join(", ")],
    [
      "Place",
      getMetadataValue(event?.data?.story, "http://schema.org/EventVenue"),
    ],
    [
      "Participants ID",
      getMetadataValues(
        event?.data?.story,
        "https://schema.org/participant",
      ).join(", "),
    ],
    [
      "Date",
      getMetadataValue(event?.data?.story, "http://schema.org/startDate"),
    ],
    [
      "Language",
      getMetadataValue(event?.data?.story, "http://purl.org/dc/terms/language"),
    ],
    [
      "Number of Participants",
      getMetadataValue(event?.data?.story, "http://schema.org/partySize"),
    ],
    [
      "Age Range of the Participants",
      `${
        getMetadataValue(event?.data?.story, "http://schema.org/requiredMinAge") ||
        "?"
      } - ${
        getMetadataValue(event?.data?.story, "http://schema.org/requiredMaxAge") ||
        "?"
      }`,
    ],
  ];

  return (
    <>
      <Navbar />
      <div className={styles.main}>
        <div className={styles.backTo}>
          <Link to="/">Home</Link>
          <span className={styles.separator}>›</span>
          <Link to="/events">Events</Link>
          <span className={styles.separator}>›</span>
          <span className={styles.current}>{displayName}</span>
        </div>

        <div className={styles.body}>
          <div className={styles.ListStories}>
            <h3>Stories</h3>
            <div className={styles.Stories}>
              {storyFiles.map((storyEvent) => {
                const storyTitle = `${storyEvent.storyId}`;
                const storyLink = `/events/${encodeURIComponent(displayName)}/${encodeURIComponent(storyTitle)}`;

                return authenticated ? (
                  <div key={storyEvent.fileName} className={styles.singleStory}>
                    <Link to={storyLink}>{storyTitle}</Link>
                    <div className={styles.timespan}>
                      {storyStartEnd(storyEvent).map(([label, value], index) => (
                        <Fragment key={`${storyEvent.fileName}-${label}`}>
                          {index > 0 && <span> - </span>}
                          <span>{value || `no ${label.toLowerCase()}`}</span>
                        </Fragment>
                      ))}
                    </div>
                    <Link to={storyLink}>
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                      >
                        <path d="M9 18L15 12L9 6" />
                      </svg>
                    </Link>
                  </div>
                ) : (
                  <span key={storyEvent.fileName}>{storyEvent.id}</span>
                );
              })}
            </div>
          </div>

          <div className={styles.rightContainers}>
            {isMetadataVisible ? (
              <div className={styles.singleEventMetadata}>
                <div className={styles.singleEventMetadataTitle}>
                  <h3>Event Metadata</h3>
                  <button
                    type="button"
                    className={styles.metadataToggle}
                    aria-label="Close event metadata"
                    onClick={() => setIsMetadataVisible(false)}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M6 9l6 6 6-6" />
                    </svg>
                  </button>
                </div>

                <div className={styles.metadata}>
                  {metadataFields.map(([label, value]) => (
                    <div className={styles.single} key={label}>
                      <p>
                        <span className={styles.bold}>{label}</span>{" "}
                        <span>{value || `no ${label.toLowerCase()}`}</span>
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className={styles.metadataCollapsed}>
                <h3>Event Metadata</h3>
                <button
                  type="button"
                  className={styles.metadataToggle}
                  aria-label="Open event metadata"
                  onClick={() => setIsMetadataVisible(true)}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M6 15l6-6 6 6" />
                  </svg>
                </button>
              </div>
            )}

            <div className={styles.singleEventMetadata}>
              <h3>Event Analyses</h3>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default SingleEvent;
