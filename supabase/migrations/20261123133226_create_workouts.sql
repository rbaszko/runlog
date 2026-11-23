-- Treningi biegacza (S-01 log-workouts).
--
-- Pierwsza tabela domenowa RunLog i wzorzec izolacji danych do powielenia w kolejnych tabelach:
--   * user_id domyślnie auth.uid(), kasowany kaskadowo razem z kontem (S-06),
--   * jawne granty tylko dla roli authenticated (anon bez dostępu),
--   * RLS z osobną polityką per operacja i rola; warunek (select auth.uid()) liczony raz na zapytanie.
-- Polityki update/delete dojdą w S-04 (edit-delete-workouts).

create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  workout_date date not null check (workout_date >= date '2000-01-01'),
  distance_km numeric(6, 2) not null check (distance_km > 0 and distance_km <= 1000),
  elevation_gain_m integer not null check (elevation_gain_m >= 0 and elevation_gain_m <= 30000),
  duration_seconds integer check (duration_seconds > 0 and duration_seconds < 360000),
  created_at timestamptz not null default now()
);

comment on table public.workouts is 'Treningi biegacza wpisane ręcznie; widoczne wyłącznie dla właściciela (RLS).';

create index workouts_user_date_idx on public.workouts (user_id, workout_date desc, created_at desc);

revoke all on table public.workouts from anon, authenticated;
grant select, insert on table public.workouts to authenticated;

alter table public.workouts enable row level security;

create policy "workouts_select_own_authenticated"
  on public.workouts
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "workouts_insert_own_authenticated"
  on public.workouts
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));
