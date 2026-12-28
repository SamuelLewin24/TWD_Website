-- Run this BEFORE redeploying the function
alter table players add column see_board boolean not null default false;

-- let someone see the leaderboard:
-- update players set see_board = true where name = 'friend';
