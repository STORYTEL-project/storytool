import { useState } from "react";
import styles from "./Events.module.css";
import {
  events,
  filesByID,
  getMetadataValue,
  getMetadataValues,
  places,
  group,
  language,
  keywords,
} from "../src/eventsData";



const languageProperty = "http://purl.org/dc/terms/language";
const placeProperty = "http://schema.org/EventVenue";
const groupProperty = "http://schema.org/partySize";
const keywordsProperty = "http://schema.org/keywords";

function GeneralFilter({
  selectedLanguages,
  selectedPlaces,
  selectedGroups,
  selectedKeywords,
  onLanguageChange,
  onPlaceChange,
  onGroupChange,
  onKeywordsChange,
  onClose,
}) {
  const [showAllKeywords, setShowAllKeywords] = useState(false);
  const [showAllLanguages, setShowAllLanguages] = useState(false);
  const [showAllPlaces, setShowAllPlaces] = useState(false);
  const countGroupsWithValue = (property, value, multiple = false) =>
    filesByID.filter(({ fileNames }) =>
      fileNames.some((fileName) => {
        const event = events.find((item) => item.fileName === fileName);
        if (!event) return false;

        const values = multiple
          ? getMetadataValues(event.data, property)
          : [getMetadataValue(event.data, property)];

        return values.some((eventValue) =>
          multiple
            ? eventValue === value
            : String(eventValue) === String(value),
        );
      }),
    ).length;

  return (
    <>
      <div className={styles.filterSection}>
        <div className={styles.filterHeader}>
          <h2>Event Filters</h2>
          <button
            type="button"
            className={styles.closePanel}
            onClick={onClose}
            aria-label="Close event filters"
          >
            <svg
              width="17"
              height="14"
              viewBox="0 0 17 14"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                opacity="0.2"
                d="M5 0.625V13.125H1.25C1.08424 13.125 0.925269 13.0592 0.808058 12.9419C0.690848 12.8247 0.625 12.6658 0.625 12.5V1.25C0.625 1.08424 0.690848 0.925269 0.808058 0.808058C0.925269 0.690848 1.08424 0.625 1.25 0.625H5Z"
                fill="black"
                stroke="black"
              />
              <path
                d="M15 0H1.25C0.918479 0 0.600537 0.131696 0.366116 0.366116C0.131696 0.600537 0 0.918479 0 1.25V12.5C0 12.8315 0.131696 13.1495 0.366116 13.3839C0.600537 13.6183 0.918479 13.75 1.25 13.75H15C15.3315 13.75 15.6495 13.6183 15.8839 13.3839C16.1183 13.1495 16.25 12.8315 16.25 12.5V1.25C16.25 0.918479 16.1183 0.600537 15.8839 0.366116C15.6495 0.131696 15.3315 0 15 0ZM1.25 1.25H4.375V12.5H1.25V1.25ZM15 12.5H5.625V1.25H15V12.5Z"
                fill="black"
                stroke="black"
              />
            </svg>
          </button>
        </div>

        <h4>Language</h4>
        {[...language].sort((a, b) => {
            const countA = countGroupsWithValue(languageProperty, a, true);
            const countB = countGroupsWithValue(languageProperty, b, true);

            return countB - countA || a.localeCompare(b);
          })
          .slice(0, showAllLanguages ? language.length : 5)
          .map((languageName) => (
          <div className={styles.filter} key={languageName}>
            <input
              type="checkbox"
              checked={selectedLanguages.includes(languageName)}
              onChange={() => onLanguageChange(languageName)}
            />
            <div>
              {languageName} (
              {countGroupsWithValue(languageProperty, languageName)})
            </div>
          </div>
        ))}
        <h4>Places</h4>
        {[...places].sort((a, b) => {
            const countA = countGroupsWithValue(placeProperty, a, true);
            const countB = countGroupsWithValue(placeProperty, b, true);

            return countB - countA || a.localeCompare(b);
          })
          .slice(0, showAllPlaces ? places.length : 5)
          .map((place) => (
          <div className={styles.filter} key={place}>
            <input
              type="checkbox"
              checked={selectedPlaces.includes(place)}
              onChange={() => onPlaceChange(place)}
            />
            <div>
              {place} ({countGroupsWithValue(placeProperty, place)})
            </div>
          </div>
        ))}
        {places.length > 5 && (
          <button className={styles.showMoreButton} onClick={() => setShowAllPlaces(!showAllPlaces)}>
            {showAllPlaces ? "See less" : "See more"}
          </button>
        )}

        <h4>Number of Participants</h4>
        {group.map((groupSize) => (
          <div className={styles.filter} key={groupSize}>
            <input
              type="checkbox"
              checked={selectedGroups.includes(groupSize)}
              onChange={() => onGroupChange(groupSize)}
            />
            <div>
              {groupSize} ({countGroupsWithValue(groupProperty, groupSize)})
            </div>
          </div>
        ))}
        {group.length > 5 && (
          <button className={styles.showMoreButton} onClick={() => setShowAllGroups(!showAllGroups)}>
            {showAllGroups ? "See less" : "See more"}
          </button>
        )}
        <h4>Keywords</h4>
        {[...keywords]
          .sort((a, b) => {
            const countA = countGroupsWithValue(keywordsProperty, a, true);
            const countB = countGroupsWithValue(keywordsProperty, b, true);

            return countB - countA || a.localeCompare(b);
          })
          .slice(0, showAllKeywords ? keywords.length : 5)
          .map((keyword) => (
            <div className={styles.filter} key={keyword}>
              <input
                type="checkbox"
                checked={selectedKeywords.includes(keyword)}
                onChange={() => onKeywordsChange(keyword)}
              />
              <div>
                {keyword} (
                {countGroupsWithValue(keywordsProperty, keyword, true)})
              </div>
            </div>
          ))}

        {keywords.length > 5 && (
          <button className={styles.showMoreButton} onClick={() => setShowAllKeywords(!showAllKeywords)}>
            {showAllKeywords ? "See less" : "See more"}
          </button>
        )}
      </div>
    </>
  );
}
export default GeneralFilter;
