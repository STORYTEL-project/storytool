import Navbar from "./Navbar.jsx";
import { useParams, Link } from "react-router-dom";
import { useState } from "react";
import { getEventById, getVideoById, getMetadataValue } from "../src/eventsData.js";
import styles from "./Story.module.css";

function Story() {
  const [isMetadataVisible, setIsMetadataVisible] = useState(false);
  const { eventId, storyId } = useParams();
  const displayName = decodeURIComponent(eventId || "");
  const storyEventId = storyId?.replace(/_story$/, "");
  const event = getEventById(storyEventId);
  const video = getVideoById(storyId);
  const metadataFields = [
    ["Keywords", getMetadataValue(event?.data, "http://schema.org/keywords")],
    ["Place", getMetadataValue(event?.data, "http://schema.org/EventVenue")],
    ["Date", getMetadataValue(event?.data, "http://schema.org/startDate")],
    [
      "Language",
      getMetadataValue(
        event?.data,
        "https://datacite-metadata-schema.readthedocs.io/en/4.7/properties/language/"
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
        <p>
          <Link to="/">Home</Link> - <Link to="/events">Events</Link> -
          <Link to={`/events/${encodeURIComponent(eventId)}`}>
            {displayName}
          </Link>
        </p>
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
              <video className={styles.video} controls src={video}>
                Your browser does not support the video tag.
              </video>
            ) : (
              <p>Video not found for this story.</p>
            )}
          </div>
        </div>
        <div className={styles.annotations}></div>
      </div>
    </>
  );
}

export default Story;
