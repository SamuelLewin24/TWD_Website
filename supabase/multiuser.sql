-- Run once in the Supabase SQL Editor (after mail_reads.sql)
alter table players add column invite uuid not null unique default gen_random_uuid(), add column deny_message text;
alter table progress add column solved boolean not null default false;
alter table mail add column signed_only boolean not null default false;

-- the first email now offers the agreement; edit its wording to taste
update mail set file = 'agreement', subject = 'READ ME', body = 'I know you’re there, {name}. Open it. If you dare.'
  where id = (select min(id) from mail where after_count = 0);
-- the first puzzle arrives after signing
insert into mail (after_count, subject, body, file, signed_only)
  values (0, 'Your first file', 'Welcome, {name}, why don’t we get you started.', 'puzzle1.html', true);

-- personal wrong-name message, e.g.
-- update players set deny_message = 'Nice try. Your WHOLE name.' where name = 'friend';
-- each person's link: put your site address in front
select name, '?k=' || invite as link from players;
