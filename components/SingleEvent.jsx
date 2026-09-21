import Navbar from "./Navbar.jsx";
import { Link, useParams } from "react-router-dom";
import { useEffect, useState } from "react";
import {
  events,
  filesByContributor,
  getMetadataValue,
  getMetadataValues,
} from "../src/eventsData.js";
import { isAuthenticated } from "../src/auth.js";
import styles from "./SingleEvent.module.css";

function SingleEvent() {
  const [isMetadataVisible, setIsMetadataVisible] = useState(true);
  const { eventId } = useParams();
  const authenticated = isAuthenticated();
  const displayName = decodeURIComponent(eventId || "");
  const contributorFiles = filesByContributor.find(
    (group) => group.displayName === displayName,
  );
  const event = events.find(
    (item) => item.fileName === contributorFiles?.fileNames[0],
  );
  const keywords = [
    ...new Set(
      contributorFiles?.fileNames.flatMap((fileName) => {
        const fileEvent = events.find((item) => item.fileName === fileName);
        return getMetadataValues(fileEvent?.data, "http://schema.org/keywords");
      }) || [],
    ),
  ];

  const startEnd = [
    ["Start", getMetadataValue(event?.data, "startOffset")],
    ["End", getMetadataValue(event?.data, "endOffset")],
  ];

  const metadataFields = [
    ["Keywords", keywords.join(", ")],
    ["Place", getMetadataValue(event?.data, "http://schema.org/EventVenue")],
  [
    "Participants ID",
    getMetadataValues(
      event?.data,
      "http://www.ontologydesignpatterns.org/ont/dul/DUL.owl#hasParticipant"
    ).join(", "),
  ],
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
    [
      "Age Range of the Participants",
      `${getMetadataValue(event?.data, "http://schema.org/requiredMinAge") || "?"} - ${
        getMetadataValue(event?.data, "http://schema.org/requiredMaxAge") || "?"
      }`,
    ],
  ];

  return (
    <>
      <Navbar></Navbar>
      <div className={styles.main}>
        <Link to="/">Home</Link> - <Link to="/events">Events</Link>
        <h2>Event: {displayName}</h2>
        <div className={styles.body}>
          <div className={styles.ListStories}>
            <h3>Stories</h3>
            <div className={styles.Stories}>
              <div className={styles.singleStory}>
                {contributorFiles?.fileNames.map((fileName) => {
                  const fileEvent = events.find(
                    (item) => item.fileName === fileName,
                  );
                  if (!fileEvent) return null;

                  return authenticated ? (
                    <Link
                      key={fileName}
                      to={`/events/${encodeURIComponent(displayName)}/${encodeURIComponent(fileEvent.id)}_story`}
                    >
                      {fileEvent.id}_story
                    </Link>
                  ) : (
                    <span key={fileName}>{fileEvent.id}_story</span>
                  );
                })}
                <div className={styles.timespan}>
                  {startEnd.map(([label, value], i) => (
                    <>
                      {i > 0 && <span> - </span>}
                      <span>{value || `no ${label.toLowerCase()}`}</span>
                    </>
                  ))}
                </div>
              </div>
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
            <div className={styles.singleEventMetadata}>Event Analyses</div>
          </div>
        </div>
      </div>
    </>
  );
}

export default SingleEvent;
