'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildSystemPrompt } = require('../src/ai-prompt');

function prompt() {
  return buildSystemPrompt({
    user: { name: 'Estudante' },
    today: '2026-12-16',
    data: { setup: {}, prefs: {}, rooms: [], channels: [] },
  });
}

test('prompt da Nairbo inclui protocolo de qualidade e revisão antes de responder', () => {
  const p = prompt();
  assert.match(p, /Padrão máximo de qualidade/);
  assert.match(p, /revisão crítica antes de enviar/);
  assert.match(p, /Nunca simule execução nem invente resultado/);
  assert.match(p, /lista interna de requisitos/);
});

test('Nairbo Study ensina com adaptação, prática e recuperação ativa', () => {
  const p = prompt();
  assert.match(p, /Nairbo Study/);
  assert.match(p, /recuperação ativa/);
  assert.match(p, /identifique lacunas de aprendizagem/i);
  assert.match(p, /corrigir, seja gentil e específico/i);
});

test('prompt define exatamente nove formatos de quiz compatíveis com a interface', () => {
  const p = prompt();
  assert.match(p, /EXATAMENTE nove blocos independentes/);
  for (const label of [
    'Diagnóstico rápido', 'Conceitos essenciais', 'Verdade ou mito',
    'Complete a ideia', 'Relacione os conceitos', 'Ordem correta',
    'Interpretação', 'Aplicação prática', 'Desafio final',
  ]) assert.ok(p.includes(label), 'Formato ausente: ' + label);
  assert.match(p, /"type":"quiz"/);
  assert.match(p, /Não invente campos como image, timer, matching ou drag-and-drop/);
});

test('prompt mantém o contexto da conta e as permissões', () => {
  const p = prompt();
  assert.match(p, /Contexto desta conta/);
  assert.match(p, /Permissões/);
  assert.match(p, /Nome de quem fala com você: Estudante/);
});
