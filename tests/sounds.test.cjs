const assert = require('node:assert/strict');
const fs = require('node:fs');
const { test } = require('node:test');
const ts = require('typescript');

function fixture(storage = new Map()) {
  const plays = [];
  let released = 0;
  let onState;
  let current;
  const source = fs.readFileSync(require.resolve('../src/utils/sounds.ts'), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } });
  const imports = {
    '@react-native-async-storage/async-storage': { __esModule: true, default: {
      getItem: async key => storage.get(key) ?? null, setItem: async (key, value) => storage.set(key,value)
    }},
    'expo-audio': {
      createAudioPlayer(asset) {
        current = { asset, playing: false, volume: 1,
          replace(value) { this.asset = value; },
          play() { this.playing = true; plays.push(this.asset); },
          pause() { this.playing = false; },
          remove() { released++; this.playing = false; },
        };
        return current;
      }
    },
    'react-native': { AppState: { currentState: 'active', addEventListener(_, listener) { onState = listener; } } },
    '../../assets/sonidos/sources': { soundAssets: { tap: 1, selection: 2, correct: 3, reward: 4, chest: 5 } }
  };
  const loaded = { exports: {} };
  new Function('require', 'exports', 'module', outputText)(name => imports[name], loaded.exports, loaded);
  return { service: loaded.exports, plays, releases: () => released, state: value => onState(value) };
}

test('sonidos confirmados idempotentes, sin superponer pulsaciones con recompensas', async () => {
  const { service, plays } = fixture();
  await service.sound('tap');
  await service.sound('correct', 'question-1');
  await service.sound('correct', 'question-1');
  await service.sound('tap');
  await service.sound('reward', 'reward-1');
  assert.deepEqual(plays,[1,3,4]);
});

test('preferencia de sonido persiste y detiene el audio en segundo plano', async () => {
  const storage = new Map();
  const a = fixture(storage);
  await a.service.sound('chest', 'opening-1');
  await a.service.setSoundsEnabled(false);
  assert.equal(a.releases(),1);
  await a.service.sound('correct', 'question-1');
  assert.deepEqual(a.plays,[5]);
  const b = fixture(storage);
  assert.equal(await b.service.getSoundsEnabled(),false);
  await b.service.setSoundsEnabled(true);
  await b.service.sound('reward','claim-1');
  b.state('background');
  await b.service.sound('correct','question-2');
  assert.deepEqual(b.plays,[4]);
  b.state('active');
  await b.service.sound('correct','question-2');
  assert.deepEqual(b.plays,[4,3]);
});
