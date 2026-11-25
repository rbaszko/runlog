---
change_id: delete-account
title: Delete account
status: archived
created: 2026-11-25
updated: 2026-11-25
archived_at: 2026-11-25T14:59:10Z
---

## Notes

S-06: biegacz usuwa konto na /account po wpisaniu własnego e-maila; funkcja SQL delete_own_account() (security definer, bez argumentów) usuwa auth.users, kaskada usuwa treningi i bieg docelowy; wylogowanie lokalne i / z ?notice=accountDeleted. Bez klucza administratora w runtime.
