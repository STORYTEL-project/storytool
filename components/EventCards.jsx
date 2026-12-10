import { Link } from "react-router-dom";
import { getEventPath, getVideoPath } from "../src/eventsData.js";
import styles from "./Events.module.css";
import { isAuthenticated } from "../src/auth.js";

function EventCards({ eventId, title, video }) {
  const href = isAuthenticated()
    ? getVideoPath(eventId, video.id)
    : getEventPath(eventId);

  return (
    <div className={styles.card}>
      <div className={styles.cardInfo}>
        <h2>{title}</h2>
        
      </div>

      <Link to={href} aria-label={video.filename ?? title}>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d="M9 18L15 12L9 6" />
        </svg>
      </Link>
    </div>
  );
}

export default EventCards;
