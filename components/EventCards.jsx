import { Link } from "react-router-dom";
import styles from "./Events.module.css";

function EventCards({ id, title }) {
  return (
    <>
      <div className={styles.card}>
        <h2>{title}</h2>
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
