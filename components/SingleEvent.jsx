import Navbar from "./navbar.jsx";
import { Link, useParams } from "react-router-dom";
import { getEventById, getMetadataValue } from "../src/eventsData.js";

function SingleEvent() {
  const { eventId } = useParams();
  const event = getEventById(eventId);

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
      <div className="general">
        <div className="eventMetadata">
          <h2>Event: {event?.id || eventId}</h2>
          <h3>Event Metadata</h3>
          {metadataFields.map(([label, value]) => (
            <p key={label}>
              {label}: {value || `no ${label.toLowerCase()}`}
            </p>
          ))}
          <Link to="/video">Open video</Link>
        </div>
      </div>
    </>
  );
}

export default SingleEvent;
