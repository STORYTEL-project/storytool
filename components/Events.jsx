import Navbar from "./Navbar.jsx";
import EventCards from "./eventCards.jsx";
import {
  events,
  filesByContributor,
  getMetadataValue,
  getMetadataValues,
} from "../src/eventsData.js";
import styles from "./Events.module.css";
import GeneralFilter from "./GeneralFilter.jsx";
import { useState } from "react";

function Events() {
  const [selectedLanguages, setSelectedLanguages] = useState([]);
  const [selectedPlaces, setSelectedPlaces] = useState([]);
  const [selectedGroups, setSelectedGroups] = useState([]);
  const [selectedKeywords, setSelectedKeywords] = useState([]);
  const [isFilterVisible, setIsFilterVisible] = useState(true);

  const handleLanguageChange = (languageName) => {
    setSelectedLanguages((currentLanguages) =>
      currentLanguages.includes(languageName)
        ? currentLanguages.filter((name) => name !== languageName)
        : [...currentLanguages, languageName],
    );
  };

  const toggleValue = (setter) => (value) => {
    setter((currentValues) =>
      currentValues.includes(value)
        ? currentValues.filter((currentValue) => currentValue !== value)
        : [...currentValues, value],
    );
  };

  const handlePlaceChange = toggleValue(setSelectedPlaces);
  const handleGroupChange = toggleValue(setSelectedGroups);
  const handleKeywordsChange = toggleValue(setSelectedKeywords);

  const hasSelectedMetadata = (fileNames, property, selectedValues, convert) =>
    fileNames.some((fileName) => {
      const event = events.find((item) => item.fileName === fileName);
      if (!event) return false;

      const value = convert(getMetadataValue(event.data, property));
      return selectedValues.includes(value);
    });

  const filteredFiles = filesByContributor.filter(({ fileNames }) => {
    const matchesLanguage =
      !selectedLanguages.length ||
      hasSelectedMetadata(
        fileNames,
        "https://datacite-metadata-schema.readthedocs.io/en/4.7/properties/language/",
        selectedLanguages,
        (value) => value,
      );
    const matchesPlace =
      !selectedPlaces.length ||
      hasSelectedMetadata(
        fileNames,
        "http://schema.org/EventVenue",
        selectedPlaces,
        (value) => value,
      );
    const matchesGroup =
      !selectedGroups.length ||
      hasSelectedMetadata(
        fileNames,
        "http://schema.org/partySize",
        selectedGroups,
        (value) => Number.parseInt(value, 10),
      );
    const matchesKeywords =
      !selectedKeywords.length ||
      fileNames.some((fileName) => {
        const event = events.find((item) => item.fileName === fileName);
        if (!event) return false;

        const eventKeywords = getMetadataValues(
          event.data,
          "http://schema.org/keywords",
        );
        return eventKeywords.some((keyword) =>
          selectedKeywords.includes(keyword),
        );
      });

    return matchesLanguage && matchesPlace && matchesGroup && matchesKeywords;
  });

  return (
    <>
      <Navbar></Navbar>
      <div
        className={`${styles.main} ${
          !isFilterVisible ? styles.mainWithoutFilter : ""
        }`}
      >
        {isFilterVisible && (
          <div className={styles.filterSection}>
            <GeneralFilter
              selectedLanguages={selectedLanguages}
              selectedPlaces={selectedPlaces}
              selectedGroups={selectedGroups}
              selectedKeywords={selectedKeywords}
              onLanguageChange={handleLanguageChange}
              onPlaceChange={handlePlaceChange}
              onGroupChange={handleGroupChange}
              onKeywordsChange={handleKeywordsChange}
              onClose={() => setIsFilterVisible(false)}
            />
          </div>
        )}
        <div className={styles.general}>
          {!isFilterVisible && (
            <button
              type="button"
              className={styles.openFilters}
              onClick={() => setIsFilterVisible(true)}
            >
              Open filters
            </button>
          )}
          <h2>Events</h2>
          <div className={styles.grid}>
            {filteredFiles.map(({ contributor, displayName }) => {
              return (
                <EventCards
                  key={contributor}
                  id={displayName}
                  title={displayName}
                />
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}

export default Events;
