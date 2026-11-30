// Proxy IA pour l'app ENA — secret AI_KEY dans env Cloudflare (jamais dans le dépôt).
// Déployer: wrangler deploy ; wrangler secret put AI_KEY
const MODEL = 'llama-3.3-70b-versatile'; // Groq — rapide, gratuit jusqu'à un quota
const ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';

export default {
  async fetch(request, env) {
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,X-App-Key'
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (request.method !== 'POST')
      return json({ error: 'method not allowed' }, 405, cors);

    // Cle d'application publique (facultative) — simple garde-fou
    const key = request.headers.get('X-App-Key') || '';
    if (env.APP_KEY && key !== env.APP_KEY)
      return json({ error: 'unauthorized' }, 401, cors);

    try {
      const body = await request.json();
      if (!body.prompt || typeof body.prompt !== 'string')
        return json({ error: 'prompt requis' }, 400, cors);
      if (body.prompt.length > 60000)
        return json({ error: 'prompt trop long' }, 413, cors);

      const r = await fetch(ENDPOINT, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${env.AI_KEY}`,
          'Content-Type': 'application/json'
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
      const text = j.choices?.[0]?.message?.content || '';
      if (!text) return json({ error: j.error?.message || 'réponse IA vide' }, 502, cors);
      return json({ text }, 200, cors);
    } catch (e) {
      return json({ error: String(e && e.message || e) }, 500, cors);
    }
  }
};
function json(o, status, headers) {
  return new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', ...headers } });
}
