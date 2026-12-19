'use strict';
// Tradução da interface: o texto-fonte é português do Brasil. A IA do chat NÃO passa por aqui.

const MAX_STRINGS = 60;
const MAX_LENGTH = 400;
const CODE = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8}){0,2}$/;

// Idiomas oferecidos (código BCP-47 → nome em inglês, usado no pedido ao modelo).
const LANGUAGES = {
  en: 'English', es: 'Spanish', fr: 'French', de: 'German', it: 'Italian', nl: 'Dutch', sv: 'Swedish', da: 'Danish', no: 'Norwegian', fi: 'Finnish', is: 'Icelandic',
  pl: 'Polish', cs: 'Czech', sk: 'Slovak', hu: 'Hungarian', ro: 'Romanian', bg: 'Bulgarian', el: 'Greek', hr: 'Croatian', sr: 'Serbian', sl: 'Slovenian', uk: 'Ukrainian', ru: 'Russian',
  lt: 'Lithuanian', lv: 'Latvian', et: 'Estonian', tr: 'Turkish', ar: 'Arabic', he: 'Hebrew', fa: 'Persian', ur: 'Urdu', hi: 'Hindi', bn: 'Bengali', ta: 'Tamil', te: 'Telugu', mr: 'Marathi',
  gu: 'Gujarati', pa: 'Punjabi', ne: 'Nepali', si: 'Sinhala', th: 'Thai', vi: 'Vietnamese', id: 'Indonesian', ms: 'Malay', fil: 'Filipino', zh: 'Chinese (Simplified)', 'zh-TW': 'Chinese (Traditional)',
  ja: 'Japanese', ko: 'Korean', sw: 'Swahili', af: 'Afrikaans', am: 'Amharic', ha: 'Hausa', yo: 'Yoruba', zu: 'Zulu', ca: 'Catalan', eu: 'Basque', gl: 'Galician', cy: 'Welsh', ga: 'Irish',
  sq: 'Albanian', hy: 'Armenian', az: 'Azerbaijani', ka: 'Georgian', kk: 'Kazakh', uz: 'Uzbek', mn: 'Mongolian', km: 'Khmer', lo: 'Lao', my: 'Burmese', 'pt-PT': 'European Portuguese', la: 'Latin',
};
const RTL = new Set(['ar', 'he', 'fa', 'ur']);

function languageName(code) { return LANGUAGES[code] || null; }

function cleanStrings(list) {
  if (!Array.isArray(list)) return [];
  return [...new Set(list.filter((s) => typeof s === 'string').map((s) => s.trim()).filter((s) => s && s.length <= MAX_LENGTH && /\p{L}/u.test(s)))].slice(0, MAX_STRINGS);
}

// Pede ao Gemini a tradução do lote inteiro de uma vez e valida o formato da resposta.
async function translateBatch({ keys, models, lang, strings, fetchImpl = fetch, base = 'https://generativelanguage.googleapis.com/v1beta' }) {
  const name = languageName(lang);
  const prompt = [
    `Translate these user-interface strings from Brazilian Portuguese into ${name}.`,
    'Rules: keep the meaning short and natural for an app UI; keep numbers, currency, emojis, punctuation, line breaks, placeholders like {x} or %s, and proper names unchanged (Nairbo, Nairbo AI, Empathic, Atrium, Moud, Fathic, Razo, Supabase, Render).',
    '"Chaves API" must become the standard term for API keys in the target language ("API Keys" in English).',
    'If a string is already in the target language, return it unchanged. Return ONLY a JSON array of strings with exactly the same length and order as the input.',
    'Input:', JSON.stringify(strings),
  ].join('\n');
  let last = '';
  for (const model of models) {
    for (const key of keys) {
      let r;
      try {
        r = await fetchImpl(`${base}/models/${encodeURIComponent(model)}:generateContent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.1, responseMimeType: 'application/json', responseSchema: { type: 'ARRAY', items: { type: 'STRING' } }, thinkingConfig: { thinkingLevel: 'MINIMAL', includeThoughts: false } },
          }),
          signal: AbortSignal.timeout(40000),
        });
      } catch (e) { last = String(e && e.message); break; }
      if (r.ok) {
        const data = await r.json().catch(() => ({}));
        const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
        let parsed; try { parsed = JSON.parse(text); } catch { parsed = null; }
        if (Array.isArray(parsed) && parsed.length === strings.length && parsed.every((x) => typeof x === 'string')) return parsed;
        last = 'resposta fora do formato'; break;
      }
      last = `HTTP ${r.status}`;
      if (r.status === 429) continue;
      break;
    }
  }
  const e = new Error('Translation failed: ' + last); e.provider = true; throw e;
}

// Cache em memória (compartilhado entre usuários): a mesma frase em português vira uma única chamada por idioma.
function createTranslator({ keys, models, fetchImpl, base, maxEntries = 40000 }) {
  const cache = new Map();
  const key = (lang, s) => lang + '\n' + s;
  return {
    size: () => cache.size,
    async translate(lang, rawStrings) {
      const strings = cleanStrings(rawStrings);
      const out = {}; const missing = [];
      for (const s of strings) { const hit = cache.get(key(lang, s)); if (hit !== undefined) out[s] = hit; else missing.push(s); }
      if (missing.length) {
        const done = await translateBatch({ keys: keys(), models, lang, strings: missing, fetchImpl, base });
        missing.forEach((s, i) => {
          const t = done[i].trim() || s;
          out[s] = t;
          if (cache.size >= maxEntries) cache.delete(cache.keys().next().value);
          cache.set(key(lang, s), t);
        });
      }
      return out;
    },
  };
}

module.exports = { LANGUAGES, RTL, CODE, MAX_STRINGS, languageName, cleanStrings, translateBatch, createTranslator };
