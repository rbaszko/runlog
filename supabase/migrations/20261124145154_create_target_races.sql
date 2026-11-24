-- Bieg docelowy biegacza (S-02 set-target-race).
--
-- Jeden bieg docelowy na biegacza: unique (user_id), zapis przez upsert (nowy bieg zastępuje poprzedni).
-- Wzorzec izolacji jak w public.workouts:
--   * user_id domyślnie auth.uid(), kasowany kaskadowo razem z kontem (S-06),
--   * jawne granty tylko dla roli authenticated (anon bez dostępu),
--   * RLS z osobną polityką per operacja i rola; warunek (select auth.uid()) liczony raz na zapytanie.
-- Upsert (insert ... on conflict do update) wymaga polityk insert ORAZ update. Usuwania biegu celowo brak —
-- dane znikają razem z kontem.

create table public.target_races (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  name text check (char_length(name) between 1 and 100),
  race_date date not null check (race_date >= date '2000-01-01'),
  distance_km numeric(6, 2) not null check (distance_km > 0 and distance_km <= 1000),
  elevation_gain_m integer not null check (elevation_gain_m >= 0 and elevation_gain_m <= 30000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.target_races is 'Bieg docelowy biegacza (co najwyżej jeden); widoczny wyłącznie dla właściciela (RLS).';

revoke all on table public.target_races from anon, authenticated;
grant select, insert on table public.target_races to authenticated;
-- Update tylko na kolumny edytowalne (id i created_at są niezmienne). user_id musi tu być, bo upsert przez
-- PostgREST robi `on conflict do update set` na wszystkich wysłanych kolumnach; polityka update i tak
-- wymusza user_id = auth.uid().
grant update (user_id, name, race_date, distance_km, elevation_gain_m, updated_at)
  on table public.target_races to authenticated;

alter table public.target_races enable row level security;

create policy "target_races_select_own_authenticated"
  on public.target_races
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "target_races_insert_own_authenticated"
  on public.target_races
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "target_races_update_own_authenticated"
  on public.target_races
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
