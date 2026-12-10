import { writeFile } from "node:fs/promises";
import { getJson } from "../components/lac.mjs";

const handle = "hdl:11341/0000-0000-0000-43E3";
const videoId = "019d0102-6b01-7992-b526-3f5570ddcb77";

try {
  const [bundle, video] = await Promise.all([
    getJson(`bundles/${encodeURIComponent(handle)}/`),
    getJson(`resources/${encodeURIComponent(videoId)}/`),
  ]);
  const title = bundle.BundleGeneralInfo?.BundleDisplayTitle;
  if (typeof title !== "string" || !title.trim()) {
    throw new Error(`BundleDisplayTitle is missing for ${handle}`);
  }

  if (video.uuid !== videoId || !video.mime_type?.startsWith("video/") || !video.file_name) {
    throw new Error(`Invalid video metadata for ${videoId}`);
  }

  const metadata = {
    eventId: handle.split("/").at(-1),
    handle,
    title: title.trim(),
    videos: [{ id: videoId, filename: video.file_name, analysisFile: "download.json" }],
  };
  await writeFile(
    new URL("../src/lacBundleTitle.json", import.meta.url),
    `${JSON.stringify(metadata, null, 2)}\n`,
    "utf8",
  );
  console.log(metadata.title);
} catch (error) {
  console.error(`Could not sync the LAC bundle title. ${error.message}`);
  process.exitCode = 1;
}
