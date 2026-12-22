-- Keep extensions out of the public schema (Supabase security advisor).
-- The double-booking exclusion constraint keeps working: it refers to the
-- operator classes by identity, not by schema name. Applied 2026-12-21.
alter extension btree_gist set schema extensions;
