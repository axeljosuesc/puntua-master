const assert = require('node:assert/strict');
const fs = require('node:fs');
const { test } = require('node:test');
const ts = require('typescript');

function fixture(storage = new Map()) {
  const plays = [];
  const warmed = [];
  let released = 0;
  let onState;
  let current;
  let finish;
  const source = fs.readFileSync(require.resolve('../src/utils/sounds.ts'), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } });
  const imports = {
    '@react-native-async-storage/async-storage': { __esModule: true, default: {
      getItem: async key => storage.get(key) ?? null, setItem: async (key, value) => storage.set(key,value)
    }},
    'expo-audio': {
      preload: async asset => { warmed.push(asset); },
      createAudioPlayer(asset) {
        current = { asset, playing: false, volume: 1,
          addListener(_, listener) { finish = () => listener({didJustFinish:true}); },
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
  return { service: loaded.exports, plays, warmed, finish: () => finish(), releases: () => released, state: value => onState(value) };
}

test('sonidos confirmados idempotentes, sin superponer pulsaciones con recompensas', async () => {
  const { service, plays, warmed } = fixture();
  await service.sound('tap');
  assert.deepEqual(warmed, [1, 2, 3, 4, 5]);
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

test('la navegación y las respuestas respetan sonido y vibración de forma independiente', async () => {
  const calls = [];
  let soundsEnabled = true;
  let vibrationsEnabled = true;
  const source = fs.readFileSync(require.resolve('../src/utils/interaction.ts'), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } });
  const imports = {
    './sounds': {
      sound: async (...args) => { if (soundsEnabled) calls.push(['sound', ...args]); },
    },
    './haptics': {
      haptic: async (...args) => { if (vibrationsEnabled) calls.push(['haptic', ...args]); },
    },
  };
  const api = {};
  new Function('require', 'exports', outputText)(name => imports[name], api);
  await api.interaction('tap', 'nav-1', 'navigation');
  await api.interaction('correct', 'correct-1');
  await api.interaction('incorrect', 'incorrect-1');
  vibrationsEnabled = false;
  await api.interaction('incorrect', 'incorrect-2');
  await api.interaction('selection');
  soundsEnabled = false;
  await api.interaction('incorrect');
  vibrationsEnabled = true;
  await api.interaction('correct', 'answer-1');
  assert.deepEqual(calls, [
    ['sound', 'navigation', 'nav-1'],
    ['haptic', 'tap', 'nav-1'],
    ['sound', 'correct', 'correct-1'],
    ['haptic', 'correct', 'correct-1'],
    ['sound', 'incorrect', 'incorrect-1'],
    ['haptic', 'incorrect', 'incorrect-1'],
    ['sound', 'incorrect', 'incorrect-2'],
    ['sound', 'selection', undefined],
    ['haptic', 'correct', 'answer-1'],
  ]);
});

for (const count of [3,5,7]) test('entrega secuencial de '+count+' premios', async () => {
  const {service,plays,finish} = fixture();
  await service.sound('chest','a:open');
  for(let i=1;i<count;i++) {
    await service.sound('chest','a:reward:'+i);
    await service.sound('chest','a:reward:'+i);
    await service.sound('tap');
  }
  await service.sound('chest','a:summary');
  await service.sound('chest','a:summary');
  assert.deepEqual(plays,[5]);
  for(let i=0;i<count;i++) finish();
  assert.deepEqual(plays,Array(count+1).fill(5));
  finish();
  await service.sound('reward','mission');
  assert.equal(plays.at(-1),4);
});
