const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, x-site-password",
  "Access-Control-Max-Age": "86400",
};

export function withCors(response) {
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    response.headers.set(key, value);
  }
  return response;
}

export function corsJson(body, init) {
  return withCors(Response.json(body, init));
}

export function corsPreflight() {
  return withCors(new Response(null, { status: 204 }));
}
