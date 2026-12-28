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
  await db.exec(`
    create table public.diagnostic_attempts(user_id uuid,id text,completed_at timestamptz default now(),component_results jsonb);
    insert into public.diagnostic_attempts(user_id,component_results) values
    ('aaaaaaaa-0000-4000-8000-000000000001','{"math":{"correct_answers":0},"science":{"correct_answers":3}}'),
    ('aaaaaaaa-0000-4000-8000-000000000002','{"math":{"correct_answers":3},"science":{"correct_answers":0}}');
  `);
  await db.exec(fs.readFileSync(path.join(directory,'17_learning_path.sql'),'utf8'));
  const account = 'aaaaaaaa-0000-4000-8000-000000000001';
  const call = async (sql, args = []) => (await db.query('select '+sql+' as result',args)).rows[0].result;
  await db.exec("set role authenticated; set request.jwt.claim.sub='"+account+"'");
  assert.equal((await call('learning_wallet()')).balance,1000);
  const start = (boost=1) => call("resume_learning_quiz('general',null,$1)",[boost]);
  const step = (id,q,action,option=null) => call('confirm_learning_answer($1,null,$2,$3,$4)',[id,q,action,option]);
  const complete = attempt => call('finish_learning_quiz($1,null,$2)',[attempt.id,JSON.stringify(attempt.answers)]);
  const pathData=()=>call('learning_path()');
  const low=async()=> (await pathData()).topics.sort((a,b)=>a.mastery-b.mastery)[0].component;
  assert.equal(await low(),'math');
  await db.exec("set request.jwt.claim.sub='aaaaaaaa-0000-4000-8000-000000000002'");
  assert.equal(await low(),'science');
  await db.exec("set request.jwt.claim.sub='"+account+"'");
  let quiz = await start();
  assert.equal(quiz.questions.length,12);
  assert.equal(quiz.questions.every(q=>q.correct===undefined && q.level===1),true);
  for(const question of quiz.questions) quiz = await step(quiz.id,question.id,'answer','C');
  assert.deepEqual(await start(),Object.fromEntries(Object.entries(quiz).filter(([key]) => key !== 'feedback')));
  let result=await complete(quiz);
  assert.equal(result.progression.net,240);
  assert.equal(result.progression.sucres,60);
  assert.deepEqual(await complete(quiz),result);
  assert.equal((await pathData()).history.length,1);
  assert.equal((await pathData()).history[0].sucres,60);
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
  await db.exec(`reset role; begin;
    insert into public.preguntas
    select 1000+n,'Matemáticas','Álgebra',case when n<=36 then 'A' else 'B' end,
      'Nivel',1+(n-1)/12%3,'Ejercicio '||n,'uno','dos','tres','cuatro','C',null
    from generate_series(1,72) n;
    set role authenticated; set request.jwt.claim.sub='${account}';`);
  const topic = block => call("resume_topic_quiz('specialty','math',1,'Álgebra',$1)",[block]);
  const past = await pathData();
  await db.exec(`reset role; update puntua_quiz_private.component_progress
    set xp=20000 where user_id=auth.uid() and component='math'; set role authenticated;`);
  assert.deepEqual(await pathData(),past);
  const seen = new Set();
  for (const [level,block] of [[1,'A'],[2,'A'],[3,'A'],[1,'B']]) {
    let task = await topic(block);
    assert.equal((await topic(block)).id,task.id);
    assert.ok(task.questions.every(q=>q.block===block && q.level===level && !q.correct));
    for(const q of task.questions) {
      assert.ok(!seen.has(q.id));
      seen.add(q.id);
      task=await step(task.id,q.id,'answer',block==='B'?'A':'C');
    }
    const outcome=await complete(task);
    assert.deepEqual(await complete(task),outcome);
  }
  const after=await pathData();
  assert.deepEqual(after.history.slice(4),past.history);
  const mastered=after.topics.find(t=>t.block==='A');
  const struggling=after.topics.find(t=>t.block==='B');
  assert.ok(mastered.mastery>.78 && struggling.mastery<.5);
  assert.equal(struggling.attempts,1);
  assert.ok((await topic('B')).questions.every(q=>q.level!==3));
  await db.exec("set request.jwt.claim.sub='aaaaaaaa-0000-4000-8000-000000000002'");
  assert.equal((await pathData()).history.some(h=>after.history.some(a=>a.id===h.id)),false);
  await db.exec('rollback');
  await db.exec("reset role; create table public.profiles(id uuid primary key,knowledge_area text)");
  await db.query("insert into public.profiles values($1,'matematicas')",[account]);
  await db.query("insert into public.diagnostic_attempts values($1,'qa',now(),$2)",[account,JSON.stringify({math:{percentage:33},abstract:{percentage:67}})]);
  for (const file of fs.readdirSync(directory).filter(name => /^1[0-2]_.*\.sql$/.test(name)).sort()) {
    await db.exec(fs.readFileSync(path.join(directory,file),'utf8'));
  }
  await db.exec(fs.readFileSync(path.join(directory,'18_learning_mission_availability.sql'),'utf8'));
  const activeRules = { general: true, specialty: 'math', weakness: 'social', counts: { math: 12, social: 12 } };
  const ranks = { math: 1, social: 1, science: 1, language: 1, general: 1 };
  const eligible = (id, availability, levels) => call(
    'puntua_quiz_private.mission_eligible((select to_jsonb(c) from puntua_quiz_private.mission_catalog c where c.id=$1),$2,$3)',
    [id, JSON.stringify(availability), JSON.stringify(levels)]);
  assert.equal(await eligible(8, {...activeRules, weakness:null}, ranks),false);
  assert.equal(await eligible(9, {...activeRules, specialty:null}, ranks),false);
  assert.equal(await eligible(28, activeRules, {...ranks, social:6}),false);
  assert.equal(await eligible(28, activeRules, {...ranks, math:2}),false);
  assert.equal(await eligible(29, activeRules, {...ranks, general:6}),false);
  assert.equal(await eligible(23, activeRules, {math:6,social:6,language:6,science:6,general:6}),false);
  assert.equal(await eligible(28, activeRules, ranks),true);
  const catalog = (await db.query('select * from puntua_quiz_private.mission_catalog order by id')).rows;
  const expected = [[1,"Consigue 8 aciertos en una prueba","best",8,"item","fifty_fifty",8,null,null,null],[2,"Consigue 6 aciertos en Matemáticas","subject",6,"chest","common",1,"math",null,null],[3,"Consigue 6 aciertos en Lengua y Literatura","subject",6,"chest","common",1,"language",null,null],[4,"Consigue 6 aciertos en Ciencias Naturales","subject",6,"chest","common",1,"science",null,null],[5,"Consigue 6 aciertos en Ciencias Sociales","subject",6,"chest","common",1,"social",null,null],[6,"Consigue 6 aciertos en Razonamiento Abstracto","subject",6,"chest","common",1,"abstract",null,null],[7,"Completa una prueba sin utilizar comodines","clean",1,"sucres",null,300,null,null,null],[8,"Completa una prueba de Mi punto débil","mode",1,"sucres",null,150,null,"weakness",null],[9,"Completa una prueba de Especialidad","mode",1,"sucres",null,150,null,"specialty",null],[10,"Completa un Simulacro General","mode",1,"sucres",null,150,null,"general",null],[11,"Consigue 15 respuestas correctas durante el día","correct",15,"chest","special",1,null,null,null],[12,"Saca 8/10 o más en una prueba","grade",1,"chest","special",1,null,null,8],[13,"Completa 14 pruebas","quizzes",14,"sucres",null,1400,null,null,null],[14,"Consigue 30 aciertos en Matemáticas","subject",30,"sucres",null,2000,"math",null,null],[15,"Consigue 30 aciertos en Lengua y Literatura","subject",30,"sucres",null,2000,"language",null,null],[16,"Consigue 30 aciertos en Ciencias Naturales","subject",30,"sucres",null,2000,"science",null,null],[17,"Consigue 30 aciertos en Ciencias Sociales","subject",30,"sucres",null,2000,"social",null,null],[18,"Consigue 30 aciertos en Razonamiento Abstracto","subject",30,"sucres",null,2000,"abstract",null,null],[19,"Completa 7 pruebas de Mi punto débil","mode",7,"chest","special",7,null,"weakness",null],[20,"Completa 7 pruebas de Especialidad","mode",7,"chest","special",7,null,"specialty",null],[21,"Completa 15 pruebas sin utilizar comodines","clean",15,"item","fifty_fifty",60,null,null,null],[22,"Completa 21 pruebas","quizzes",21,"sucres",null,5000,null,null,null],[23,"Sube un rango","promotion",1,"chest","superior",1,null,null,null],[24,"Saca 10/10 en 10 pruebas","grade",10,"sucres",null,10000,null,null,10],[25,"Completa 100 pruebas","quizzes",100,"chest","legend",1,null,null,null],[26,"Consigue 30 aciertos en cada componente académico","balance",30,"chest","legend",1,null,null,null],[27,"Consigue una racha de 30 días","streak",30,"chest","legend",1,null,null,null],[28,"Haz que tu rango de especialidad sea el mejor de todos","specialty",1,"chest","legend",1,null,null,null],[29,"Asciende tu rango general","general",1,"chest","legend",1,null,null,null]];
  assert.deepEqual(catalog.map(x=>[x.id,x.title,x.metric,x.goal,x.reward.type,x.reward.item,x.reward.quantity,x.component,x.mode,x.conditions.grade??null]),expected);
  assert.deepEqual(catalog.filter(x=>!x.enabled).map(x=>x.id),[6,18,26]);
  assert.equal((await db.query("select puntua_quiz_private.mission_period('2027-01-04 04:59:59+00','weekly')::text d")).rows[0].d,'2026-12-28');
  assert.equal((await db.query("select puntua_quiz_private.mission_period('2027-01-04 05:00:00+00','weekly')::text d")).rows[0].d,'2027-01-04');
  assert.equal((await db.query("select puntua_quiz_private.mission_period('2027-01-01 05:00:00+00','daily')::text d")).rows[0].d,'2027-01-01');
  await db.exec('update puntua_quiz_private.mission_settings set daily_count=12,weekly_count=12');
  await db.exec("set role authenticated; set request.jwt.claim.sub='"+account+"'");
  const board = ()=>call('learning_missions()');
  const initial = await board();
  assert.deepEqual((await board()).missions,initial.missions);
  assert.equal(initial.missions.filter(x=>x.kind==='special').length,1);
  assert.equal(initial.streak.current,0);
  assert.equal(initial.streak.automatic,false);
  await assert.rejects(db.query('select * from puntua_quiz_private.mission_catalog'));
  quiz=await start();
  for(const q of quiz.questions) quiz=await step(quiz.id,q.id,'answer','C');
  const missionResult=await complete(quiz);
  assert(missionResult.missionRewards.some(x=>x.reward.quantity===8 && x.reward.item==='fifty_fifty'));
  assert.deepEqual(await complete(quiz),missionResult);
  assert.equal((await board()).streak.current,1);
  const earned=(await board()).chests.find(x=>x.chest==='special');
  assert(earned);
  const previousWallet=await call('learning_wallet()');
  const rewardWallet=await call('open_mission_chest($1)',[earned.id]);
  assert.equal(rewardWallet.balance,previousWallet.balance);
  assert.equal(rewardWallet.pending.rewards.length,5);
  assert.deepEqual(await call('open_mission_chest($1)',[earned.id]),rewardWallet);
  await call('open_learning_chest($1)',[rewardWallet.pending.id]);
  await db.exec("set request.jwt.claim.sub='aaaaaaaa-0000-4000-8000-000000000002'");
  await assert.rejects(call('open_mission_chest($1)',[earned.id]));
  assert.equal((await board()).streak.current,0);
  await db.exec("reset role");
  const secondAccount = 'aaaaaaaa-0000-4000-8000-000000000002';
  const stored = (await db.query("select id from puntua_quiz_private.attempts where user_id=$1 order by started_at",[account])).rows;
  const study = (idx, day) => call('puntua_quiz_private.study_streak($1,$2,$3)',[secondAccount,stored[idx].id,day]);
  await db.query("insert into puntua_quiz_private.inventory(user_id,item,quantity) values($1,'streak_protection',2)",[secondAccount]);
  assert.equal(await study(0,'2027-01-01'),1);
  assert.equal(await study(0,'2027-01-01'),1);
  assert.equal(await study(1,'2027-01-02'),2);
  await db.query("update puntua_quiz_private.user_streaks set auto_protect=true where user_id=$1",[secondAccount]);
  assert.equal(await study(2,'2027-01-04'),3);
  assert.equal(await study(2,'2027-01-04'),3);
  assert.equal((await db.query("select quantity from puntua_quiz_private.inventory where user_id=$1",[secondAccount])).rows[0].quantity,1);
  assert.equal((await db.query("select count(*)::int n from puntua_quiz_private.study_days where user_id=$1 and protected",[secondAccount])).rows[0].n,1);
  assert.equal(await study(0,'2027-01-08'),1);
  assert.equal((await db.query("select best_days from puntua_quiz_private.user_streaks where user_id=$1",[secondAccount])).rows[0].best_days,3);
  await db.query("update puntua_quiz_private.user_missions set progress=99 where user_id=$1 and mission_id=25 and state='active'",[account]);
  await db.exec("set role authenticated; set request.jwt.claim.sub='"+account+"'");
  quiz=await start();
  for(const q of quiz.questions) quiz=await step(quiz.id,q.id,'answer','C');
  const legend = await complete(quiz);
  assert(legend.missionRewards.some(x=>x.reward.item==='legend'));
  const rotated = await board();
  assert(rotated.missions.some(x=>x.kind==='special' && x.title==='Consigue una racha de 30 días'));
  assert(rotated.chests.some(x=>x.chest==='legend'));
  await assert.rejects(call('open_mission_chest($1)',[rotated.chests.find(x=>x.chest==='legend').id]));
  const weekly = rotated.missions.find(x => x.title==='Completa 7 pruebas de Especialidad');
  assert(weekly);
  await db.exec('reset role');
  await db.query('update puntua_quiz_private.user_missions set progress=6 where id=$1',[weekly.id]);
  await db.exec("set role authenticated; set request.jwt.claim.sub='"+account+"'");
  quiz=await call("resume_learning_quiz('specialty','math',1)");
  for(const q of quiz.questions) quiz=await step(quiz.id,q.id,'answer','C');
  const seven=await complete(quiz);
  assert(seven.missionRewards.some(x=>x.reward.item==='special' && x.reward.quantity===7));
  const specialChests=(await board()).chests.filter(x=>x.chest==='special');
  assert.equal(specialChests.length,rotated.chests.filter(x=>x.chest==='special').length+7);
  const balanceBefore=(await call('learning_wallet()')).balance;
  for (const {id} of specialChests) {
    const opened=await call('open_mission_chest($1)',[id]);
    assert.equal(opened.balance,balanceBefore);
    assert.equal(opened.pending.rewards.length,5);
    await call('open_learning_chest($1)',[opened.pending.id]);
  }
  assert.equal((await board()).chests.filter(x=>x.chest==='special').length,0);
  await db.exec('reset role');
  await db.query("insert into puntua_quiz_private.inventory as i values($1,'xp_boost_2',1),($1,'skip_question',1),($1,'fifty_fifty',1) on conflict(user_id,item) do update set quantity=i.quantity+1",[account]);
  await db.exec("set role authenticated; set request.jwt.claim.sub='"+account+"'");
  quiz=await start(2);
  const [half,skip,...unassisted]=quiz.questions;
  quiz=await step(quiz.id,half.id,'fifty_fifty');
  quiz=await step(quiz.id,half.id,'answer','C');
  quiz=await step(quiz.id,skip.id,'skip_question');
  for(const q of unassisted) quiz=await step(quiz.id,q.id,'answer','C');
  await complete(quiz);
  await db.exec('reset role');
  const facts=(await db.query('select facts from puntua_quiz_private.mission_events where attempt_id=$1',[quiz.id])).rows[0].facts;
  assert.equal(facts.correct,12);
  assert.equal(facts.booster,2);
  assert.equal(Object.values(facts.unassisted).reduce((sum,n)=>sum+n,0),10);
  assert.equal(Object.keys(facts.assistance).length,2);
  await db.query("update puntua_quiz_private.study_days set day=(now() at time zone 'America/Guayaquil')::date-1 where user_id=$1 and day=(now() at time zone 'America/Guayaquil')::date",[account]);
  await db.query("update puntua_quiz_private.user_streaks set current_days=29,best_days=29,last_study=(now() at time zone 'America/Guayaquil')::date-1 where user_id=$1",[account]);
  await db.exec("set role authenticated; set request.jwt.claim.sub='"+account+"'");
  assert.equal((await board()).streak.current,29);
  quiz=await start();
  for(const q of quiz.questions) quiz=await step(quiz.id,q.id,'answer','C');
  const streakGrade=await complete(quiz);
  assert(streakGrade.missionRewards.some(x=>x.title==='Consigue una racha de 30 días' && x.reward.item==='legend'));
  assert.equal((await board()).streak.current,30);
  assert.deepEqual(await complete(quiz),streakGrade);
  assert.equal((await board()).chests.filter(x=>x.chest==='legend').length,2);
  await db.exec("set role anon; set request.jwt.claim.sub=''");
  await assert.rejects(board());
  await db.exec('reset role');
  const claimAccount='aaaaaaaa-0000-4000-8000-000000000003';
  await db.query('insert into auth.users values($1)',[claimAccount]);
  await db.query("insert into public.profiles values($1,'matematicas')",[claimAccount]);
  await db.exec('update puntua_quiz_private.mission_settings set daily_count=2,weekly_count=2');
  await db.exec("set role authenticated; set request.jwt.claim.sub='"+claimAccount+"'");
  const beforeUpgrade=await board();
  assert.equal(beforeUpgrade.missions.length,5);
  await db.exec('reset role');
  await db.exec(fs.readFileSync(path.join(directory,'13_mission_claims.sql'),'utf8'));
  await db.exec("set role authenticated");
  const upgraded=await board();
  assert.equal(upgraded.missions.length,7);
  assert(beforeUpgrade.missions.every(m=>upgraded.missions.some(n=>n.id===m.id && n.progress===m.progress)));
  assert.deepEqual((await board()).missions,upgraded.missions);
  const claim = id => call('claim_mission_reward($1)',[id]);
  await assert.rejects(claim(upgraded.missions[0].id));
  await assert.rejects(claim(weekly.id));
  await db.exec('reset role');
  await db.query('update puntua_quiz_private.mission_periods set capacity=12 where user_id=$1',[claimAccount]);
  await db.exec("set role authenticated; set request.jwt.claim.sub='"+claimAccount+"'");
  const expanded=await board();
  const selectedMission=(title)=>expanded.missions.find(m=>m.title===title).id;
  const ids={
    coins:selectedMission('Completa una prueba sin utilizar comodines'),
    items:selectedMission('Consigue 8 aciertos en una prueba'),
    manyItems:selectedMission('Completa 15 pruebas sin utilizar comodines'),
    chests:selectedMission('Completa 7 pruebas de Especialidad'),
    legend:selectedMission('Completa 100 pruebas'),
    oldPeriod:selectedMission('Saca 8/10 o más en una prueba'),
  };
  await db.exec('reset role');
  await db.query('update puntua_quiz_private.user_missions set progress=14 where id=$1',[ids.manyItems]);
  await db.query('update puntua_quiz_private.user_missions set progress=6 where id=$1',[ids.chests]);
  await db.query('update puntua_quiz_private.user_missions set progress=99 where id=$1',[ids.legend]);
  await db.exec("set role authenticated");
  quiz=await call("resume_learning_quiz('specialty','math',1)");
  for(const q of quiz.questions) quiz=await step(quiz.id,q.id,'answer','C');
  await complete(quiz);
  const beforeClaim=await call('learning_wallet()');
  assert.equal(beforeClaim.balance,1060);
  assert.equal(beforeClaim.inventory.fifty_fifty,0);
  const pending=await board();
  assert.equal(pending.chests.length,0);
  assert(pending.pendingRewards.some(m=>m.id===ids.legend));
  assert(pending.missions.some(m=>m.kind==='special' && m.id!==ids.legend));
  assert(pending.missions.some(m=>m.id===ids.items && m.claimable));
  const coins=await Promise.all([claim(ids.coins),claim(ids.coins)]);
  assert.equal(coins[0].transaction,coins[1].transaction);
  assert.equal(coins[1].wallet.balance,1360);
  assert.equal((await claim(ids.items)).wallet.inventory.fifty_fifty,8);
  assert.equal((await claim(ids.manyItems)).wallet.inventory.fifty_fifty,68);
  const sevenClaim=await claim(ids.chests);
  assert.equal(sevenClaim.chests.length,7);
  assert.deepEqual((await claim(ids.chests)).chests,sevenClaim.chests);
  for(const id of sevenClaim.chests) {
    const opened=await call('open_mission_chest($1)',[id]);
    assert.equal(opened.balance,1360);
    assert.equal(opened.pending.rewards.length,5);
    await call('open_learning_chest($1)',[opened.pending.id]);
  }
  const legendClaim=await claim(ids.legend);
  assert.equal(legendClaim.chests.length,0);
  assert(legendClaim.board.chests.some(x=>x.chest==='legend'));
  await db.exec('reset role');
  await db.query("update puntua_quiz_private.user_missions set period=period-1,expires_at=expires_at-interval '1 day' where id=$1",[ids.oldPeriod]);
  await db.exec("set role authenticated; set request.jwt.claim.sub='"+claimAccount+"'");
  assert((await board()).pendingRewards.some(m=>m.id===ids.oldPeriod));
  assert.equal((await claim(ids.oldPeriod)).chests.length,1);
  await db.exec("set request.jwt.claim.sub='"+account+"'");
  const historicWallet=await call('learning_wallet()');
  const historic=await claim(weekly.id);
  assert.deepEqual(historic.wallet,historicWallet);
  assert.equal(historic.chests.length,0);
  await assert.rejects(claim(ids.items));
  await db.exec("set role anon; set request.jwt.claim.sub=''");
  await assert.rejects(claim(ids.items));
  await db.exec('reset role');
  for (const [instant,daily,weeklyHours] of [
    ['2026-12-14T03:00:00Z',2,2], ['2026-12-14T05:00:00Z',24,168], ['2026-12-16T23:00:00Z',6,102],
  ]) {
    const hits=await db.query(`select extract(epoch from (((puntua_quiz_private.mission_period($1,'daily')+1)::timestamp at time zone 'America/Guayaquil')-$1))/3600 d,
      extract(epoch from (((puntua_quiz_private.mission_period($1,'weekly')+7)::timestamp at time zone 'America/Guayaquil')-$1))/3600 w`,[instant]);
    assert.equal(Number(hits.rows[0].d),daily);
    assert.equal(Number(hits.rows[0].w),weeklyHours);
  }
  await db.exec(fs.readFileSync(path.join(directory,'rollback','13_mission_claims.sql'),'utf8'));
  await db.exec("set role authenticated; set request.jwt.claim.sub='"+claimAccount+"'");
  assert.equal((await claim(ids.coins)).wallet.balance,1360);
  await db.exec('reset role');
  const rewardCount = (await db.query('select count(*)::int n from puntua_quiz_private.mission_rewards')).rows[0].n;
  await db.exec(fs.readFileSync(path.join(directory,'rollback','10_12_missions.sql'),'utf8'));
  assert.equal((await db.query('select count(*)::int n from puntua_quiz_private.mission_rewards')).rows[0].n,rewardCount);
  assert.equal((await db.query("select tgenabled from pg_trigger where tgname='zz_learning_missions'")).rows[0].tgenabled,'D');
  await db.close();
  console.log('OK: evaluaciones, 29 misiones, renovación, rachas, premios, cofres e aislamiento');
})().catch(error => {console.error(error);process.exitCode=1});
