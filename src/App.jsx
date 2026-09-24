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
      <div className={styles.main}>
        <h2>About the project</h2>
        Lorem ipsum, dolor sit amet consectetur adipisicing elit. Officiis fuga
        cumque quas at, veniam modi et dolores expedita reiciendis, asperiores
        tempore, hic optio aliquid non dolorem eveniet! Obcaecati, eaque vel.
        Lorem ipsum dolor sit amet consectetur adipisicing elit. Provident odio
        ipsam debitis deleniti eveniet error eum fugit quidem omnis non quam
        ipsa consectetur animi accusamus doloribus nisi voluptates, inventore
        quo.
      </div>
      <footer>
        <p>Storytool is a part of STORYTEL, an ERASMUS+ Project</p>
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
