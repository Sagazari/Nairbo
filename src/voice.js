'use strict';

// Voz da Nairbo. As chaves ficam exclusivamente no servidor.
function voiceConfig(env = process.env) {
  return {
    enabled: Boolean(env.ELEVENLABS_API_KEY && env.ELEVENLABS_VOICE_ID),
    model: 'eleven_multilingual_v2',
  };
}

// Emojis e símbolos não devem ser falados.
const EMOJI = /[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200D\uFE0E\uFE0F\u20E3]/gu;
// Número por extenso em português (0 a 999 bilhões), para a voz não "soletrar" dígitos.
const U = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
const T = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const C = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
function below1000(n) {
  if (n === 100) return 'cem'; if (n < 20) return U[n];
  const c = Math.floor(n / 100), r = n % 100; const parts = [];
  if (c) parts.push(C[c]);
  if (r) parts.push(r < 20 ? U[r] : T[Math.floor(r / 10)] + (r % 10 ? ' e ' + U[r % 10] : ''));
  return parts.join(' e ');
}
function words(n) {
  if (!Number.isInteger(n) || n < 0 || n >= 1e12) return String(n); if (n < 1000) return below1000(n);
  const scales = [[1e9, 'bilhão', 'bilhões'], [1e6, 'milhão', 'milhões'], [1e3, 'mil', 'mil']]; const parts = []; let rest = n;
  for (const [v, one, many] of scales) { const q = Math.floor(rest / v); if (q) { parts.push({ q, text: v === 1e3 && q === 1 ? 'mil' : below1000(q) + ' ' + (q === 1 ? one : many) }); rest -= q * v; } }
  if (rest) parts.push({ q: rest, text: below1000(rest) });
  return parts.map((p, i) => (i === 0 ? p.text : ((p.q < 100 || p.q % 100 === 0) && i === parts.length - 1 ? ' e ' : ' ') + p.text)).join('');
}
const asNumber = (str) => Number(String(str).replace(/\./g, '').replace(',', '.'));
function money(str) {
  const v = asNumber(str); if (!Number.isFinite(v)) return str; const reais = Math.floor(v), cents = Math.round((v - reais) * 100);
  const a = reais ? `${words(reais)} ${reais === 1 ? 'real' : 'reais'}` : ''; const b = cents ? `${words(cents)} ${cents === 1 ? 'centavo' : 'centavos'}` : '';
  return [a, b].filter(Boolean).join(' e ') || 'zero reais';
}
// Deixa o texto natural para falar: sem markdown, links ou símbolos, com valores e números por extenso e pausas nas listas.
function humanizeForSpeech(text) {
  let t = String(text || '');
  // Grafia fonética apenas no áudio; a resposta escrita mantém as marcas.
  t = t.replace(/\bNairboo?\b/gi, 'Nêirbo').replace(/\bEmpathic\b/gi, 'Empétchiqui');
  t = t.replace(/```[\s\S]*?```/g, ' (trecho de código omitido). ').replace(/`([^`]+)`/g, '$1');
  t = t.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/https?:\/\/\S+/g, 'o link').replace(/www\.\S+/g, 'o site');
  t = t.replace(/^\s{0,3}#{1,6}\s*(.+)$/gm, '$1.').replace(/(\*\*|__|~~)/g, '').replace(/(^|\s)[*_](\S[^*_\n]*?)[*_](?=\s|[.,!?]|$)/g, '$1$2');
  t = t.replace(/^\s*(?:[-*•]|\d+[.)])\s+/gm, '').replace(/^\s*>\s?/gm, '').replace(/\|/g, ', ').replace(/^[-=_]{3,}$/gm, '');
  t = t.replace(/R\$\s?(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?|\d+(?:,\d{1,2})?)/g, (_, v) => money(v));
  t = t.replace(/(\d+(?:,\d+)?)\s?%/g, (_, v) => (v.includes(',') ? v.replace(',', ' vírgula ') : words(Number(v))) + ' por cento');
  t = t.replace(/\b(\d{1,2})h(\d{2})?\b/g, (_, h, m) => `${words(+h)} ${+h === 1 ? 'hora' : 'horas'}${m && +m ? ' e ' + words(+m) : ''}`);
  t = t.replace(/\b(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?\b/g, (all, i, d) => { const n = Number(i.replace(/\./g, '')); if (!Number.isFinite(n) || n >= 1e12) return all; return words(n) + (d ? ' vírgula ' + d.split('').map((x) => U[+x]).join(' ') : ''); });
  const abbr = [[/\bex\.:?/gi, 'por exemplo'], [/\betc\.?/gi, 'etcétera'], [/\bobs\.:?/gi, 'observação'], [/\bDr\./g, 'doutor'], [/\bDra\./g, 'doutora'], [/\bSr\./g, 'senhor'], [/\bSra\./g, 'senhora'], [/\bp\/\b/g, 'para'], [/\bvc\b/gi, 'você'], [/\btb\b/gi, 'também'], [/\bpq\b/gi, 'porque'], [/\bIA\b/g, 'I A'], [/\bAPI\b/g, 'A P I'], [/\bPIX\b/gi, 'pix'], [/&/g, ' e '], [/\s\/\s/g, ' ou '], [/\s+-\s+/g, ', '], [/…|\.{3,}/g, '… ']];
  for (const [re, to] of abbr) t = t.replace(re, to);
  t = t.replace(/\n{2,}/g, '. ').replace(/\n/g, ', ').replace(/([.!?…:;])\s*,\s*/g, '$1 ').replace(/\s+([,.!?;:])/g, '$1').replace(/([,;:])\1+/g, '$1').replace(/\.{2,}(?!\.)/g, '.');
  return t;
}
const cleanSpeechText = (text, max = 5000) => humanizeForSpeech(String(text || '').replace(EMOJI, '')).replace(/\s{2,}/g, ' ').trim().slice(0, max);

// Traduz a resposta da ElevenLabs em uma mensagem que diz o que realmente aconteceu.
// O plano grátis bloqueia chamadas feitas de servidores/proxy (como o Render) com "detected_unusual_activity".
function explainElevenLabs(status, detail = '') {
  const text = String(detail || '');
  if (/unusual[_ ]activity|abuse|proxy|vpn/i.test(text)) return { code: 'unusual_activity', message: 'A ElevenLabs bloqueou o plano grátis por "atividade incomum": ela recusa chamadas vindas de servidores como o Render. Só um plano pago libera.' };
  if (/quota[_ ]exceeded|exceeds your quota|character/i.test(text) && status !== 404) return { code: 'quota', message: 'Os créditos da ElevenLabs acabaram neste mês.' };
  if (/paid_plan_required|payment_required|library voice|voice.*(free|plan)/i.test(text)) return { code: 'paid_voice', message: 'Esta voz da ElevenLabs exige plano pago. Escolha uma voz padrão da sua conta.' };
  if (status === 401 || status === 403) return { code: 'auth', message: 'A chave da ElevenLabs foi recusada. Confira ELEVENLABS_API_KEY no Render.' };
  if (status === 404) return { code: 'voice_not_found', message: 'O ID da voz não foi encontrado. Confira ELEVENLABS_VOICE_ID no Render.' };
  if (status === 402) return { code: 'payment', message: 'A conta da ElevenLabs está sem créditos ou exige plano pago.' };
  if (status === 429) return { code: 'rate', message: 'Limite da ElevenLabs atingido. Tente de novo em instantes.' };
  return { code: 'provider', message: 'A ElevenLabs recusou o pedido.' };
}

// Reconhecimento de fala de reserva com a mesma chave Gemini do chat (áudio WAV 16 kHz mono).
async function geminiTranscribe({ keys, wav, models, fetchImpl = fetch, base = 'https://generativelanguage.googleapis.com/v1beta' }) {
  let last = '';
  for (const model of models) {
    for (const key of keys) {
      let r;
      try {
        r = await fetchImpl(`${base}/models/${encodeURIComponent(model)}:generateContent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [
              { text: 'Transcreva exatamente o que foi dito neste áudio, em português do Brasil. Responda somente com a transcrição, sem comentários. Se não houver fala, responda com texto vazio.' },
              { inlineData: { mimeType: 'audio/wav', data: wav.toString('base64') } },
            ] }],
            generationConfig: { temperature: 0, thinkingConfig: { thinkingLevel: 'MINIMAL', includeThoughts: false } },
          }),
          signal: AbortSignal.timeout(30000),
        });
      } catch (e) { last = String(e && e.message); break; }
      if (r.ok) {
        const data = await r.json().catch(() => ({}));
        const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
        return text;
      }
      last = `HTTP ${r.status}`;
      if (r.status === 429) continue;          // outra chave pode ser de outro projeto
      if (r.status === 404) break;             // modelo indisponível: próximo modelo
      if (r.status >= 400 && r.status < 500) break;
    }
  }
  const e = new Error('Gemini transcription failed: ' + last); e.provider = true; throw e;
}

