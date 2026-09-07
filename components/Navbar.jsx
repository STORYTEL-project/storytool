import { Link } from "react-router-dom";
import styles from "./Navbar.module.css";

function Navbar() {
  return (
    <>
      <nav className={styles.nav}>
        <Link to="/">
          <img src="/Screenshot 2026-07-03 100202.png" alt="Logo" />
        </Link>
        <Link to="/events">Events</Link>
        <div className={styles.signup}>
          <Link to="/signup">Sign-up</Link> / <Link to="/login">Log-in</Link>
        </div>
      </nav>
    </>
  );
}

export default Navbar;
