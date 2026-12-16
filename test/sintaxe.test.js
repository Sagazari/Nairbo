'use strict';
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Um erro de sintaxe em qualquer script do navegador deixa o app preso no carregamento.
test('todos os scripts do navegador compilam', () => {
  const dir = path.join(__dirname, '..', 'public', 'js');
  for (const file of fs.readdirSync(dir)) new vm.Script(fs.readFileSync(path.join(dir, file), 'utf8'), { filename: file });
});
