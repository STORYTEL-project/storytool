const files = import.meta.glob("./metadata/*.json", {
  eager: true,
  import: "default",
  query: "?raw",
});
export const videos = import.meta.glob("./*.mp4", {
  eager: true,
  import: "default",
});

const getMetadataEntries = (event) => {
  if (!event) return [];

  if (Array.isArray(event)) {
    return event.filter(Boolean);
  }

  if (typeof event !== "object") {
    return [];
  }

  const nestedEntries = [event.story, event.video, event].filter(
    (candidate) => candidate && typeof candidate === "object",
  );

  return nestedEntries.flatMap((candidate) =>
    Array.isArray(candidate) ? candidate.filter(Boolean) : [candidate],
  );
};

const normalizeMetadataValue = (value) => {
  if (value === null || typeof value === "undefined") return "";
  if (Array.isArray(value)) return normalizeMetadataValue(value[0]);
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  if (typeof value === "object") {
    if (typeof value["@value"] !== "undefined") {
      return normalizeMetadataValue(value["@value"]);
    }
    if (typeof value["@id"] !== "undefined") {
      return normalizeMetadataValue(value["@id"]);
    }

    for (const nestedValue of Object.values(value)) {
      const candidate = normalizeMetadataValue(nestedValue);
      if (candidate) return candidate;
    }
  }

  return "";
};

export const getMetadataValue = (event, property) => {
  const metadataEntries = getMetadataEntries(event);

  for (const item of metadataEntries) {
    if (!item || typeof item !== "object") continue;

    const rawValue = Object.prototype.hasOwnProperty.call(item, property)
      ? item[property]
      : undefined;

    const value = normalizeMetadataValue(rawValue);
    if (value) return value;
  }

  return "";
};

export const getMetadataValues = (event, property) => {
  const metadataEntries = getMetadataEntries(event);

  return metadataEntries
    .flatMap((item) => {
      if (!item || typeof item !== "object") return [];

      const rawValue = Object.prototype.hasOwnProperty.call(item, property)
        ? item[property]
        : undefined;

      if (!rawValue) return [];

      const values = Array.isArray(rawValue) ? rawValue : [rawValue];

      return values.flatMap((value) => {
        const normalized = normalizeMetadataValue(value);
        if (!normalized) return [];

        return normalized
          .split(",")
          .map((part) => part.trim())
          .filter(Boolean);
      });
    })
    .filter(Boolean);
};

const getOriginalVideoId = (fileName, data) => {
  const metadataId =
    getMetadataValue(data?.video, "http://purl.org/dc/terms/identifier") ||
    getMetadataValue(data?.story, "http://purl.org/dc/terms/identifier");

  if (metadataId) {
    const normalized = String(metadataId).trim();
    if (normalized) return normalized.replace(/(?:_Story|_story)(?:[_-]?\d+)?$/i, "");
  }

  const baseName = fileName.replace(/\.json$/i, "");
  const storyMatch = baseName.match(/^(.*?)(?:_Story(?:[_-]?\d+)?|_story(?:[_-]?\d+)?)$/i);

  if (storyMatch?.[1]) {
    return storyMatch[1];
  }

  return baseName.split("_").slice(0, 2).join("_") || baseName;
};

export const events = Object.entries(files).map(([filePath, content]) => {
  const filename = filePath.split("/").pop();
  const baseName = filename.replace(/\.json$/i, "");

  let parsedData = [];
  let id = "";
  let storyId = baseName;

  try {
    parsedData = JSON.parse(content);
    storyId =
      getMetadataValue(parsedData?.story, "http://purl.org/dc/terms/identifier") ||
      baseName;
    id = getOriginalVideoId(baseName, parsedData);
  } catch {
    id = getOriginalVideoId(baseName, []);
    parsedData = [];
  }

  return {
    id,
    storyId,
    fileName: filename,
    data: parsedData,
  };
});


export const getEventById = (eventId) =>
  events.find(
    (event) => event.id === eventId || event.storyId === eventId,
  ) || null;

export const getVideoById = (storyId) => {
  const normalizedStoryId = String(storyId ?? "").trim();
  if (!normalizedStoryId) return null;

  const matchedEvent =
    events.find((event) => event.storyId === normalizedStoryId) ||
    events.find((event) => event.id === normalizedStoryId.replace(/(?:_story|-story)$/i, ""));

  const videoId = matchedEvent?.id || normalizedStoryId.replace(/(?:_story|-story)$/i, "");

  const videoEntry = Object.entries(videos).find(([filePath]) => {
    const filename = filePath.split("/").pop();
    return filename.startsWith(`${videoId}_`);
  });

  return videoEntry?.[1] || null;
};

export const filesByID = Object.values(
  events.reduce((groupedFiles, event) => {
    const id = event.id || getMetadataValue(event.data?.video, "http://purl.org/dc/terms/identifier");

    if (!id) return groupedFiles;

    if (!groupedFiles[id]) {
      groupedFiles[id] = {
        id,
        displayName: `${id}`,
        fileNames: [],
      };
    }

    groupedFiles[id].fileNames.push(event.fileName);
    return groupedFiles;
  }, {}),
);

const metadataPlaces = events
  .map((event) =>
    getMetadataValue(event.data?.story, "http://schema.org/EventVenue")
  )
  .filter(Boolean);

export const places = metadataPlaces.filter((term, index, array) => array.indexOf(term) === index);


const metadataGroup = events
  .map((event) =>
    getMetadataValue(event.data?.story, "http://schema.org/partySize")
  )
  .filter(Boolean);

const groupi = metadataGroup.filter((term, index, array) => array.indexOf(term) === index);
export const group = groupi
  .map((value) => Number.parseInt(value, 10))
  .filter((value) => !Number.isNaN(value))
  .sort((value1, value2) => value1 - value2);


const metadataLanguage = events
  .map((event) =>
    getMetadataValue(event.data?.story, "http://purl.org/dc/terms/language")
  )
  .filter(Boolean);

export const language = metadataLanguage.filter((term, index, array) => array.indexOf(term) === index);



const groupkeywords = [
  ...new Set(
    events
      .flatMap((event) =>
        getMetadataValues(event.data?.story, "http://schema.org/keywords"),
      )
      .filter(Boolean),
  ),
];

export const keywords = groupkeywords.filter((term, index, array) => array.indexOf(term) === index);