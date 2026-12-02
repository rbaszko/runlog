-- Limity danych w samej bazie (faza 2 planu testów, ryzyko #7): ochrona, gdy ktoś ominie walidację aplikacji
-- (np. bezpośrednie wywołanie PostgREST własnym tokenem). Wyrocznia: limity produktu, te same co w testach schematów
-- (src/lib/validation/*.test.ts): dystans > 0 i ≤ 1000 km, przewyższenie 0–30 000 m, czas > 0 i < 100 h,
-- data od 2000-01-01, nazwa biegu 1–100 znaków (pusta nazwa w aplikacji = NULL).
-- Świadomie bez testu: baza nie ma check dla „trening nie z przyszłości” ani „bieg nie z przeszłości / ≤ 3 lata” —
-- dotyczy to tylko własnych danych biegacza, a reguła oceny pomija przyszłe treningi (research.md, faza 2).
-- Wstawienia jako właściciel bazy (omija RLS) — sprawdzane są wyłącznie ograniczenia check. Transakcja z rollback.
begin;

create extension if not exists pgtap with schema extensions;

select plan(23);

-- R0 bez biegu (przypadki odrzucane), R1–R4 po jednym biegu przyjętym na granicy (unique user_id).
insert into auth.users (id, email) values
  ('30000000-0000-0000-0000-000000000000', 'checks-r0@test.local'),
  ('30000000-0000-0000-0000-000000000001', 'checks-r1@test.local'),
  ('30000000-0000-0000-0000-000000000002', 'checks-r2@test.local'),
  ('30000000-0000-0000-0000-000000000003', 'checks-r3@test.local'),
  ('30000000-0000-0000-0000-000000000004', 'checks-r4@test.local');

-- ---------------------------------------------------------------------------------------------------------------
-- Treningi
select throws_ok($$ insert into public.workouts (user_id, workout_date, distance_km, elevation_gain_m)
  values ('30000000-0000-0000-0000-000000000000', '2026-11-20', 0, 0) $$, '23514', null, 'trening: dystans 0 odrzucony');
select throws_ok($$ insert into public.workouts (user_id, workout_date, distance_km, elevation_gain_m)
  values ('30000000-0000-0000-0000-000000000000', '2026-11-20', 1000.01, 0) $$, '23514', null, 'trening: dystans 1000,01 odrzucony');
select lives_ok($$ insert into public.workouts (user_id, workout_date, distance_km, elevation_gain_m)
  values ('30000000-0000-0000-0000-000000000000', '2026-11-20', 0.01, 0) $$, 'trening: dystans 0,01 przyjęty');
select lives_ok($$ insert into public.workouts (user_id, workout_date, distance_km, elevation_gain_m)
  values ('30000000-0000-0000-0000-000000000000', '2026-11-20', 1000, 0) $$, 'trening: dystans 1000 przyjęty');

select throws_ok($$ insert into public.workouts (user_id, workout_date, distance_km, elevation_gain_m)
  values ('30000000-0000-0000-0000-000000000000', '2026-11-20', 10, -1) $$, '23514', null, 'trening: przewyższenie -1 odrzucone');
select throws_ok($$ insert into public.workouts (user_id, workout_date, distance_km, elevation_gain_m)
  values ('30000000-0000-0000-0000-000000000000', '2026-11-20', 10, 30001) $$, '23514', null, 'trening: przewyższenie 30001 odrzucone');
select lives_ok($$ insert into public.workouts (user_id, workout_date, distance_km, elevation_gain_m)
  values ('30000000-0000-0000-0000-000000000000', '2026-11-20', 10, 0) $$, 'trening: przewyższenie 0 przyjęte');
select lives_ok($$ insert into public.workouts (user_id, workout_date, distance_km, elevation_gain_m)
  values ('30000000-0000-0000-0000-000000000000', '2026-11-20', 10, 30000) $$, 'trening: przewyższenie 30000 przyjęte');

select throws_ok($$ insert into public.workouts (user_id, workout_date, distance_km, elevation_gain_m, duration_seconds)
  values ('30000000-0000-0000-0000-000000000000', '2026-11-20', 10, 0, 0) $$, '23514', null, 'trening: czas 0 s odrzucony');
select throws_ok($$ insert into public.workouts (user_id, workout_date, distance_km, elevation_gain_m, duration_seconds)
  values ('30000000-0000-0000-0000-000000000000', '2026-11-20', 10, 0, 360000) $$, '23514', null, 'trening: czas 100 h odrzucony');
select lives_ok($$ insert into public.workouts (user_id, workout_date, distance_km, elevation_gain_m, duration_seconds)
  values ('30000000-0000-0000-0000-000000000000', '2026-11-20', 10, 0, 359999) $$, 'trening: czas 99:59:59 przyjęty');

select throws_ok($$ insert into public.workouts (user_id, workout_date, distance_km, elevation_gain_m)
  values ('30000000-0000-0000-0000-000000000000', '1999-12-31', 10, 0) $$, '23514', null, 'trening: data 1999-12-31 odrzucona');
select lives_ok($$ insert into public.workouts (user_id, workout_date, distance_km, elevation_gain_m)
  values ('30000000-0000-0000-0000-000000000000', '2000-01-01', 10, 0) $$, 'trening: data 2000-01-01 przyjęta');

-- ---------------------------------------------------------------------------------------------------------------
-- Biegi docelowe
select throws_ok($$ insert into public.target_races (user_id, name, race_date, distance_km, elevation_gain_m)
  values ('30000000-0000-0000-0000-000000000000', '', '2027-06-01', 100, 0) $$, '23514', null, 'bieg: pusta nazwa odrzucona');
select throws_ok($$ insert into public.target_races (user_id, name, race_date, distance_km, elevation_gain_m)
  values ('30000000-0000-0000-0000-000000000000', repeat('x', 101), '2027-06-01', 100, 0) $$, '23514', null, 'bieg: nazwa 101 znaków odrzucona');
select lives_ok($$ insert into public.target_races (user_id, name, race_date, distance_km, elevation_gain_m)
  values ('30000000-0000-0000-0000-000000000001', repeat('x', 100), '2027-06-01', 100, 0) $$, 'bieg: nazwa 100 znaków przyjęta');

select throws_ok($$ insert into public.target_races (user_id, race_date, distance_km, elevation_gain_m)
  values ('30000000-0000-0000-0000-000000000000', '2027-06-01', 0, 0) $$, '23514', null, 'bieg: dystans 0 odrzucony');
select throws_ok($$ insert into public.target_races (user_id, race_date, distance_km, elevation_gain_m)
  values ('30000000-0000-0000-0000-000000000000', '2027-06-01', 1000.01, 0) $$, '23514', null, 'bieg: dystans 1000,01 odrzucony');
select lives_ok($$ insert into public.target_races (user_id, race_date, distance_km, elevation_gain_m)
  values ('30000000-0000-0000-0000-000000000002', '2027-06-01', 1000, 0) $$, 'bieg: dystans 1000 przyjęty');
select lives_ok($$ insert into public.target_races (user_id, race_date, distance_km, elevation_gain_m)
  values ('30000000-0000-0000-0000-000000000004', '2027-06-01', 0.01, 0) $$, 'bieg: dystans 0,01 przyjęty');

select throws_ok($$ insert into public.target_races (user_id, race_date, distance_km, elevation_gain_m)
  values ('30000000-0000-0000-0000-000000000000', '2027-06-01', 100, -1) $$, '23514', null, 'bieg: przewyższenie -1 odrzucone');
select throws_ok($$ insert into public.target_races (user_id, race_date, distance_km, elevation_gain_m)
  values ('30000000-0000-0000-0000-000000000000', '2027-06-01', 100, 30001) $$, '23514', null, 'bieg: przewyższenie 30001 odrzucone');
select lives_ok($$ insert into public.target_races (user_id, race_date, distance_km, elevation_gain_m)
  values ('30000000-0000-0000-0000-000000000003', '2027-06-01', 100, 30000) $$, 'bieg: przewyższenie 30000 przyjęte');

select * from finish();
rollback;
