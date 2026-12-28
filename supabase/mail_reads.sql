-- Run once in the Supabase SQL Editor
create table mail_reads (
  player text references players on delete cascade,
  mail_id int references mail on delete cascade,
  primary key (player, mail_id)
);
alter table mail_reads enable row level security;
grant select, insert, update, delete on public.mail_reads to service_role;
