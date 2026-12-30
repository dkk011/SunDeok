// schema.sql을 임시 Postgres에 적용해 두 사람만 접근할 수 있는지 확인한다. 실행: node tests/security.mjs
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const db = new PGlite()
await db.exec(`create role anon; create role authenticated; create schema auth; create schema storage; grant usage on schema auth, storage, public to anon, authenticated;
create table auth.users(id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects(id serial, bucket_id text, name text); alter table storage.objects enable row level security;
grant all on storage.objects to anon, authenticated; grant usage on all sequences in schema storage to anon, authenticated; create publication supabase_realtime;`)
const sql = readFileSync('supabase/schema.sql', 'utf8')
await db.exec(sql); await db.exec(sql)
const id = n => `00000000-0000-0000-0000-00000000000${n}`
await db.exec(`insert into auth.users values ('${id(1)}','내이메일@example.com'),('${id(2)}','여자친구이메일@example.com'),('${id(3)}','x@example.com')`)
await db.exec(readFileSync('supabase/members.sql', 'utf8'))
const as = async (role, uid, q) => { await db.exec(`set role ${role}; select set_config('test.uid','${uid}',false)`); try { return (await db.query(q)).rows } finally { await db.exec('reset role') } }
const ins = (n, a) => `insert into public.items(id,kind,data,author) values('${n}','note','{}','${a}')`
await as('authenticated', id(1), ins('n1', 'a'))
assert.equal((await as('authenticated', id(2), 'select * from public.items')).length, 1)
await as('authenticated', id(2), `update public.items set data='{"title":"x"}' where id='n1'`)
assert.equal((await as('authenticated', id(3), 'select * from public.items')).length, 0)
await assert.rejects(as('authenticated', id(3), ins('n2', 'a')))
await assert.rejects(as('authenticated', id(3), `insert into public.members values('${id(3)}','a')`))
await assert.rejects(as('anon', '', 'select * from public.items'))
await as('authenticated', id(1), `insert into storage.objects(bucket_id,name) values('photos','p.jpg')`)
assert.equal((await as('authenticated', id(2), 'select * from storage.objects')).length, 1)
assert.equal((await as('authenticated', id(3), 'select * from storage.objects')).length, 0)
assert.equal((await as('anon', '', 'select * from storage.objects')).length, 0)
const sub = (n, slot) => `insert into public.push_subs(endpoint,slot,p256dh,auth) values('https://p/${n}','${slot}','k','s')`
await as('authenticated', id(1), sub(1, 'a')); assert.equal((await as('authenticated', id(2), 'select * from public.push_subs')).length, 1)
assert.equal((await as('authenticated', id(3), 'select * from public.push_subs')).length, 0)
await assert.rejects(as('authenticated', id(3), sub(3, 'a'))); await assert.rejects(as('anon', '', 'select * from public.push_subs'))
console.log('접근 제한: 통과')
