// Igual que progression.postgres.cjs, usa PGlite externo al paquete móvil.
const { PGlite } = require('@electric-sql/pglite');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

(async () => {
  const db = new PGlite();
  const a = 'aaaaaaaa-0000-4000-8000-000000000001';
  const b = 'bbbbbbbb-0000-4000-8000-000000000002';
  await db.exec(`
    create role authenticated;
    create role anon;
    create schema auth;
    create function auth.uid() returns uuid language sql as
      $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    create schema storage;
    create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects(bucket_id text, name text, primary key(bucket_id,name));
    alter table storage.objects enable row level security;
    grant usage on schema auth, storage to authenticated, anon;
    grant all on storage.objects to authenticated, anon;
    create policy legacy on storage.objects for all using(true) with check(true);
  `);
  await db.exec(fs.readFileSync(path.join(__dirname, '../supabase/14_profile_avatars.sql'), 'utf8'));
  const insert = name => db.query("insert into storage.objects values ('puntua-avatars', $1)", [name]);
  const count = async () => (await db.query('select * from storage.objects')).rows.length;
  await db.exec("set role anon");
  await assert.rejects(insert(a + '/avatar.jpg'), /row-level security/);
  await db.exec("set role authenticated; set request.jwt.claim.sub='" + a + "'");
  await insert(a + '/avatar.jpg');
  await assert.rejects(insert(a + '/other.jpg'), /row-level security/);
  await assert.rejects(insert(b + '/avatar.jpg'), /row-level security/);
  await assert.rejects(db.query('update storage.objects set name=$1', [b + '/avatar.jpg']), /row-level security/);
  await db.exec("set request.jwt.claim.sub='" + b + "'");
  assert.equal(await count(), 0);
  assert.equal((await db.query('delete from storage.objects')).affectedRows, 0);
  await insert(b + '/avatar.jpg');
  assert.equal(await count(), 1);
  await db.exec('delete from storage.objects');
  await db.exec("set request.jwt.claim.sub='" + a + "'");
  assert.equal(await count(), 1);
  await db.close();
  console.log('OK: avatar privado, ruta única y aislamiento entre cuentas');
})().catch(error => { console.error(error); process.exitCode = 1; });
