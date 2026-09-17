import { useState } from "react";
import Navbar from "../components/Navbar.jsx";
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
      <footer>
        <div className={styles.footerContent}>
          <img src="Universitaet_zu_Koeln_Logo.jpg"></img>
          <img src="658e92357ddaf83a37526e47323880e7e339b4c0.jpg"></img>{" "}
          <img src="fau-friedrich-alexander-universitaet-erlangen-nuernberg-logo-vector.png"></img>
          <img src="images.png"></img>
        </div>
      </footer>
    </>
  );
}

export default App;
