'use strict';

// Adaptador OpenAI-compatible para provedores alternativos do Fathic.
// Mantém a interface interna Gemini para preservar o loop de ferramentas existente.
function lowerSchema(value) {
  if (Array.isArray(value)) return value.map(lowerSchema);
  if (!value || typeof value !== 'object') return value;
  const out = {};
  for (const [key, item] of Object.entries(value)) {
    if (key === 'type' && typeof item === 'string') out[key] = item.toLowerCase();
    else out[key] = lowerSchema(item);
  }
  return out;
}

function geminiToMessages(body) {
  const messages = [];
  const system = body.systemInstruction?.parts?.map((p) => p.text || '').filter(Boolean).join('\n');
  if (system) messages.push({ role: 'system', content: system });

  for (const item of body.contents || []) {
    const role = item.role === 'model' ? 'assistant' : 'user';
    const parts = item.parts || [];
    if (role === 'user') {
      const toolResponses = parts.filter((p) => p.functionResponse);
      if (toolResponses.length) {
        // As fotos do jogo vêm junto das respostas: vão logo depois, para o modelo enxergar.
        const shots = parts.filter((p) => p.inlineData && /^image\//i.test(p.inlineData.mimeType || ''))
          .map((p) => ({ type: 'image_url', image_url: { url: `data:${p.inlineData.mimeType};base64,${p.inlineData.data}` } }));
        for (const p of toolResponses) {
          const fr = p.functionResponse;
          messages.push({
            role: 'tool',
            tool_call_id: fr.id || `call_${fr.name}`,
            content: JSON.stringify(fr.response ?? {})
          });
        }
        if (shots.length) messages.push({ role: 'user', content: [{ type: 'text', text: 'Imagem devolvida pela ferramenta:' }, ...shots] });
        continue;
      }
    }

    const content = [];
    const toolCalls = [];
    for (const p of parts) {
      if (p.text) content.push({ type: 'text', text: p.text });
      if (p.inlineData && /^image\/(png|jpeg|webp|gif)$/i.test(p.inlineData.mimeType || '')) {
        content.push({
          type: 'image_url',
          image_url: { url: `data:${p.inlineData.mimeType};base64,${p.inlineData.data}` }
        });
      }
      if (p.inlineData && p.inlineData.mimeType === 'application/pdf') {
        content.push({ type: 'text', text: '[O anexo PDF não é compatível com este provedor alternativo; use o Gemini para analisar PDFs.]' });
      }
      if (p.functionCall) {
        const c = p.functionCall;
        toolCalls.push({
          id: c.id || `call_${c.name}`,
          type: 'function',
          function: { name: c.name, arguments: JSON.stringify(c.args || {}) }
        });
      }
    }
    const text = content.length === 0 ? null : content.length === 1 && content[0].type === 'text' ? content[0].text : content;
    if (toolCalls.length) messages.push({ role: 'assistant', content: text, tool_calls: toolCalls });
    else if (text !== null) messages.push({ role, content: text });
  }
  return messages;
}

function geminiToolsToOpenAI(tools) {
  const declarations = (tools || []).flatMap((group) => group.functionDeclarations || []);
  if (!declarations.length) return undefined;
  return declarations.map((f) => ({
    type: 'function',
    function: {
      name: f.name,
      description: f.description || '',
      parameters: lowerSchema(f.parameters || { type: 'OBJECT', properties: {} })
    }
  }));
}

async function openCompatibleStream({ provider, key, model, baseUrl, body, signal, profile }) {
  const messages = geminiToMessages(body);
  const tools = geminiToolsToOpenAI(body.tools);
  const payload = {
    model,
    messages,
    stream: true,
    ...(provider === 'Anthropic' ? {} : { temperature: 1 }), // o Claude recusa esse parâmetro
    max_tokens: profile.key === 'fathic' ? 16384 : 8192
  };
  if (tools?.length) {
    payload.tools = tools;
    payload.tool_choice = 'auto';
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), provider === 'Anthropic' ? 90000 : 15000);
  let response;
  try {
    response = await fetch(`${baseUrl.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.any([signal, controller.signal])
    });
  } finally {
    clearTimeout(timeout);
  }
  if (!response.ok) {
    const detail = (await response.text().catch(() => '')).slice(0, 2500);
    return { ok: false, status: response.status, detail, provider };
  }

  const encoder = new TextEncoder();
  const streamBody = (async function* () {
    const decoder = new TextDecoder();
    let buffer = '';
    const calls = new Map();
    for await (const chunk of response.body) {
      buffer += decoder.decode(chunk, { stream: true });
      let newline;
      while ((newline = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, newline).trim();
        buffer = buffer.slice(newline + 1);
        if (!line.startsWith('data:')) continue;
        const raw = line.slice(5).trim();
        if (!raw || raw === '[DONE]') continue;
        let event;
        try { event = JSON.parse(raw); } catch { continue; }
        const delta = event.choices?.[0]?.delta || {};
        if (typeof delta.content === 'string' && delta.content) {
          yield encoder.encode(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: delta.content }] } }] })}\n\n`);
        }
        for (const tc of delta.tool_calls || []) {
          const index = Number.isInteger(tc.index) ? tc.index : calls.size;
          const current = calls.get(index) || { id: '', name: '', arguments: '' };
          if (tc.id) current.id = tc.id;
          if (tc.function?.name) current.name += tc.function.name;
          if (tc.function?.arguments) current.arguments += tc.function.arguments;
          calls.set(index, current);
        }
      }
    }
    for (const [, call] of [...calls.entries()].sort((a, b) => a[0] - b[0])) {
      let args = {};
      try { args = JSON.parse(call.arguments || '{}'); } catch { args = { _invalid_arguments: call.arguments }; }
      const part = { functionCall: { id: call.id || `call_${call.name}`, name: call.name, args } };
      yield encoder.encode(`data: ${JSON.stringify({ candidates: [{ content: { parts: [part] } }] })}\n\n`);
    }
  })();
  return { ok: true, status: 200, body: streamBody, provider };
}

module.exports = { openCompatibleStream, geminiToMessages };
