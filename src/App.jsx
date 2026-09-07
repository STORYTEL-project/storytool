import { useState } from "react";
import Navbar from "../components/navbar.jsx";
import styles from "./App.module.css";
import { Link } from "react-router-dom";

function App() {
  return (
    <>
      <Navbar></Navbar>
      <div className={styles.hero}>
        <div className={styles.content}>
          <h1>STORYTOOL</h1>
          <Link to={"/events"}>Go to events</Link>
        </div>
      </div>
    </>
  );
}

export default App;
