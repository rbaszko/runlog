-- Izolacja danych biegaczy na poziomie bazy (faza 2 planu testów, ryzyko #6).
-- Wyrocznia: PRD Guardrails („dane jednego biegacza nie są widoczne dla innych”), Access Control, FR-012
-- oraz reguły z CLAUDE.md (RLS per operacja i rola, user_id ... references auth.users on delete cascade).
-- Testy omijają aplikację celowo: jej jawne filtry user_id maskują brak polityk RLS w testach HTTP.
-- Uruchomienie wyłącznie lokalnie: npm run test:db (supabase test db --local). Całość w transakcji z rollback.
begin;

create extension if not exists pgtap with schema extensions;

select plan(24);

-- Biegacz A i biegacz B — każdy z treningiem i biegiem docelowym (B ma własne dane, żeby asercje „nie widzi cudzych”
-- miały kontrolę pozytywną w obu tabelach). Wstawieni jako właściciel bazy.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'runner-a@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'runner-b@test.local');

insert into public.workouts (id, user_id, workout_date, distance_km, elevation_gain_m) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '2026-11-20', 10, 100),
  ('bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', '2026-11-21', 5, 0);

insert into public.target_races (user_id, race_date, distance_km, elevation_gain_m) values
  ('11111111-1111-1111-1111-111111111111', '2027-06-01', 100, 4000),
  ('22222222-2222-2222-2222-222222222222', '2027-07-01', 50, 500);

-- ---------------------------------------------------------------------------------------------------------------
-- Jako biegacz B (rola authenticated, sub = B).
set local role authenticated;
set local request.jwt.claims = '{"sub": "22222222-2222-2222-2222-222222222222", "role": "authenticated"}';

select is((select count(*)::int from public.workouts where user_id = '11111111-1111-1111-1111-111111111111'),
  0, 'B: select nie zwraca treningów A');
select is((select count(*)::int from public.target_races where user_id = '11111111-1111-1111-1111-111111111111'),
  0, 'B: select nie zwraca biegu A');
select is((select count(*)::int from public.workouts),
  1, 'B: widzi własny trening (kontrola, że tożsamość w teście działa)');
select is((select count(*)::int from public.target_races),
  1, 'B: widzi własny bieg (kontrola dla target_races)');

-- Próby zmiany i usunięcia cudzych wierszy: bez błędu, ale bez skutku (RLS → 0 wierszy). Skutek sprawdzany niżej.
update public.workouts set distance_km = 99 where id = 'aaaaaaaa-0000-0000-0000-000000000001';
delete from public.workouts where id = 'aaaaaaaa-0000-0000-0000-000000000001';
update public.target_races set distance_km = 1 where user_id = '11111111-1111-1111-1111-111111111111';

-- Grant update obejmuje user_id (wymóg upsertu), więc sprawdzamy with check polityki update: B nie przeniesie
-- własnego biegu na konto A.
select throws_ok(
  $$ update public.target_races set user_id = '11111111-1111-1111-1111-111111111111'
     where user_id = '22222222-2222-2222-2222-222222222222' $$,
  '42501', null, 'B: przeniesienie własnego biegu na user_id = A → odrzucone przez RLS');
select throws_ok(
  $$ delete from public.target_races where user_id = '11111111-1111-1111-1111-111111111111' $$,
  '42501', null, 'B: delete z target_races → brak uprawnień (bieg znika tylko z kontem)');
select throws_ok(
  $$ insert into public.workouts (user_id, workout_date, distance_km, elevation_gain_m)
     values ('11111111-1111-1111-1111-111111111111', '2026-11-20', 5, 0) $$,
  '42501', null, 'B: insert treningu z user_id = A → odrzucony przez RLS');
select throws_ok(
  $$ insert into public.target_races (user_id, race_date, distance_km, elevation_gain_m)
     values ('11111111-1111-1111-1111-111111111111', '2027-01-01', 50, 0)
     on conflict (user_id) do update set distance_km = excluded.distance_km $$,
  '42501', null, 'B: upsert biegu z user_id = A → odrzucony przez RLS');

-- ---------------------------------------------------------------------------------------------------------------
-- Jako właściciel: dane A nietknięte przez próby B.
reset role;

select is((select distance_km from public.workouts where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  10.00::numeric, 'trening A: update B nie zmienił dystansu');
select is((select count(*)::int from public.workouts where user_id = '11111111-1111-1111-1111-111111111111'),
  1, 'trening A: delete B go nie usunął');
select is((select distance_km from public.target_races where user_id = '11111111-1111-1111-1111-111111111111'),
  100.00::numeric, 'bieg A: update B nie zmienił dystansu');

-- ---------------------------------------------------------------------------------------------------------------
-- Rola anon (niezalogowany): żadnych uprawnień do danych biegaczy ani do usuwania kont.
select ok(not has_table_privilege('anon', 'public.workouts', 'SELECT, INSERT, UPDATE, DELETE'),
  'anon: brak uprawnień do public.workouts');
select ok(not has_table_privilege('anon', 'public.target_races', 'SELECT, INSERT, UPDATE, DELETE'),
  'anon: brak uprawnień do public.target_races');
select ok(not has_function_privilege('anon', 'public.delete_own_account()', 'EXECUTE'),
  'anon: brak prawa wywołania delete_own_account()');

set local role anon;
select throws_ok($$ select count(*) from public.workouts $$, '42501', null, 'anon: select treningów → brak uprawnień');
reset role;

-- ---------------------------------------------------------------------------------------------------------------
-- Usunięcie konta A (FR-012): kaskada czyści oba jego zbiory danych, B zostaje nietknięty.
set local role authenticated;
set local request.jwt.claims = '{"sub": "11111111-1111-1111-1111-111111111111", "role": "authenticated"}';
select lives_ok($$ select public.delete_own_account() $$, 'delete_own_account: wywołanie jako A się udaje');
reset role;

select is((select count(*)::int from auth.users where id = '11111111-1111-1111-1111-111111111111'),
  0, 'delete_own_account: konto A usunięte');
select is((select count(*)::int from public.workouts where user_id = '11111111-1111-1111-1111-111111111111'),
  0, 'kaskada: treningi A usunięte');
select is((select count(*)::int from public.target_races where user_id = '11111111-1111-1111-1111-111111111111'),
  0, 'kaskada: bieg A usunięty');
select is((select count(*)::int from public.workouts where user_id = '22222222-2222-2222-2222-222222222222'),
  1, 'kaskada: trening B nietknięty');

-- ---------------------------------------------------------------------------------------------------------------
-- Strażnik katalogu: reguła z CLAUDE.md dla KAŻDEJ tabeli w public, także przyszłej (bez wymieniania nazw).
select ok((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind = 'r') >= 2,
  'strażnik: widzi tabele w public (test nie jest pusty)');
select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity $$,
  'strażnik: każda tabela w public ma włączone RLS');
select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r'
       and not exists (
         select 1 from pg_constraint k
         join pg_attribute a on a.attrelid = k.conrelid and a.attnum = any (k.conkey)
         where k.conrelid = c.oid and k.contype = 'f' and a.attname = 'user_id'
           and k.confrelid = 'auth.users'::regclass and k.confdeltype = 'c') $$,
  'strażnik: każda tabela w public ma user_id → auth.users on delete cascade');
select is_empty(
  $$ select tablename || '.' || policyname from pg_policies
     where schemaname = 'public' and (qual = 'true' or with_check = 'true') $$,
  'strażnik: żadna polityka w public nie przepuszcza wszystkich wierszy (using/with check = true)');

select * from finish();
rollback;
