const files = import.meta.glob("./*.jsonld", {
  eager: true,
  import: "default",
  query: "?raw",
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

export const getEventById = (eventId) =>
  events.find((event) => event.id === eventId) || null;