// Whisper large-v3-turbo na Groq: plano grátis sem cartão (GROQ_API_KEY). Muito rápido e bom em português.
const SILENCE_GHOSTS = /^(obrigad[oa]\.?|tchau\.?|\.+|legendas? .*|amara\.org.*|obrigado por assistir.*)$/i;
async function groqTranscribe({ key, wav, model = 'whisper-large-v3-turbo', fetchImpl = fetch, base = 'https://api.groq.com/openai/v1' }) {
  const form = new FormData();
  form.append('file', new Blob([wav], { type: 'audio/wav' }), 'speech.wav');
  form.append('model', model);
  form.append('language', 'pt');
  form.append('temperature', '0');
  form.append('response_format', 'json');
  form.append('prompt', 'Conversa em português do Brasil com a assistente Nairbo.');
  const r = await fetchImpl(`${base}/audio/transcriptions`, { method: 'POST', headers: { Authorization: `Bearer ${key}` }, body: form, signal: AbortSignal.timeout(30000) });
  if (!r.ok) { const e = new Error('Groq transcription failed: HTTP ' + r.status); e.status = r.status; throw e; }
  const data = await r.json().catch(() => ({}));
  const text = String(data.text || '').trim();
  return SILENCE_GHOSTS.test(text) ? '' : text;
}


