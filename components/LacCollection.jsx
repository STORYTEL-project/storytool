import { useEffect, useState } from "react";

// Base URL dell'API. In sviluppo, se il browser blocca le richieste per CORS,
// imposta VITE_LAC_API_BASE=/lac-api e usa il proxy di Vite (vedi vite.config.js).
const API_BASE = import.meta.env.VITE_LAC_API_BASE ?? "https://lac.uni-koeln.de/api/v2";
const VIDEO_PROXY = import.meta.env.VITE_LAC_VIDEO_PROXY;

// Hook: GET <API_BASE>/<path> con annullamento automatico quando il componente
// si smonta o cambia il percorso.
export function useLacGet(path, { token } = {}) {
  const [state, setState] = useState({ data: null, loading: Boolean(path), error: null });

  useEffect(() => {
    if (!path) {
      setState({ data: null, loading: false, error: null });
      return;
    }

    const controller = new AbortController();
    setState({ data: null, loading: true, error: null });

    fetch(`${API_BASE}/${path}`, {
      headers: {
        Accept: "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      signal: controller.signal,
    })
      .then((res) => {
        if (res.status === 401 || res.status === 403) {
          throw new Error("Record riservato: serve un token valido.");
        }
        if (res.status === 404) throw new Error("Record non trovato.");
        if (!res.ok) throw new Error(`Errore HTTP ${res.status}.`);
        return res.json();
      })
      .then((data) => setState({ data, loading: false, error: null }))
      .catch((err) => {
        if (err.name === "AbortError") return;
        const message =
          err instanceof TypeError
            ? "Richiesta bloccata dal browser (probabile CORS): usa un proxy, vedi vite.config.js."
            : err.message;
        setState({ data: null, loading: false, error: message });
      });

    return () => controller.abort();
  }, [path, token]);

  return state;
}

// Dettaglio di una collezione: GET /collections/{identifier}/
// Per ora mostra il JSON grezzo: sostituisci <pre> con i campi reali
// quando hai visto la struttura della risposta.
export default function LacCollection({ identifier, token }) {
  const { data, loading, error } = useLacGet(
    identifier ? `collections/${identifier}/` : null,
    { token }
  );

  if (loading) return <p>Caricamento…</p>;
  if (error) return <p role="alert">{error}</p>;
  if (!data) return null;

  return <pre style={{ overflow: "auto" }}>{JSON.stringify(data, null, 2)}</pre>;
}

// Elenco delle collezioni: GET /collections/
export function LacCollectionList({ token }) {
  const { data, loading, error } = useLacGet("collections/", { token });

  if (loading) return <p>Caricamento…</p>;
  if (error) return <p role="alert">{error}</p>;

  // Se l'API è paginata in stile DRF i record sono in data.results, altrimenti data è l'array.
  const items = Array.isArray(data) ? data : data?.results ?? [];
  return <pre style={{ overflow: "auto" }}>{JSON.stringify(items, null, 2)}</pre>;
}

// Video in streaming: GET /resources/{identifier}/stream/
// Metadati della risorsa: GET /resources/{identifier}/
//
// Il tag <video> non può inviare l'header Authorization, quindi lo streaming
// funziona direttamente solo per le risorse pubbliche. Il token viene invece
// inviato nella chiamata dei metadati.
import { forwardRef } from "react";

export const LacVideo = forwardRef(function LacVideo(
  { resourceId, children, onError, ...videoProps },
  ref,
) {
  const [failedVideo, setFailedVideo] = useState(null);

  if (!resourceId) return null;
  const resourcePath = `/resources/${encodeURIComponent(resourceId)}/stream/`;
  const proxyUrl = VIDEO_PROXY ? new URL(VIDEO_PROXY) : null;
  proxyUrl?.searchParams.set("id", resourceId);

  return (
    <>
      <video
        ref={ref}
        crossOrigin={proxyUrl ? "anonymous" : undefined}
        src={proxyUrl?.href ?? `${API_BASE}${resourcePath}`}
        preload="metadata"
        {...videoProps}
        onError={(event) => {
          setFailedVideo(resourceId);
          onError?.(event);
        }}
      >
        {children}
      </video>
      {failedVideo === resourceId && (
        <p role="status">
          The video couldn’t play here.{" "}
          <a href={`https://lac.uni-koeln.de/api/v2${resourcePath}`} target="_blank" rel="noopener noreferrer">
            Open the video on LAC
          </a>
        </p>
      )}
    </>
  );
});


