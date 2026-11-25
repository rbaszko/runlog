-- Usunięcie własnego konta (S-06 delete-account).
--
-- Aplikacja działa na kluczu publicznym (rola authenticated), więc nie może sama usunąć wiersza z auth.users.
-- Ta funkcja robi to w imieniu zalogowanego biegacza, bez klucza administratora w runtime:
--   * security definer — wykonuje się z uprawnieniami właściciela (postgres), które pozwalają usunąć z auth.users,
--   * bez argumentów — usuwa tylko auth.uid(); nie da się wskazać cudzego konta, a bez sesji (uid null) nic nie usuwa,
--   * search_path = '' i pełne nazwy — funkcja z podwyższonymi uprawnieniami nie rozwiązuje nazw przez schematy wywołującego,
--   * execute tylko dla authenticated — domyślne uprawnienie dla public i anon odebrane.
-- Dane biegacza znikają kaskadą: workouts.user_id i target_races.user_id mają on delete cascade (S-01, S-02).

create function public.delete_own_account()
  returns void
  language sql
  security definer
  set search_path = ''
as $$
  delete from auth.users where id = (select auth.uid());
$$;

comment on function public.delete_own_account() is
  'Usuwa konto zalogowanego biegacza (auth.uid()); treningi i bieg docelowy znikają kaskadą.';

revoke execute on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;
