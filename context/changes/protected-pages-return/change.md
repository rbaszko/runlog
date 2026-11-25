---
change_id: protected-pages-return
title: Powrót na chronioną stronę po logowaniu i spłata długów tras auth (S-05)
status: impl_reviewed
created: 2026-11-25
updated: 2026-11-25
archived_at: null
---

## Notes

S-05: niezalogowany użytkownik wchodzący na chronioną stronę (/workouts, /target-race, także podstrony) trafia na logowanie i po zalogowaniu wraca tam, gdzie chciał (bezpieczny parametr powrotu, tylko ścieżki wewnętrzne); przy okazji odłożone długi z archiwum: export const prerender = false i walidacja zod w trasach /api/auth/* (remove-dashboard F3) oraz ?error= jako kod błędu zamiast dowolnego tekstu (ui-auth F1, phishing)
