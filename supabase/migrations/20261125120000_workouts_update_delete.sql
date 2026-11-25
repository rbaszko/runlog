-- Edycja i usuwanie treningów (S-04 edit-delete-workouts).
--
-- Uzupełnia wzorzec izolacji z create_workouts o operacje update i delete:
--   * jawne granty tylko dla roli authenticated (anon nadal bez dostępu),
--   * update tylko kolumn treningu — id, user_id i created_at są niezmienne,
--   * RLS z osobną polityką per operacja i rola; warunek (select auth.uid()) liczony raz na zapytanie.
-- Cudzy wiersz nie daje błędu, tylko 0 zmienionych wierszy — serwis traktuje to jak „brak treningu”.
-- Update/delete z `returning` (PostgREST `.select()`) korzysta też z istniejącej polityki select.

grant update (workout_date, distance_km, elevation_gain_m, duration_seconds), delete
  on table public.workouts to authenticated;

create policy "workouts_update_own_authenticated"
  on public.workouts
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "workouts_delete_own_authenticated"
  on public.workouts
  for delete
  to authenticated
  using (user_id = (select auth.uid()));
