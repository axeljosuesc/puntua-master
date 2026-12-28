const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const code = require('node:fs').readFileSync('src/data/adaptiveEngine.ts','utf8');
const api = {};
new Function('exports',ts.transpileModule(code,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(api);
const topics = ['math','language','social','science'].map(component =>
  ({component,subject:component,block:'A',attempts:0,last:null,mastery:.65,available:12}));
test('different diagnostic priors, coverage and immutable history',()=>{
  for(const weak of ['math','science']){
    const snapshot = {topics:topics.map(t=>t.component===weak?{...t,mastery:.3}:t),history:[{component:null,id:'past',sucres:20}]};
    const before=structuredClone(snapshot);
    const path=api.planRoute(snapshot);
    assert.equal(path[0].component,weak);
    assert.equal(new Set(path.map(t=>t.component)).size,4);
    assert.deepEqual(snapshot,before);
  }
});
test('spacing and rotation after completion',()=>{
  const history=[{component:'math'}];
  assert.notEqual(api.planRoute({topics,history})[0].component,'math');
  const practiced=[{...topics[0],last:'2026-01-01',attempts:4,mastery:.9}];
  for(const day of [2,16]){
    const route=api.planRoute({topics:practiced,history},Date.UTC(2026,0,day));
    assert.equal(route[0].kind,day===2?'Avance':'Repaso');
  }
});

test('avoid an area without enough questions and combine small blocks',()=>{
  const small={...topics[0],available:6};
  assert.deepEqual(api.planRoute({topics:[small],history:[]}),[]);
  assert.equal(api.planRoute({topics:[small,{...small,block:'B'}],history:[]}).length,2);
});
