import lacBundleTitle from "./lacBundleTitle.json";

export const getEventPath = (eventId) => `/events/${encodeURIComponent(eventId)}`;
export const getVideoPath = (eventId, videoId) =>
  `${getEventPath(eventId)}/${encodeURIComponent(videoId)}`;

const files = import.meta.glob("./metadata/*.json", {
  eager: true,
  import: "default",
  query: "?raw",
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
  const metadataId = getMetadataValue(
    data?.video,
    "http://purl.org/dc/terms/identifier",
  );

  if (metadataId) {
    return String(metadataId).trim().replace(/(?:_Video|-Video)$/i, "");
  }

  return fileName.replace(/\.json$/i, "").replace(/(?:_Video|-Video)$/i, "");
};

export const events = Object.entries(files).map(([filePath, content]) => {
  const filename = filePath.split("/").pop();
  const baseName = filename.replace(/\.json$/i, "");

  let parsedData = [];
  let id = "";
  let videoId = baseName;

  try {
    parsedData = JSON.parse(content);
    videoId =
      getMetadataValue(parsedData?.video, "http://purl.org/dc/terms/identifier") ||
      baseName;
    id = getOriginalVideoId(baseName, parsedData);
  } catch {
    id = getOriginalVideoId(baseName, []);
    parsedData = [];
  }

  return {
    id,
    videoId,
    fileName: filename,
    data: parsedData,
  };
});


export const getEventById = (eventId) =>
  events.find(
    (event) => event.id === eventId || event.videoId === eventId,
  ) || null;

const groupedEvents = new Map();
for (const event of events) {
  if (!event.id) continue;

  if (!groupedEvents.has(event.id)) {
    groupedEvents.set(event.id, {
      id: event.id,
      displayName: event.id,
      videos: [],
      fileNames: [],
    });
  }

  const group = groupedEvents.get(event.id);
  const videoId = event.videoId;
  if (!group.videos.some((video) => video.id === videoId)) {
    group.videos.push({ id: videoId, metadataId: event.videoId });
  }
  group.fileNames.push(event.fileName);
}

const localBundle = groupedEvents.get(lacBundleTitle.eventId);
groupedEvents.set(lacBundleTitle.eventId, {
  id: lacBundleTitle.eventId,
  displayName: lacBundleTitle.title,
  videos: lacBundleTitle.videos,
  fileNames: localBundle?.fileNames ?? [],
});

export const filesByID = [...groupedEvents.values()];
export const getEventGroup = (eventId) => groupedEvents.get(eventId);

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
