create table players (name text primary key, token uuid not null unique default gen_random_uuid());
create table puzzles (id int primary key, filename text unique not null, title text not null,
  html text not null, answer text not null, reward_file text not null, reward_content text not null default '', redirect text);
create table progress (player text references players, puzzle_id int references puzzles, primary key (player, puzzle_id));
create table mail (id int generated always as identity primary key, after_count int not null,
  subject text not null, body text not null, file text);
-- RLS on with no policies: the public key can read nothing. Only the function can.
alter table players enable row level security;
alter table puzzles enable row level security;
alter table progress enable row level security;
alter table mail enable row level security;

insert into players (name) values ('friend');   -- lowercase real names
insert into puzzles (id, filename, title, html, answer, reward_file, reward_content, redirect) values (1, 'puzzle1.html', 'Puzzle 1',
  '<p>Decode: RWWHU</p><input id="a"><button onclick="parent.postMessage({answer:a.value},''*'')">Answer</button><p id="m"></p><script>onmessage=e=>m.textContent=e.data</script>',
  'otter', 'puzzle2.html', '', 'battle.html');
insert into mail (after_count, subject, body, file) values
  (0, 'Welcome', 'Welcome, {name}, why don’t we get you started.', 'puzzle1.html');
