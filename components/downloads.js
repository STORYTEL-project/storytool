const escapeXml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

export function saveFile(content, filename, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function buildElan({ name, tiers }) {
  const slots = [];
  const slotId = (time) => {
    slots.push(Math.round(time * 1000));
    return `ts${slots.length}`;
  };

  let annotationCounter = 0;
  const tierXml = tiers
    .filter((tier) => tier.items.length > 0)
    .map(({ id, items }) => {
      const annotations = items
        .map(({ start, end, text }) => {
          annotationCounter += 1;
          return `      <ANNOTATION>
        <ALIGNABLE_ANNOTATION ANNOTATION_ID="a${annotationCounter}" TIME_SLOT_REF1="${slotId(start)}" TIME_SLOT_REF2="${slotId(end)}">
          <ANNOTATION_VALUE>${escapeXml(text)}</ANNOTATION_VALUE>
        </ALIGNABLE_ANNOTATION>
      </ANNOTATION>`;
        })
        .join("\n");
      return `  <TIER LINGUISTIC_TYPE_REF="default-lt" TIER_ID="${escapeXml(id)}">
${annotations}
  </TIER>`;
    })
    .join("\n");

  const timeSlots = slots
    .map((value, i) => `    <TIME_SLOT TIME_SLOT_ID="ts${i + 1}" TIME_VALUE="${value}"/>`)
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<ANNOTATION_DOCUMENT AUTHOR="storytool" DATE="${new Date().toISOString()}" FORMAT="3.0" VERSION="3.0">
  <HEADER MEDIA_FILE="" TIME_UNITS="milliseconds">
    <PROPERTY NAME="source">${escapeXml(name)}</PROPERTY>
  </HEADER>
  <TIME_ORDER>
${timeSlots}
  </TIME_ORDER>
${tierXml}
  <LINGUISTIC_TYPE GRAPHIC_REFERENCES="false" LINGUISTIC_TYPE_ID="default-lt" TIME_ALIGNABLE="true"/>
</ANNOTATION_DOCUMENT>
`;
}
