// Cloudflare Pages Function: serves /models/* from the R2 bucket bound as MODELS
// (see wrangler.toml), so STLs of any size load from the site's own address.

const TYPES = { stl: 'model/stl' };

export async function onRequest({ request, params, env }) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  const decode = (s) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  };
  const key = (Array.isArray(params.path) ? params.path : [params.path]).map(decode).join('/');
  if (!key || key.includes('..')) return new Response('Not found', { status: 404 });

  const object =
    request.method === 'HEAD'
      ? await env.MODELS.head(key)
      : await env.MODELS.get(key, { onlyIf: request.headers, range: request.headers });
  if (!object) return new Response('Not found', { status: 404 });

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('ETag', object.httpEtag);
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Cache-Control', 'public, max-age=86400');
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', TYPES[key.split('.').pop().toLowerCase()] || 'application/octet-stream');
  }

  if (request.method === 'HEAD') {
    headers.set('Content-Length', String(object.size));
    return new Response(null, { headers });
  }
  // onlyIf matched (e.g. If-None-Match): R2 returns metadata without a body.
  if (!('body' in object)) return new Response(null, { status: 304, headers });

  if (request.headers.has('Range') && object.range && 'offset' in object.range) {
    const { offset, length = object.size - offset } = object.range;
    headers.set('Content-Range', `bytes ${offset}-${offset + length - 1}/${object.size}`);
    return new Response(object.body, { status: 206, headers });
  }
  return new Response(object.body, { headers });
}
