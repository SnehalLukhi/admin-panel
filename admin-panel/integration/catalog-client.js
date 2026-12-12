// Usage (any Node >= 18 backend, just URL + key):
//
//   import { catalog } from "./catalog-client.js";
//   const api = catalog("https://your-admin-domain.com", "YOUR_CATALOG_API_KEY");
//   const categories = await api.categories("android");      // "android" | "ios" | omit
//   const items = await api.items("wedding", 1, 20);          // slug, page, limit
//
// Keep the key on the server; never put it in a browser/mobile app.

export function catalog(baseUrl, apiKey) {
  const base = baseUrl.replace(/\/+$/, "") + "/api/v1";

  async function get(path, platform) {
    const res = await fetch(base + path, {
      headers: { "x-api-key": apiKey, ...(platform ? { "x-platform": platform } : {}) },
      signal: AbortSignal.timeout(10000),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body?.error?.message || `Catalog API ${res.status}`);
    return body;
  }

  return {
    categories: (platform) => get("/categories", platform),
    category: (slug, platform) => get(`/categories/${encodeURIComponent(slug)}`, platform),
    items: (slug, page = 1, limit = 20, platform) =>
      get(`/categories/${encodeURIComponent(slug)}/items?page=${page}&limit=${limit}`, platform),
  };
}
