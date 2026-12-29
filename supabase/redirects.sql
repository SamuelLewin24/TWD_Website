-- Run once in the Supabase SQL Editor
alter table public.puzzles add column if not exists redirect text;
update public.puzzles set redirect = 'battle.html' where id = 1;
