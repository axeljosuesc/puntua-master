// Simulación de importación en PostgreSQL local, con una copia privada de referencia.
// NODE_PATH debe apuntar a una instalación local de @electric-sql/pglite.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { PGlite } = require('@electric-sql/pglite');
const [baselinePath, queuePath] = process.argv.slice(2);
if (!baselinePath || !queuePath) throw Error('Uso: node scripts/simulate_question_import.cjs <referencia.json> <cola.json>');

(async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]); create table storage.objects(bucket_id text,name text); alter table storage.objects enable row level security; create table public.preguntas(id bigint primary key,area text,materia text,bloque text,dificultad text,nivel_dificultad bigint,pregunta text,opcion_a text,opcion_b text,opcion_c text,opcion_d text,respuesta_correcta text,imagen_url text); alter table public.preguntas enable row level security; create policy lectura on public.preguntas for select using(true); grant all on public.preguntas to anon,authenticated; grant select(respuesta_correcta),update(respuesta_correcta) on public.preguntas to public; create table public.profiles(id uuid primary key,knowledge_area text); create table public.diagnostic_attempts(user_id uuid,id text,completed_at timestamptz,component_results jsonb);"
    );
    const baseline = JSON.parse(fs.readFileSync(baselinePath,'utf8'));
    await db.query('insert into public.preguntas select * from jsonb_populate_recordset(null::public.preguntas,$1::jsonb)', [JSON.stringify(baseline)]);
    const migrations = path.join(__dirname, '../supabase');
    for (const filename of fs.readdirSync(migrations).filter(n => /^(0[4-9]|1[0-6])_.*\.sql$/.test(n)).sort()) {
      await db.exec(fs.readFileSync(path.join(migrations,filename),'utf8'));
    }
    const count = async () => Number((await db.query('select count(*) n from public.preguntas')).rows[0].n);
    const rows = JSON.parse(fs.readFileSync(queuePath,'utf8')).filter(row => row.reviewStatus === 'approved');
    const importBatch = async (dryRun) => {
      const results = [];
      for (let i = 0; i < rows.length; i += 100) {
        const { rows: receipt } = await db.query('select puntua_quiz_private.import_questions($1::jsonb,$2::boolean) result',
          [JSON.stringify(rows.slice(i,i+100)), dryRun]);
        results.push(...receipt[0].result);
      }
      return results;
    };
    const probe = {
      sourceKey:'test:private', sourceReference:'test', topic:'test', subtopic:'test',
      explanation:'test', reviewReference:'test', reviewStatus:'approved',
      area:'Matemáticas', prompt:'Pregunta sintética para validación del importador',
      A:'uno', B:'dos', C:'tres', D:'cuatro', correct:'A', level:1, media:{}
    };
    const dry = async entries => (await db.query('select puntua_quiz_private.import_questions($1,true) receipt',[JSON.stringify(entries)])).rows[0].receipt;
    assert.equal((await dry([probe]))[0].status,'eligible');
    assert.equal((await dry([probe,{...probe,sourceKey:'other'}]))[1].reason,'duplicate_in_batch');
    assert.equal((await dry([{...probe,area:'Razonamiento Abstracto'}]))[0].status,'rejected');
    assert.equal((await dry([{...probe,media:{prompt:['example.png']}}]))[0].status,'rejected');
    assert.equal((await dry([{...probe,A:'dos'}]))[0].status,'rejected');
    assert.equal((await dry([{...probe,reviewStatus:'pending'}]))[0].status,'pending');
    assert.equal((await dry([{...probe,prompt:baseline[0].pregunta,area:baseline[0].area==='Matemáticas'?'Lengua y Literatura':'Matemáticas'}]))[0].status,'conflict');
    assert.equal(await count(),baseline.length);
    for (const role of ['anon','authenticated']) {
      for (const privilege of ['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN']) {
        assert.equal((await db.query("select has_table_privilege($1,'public.preguntas',$2) allowed",[role,privilege])).rows[0].allowed,false);
      }
      for (const privilege of ['SELECT','INSERT','UPDATE','REFERENCES']) {
        assert.equal((await db.query("select has_column_privilege($1,'public.preguntas','respuesta_correcta',$2) allowed",[role,privilege])).rows[0].allowed,false);
      }
    }
    const grouped = list => list.reduce((a,r) => ({ ...a, [r.status]: (a[r.status] ?? 0)+1 }), {});
    const initial = await count();
    const simulation = grouped(await importBatch(true));
    assert.equal(await count(), initial);
    const imported = grouped(await importBatch(false));
    assert.equal(await count(), initial + (imported.inserted ?? 0));
    const replayed = grouped(await importBatch(false));
    assert.equal(replayed.inserted ?? 0, 0);
    assert.equal(await count(), initial + (imported.inserted ?? 0));
    const originalRows = await db.query('select count(*) n from public.preguntas q join jsonb_populate_recordset(null::public.preguntas,$1::jsonb) b on q.id=b.id where to_jsonb(q)=to_jsonb(b)', [JSON.stringify(baseline)]);
    assert.equal(Number(originalRows.rows[0].n), initial);
    const levels = await db.query('select q.area, q.nivel_dificultad, count(*)::int n from public.preguntas q join puntua_quiz_private.question_sources s on q.id=s.question_id group by q.area,q.nivel_dificultad order by q.area,q.nivel_dificultad');
    console.log(JSON.stringify({initial, totalCandidates:rows.length, simulation, imported, replayed, final:await count(), preserved: initial, newByLevel:levels.rows},null,2));
    // Reuse the exact validation CTE from the existing adaptive selection RPC.
    const selection = fs.readFileSync(path.join(migrations,'07_adaptive_quizzes.sql'),'utf8');
    const cte = selection.slice(selection.indexOf('  with mapping'),selection.indexOf('  ), weighted as (')+3)
      .replace(/\bp_mode\b/g,"'general'").replace(/\bp_component\b/g,'null');
    const availability = await db.query(cte + " select area, count(*)::int total, count(*) filter(where id in (select question_id from puntua_quiz_private.question_sources))::int imported from valid where copies=1 and nivel_dificultad in (1,2,3) group by area order by area");
    assert.equal(availability.rows.reduce((sum,row)=>sum+row.imported,0),imported.inserted ?? 0);
    console.log(JSON.stringify({eligibleForAdaptiveSelection: availability.rows}));
    // Validate the existing RPC contract using the imported text bank.
    const account = 'aaaaaaaa-0000-4000-8000-000000000001';
    const second = 'aaaaaaaa-0000-4000-8000-000000000002';
    const authAs = async id => db.exec("reset role; set role " + (id ? "authenticated" : "anon") +
      "; set request.jwt.claim.sub='" + (id ?? '') + "'");
    const call = async (sql, args = []) => (await db.query('select ' + sql + ' result', args)).rows[0].result;
    const newIds = new Set((await db.query('select question_id::text id from puntua_quiz_private.question_sources')).rows.map(row => row.id));
    const keys = new Map((await db.query("select id::text id, upper(btrim(respuesta_correcta)) answer from public.preguntas")).rows.map(row => [row.id, row.answer]));
    const seenNew = new Set();
    const verify = quiz => {
      assert.equal(quiz.questions.length, 12);
      for (const question of quiz.questions) {
        assert.equal(question.correct, undefined);
        assert.equal(question.imageUrl, null);
        assert.equal(question.options.length, 4);
        if (newIds.has(question.id)) seenNew.add(question.component);
      }
    };
    await db.query("insert into auth.users values ($1),($2)", [account, second]);
    await db.query("insert into public.profiles values ($1,'matematicas'),($2,'matematicas')", [account, second]);
    await authAs(null);
    await assert.rejects(db.query('select respuesta_correcta from public.preguntas'));
    const guest = await call("start_learning_quiz('general',null)");
    verify(guest);
    assert.deepEqual(Object.values(guest.questions.reduce((totals,q) => ({...totals,[q.component]:(totals[q.component]??0)+1}),{})), [3,3,3,3]);
    await assert.rejects(call("start_learning_quiz('specialty','abstract')"));
    const guestResult = await call('finish_learning_quiz($1,$2,$3)', [guest.id,guest.guestToken,JSON.stringify(Object.fromEntries(guest.questions.map(q=>[q.id,keys.get(q.id)])))]);
    assert.equal(guestResult.correct,12);

    await authAs(account);
    await assert.rejects(db.query('select respuesta_correcta from public.preguntas'));
    await assert.rejects(call('puntua_quiz_private.import_questions($1,true)', ['[]']));
    await assert.rejects(call('finish_learning_quiz($1,$2,$3)', [guest.id,guest.guestToken,'{}']));
    const wallet = await call('learning_wallet()');
    assert.equal(wallet.balance,1000);
    await call('learning_missions(null)');
    await db.exec('reset role');
    await db.query("insert into puntua_quiz_private.inventory(user_id,item,quantity) values ($1,'fifty_fifty',1),($1,'skip_question',1),($1,'xp_boost_2',1) on conflict(user_id,item) do update set quantity=1", [account]);
    // Ensure the full mission catalog available to this test identity can be
    // exercised without relying on its random selection of three tasks.
    await db.query("update puntua_quiz_private.mission_periods set capacity=12 where user_id=$1",[account]);
    await authAs(account);
    await call('learning_missions(null)');
    assert.equal(await call("(select count(*) from public.preguntas)").catch(()=>null), null);
    const step = (quiz,question,action,option=null) => call('confirm_learning_answer($1,null,$2,$3,$4)',[quiz.id,question.id,action,option]);
    let quiz = await call("resume_learning_quiz('general',null,2)");
    verify(quiz);
    assert(quiz.questions.every(q => q.level === 1));
    const first = quiz.questions[0], next = quiz.questions[1];
    quiz = await step(quiz,first,'fifty_fifty');
    assert.equal(quiz.assistance[first.id].hidden.length,2);
    assert(!quiz.assistance[first.id].hidden.includes(keys.get(first.id)));
    assert.deepEqual(await step(quiz,first,'fifty_fifty'),quiz);
    quiz = await step(quiz,first,'answer',keys.get(first.id));
    assert.equal(quiz.feedback.correct, keys.get(first.id));
    quiz = await step(quiz,next,'skip_question');
    assert.equal(quiz.answers[next.id],keys.get(next.id));
    const restored = await call("resume_learning_quiz('general',null,2)");
    assert.equal(restored.id,quiz.id);
    assert.deepEqual(restored.answers,quiz.answers);
    for (const question of quiz.questions.slice(2)) quiz = await step(quiz,question,'answer',keys.get(question.id));
    const result = await call('finish_learning_quiz($1,null,$2)',[quiz.id,JSON.stringify(quiz.answers)]);
    assert.equal(result.correct,12);
    assert.equal(result.total,12);
    assert.equal(result.progression.sucres,50);
    assert.equal(result.progression.net,420);
    assert.deepEqual(await call('finish_learning_quiz($1,null,$2)',[quiz.id,JSON.stringify(quiz.answers)]),result);
    const board = await call('learning_missions(null)');
    assert.equal(board.streak.current,1);
    const claimable = [...board.missions,...board.pendingRewards].find(m=>m.claimable);
    assert(claimable);
    const receipt = await call('claim_mission_reward($1)',[claimable.id]);
    const repeat = await call('claim_mission_reward($1)',[claimable.id]);
    assert.deepEqual(receipt.wallet,repeat.wallet);
    await db.exec('reset role');
    // Move a synthetic account to a rank where the adaptive system can
    // select medium and difficult questions; data is confined to this DB.
    await db.query("insert into puntua_quiz_private.component_progress(user_id,component,xp) select $1,c,10000 from unnest(array['math','language','social','science']) c on conflict(user_id,component) do update set xp=10000",[account]);
    await authAs(account);
    for (const component of ['math','language','social','science']) {
      const specialty = await call("resume_learning_quiz('specialty',$1,1)",[component]);
      verify(specialty);
      assert(specialty.questions.every(q=>q.component===component));
      assert(specialty.questions.some(q=>q.level>1));
      await call('abandon_learning_quiz($1)',[specialty.id]);
      const weakness = await call("resume_learning_quiz('weakness',$1,1)",[component]);
      verify(weakness);
      assert(weakness.questions.every(q=>q.component===component));
      await call('abandon_learning_quiz($1)',[weakness.id]);
    }
    await authAs(second);
    await assert.rejects(call('finish_learning_quiz($1,null,$2)',[quiz.id,JSON.stringify(quiz.answers)]));
    assert.equal((await call('learning_wallet()')).balance,1000);
    await db.exec('reset role');
    assert.equal(await call("(select count(*)::int from puntua_quiz_private.mission_catalog where id in (6,18,26) and enabled)"),0);
    console.log(JSON.stringify({rpcValidation:"passed", seenImportedComponents:[...seenNew].sort(), generalQuestions:12,
      guest:true, adaptive:true, assistance:true, resume:true, rewards:true, missions:true, isolation:true}));
  } finally {
    await db.close();
  }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
