const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const ts = require('typescript');

function load(name) {
  const source = readFileSync(join(__dirname, '../src/theme', name + '.ts'), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } });
  const result = { exports: {} };
  new Function('exports', outputText)(result.exports);
  return result.exports;
}

const { oceanBlue } = load('colors');
const { createThemePreference, themePreferenceKey } = load('preference');

test('recupera la apariencia del dispositivo y usa oscuro como respaldo', async () => {
  for (const [stored, expected] of [[null, 'dark'], ['auto', 'dark'], ['dark', 'dark'], ['light', 'light'], ['system', 'system']]) {
    const repository = createThemePreference({
      getItem: async key => {
        assert.equal(key, themePreferenceKey);
        return stored;
      },
    });
    assert.equal(await repository.load(), expected);
  }
  const unavailable = createThemePreference({ getItem: async () => { throw Error('sin almacenamiento'); } });
  assert.equal(await unavailable.load(), 'dark');
});


test('conserva la última selección al reiniciar y permite guardar tras un fallo', async () => {
  const persisted = new Map();
  let unblock;
  const gate = new Promise(resolve => { unblock = resolve; });
  const writes = [];
  const storage = {
    getItem: async key => persisted.get(key) ?? null,
    async setItem(key, mode) {
      writes.push(mode);
      if (writes.length === 1) {
        await gate;
        throw Error('sin almacenamiento');
      }
      persisted.set(key, mode);
    },
  };
  const repository = createThemePreference(storage);
  const first = assert.rejects(repository.save('light'), /sin almacenamiento/);
  const second = repository.save('dark');
  const third = repository.save('light');
  await Promise.resolve();
  assert.deepEqual(writes, ['light']);
  unblock();
  await Promise.all([first, second, third]);
  assert.deepEqual(writes, ['light', 'dark', 'light']);
  assert.equal(await createThemePreference(storage).load(), 'light');
});

function luminance(color) {
  const channels = color.slice(1).match(/../g).map(hex => parseInt(hex, 16) / 255);
  const linear = channels.map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

function contrast(a, b) {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

for (const [mode, c] of Object.entries(oceanBlue)) {
  test('contraste de texto y controles de Ocean Blue ' + mode, () => {
    const textPairs = [
      ['botón', c.primaryText, c.primary],
      ['botón presionado', c.primaryText, c.primaryPressed],
      ['pestaña activa', c.navigationActiveText, c.navigationActive],
      ['pestaña inactiva', c.navigationInactive, c.navigationBackground],
      ['respuesta correcta', c.correctionText, c.correct],
      ['respuesta incorrecta', c.correctionText, c.incorrect],
      ['deshabilitado', c.disabledText, c.disabled],
      ['artículo', c.rewardIcon, c.itemBackgrounds.fifty_fifty],
      ['moneda', c.rewardIcon, c.gold],
      ...c.options.map((background, index) => ['alternativa ' + index, c.textPrimary, background]),
      ...[c.background, c.surface, c.surfaceElevated, c.surfaceSecondary].flatMap(background =>
        ['textPrimary', 'textSecondary', 'textMuted', 'accentText', 'reward', 'success', 'error', 'streak']
          .map(name => [name, c[name], background])),
    ];
    for (const [name, fg, bg] of textPairs) {
      const value = contrast(fg, bg);
      assert.ok(value >= 4.5, name + ' mide ' + value.toFixed(2));
    }
    for (const bg of [c.background, c.surface, ...c.options]) {
      assert.ok(contrast(c.focus, bg) >= 3, 'borde de selección sobre ' + bg);
    }
    assert.ok(contrast(c.controlBorder, c.background) >= 3, 'borde de campo');
  });
}
