import { Link } from "react-router-dom";
import styles from "./Events.module.css";

function EventCards({ id, title, storiesCount }) {
  return (
    <>
      <div className={styles.card}>
        <div className={styles.cardInfo}>
          <h2>{title}</h2>
          <span className={styles.storiesCount}>
            {storiesCount} {storiesCount === 1 ? "story" : "stories"}
          </span>
        </div>
        <Link to={`/events/${encodeURIComponent(id)}`}>

          <svg
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path d="M9 18L15 12L9 6" />
          </svg>{" "}
        </Link>
      </div>
    </>
  );
}

export default EventCards;
