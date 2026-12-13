import type { VercelRequest, VercelResponse } from '@vercel/node';

type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };
type Provider = { name: string; key: string; base: string; model: string };

function providers(): Provider[] {
  const list: Provider[] = [];
  if (process.env.OPENAI_API_KEY) list.push({
    name: 'OpenAI', key: process.env.OPENAI_API_KEY,
    base: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
    model: process.env.OPENAI_MODEL || 'gpt-4o-mini'
  });
  if (process.env.OPENROUTER_API_KEY) list.push({
    name: 'OpenRouter', key: process.env.OPENROUTER_API_KEY,
    base: process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
    model: process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini'
  });
  return list;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
  const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  const messages = body?.messages as ChatMessage[] | undefined;
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > 40) {
    return res.status(400).json({ error: 'Send between 1 and 40 chat messages.' });
  }
  if (messages.some(m => !m || !['system','user','assistant'].includes(m.role) || typeof m.content !== 'string' || m.content.length > 12000)) {
    return res.status(400).json({ error: 'Invalid message format or message too long.' });
  }
  const configured = providers();
  if (!configured.length) return res.status(503).json({ error: 'No AI provider is configured. Add an API key in Vercel Environment Variables.' });

  const failures: string[] = [];
  for (const provider of configured) {
    try {
      const response = await fetch(`${provider.base.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${provider.key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: provider.model, messages, temperature: 0.5 })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        failures.push(`${provider.name}: ${data?.error?.message || `HTTP ${response.status}`}`);
        continue;
      }
      const answer = data?.choices?.[0]?.message?.content;
      if (typeof answer !== 'string' || !answer.trim()) {
        failures.push(`${provider.name}: empty or unsupported response`);
        continue;
      }
      return res.status(200).json({ answer, provider: provider.name, model: provider.model, fallbackUsed: failures.length > 0 });
    } catch (error) {
      failures.push(`${provider.name}: ${error instanceof Error ? error.message : 'connection failed'}`);
    }
  }
  return res.status(502).json({ error: 'All configured AI providers failed. Your conversation remains saved locally.', details: failures });
}

