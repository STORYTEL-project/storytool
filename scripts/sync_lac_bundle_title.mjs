import { writeFile } from "node:fs/promises";
import { getJson } from "../components/lac.mjs";

const eventId = "UBO_1111";
const handle = "hdl:11341/0000-0000-0000-43E3";

try {
  const bundle = await getJson(`bundles/${encodeURIComponent(handle)}/`);
  const title = bundle.BundleGeneralInfo?.BundleDisplayTitle;
  if (typeof title !== "string" || !title.trim()) {
    throw new Error(`BundleDisplayTitle is missing for ${handle}`);
  }

  const metadata = { eventId, handle, title: title.trim() };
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
