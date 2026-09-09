import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { isAuthenticated, setAuthenticated } from "../src/auth.js";
import styles from "./Navbar.module.css";

function Navbar() {
  const navigate = useNavigate();
  const [authenticated, setAuthenticatedState] = useState(isAuthenticated);

  useEffect(() => {
    const updateAuthentication = () => {
      setAuthenticatedState(isAuthenticated());
    };

    window.addEventListener("authchange", updateAuthentication);
    window.addEventListener("storage", updateAuthentication);

    return () => {
      window.removeEventListener("authchange", updateAuthentication);
      window.removeEventListener("storage", updateAuthentication);
    };
  }, []);

  return (
    <>
      <nav className={styles.nav}>
        <Link to="/">
          <img src="/Screenshot 2026-07-03 100202.png" alt="Logo" />
        </Link>
        
        <div className={styles.signup}>
          {authenticated ? (
            <>
              <span>ADMIN</span>
              <button
                type="button"
                onClick={() => {
                  setAuthenticated(false);
                  navigate("/");
                }}
              >
                Log-out
              </button>
            </>
          ) : (
            <>
              <Link to="/signup">Sign-up</Link> / <Link to="/login">Log-in</Link>
            </>
          )}
        </div>
      </nav>
    </>
  );
}

export default Navbar;
