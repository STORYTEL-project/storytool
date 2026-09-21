const files = import.meta.glob("./*.jsonld", {
  eager: true,
  import: "default",
  query: "?raw",
});

export const videos = import.meta.glob("./*.mp4", {
  eager: true,
  import: "default",
});

export const getMetadataValue = (event, property) => {
  if (!Array.isArray(event) || !event.length) return "";

  const item = event[0];
  const rawValue = item?.[property];

  if (!rawValue) return "";

  const firstValue = Array.isArray(rawValue) ? rawValue[0] : rawValue;

  if (typeof firstValue === "string") return firstValue;
  if (firstValue && typeof firstValue === "object") {
    if (typeof firstValue["@value"] !== "undefined") {
      return firstValue["@value"];
    }
    if (typeof firstValue["@id"] !== "undefined") {
      return firstValue["@id"];
    }
  }

  return "";
};

export const getMetadataValues = (event, property) => {
  if (!Array.isArray(event) || !event.length) return [];

  const rawValue = event[0]?.[property];
  if (!rawValue) return [];

  const values = Array.isArray(rawValue) ? rawValue : [rawValue];

  return values
    .flatMap((value) => {
      if (typeof value === "string") {
        return value
          .split(",")
          .map((part) => part.trim())
          .filter(Boolean);
      }
      if (value && typeof value === "object") {
        const text = value["@value"] ?? value["@id"] ?? "";
        return typeof text === "string"
          ? text
              .split(",")
              .map((part) => part.trim())
              .filter(Boolean)
          : [];
      }
      return [];
    })
    .filter(Boolean);
};

export const events = Object.entries(files).map(([filePath, content]) => {
  const filename = filePath.split("/").pop();
  const baseName = filename.split(".").slice(0, -1).join(".");
  const id = baseName.split("_")[0];

  try {
    return {
      id,
      fileName: filename,
      data: JSON.parse(content),
    };
  } catch {
    return {
      id,
      fileName: filename,
      data: [],
    };
  }
});

export const keywords = [
  ...new Set(
    events
      .flatMap((event) =>
        getMetadataValues(event.data, "http://schema.org/keywords"),
      )
      .filter(Boolean),
  ),
];

export const getEventById = (eventId) =>
  events.find((event) => event.id === eventId) || null;

export const getVideoById = (storyId) => {
  const eventId = storyId?.replace(/(?:_story|-story)$/i, "");
  if (!eventId) return null;

  const videoEntry = Object.entries(videos).find(([filePath]) => {
    const filename = filePath.split("/").pop();
    return filename.startsWith(`${eventId}_`);
  });

  return videoEntry?.[1] || null;
};

let nextContributorNumber = 100000;

export const filesByContributor = Object.values(
  events.reduce((groupedFiles, event) => {
    const contributor = getMetadataValue(
      event.data,
      "http://schema.org/contributor"
    );

    if (!contributor) return groupedFiles;

    if (!groupedFiles[contributor]) {
      const eventType = event.fileName.split("-")[0];

      groupedFiles[contributor] = {
        contributor,
        displayName: `${nextContributorNumber++}_${eventType}`,
        fileNames: [],
      };
    }

    groupedFiles[contributor].fileNames.push(event.fileName);
    return groupedFiles;
  }, {})
);

const metadataPlaces = events
  .map((event) =>
    getMetadataValue(event.data, "http://schema.org/EventVenue")
  )
  .filter(Boolean);

export const places = metadataPlaces.filter((term, index, array) => array.indexOf(term) === index);


const metadataGroup = events
  .map((event) =>
    getMetadataValue(event.data, "http://schema.org/partySize")
  )
  .filter(Boolean);

const groupi = metadataGroup.filter((term, index, array) => array.indexOf(term) === index);
export const group = groupi
  .map((value) => Number.parseInt(value, 10))
  .filter((value) => !Number.isNaN(value))
  .sort((value1, value2) => value1 - value2);


const metadataLanguage = events
  .map((event) =>
    getMetadataValue(event.data, "https://datacite-metadata-schema.readthedocs.io/en/4.7/properties/language/")
  )
  .filter(Boolean);

export const language = metadataLanguage.filter((term, index, array) => array.indexOf(term) === index);


