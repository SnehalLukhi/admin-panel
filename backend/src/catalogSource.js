import config from './config.js';

export const catalogSourceEnabled = () => Boolean(config.catalogSourceUrl && config.catalogSourceKey);

// Forwards a read request to the admin panel's catalog API and relays status + JSON body unchanged
// (the panel returns the same JSON shapes as this backend). The app's platform is passed on via x-platform.
export async function fetchCatalog(req, path) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(req.query)) if (typeof v === 'string') qs.set(k, v);
  const platform = (req.get('x-platform') || req.query.platform || '').toString().toLowerCase();
  const headers = { 'x-api-key': config.catalogSourceKey, accept: 'application/json' };
  if (platform) headers['x-platform'] = platform;
  const q = qs.toString();
  try {
    const r = await fetch(`${config.catalogSourceUrl}${path}${q ? `?${q}` : ''}`, { headers, signal: AbortSignal.timeout(8000) });
    return { status: r.status, body: await r.text() };
  } catch (e) {
    console.error('Catalog source unreachable:', e.message);
    return { status: 502, body: JSON.stringify({ error: { code: 'CATALOG_UNAVAILABLE', message: 'Catalog service is unavailable, try again later' } }) };
  }
}

export function relay(res, { status, body }, maxAge = 30) {
  res.status(status);
  res.set('Cache-Control', status === 200 ? `public, max-age=${maxAge}` : 'no-store');
  res.type('application/json').send(body);
}
