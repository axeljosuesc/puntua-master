// Ejecutar con PGlite disponible en NODE_PATH, fuera del paquete móvil.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require('@electric-sql/pglite');

(async () => {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql as
    $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    create table public.preguntas (id bigint primary key, area text, materia text, bloque text,
      dificultad text, nivel_dificultad bigint, pregunta text, opcion_a text, opcion_b text,
      opcion_c text, opcion_d text, respuesta_correcta text, imagen_url text);
    alter table public.preguntas enable row level security;
    create policy lectura on public.preguntas for select using(true);
    grant all on public.preguntas to anon, authenticated;
    grant select(respuesta_correcta) on public.preguntas to anon;
    insert into auth.users values ('aaaaaaaa-0000-4000-8000-000000000001'),('aaaaaaaa-0000-4000-8000-000000000002');
    insert into public.preguntas
    select a.i*100+n,a.area,a.area,'Bloque','Fácil',1,'Pregunta de prueba '||n,'uno','dos','tres','cuatro',
       case when n = 15 then '?' else ' c ' end,case when n=13 then 'https://example.test/img' end
    from (values(1,'Matemáticas'),(2,'Lengua y Literatura'),(3,'Ciencias Sociales'),(4,'Ciencias Naturales')) a(i,area)
    cross join generate_series(1,15) n;
    update public.preguntas set pregunta='Observa la figura siguiente' where id%100=14;
    update public.preguntas set opcion_d='Todas las anteriores' where id=112;
  `);

  const directory = path.join(__dirname,'../supabase');
  for (const file of fs.readdirSync(directory).filter(name => /^0[4-9]_.*\.sql$/.test(name)).sort()) {
    await db.exec(fs.readFileSync(path.join(directory,file),'utf8').replace(/^\uFEFF/,''));
  }
  const account = 'aaaaaaaa-0000-4000-8000-000000000001';
  const call = async (sql, args = []) => (await db.query('select '+sql+' as result',args)).rows[0].result;
  await db.exec("set role authenticated; set request.jwt.claim.sub='"+account+"'");
  assert.equal((await call('learning_wallet()')).balance,1000);
  const start = (boost=1) => call("resume_learning_quiz('general',null,$1)",[boost]);
  const step = (id,q,action,option=null) => call('confirm_learning_answer($1,null,$2,$3,$4)',[id,q,action,option]);
  const complete = attempt => call('finish_learning_quiz($1,null,$2)',[attempt.id,JSON.stringify(attempt.answers)]);
  let quiz = await start();
  assert.equal(quiz.questions.length,12);
  assert.equal(quiz.questions.every(q=>q.correct===undefined && q.level===1),true);
  for(const question of quiz.questions) quiz = await step(quiz.id,question.id,'answer','C');
  assert.deepEqual(await start(),Object.fromEntries(Object.entries(quiz).filter(([key]) => key !== 'feedback')));
  let result=await complete(quiz);
  assert.equal(result.progression.net,240);
  assert.equal(result.progression.sucres,60);
  assert.deepEqual(await complete(quiz),result);
  const wallet=await call('learning_wallet()');
  assert.equal(wallet.balance,1060);
  const chest=await call("buy_learning_chest('special',$1)",[wallet.revision]);
  assert.equal(chest.pending.rewards.length,5);
  assert.equal(chest.balance,810);
  assert.deepEqual(await call("buy_learning_chest('special',$1)",[wallet.revision]),chest);
  await call('open_learning_chest($1)',[chest.pending.id]);
  await db.exec("reset role");
  for(const item of ['fifty_fifty','skip_question','xp_boost_3']){
    await db.query('insert into puntua_quiz_private.inventory values($1,$2,1) on conflict(user_id,item) do update set quantity=1',[account,item]);
  }
  await db.exec("set role authenticated");
  quiz=await start(3);
  const [first,second,...rest]=quiz.questions;
  quiz=await step(quiz.id,first.id,'fifty_fifty');
  assert.equal(quiz.assistance[first.id].hidden.includes('C'),false);
  assert.deepEqual(await step(quiz.id,first.id,'fifty_fifty'),quiz);
  await assert.rejects(step(quiz.id,first.id,'skip_question'));
  await assert.rejects(step(quiz.id,first.id,'answer',quiz.assistance[first.id].hidden[0]));
  quiz=await step(quiz.id,first.id,'answer','C');
  quiz=await step(quiz.id,second.id,'skip_question');
  assert.deepEqual(quiz.feedback,{question:second.id,correct:'C'});
  assert.deepEqual(await step(quiz.id,second.id,'skip_question'),quiz);
  for(const q of rest) quiz=await step(quiz.id,q.id,'answer','C');
  await assert.rejects(complete({ ...quiz, answers: { ...quiz.answers, [first.id]: 'A' } }));
  result=await complete(quiz);
  assert.equal(result.progression.positive,630);
  assert.equal(result.progression.sucres,50);
  assert.equal(result.progression.assisted,2);
  const totals=Object.values(await call('learning_progress()'));
  assert.equal(totals.reduce((n,x)=>n+x.total,0),22);
  await db.exec("set request.jwt.claim.sub='aaaaaaaa-0000-4000-8000-000000000002'");
  assert.deepEqual(await call('learning_progress()'),{});
  assert.equal((await call('learning_wallet()')).balance,1000);
  await assert.rejects(complete(quiz));
  await db.exec("reset role; set role anon; set request.jwt.claim.sub=''");
  const guest = await call("start_learning_quiz('general',null)");
  const [q, future] = guest.questions;
  const confirm = (id, option, token=guest.guestToken) => call(
    "confirm_learning_answer($1,$2,$3,'answer',$4)", [guest.id,token,id,option]);
  await assert.rejects(confirm(future.id,'C'));
  await assert.rejects(confirm(q.id,'C','00000000-0000-4000-8000-000000000000'));
  const locked = await confirm(q.id,'A');
  assert.deepEqual(locked.feedback,{question:q.id,correct:'C'});
  assert.deepEqual(await confirm(q.id,'A'),locked);
  assert.equal(locked.questions.every(item=>item.correct===undefined),true);
  await assert.rejects(confirm(q.id,'C'));
  const restored = await call("confirm_learning_answer($1,$2,'','restore',null)",[guest.id,guest.guestToken]);
  assert.deepEqual(restored,locked);
  await db.close();
  console.log('OK: dos cuentas, compras, reanudación, asistencia, XP, Sucres y dominio acumulado');
})().catch(error => {console.error(error);process.exitCode=1});
