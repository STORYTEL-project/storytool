import bundle from "../src/lacBundleTitle.json" with { type: "json" };

const pagesOrigin = "https://storytel-project.github.io";
const storageOrigin = "https://rdsp.fds.uni-koeln.de";
const corsHeaders = {
  "Access-Control-Allow-Origin": pagesOrigin,
  "Cache-Control": "no-store",
  Vary: "Origin",
};

export function OPTIONS(request) {
  if (request.headers.get("Origin") !== pagesOrigin) {
    return new Response(null, { status: 403 });
  }
  return new Response(null, {
    status: 204,
    headers: {
      ...corsHeaders,
      "Access-Control-Allow-Methods": "GET",
      "Access-Control-Allow-Headers": "Range",
    },
  });
}

export async function GET(request) {
  if (request.headers.get("Origin") !== pagesOrigin) {
    return new Response(null, { status: 403 });
  }

  const id = new URL(request.url).searchParams.get("id");
  if (!bundle.videos.some((video) => video.id === id)) {
    return new Response(null, { status: 404, headers: corsHeaders });
  }

  try {
    const stream = await fetch(
      `https://lac.uni-koeln.de/api/v2/resources/${encodeURIComponent(id)}/stream/`,
      { redirect: "manual", signal: AbortSignal.timeout(8000) },
    );
    const location = stream.headers.get("Location");
    await stream.body?.cancel();
    if ([401, 403, 404, 429].includes(stream.status)) {
      return new Response(null, { status: stream.status, headers: corsHeaders });
    }
    if (stream.status !== 302 || !location || new URL(location).origin !== storageOrigin) {
      return new Response(null, { status: 502, headers: corsHeaders });
    }

    const range = request.headers.get("Range");
    const media = await fetch(location, {
      headers: range ? { Range: range } : undefined,
      redirect: "error",
      signal: request.signal,
    });
    const headers = new Headers(corsHeaders);
    for (const name of ["Content-Type", "Content-Length", "Content-Range", "Accept-Ranges"]) {
      const value = media.headers.get(name);
      if (value) headers.set(name, value);
    }
    return new Response(media.body, { status: media.status, headers });
  } catch {
    return new Response(null, { status: 502, headers: corsHeaders });
  }
}
