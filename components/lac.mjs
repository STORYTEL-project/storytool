#!/usr/bin/env node
// lac.mjs — solo richieste GET alla Language Archive Cologne API v2
// Richiede Node.js 18+ (fetch nativo, nessuna dipendenza).
//
// Uso:
//   node lac.mjs list collections
//   node lac.mjs list bundles
//   node lac.mjs get collections <identifier>
//   node lac.mjs get bundles <identifier>
//   node lac.mjs get resources <identifier>              (metadati)
//   node lac.mjs download <resource-identifier> [dest]   (file, es. video)
//
// Record riservati: serve un token JWT, passato così (opzionale per i record pubblici):
//   export LAC_TOKEN="..."
// Il token si ottiene nel browser: login su /saml2/login/, poi nello Swagger
// "auth" -> /auth/session-token/ -> Try it out -> Execute. Scade dopo 1 ora.

import { createWriteStream } from "node:fs";
import { mkdir } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import path from "node:path";

const ORIGIN = (process.env.LAC_ORIGIN ?? "https://lac.uni-koeln.de").replace(/\/$/, "");
const BASE = `${ORIGIN}/api/v2`;
const TOKEN = process.env.LAC_TOKEN;

function resolveUrl(input) {
  return /^https?:\/\//i.test(input) ? input : `${BASE}/${input.replace(/^\//, "")}`;
}

// Il token viene inviato solo all'host dell'API, mai a host terzi (es. storage con URL firmati).
async function get(input, accept = "application/json") {
  const url = resolveUrl(input);
  const headers = { Accept: accept };
  if (TOKEN && new URL(url).origin === new URL(ORIGIN).origin) {
    headers.Authorization = `Bearer ${TOKEN}`;
  }
  const res = await fetch(url, { headers });
  if (res.ok) return res;
  if (res.status === 401 || res.status === 403) {
    throw new Error(`Accesso negato (${res.status}): record riservato o token scaduto. Imposta LAC_TOKEN.`);
  }
  if (res.status === 404) throw new Error(`Non trovato (404): ${url}`);
  throw new Error(`HTTP ${res.status} ${res.statusText} per ${url}`);
}

export async function getJson(input) {
  return (await get(input)).json();
}

// Se la lista è paginata in stile DRF ("results" + "next"), raccoglie tutte le pagine.
// Se la struttura è diversa, adattala guardando la risposta reale.
export async function getAll(input) {
  const items = [];
  let next = input;
  while (next) {
    const data = await getJson(next);
    if (Array.isArray(data)) return items.concat(data);
    if (!Array.isArray(data.results)) return data;
    items.push(...data.results);
    next = data.next ?? null;
  }
  return items;
}

function filenameFromHeader(res) {
  const cd = res.headers.get("content-disposition") ?? "";
  const star = /filename\*=UTF-8''([^;]+)/i.exec(cd);
  if (star) return path.basename(decodeURIComponent(star[1]));
  const plain = /filename="?([^";]+)"?/i.exec(cd);
  return plain ? path.basename(plain[1]) : null;
}

// GET /resources/{identifier}/content/ -> salva il file in streaming
export async function downloadResource(identifier, dest) {
  const res = await get(`resources/${identifier}/content/`, "*/*");
  if (!res.body) throw new Error("Risposta senza corpo");
  const name = filenameFromHeader(res) ?? String(identifier).replace(/[^\w.-]+/g, "_");
  let target = dest ?? path.join("downloads", name);
  if (dest && (dest.endsWith("/") || dest.endsWith(path.sep))) target = path.join(dest, name);
  await mkdir(path.dirname(path.resolve(target)), { recursive: true });
  await pipeline(Readable.fromWeb(res.body), createWriteStream(target));
  console.log(`Salvato: ${target}`);
  return target;
}

function usage() {
  console.error(
    [
      "Uso:",
      "  node lac.mjs list <collections|bundles>",
      "  node lac.mjs get <collections|bundles|resources> <identifier>",
      "  node lac.mjs download <resource-identifier> [destinazione]",
    ].join("\n")
  );
  process.exit(1);
}

async function main() {
  const [cmd, a, b] = process.argv.slice(2);
  if (cmd === "list" && (a === "collections" || a === "bundles")) {
    console.log(JSON.stringify(await getAll(`${a}/`), null, 2));
  } else if (cmd === "get" && ["collections", "bundles", "resources"].includes(a) && b) {
    console.log(JSON.stringify(await getJson(`${a}/${b}/`), null, 2));
  } else if (cmd === "download" && a) {
    await downloadResource(a, b);
  } else {
    usage();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
