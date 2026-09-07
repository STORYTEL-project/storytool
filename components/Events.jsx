import Navbar from "./navbar.jsx";
import EventCards from "./eventCards.jsx";
import { events } from "../src/eventsData.js";
import styles from './Events.module.css';

const getMetadataValue = (event, property) =>
  event?.[0]?.[property]?.[0]?.["@value"] ?? "";

function Events() {
  return (
    <>
      <Navbar></Navbar>
      <div className={styles.general}>
          <h2>Events</h2>
          <div className={styles.grid}>
            {events.map((event) => {
              const title = getMetadataValue(
                event.data,
                "http://purl.org/dc/terms/title",
              ).split("_")[0];

              return (
               
                <EventCards 
                  key={event.id}
                  id={event.id}
                  title={title || event.id}
                />
                
              );
            })}
          </div>
      </div>
    </>
  );
}

export default Events;
