import { handleApiRequest } from '../dashboard/lib/api.mjs';

export default async function handler(req, res) {
  const url = new URL(req.url, `https://${req.headers.host || 'localhost'}`);
  const query = Object.fromEntries(url.searchParams.entries());
  let body = {};
  if (req.method === 'POST' || req.method === 'PUT') {
    if (typeof req.body === 'object' && req.body !== null) {
      body = req.body;
    } else {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      try { body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { body = {}; }
    }
  }
  await handleApiRequest(req, res, url.pathname, query, body);
}
