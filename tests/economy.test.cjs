const assert = require('node:assert/strict');
const fs = require('node:fs');
const { test } = require('node:test');
const ts = require('typescript');

// Load the production TypeScript in Node without importing React Native's styling runtime.
function load(name, dependencies) {
  const source = fs.readFileSync(require.resolve('../src/data/' + name), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } });
  const module = { exports: {} };
  new Function('require', 'exports', 'module', outputText)(id => {
    assert(Object.hasOwn(dependencies, id), `Dependencia no prevista: ${id}`);
    return dependencies[id];
  }, module.exports, module);
  return module.exports;
}

const catalog = load('shopCatalog.ts', { '../prisma': { prisma: {}, academicColors: {} } });
const rewards = load('chestRewards.ts', { './shopCatalog': catalog });
const { createEconomyRepository } = load('economyRepository.ts', {
  './shopCatalog': catalog, './chestRewards': rewards,
});
const { chestIds, chests, itemIds, weightTotal } = catalog;
const { drawRewards } = rewards;
const expected = {
  common: [475, 50, 475, 0, 0],
  special: [250, 250, 250, 250, 0],
  superior: [332, 332, 0, 332, 4],
};

function memory() {
  const rows = new Map();
  return {
    rows,
    failWrite: false,
    async getItem(key) { return rows.get(key) ?? null; },
    async setItem(key, value) {
      if (this.failWrite) throw new Error('Disco simulado no disponible');
      rows.set(key, value);
    },
  };
}

const totalItems = state => Object.values(state.inventory).reduce((sum, number) => sum + number, 0);

test('probabilidades exactas: los 1.000 tickets de cada cofre', () => {
  for (const [index, chest] of chestIds.entries()) {
    const observed = Object.fromEntries(itemIds.map(id => [id, 0]));
    assert.equal(Object.values(chests[chest].weights).reduce((sum, number) => sum + number, 0), weightTotal);
    for (let ticket = 0; ticket < weightTotal; ticket++) {
      const sample = drawRewards(chest, () => (ticket + 0.5) / weightTotal);
      assert.equal(sample.length, [3, 5, 7][index]);
      assert(sample.every(id => id === sample[0]));
      observed[sample[0]] += 1;
    }
    assert.deepEqual(itemIds.map(id => observed[id]), expected[chest]);
  }
  assert.equal(drawRewards('superior', () => 0.995)[0], 'xp_boost_2');
  assert.equal(drawRewards('superior', () => 0.996)[0], 'xp_boost_3');
  assert.equal(drawRewards('superior', () => 0.999999)[0], 'xp_boost_3');
  assert.throws(() => drawRewards('common', () => 1), RangeError);
  assert.throws(() => drawRewards('common', () => -0.1), RangeError);
});

test('simulación reproducible de 100.000 recompensas por cofre', () => {
  let seed = 1274;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32;
  for (const chest of chestIds) {
    const counts = Object.fromEntries(itemIds.map(id => [id, 0]));
    let samples = 0;
    while (samples < 100000) {
      for (const id of drawRewards(chest, random)) {
        if (samples >= 100000) break;
        counts[id]++;
        samples++;
      }
    }
    itemIds.forEach((id, index) => {
      const weight = expected[chest][index];
      if (weight === 0) assert.equal(counts[id], 0);
      else assert(Math.abs(counts[id] / samples - weight / weightTotal) < 0.006);
    });
    console.log(chest, Object.fromEntries(itemIds.map(id => [id, (counts[id] / 1000).toFixed(3) + '%'])));
  }
});

test('compras, acumulación, aislamiento y persistencia tras recrear el repositorio', async () => {
  const storage = memory();
  const repo = createEconomyRepository(storage, () => 0);
  const account = 'account:a';
  const other = 'account:b';
  const guest = 'guest:a';
  assert.equal(totalItems(await repo.load(account)), 0);
  assert.equal((await repo.load(account)).balance, 1000);
  for (const [chest, balance, count] of [['common', 850, 3], ['special', 600, 8], ['superior', 100, 15]]) {
    const bought = await repo.buy(account, chest);
    assert.equal(bought.balance, balance);
    assert.equal(totalItems(bought), count);
    const restored = createEconomyRepository(storage, () => 0.999);
    assert.deepEqual(await restored.load(account), bought);
    await repo.finish(account, bought.pending.id);
    assert.equal(totalItems(await repo.finish(account, bought.pending.id)), count);
  }
  await assert.rejects(repo.buy(account, 'common'), { code: 'insufficient' });
  assert.equal((await repo.load(account)).balance, 100);
  assert.equal(totalItems(await repo.load(account)), 15);
  assert.equal((await repo.load(other)).balance, 1000);
  assert.equal((await repo.load(guest)).balance, 1000);
  for (let index = 0; index < 2; index++) {
    const result = await repo.buy(guest, 'superior');
    await repo.finish(guest, result.pending.id);
  }
  assert.equal((await repo.load(guest)).balance, 0);
  assert.equal(totalItems(await repo.load(guest)), 14);
  await assert.rejects(repo.buy(guest, 'common'), { code: 'insufficient' });
  assert.equal((await repo.load(other)).balance, 1000);
});

test('pulsaciones simultáneas, error de almacenamiento y datos dañados', async () => {
  const storage = memory();
  let draws = 0, updates = 0;
  const repo = createEconomyRepository(storage, () => { draws++; return 0.42; });
  const identity = 'account:a';
  const unsubscribe = repo.subscribe(identity, () => { updates++; });
  const [first, duplicate] = await Promise.allSettled([repo.buy(identity, 'special'), repo.buy(identity, 'special')]);
  assert.equal(first.status, 'fulfilled');
  assert.equal(duplicate.status, 'rejected');
  assert.equal(duplicate.reason.code, 'pending');
  assert.equal(draws, 5);
  assert.equal(updates, 1);
  assert.equal((await repo.load(identity)).balance, 750);
  storage.failWrite = true;
  await assert.rejects(repo.finish(identity, first.value.pending.id), /Disco/);
  assert.deepEqual(await repo.load(identity), first.value);
  await assert.rejects(repo.buy('account:b', 'common'), /Disco/);
  assert.equal((await repo.load('account:b')).balance, 1000);
  assert.equal(totalItems(await repo.load('account:b')), 0);
  assert.equal(updates, 1);
  storage.failWrite = false;
  await repo.finish(identity, first.value.pending.id);
  unsubscribe();
  storage.rows.set('puntua:economy:v1:account:d', '{"balance":-200}');
  await assert.rejects(repo.buy('account:d', 'common'), /economía guardada/);
});
