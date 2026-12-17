'use strict';

// Geração de voz da Nairbo. A chave fica exclusivamente no servidor.
function voiceConfig(env = process.env) {
  return {
    enabled: Boolean(env.ELEVENLABS_API_KEY && env.ELEVENLABS_VOICE_ID),
    model: 'eleven_multilingual_v2',
  };
}

module.exports = { voiceConfig };
