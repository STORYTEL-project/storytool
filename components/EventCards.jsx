import { Link } from "react-router-dom";
import { getLacBundleTitle } from "../src/eventsData.js";
import styles from "./Events.module.css";
import { isAuthenticated } from "../src/auth.js";

function EventCards({ id, title, id_video }) {
  const authenticated = isAuthenticated();

  return (
    <div className={styles.card}>
      <div className={styles.cardInfo}>
        <h2>{getLacBundleTitle(id) ?? title}</h2>
      </div>

      {authenticated ?   (
        <Link to={`/events/${encodeURIComponent(id)}/${encodeURIComponent(id_video)}`}>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path d="M9 18L15 12L9 6" />
          </svg>
        </Link>
      ) : (
        <Link to={`/events/${encodeURIComponent(id)}`}>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path d="M9 18L15 12L9 6" />
          </svg>
        </Link>)}
      </div>
  );
}

export default EventCards;
