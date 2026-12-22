const assert = require('node:assert/strict');
const fs = require('node:fs');
const { test } = require('node:test');
const ts = require('typescript');

function load(path, imports = {}) {
  const source = fs.readFileSync(require.resolve(path), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } });
  const loaded = { exports: {} };
  new Function('require', 'exports', 'module', outputText)(id => {
    assert(Object.hasOwn(imports, id), id);
    return imports[id];
  }, loaded.exports, loaded);
  return loaded.exports;
}

const types = load('../src/types/quiz.ts');
const { completedQuiz, formatQuizGrade, learningComponents, parseAttempt, parseGrade } = load('../src/data/learningQuiz.ts', {
  '../types/quiz': types,
});
test('presenta las trece notas posibles con dos decimales', () => {
  const expected = ['0,00','0,83','1,67','2,50','3,33','4,17','5,00','5,83','6,67','7,50','8,33','9,17','10,00'];
  assert.deepEqual(expected.map((_, count) => formatQuizGrade(count, 12)), expected);
});

test('cambia de rango en ambos sentidos alrededor de cada umbral y conserva su insignia', () => {
  const { xpRank, xpRanks } = load('../src/data/learningProgress.ts', {
    '../../lib/supabase': {}, './diagnosticComponents': {},
  });
  const expected = [0, 1000, 2500, 5000, 7500, 10000];
  assert.deepEqual(xpRanks.map(rank => rank.minimum), expected);
  assert.equal(xpRank(0).name, xpRanks[0].name);
  for (let i = 1; i < expected.length; i++) {
    assert.equal(xpRank(expected[i]).name, xpRanks[i].name);
    assert.equal(xpRank(expected[i] + 1).name, xpRanks[i].name);
    assert.equal(xpRank(expected[i] - 1).name, xpRanks[i - 1].name);
  }
  const { rankArtwork } = load('../src/components/AcademicArtwork.ts', Object.fromEntries(
    [...fs.readFileSync(require.resolve('../src/components/AcademicArtwork.ts'), 'utf8')
      .matchAll(/require\(['"](.+?)['"]\)/g)].map(match => {
        const file = require('node:path').resolve(__dirname, '../src/components', match[1]);
        assert.equal(fs.existsSync(file), true);
        return [match[1], file];
      })));
  assert.equal(new Set(xpRanks.map(rank => rankArtwork[rank.name])).size, 6);
});

const general = { mode: 'general', component: null };
test('el bloqueo de Abstracto pertenece solo a la modalidad correspondiente', () => {
  const { bookTarget } = load('../src/data/bookMode.ts');
  const pages = [0, 1, 2, 1, 0];
  const blocked = (specialty, weakest) => pages.map(page => bookTarget(page, specialty, weakest) === 'abstract');
  assert.deepEqual(blocked('math', 'abstract'), [false, false, true, false, false]);
  assert.deepEqual(blocked('abstract', 'math'), [false, true, false, true, false]);
});
const startedAt = '2026-12-08T12:00:00Z';
const completedAt = '2026-12-08T12:01:00Z';

function attempt(components = learningComponents) {
  const questions = Array.from({ length: 12 }, (_, index) => ({
    id: String(index + 1), component: components[index % components.length], subject: null,
    block: null, difficulty: 'Fácil', level: 1, imageUrl: null, prompt: 'Enunciado de prueba ' + index,
    options: ['C', 'B', 'D', 'A'].map(id => ({ id, text: 'Alternativa de prueba ' + id })),
  }));
  return { id: 'aaaa0000-0000-4000-8000-000000000001', guestToken: null, startedAt, questions };
}

test('valida doce preguntas distintas y la distribución de las tres modalidades', () => {
  const raw = attempt();
  assert.equal(parseAttempt(raw, general, false).questions.length, 12);
  for (const mode of ['specialty', 'weakness']) {
    for (const component of learningComponents) {
      assert.equal(parseAttempt(attempt([component]), { mode, component }, false).questions.length, 12);
    }
  }
  assert.throws(() => parseAttempt(attempt(['math']), general, false));
  assert.throws(() => parseAttempt(attempt(['abstract']), general, false));
  assert.throws(() => parseAttempt({ ...raw, questions: raw.questions.slice(1) }, general, false));
  raw.questions[1].id = '1';
  assert.throws(() => parseAttempt(raw, general, false));
});

test('conserva orden e identidad original de las alternativas y de un borrador', () => {
  const raw = attempt();
  const guestToken = 'aaaa0000-0000-4000-8000-000000000002';
  const draft = parseAttempt({ ...raw, guestToken, answers: { 1: 'C' } }, general, true);
  const restored = parseAttempt(JSON.parse(JSON.stringify(draft)), general, true);
  assert.deepEqual(restored, draft);
  assert.deepEqual(restored.questions[0].options.map(option => option.id), ['C', 'B', 'D', 'A']);
  assert.throws(() => parseAttempt(draft, general, false));
  assert.throws(() => parseAttempt({ ...draft, answers: { 2: 'D' } }, general, true));
  raw.questions[0].imageUrl = 'https://example.test/image';
  assert.throws(() => parseAttempt(raw, general, false));
});

test('califica por identificador original y conserva únicamente los componentes evaluados', () => {
  for (const request of [general, { mode: 'weakness', component: 'science' }]) {
    const quiz = parseAttempt(attempt(request.component ? [request.component] : undefined), request, false);
    const correctOptions = Object.fromEntries(quiz.questions.map(question => [question.id, 'C']));
    assert.throws(() => parseGrade({ completedAt, durationSeconds: 60, correctOptions: {} }, quiz));
    const grade = parseGrade({ completedAt, durationSeconds: 60, correctOptions }, quiz);
    for (const [correct, expected] of [[12, 100], [9, 75], [6, 50], [3, 25], [0, 0]]) {
      quiz.answers = Object.fromEntries(quiz.questions.map((q, i) => [q.id, i < correct ? 'C' : 'A']));
      const result = completedQuiz(quiz, request, grade);
      assert.equal(result.percentage, expected);
      assert.equal(result.correct, correct);
      assert.equal(result.incorrect, 12 - correct);
      assert.equal(result.components.length, request.component ? 1 : 4);
      assert.equal(result.components.reduce((sum, row) => sum + row.total, 0), 12);
      assert.equal(result.components.reduce((sum, row) => sum + row.correct, 0), correct);
    }
  }
});


test('promedia los rangos activos, con ascenso y descenso al cruzar medio nivel', () => {
  const { generalRank, generalRankTransition, activeRankComponents } = load('../src/data/learningProgress.ts', {
    '../../lib/supabase': {}, './diagnosticComponents': {},
  });
  const cases = [
    [[0,0,0,0],1,1], [[10000,0,0,0],2.25,2], [[10000,5000,2500,0],3.5,4],
    [[2500,2500,2500,2500],3,3], [[10000,10000,10000,10000],6,6], [[7500,5000,2500,1000],3.5,4],
  ];
  for (const [values, average, level] of cases) {
    const xp = Object.fromEntries(activeRankComponents.map((id,i) => [id,values[i]]));
    assert.equal(generalRank({...xp, abstract:10000}).average, average);
    assert.equal(generalRank(xp).level,level);
  }
  assert.equal(generalRank({abstract:10000}, [...activeRankComponents,'abstract']).level,2);
  const change = generalRankTransition({language:1000},{math:[999,1000]});
  assert.equal(change.before.level,1);
  assert.equal(change.after.level,2);
  assert.equal(generalRankTransition({language:1000},{math:[1000,999]}).after.level,1);
});

test('las vibraciones confirmadas son distintas, idempotentes y respetan la preferencia', async () => {
  let saved = null;
  const calls = [];
  const imports = {
    '@react-native-async-storage/async-storage': {getItem:async () => saved,setItem:async (_,v) => {saved=v;}},
    'react-native': {Platform:{OS:'ios'}},
    'expo-haptics': {
      NotificationFeedbackType:{Success:'success',Error:'error'},
      notificationAsync:async pattern => {calls.push(pattern);},
    },
  };
  const services = () => load('../src/utils/haptics.ts',imports);
  const { haptic, setHapticsEnabled } = services();
  await haptic('correct','attempt:1');
  await haptic('incorrect','attempt:1');
  await haptic('incorrect','attempt:2');
  await setHapticsEnabled(false);
  await services().haptic('correct','attempt:3');
  await setHapticsEnabled(true);
  imports['react-native'].Platform.OS='web';
  await haptic('correct','attempt:4');
  assert.deepEqual(calls,['success','error']);
});


test('la pulsación normal usa impacto medio en iOS y un efecto nativo firme en Android', async () => {
  const calls = [];
  const imports = {
    '@react-native-async-storage/async-storage': {getItem:async () => null},
    'react-native': {Platform:{OS:'ios'}},
    'expo-haptics': {
      ImpactFeedbackStyle:{Medium:'medium'},
      impactAsync:async effect => {calls.push(effect);},
      AndroidHaptics:{Context_Click:'context-click',Confirm:'confirm',Reject:'reject'},
      performAndroidHapticsAsync:async effect => {calls.push(effect);},
    },
  };
  const { haptic } = load('../src/utils/haptics.ts',imports);
  await haptic();
  imports['react-native'].Platform.OS='android';
  const android = load('../src/utils/haptics.ts',imports);
  await android.haptic();
  await android.haptic();
  await android.haptic('correct','a');
  await android.haptic('incorrect','b');
  assert.deepEqual(calls,['medium','context-click','confirm','reject']);
});


test('valida las cuatro combinaciones de texto e imagen y conserva las alternativas visuales', () => {
  const raw = attempt();
  const path = 'a'.repeat(64) + '.png';
  raw.questions[1].images = [path];
  raw.questions[2].options[0].images = [path];
  raw.questions[2].options[0].text = '';
  raw.questions[3].images = [path];
  raw.questions[3].prompt = '';
  raw.questions[3].options[1].images = [path];
  raw.questions[3].options[1].text = '';
  const parsed = parseAttempt(raw, general, false);
  assert.equal(parsed.questions[2].options[0].id, 'C');
  assert.deepEqual(parsed.questions[2].options[0].images, [path]);
  assert.deepEqual(parseAttempt(JSON.parse(JSON.stringify(parsed)), general, false), parsed);
  raw.questions[3].images = ['https://example.test/correct.png'];
  assert.throws(() => parseAttempt(raw, general, false));
});

test('acepta Abstracto y quince preguntas solo con distribución válida', () => {
  const raw = attempt();
  raw.questions.push(...Array.from({ length: 3 }, (_, i) => ({ ...raw.questions[i], id: String(13 + i), component: 'abstract' })));
  const parsed = parseAttempt(raw, general, false);
  const correctOptions = Object.fromEntries(parsed.questions.map(q => [q.id, 'C']));
  parsed.answers = correctOptions;
  const grade = parseGrade({ completedAt, durationSeconds: 60, correctOptions }, parsed);
  const result = completedQuiz(parsed, general, grade);
  assert.equal(result.total, 15);
  assert.equal(result.components.find(row => row.component === 'abstract').correct, 3);
  assert.equal(parseAttempt(attempt(['abstract']), { mode: 'specialty', component: 'abstract' }, false).questions.length, 12);
  raw.questions[14].component = 'science';
  assert.throws(() => parseAttempt(raw, general, false));
});
