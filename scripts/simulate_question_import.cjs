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
      "create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]); create table storage.objects(bucket_id text,name text); alter table storage.objects enable row level security; create table public.preguntas(id bigint primary key,area text,materia text,bloque text,dificultad text,nivel_dificultad bigint,pregunta text,opcion_a text,opcion_b text,opcion_c text,opcion_d text,respuesta_correcta text,imagen_url text); alter table public.preguntas enable row level security; create policy lectura on public.preguntas for select using(true); grant select on public.preguntas to anon,authenticated; create table public.profiles(id uuid primary key,knowledge_area text); create table public.diagnostic_attempts(user_id uuid,id text,completed_at timestamptz,component_results jsonb);"
    );
    const baseline = JSON.parse(fs.readFileSync(baselinePath,'utf8'));
    await db.query('insert into public.preguntas select * from jsonb_populate_recordset(null::public.preguntas,$1::jsonb)', [JSON.stringify(baseline)]);
    const migrations = path.join(__dirname, '../supabase');
    for (const filename of fs.readdirSync(migrations).filter(n => /^(0[4-9]|1[0-35])_.*\.sql$/.test(n)).sort()) {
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
    const grouped = list => list.reduce((a,r) => ({ ...a, [r.status]: (a[r.status] ?? 0)+1 }), {});
    const initial = await count();
    const simulation = grouped(await importBatch(true));
    assert.equal(await count(), initial);
    const imported = grouped(await importBatch(false));
    assert.equal(await count(), initial + (imported.inserted ?? 0));
    const replayed = grouped(await importBatch(false));
    assert.equal(replayed.inserted ?? 0, 0);
    assert.equal(await count(), initial + (imported.inserted ?? 0));
    console.log(JSON.stringify({initial, totalCandidates:rows.length, simulation, imported, replayed, final:await count()},null,2));
  } finally {
    await db.close();
  }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
