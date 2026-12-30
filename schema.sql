-- Supabase > SQL Editor-ல் முழுவதையும் paste செய்து Run (ஒரு முறை மட்டும்).
create table profiles(
  id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 50),
  bio text default '' check (char_length(bio) <= 300),
  avatar_url text);
create table posts(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  body text not null default '' check (char_length(body) <= 2000),
  image_url text,
  created_at timestamptz not null default now());
create table comments(
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references posts on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now());
create table likes(
  post_id uuid references posts on delete cascade,
  user_id uuid references profiles on delete cascade,
  primary key (post_id,user_id));
create table follows(
  user_id uuid references profiles on delete cascade,
  target_id uuid references profiles on delete cascade,
  primary key (user_id,target_id));
create table blocks(
  user_id uuid references profiles on delete cascade,
  blocked_id uuid references profiles on delete cascade,
  primary key (user_id,blocked_id));
create table reports(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  post_id uuid not null references posts on delete cascade,
  created_at timestamptz not null default now());
create table messages(
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references profiles on delete cascade,
  recipient_id uuid not null references profiles on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now());
create index on posts(created_at desc);
create index on messages(sender_id,recipient_id,created_at);
create index on messages(recipient_id,created_at);

create function new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id,name) values (new.id, coalesce(nullif(left(trim(new.raw_user_meta_data->>'name'),50),''),'User'));
  return new;
end $$;
create trigger on_signup after insert on auth.users for each row execute function new_user();

create function delete_me() returns void language sql security definer set search_path = public as
$$ delete from auth.users where id = auth.uid() $$;
revoke execute on function delete_me() from public, anon;
grant execute on function delete_me() to authenticated;

create function is_blocked(a uuid, b uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists(select 1 from blocks where (user_id=a and blocked_id=b) or (user_id=b and blocked_id=a)) $$;

-- Row Level Security
alter table profiles enable row level security;
alter table posts enable row level security;
alter table comments enable row level security;
alter table likes enable row level security;
alter table follows enable row level security;
alter table blocks enable row level security;
alter table reports enable row level security;
alter table messages enable row level security;

create policy r on profiles for select to authenticated using (true);
create policy u on profiles for update to authenticated using (id=auth.uid()) with check (id=auth.uid());
create policy r on posts for select to authenticated using (not is_blocked(auth.uid(),user_id));
create policy i on posts for insert to authenticated with check (user_id=auth.uid());
create policy d on posts for delete to authenticated using (user_id=auth.uid());
create policy r on comments for select to authenticated using (not is_blocked(auth.uid(),user_id));
create policy i on comments for insert to authenticated with check (user_id=auth.uid() and exists(select 1 from posts p where p.id=post_id));
create policy d on comments for delete to authenticated using (user_id=auth.uid());
create policy r on likes for select to authenticated using (true);
create policy i on likes for insert to authenticated with check (user_id=auth.uid() and exists(select 1 from posts p where p.id=post_id));
create policy d on likes for delete to authenticated using (user_id=auth.uid());
create policy r on follows for select to authenticated using (true);
create policy i on follows for insert to authenticated with check (user_id=auth.uid() and not is_blocked(user_id,target_id));
create policy d on follows for delete to authenticated using (user_id=auth.uid());
create policy a on blocks for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy i on reports for insert to authenticated with check (user_id=auth.uid());
create policy r on messages for select to authenticated using (auth.uid() in (sender_id,recipient_id));
create policy i on messages for insert to authenticated with check (sender_id=auth.uid() and not is_blocked(sender_id,recipient_id));

-- Photos
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('media','media',true,2097152,array['image/jpeg']);
create policy media_add on storage.objects for insert to authenticated with check (bucket_id='media' and (storage.foldername(name))[1]=auth.uid()::text);
create policy media_read on storage.objects for select to authenticated using (bucket_id='media' and (storage.foldername(name))[1]=auth.uid()::text);
create policy media_del on storage.objects for delete to authenticated using (bucket_id='media' and (storage.foldername(name))[1]=auth.uid()::text);
