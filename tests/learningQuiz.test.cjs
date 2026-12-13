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