let voiceCache = { at: 0, list: [] };
// Vozes pt-BR do catálogo Falcon 2.1 da chave configurada (cache de 1 hora).
async function murfVoices({ key, fetchImpl = fetch }) {
  if (!key) return [];
  if (Date.now() - voiceCache.at < 3600_000 && voiceCache.list.length) return voiceCache.list;
  const r = await fetchImpl('https://api.murf.ai/v1/speech/voices?model=falcon-2.1', { headers: { 'api-key': key }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) { const e = new Error('Murf voice catalog failed: HTTP ' + r.status); e.status = r.status; throw e; }
  const data = await r.json().catch(() => []); const all = Array.isArray(data) ? data : (Array.isArray(data.voices) ? data.voices : []);
  const list = all.filter((v) => v.locale === 'pt-BR' || v.supportedLocales?.['pt-BR']).map((v) => ({ id: v.voiceId || v.displayName, name: v.displayName || v.voiceId, gender: v.gender || '', style: v.description || '' })).filter((v) => v.id);
  voiceCache = { at: Date.now(), list }; return list;
}

async function murfSynthesize({ key, text, voiceId = 'Benicio', locale = 'pt-BR', fetchImpl = fetch, base = 'https://global.api.murf.ai/v1/speech' }) {
  if (!key) throw new Error('Configure MURF_API_KEY no Render.');
  const clean = cleanSpeechText(text, 3000);
  if (!clean) throw new Error('Digite um texto para transformar em voz.');
  // Resolve the exact Falcon 2.1 voice ID from this API key's own catalog.
  // The catalog is model-specific; do not assume a Gen3 ID is valid for Falcon.
  const catalogResponse = await fetchImpl('https://api.murf.ai/v1/speech/voices?model=falcon-2.1', {
    method: 'GET',
    headers: { 'api-key': key },
    signal: AbortSignal.timeout(15000),
  });
  if (!catalogResponse.ok) {
    const detail = await catalogResponse.text().catch(() => '');
    const error = new Error(`Murf voice catalog failed: HTTP ${catalogResponse.status}${detail ? ' — ' + detail.slice(0, 250) : ''}`);
    error.status = catalogResponse.status;
    error.detail = detail.slice(0, 500);
    throw error;
  }
  const catalog = await catalogResponse.json().catch(() => []);
  const voices = Array.isArray(catalog) ? catalog : (Array.isArray(catalog.voices) ? catalog.voices : []);
  // Falcon 2.1 uses plain actor names (e.g. "Benício"), not locale-prefixed Gen3 IDs.
  // Accept saved aliases such as "pt-BR-benicio", then match the exact catalog entry.
  const normalizeVoiceName = (value) => String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('en-US')
    .trim()
    .replace(/^pt-br-/, '');
  const wantedVoice = normalizeVoiceName(voiceId);
  const selected = voices.find((voice) =>
    normalizeVoiceName(voice.voiceId) === wantedVoice ||
    normalizeVoiceName(voice.displayName) === wantedVoice
  );
  if (!selected) {
    const available = voices
      .filter((voice) => voice.locale === 'pt-BR' || voice.supportedLocales?.['pt-BR'])
      .map((voice) => voice.voiceId || voice.displayName)
      .filter(Boolean);
    const error = new Error(`A voz "${voiceId}" não aparece no catálogo Falcon 2.1 desta chave Murf. Vozes pt-BR disponíveis: ${available.join(', ') || 'nenhuma retornada'}.`);
    error.status = 400;
    throw error;
  }
  const supported = selected.supportedLocales && Object.keys(selected.supportedLocales);
  if (locale && supported?.length && !supported.includes(locale) && selected.locale !== locale) {
    const error = new Error(`A voz ${selected.voiceId} não oferece o idioma ${locale}. Idiomas disponíveis: ${supported.join(', ')}.`);
    error.status = 400;
    throw error;
  }
  const response = await fetchImpl(`${base}/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'api-key': key },
    body: JSON.stringify({ text: clean, voiceId: selected.voiceId || voiceId, locale, model: 'falcon-2.1', format: 'MP3' }),
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    const error = new Error(`Murf TTS falhou: HTTP ${response.status}${detail ? ' — ' + detail.slice(0, 300) : ''}`);
    error.status = response.status;
    error.detail = detail.slice(0, 500);
    throw error;
  }
  return Buffer.from(await response.arrayBuffer());
}

module.exports = { humanizeForSpeech, voiceConfig, cleanSpeechText, explainElevenLabs, geminiTranscribe, groqTranscribe, murfSynthesize, murfVoices };
