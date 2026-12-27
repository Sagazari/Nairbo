'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { ageFrom } = require('../src/auth');

test('idade em anos completos e datas inválidas', () => {
  const now = new Date('2026-12-27T12:00:00Z');
  assert.equal(ageFrom('2008-12-27', now), 18);
  assert.equal(ageFrom('2008-12-28', now), 17);
  for (const bad of ['', '2026-02-30', '2030-01-01', '27/12/2000', '1800-01-01']) assert.equal(ageFrom(bad, now), null);
});
