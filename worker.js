// Proxy IA pour l'app ENA — clé Groq injectée au déploiement (hors du dépôt GitHub).
// Format Service Worker (compatible API PUT application/javascript).
const AI_KEY = '__AI_KEY__';
const MODEL = 'qwen/qwen3.8-27b';
const ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const UA = 'Mozilla/5.0 (compatible; ENA-IA/1.0)';

addEventListener('fetch', event => event.respondWith(handle(event.request)));

async function handle(request) {
  const cors = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,X-App-Key'
  };
  if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (request.method !== 'POST') return json({ error: 'method not allowed' }, 405, cors);
  try {
    const body = await request.json();
    if (!body.prompt || typeof body.prompt !== 'string') return json({ error: 'prompt requis' }, 400, cors);
    if (body.prompt.length > 60000) return json({ error: 'prompt trop long' }, 413, cors);
    const r = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + AI_KEY,
        'Content-Type': 'application/json',
        'User-Agent': UA,
        'Accept': 'application/json'
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: 'system', content: 'Tu es un pédagogue professionnel. Réponds uniquement en français, en utilisant le format de lignes H:, H2:, - demandé.' },
          { role: 'user', content: body.prompt }
        ],
        temperature: 0.4,
        max_tokens: 8000
      })
    });
    const j = await r.json();
    const text = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content || '';
    if (!text) return json({ error: (j.error && j.error.message) || 'réponse IA vide' }, 502, cors);
    return json({ text }, 200, cors);
  } catch (e) {
    return json({ error: String(e && e.message || e) }, 500, cors);
  }
}
function json(o, status, headers) {
  return new Response(JSON.stringify(o), { status, headers: Object.assign({ 'Content-Type': 'application/json' }, headers) });
}
