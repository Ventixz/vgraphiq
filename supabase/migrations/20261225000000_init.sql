-- VGRAPHIQ production schema.
-- Rules that hold everywhere:
--   * Every table has row level security, and only the grants written here.
--   * Nobody is an instructor by saying so. Owning a class gives access to that class and nothing else.
--   * private.allowed() is part of every policy and every public function: the session must still exist,
--     and a user with two-factor on must have entered a code in it.
--   * Learner progress is written only through sync_progress(), which keeps the better value.

create schema private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- ---------- tables ----------

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  role text not null default 'Student' check (role in ('Student', 'Instructor', 'Public')), -- a label only, grants nothing
  bio text not null default '' check (char_length(bio) <= 160),
  avatar smallint not null default 0 check (avatar between 0 and 5),
  photo text check (char_length(photo) <= 60000 and photo ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$'),
  notify jsonb not null default '{}' check (jsonb_typeof(notify) = 'object' and char_length(notify::text) <= 500),
  show_profile boolean not null default true,
  show_activity boolean not null default true,
  show_personal boolean not null default false,
  seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  code text not null unique,
  owner_id uuid not null default auth.uid() references public.profiles on delete cascade,
  created_at timestamptz not null default now()
);
create index on public.classes (owner_id);

alter table public.profiles add column class_id uuid references public.classes on delete set null; -- one class per learner
create index on public.profiles (class_id);

-- Keys name a place in the course, so the number of rows one person can store is bounded.
create function private.is_lesson(k text) returns boolean language sql immutable set search_path = ''
  return k ~ '^(pen|color|letter|type)/l[1-5]$';
create function private.is_step(k text) returns boolean language sql immutable set search_path = ''
  return k ~ '^(pen|color|letter|type)/(l[1-5]/(read|drill|transfer|check|reflect)|about/(glance|works|tesda|outcomes))$' or k ~ '^pen/play/([1-9]|10)$';
create function private.is_score(g text, n integer) returns boolean language sql immutable set search_path = ''
  return case when g ~ '^bezier/([1-9]|10)$' then n between 0 and 100 when g = 'color-match' then n between 0 and 1000 when g = 'harmony' then n between 0 and 800 else false end;

create table public.steps (
  user_id uuid not null references public.profiles on delete cascade,
  key text not null check (private.is_step(key)),
  done_at timestamptz not null,
  primary key (user_id, key)
);
create table public.scores (
  user_id uuid not null references public.profiles on delete cascade,
  game text not null,
  best integer not null check (private.is_score(game, best)),
  primary key (user_id, game)
);
create table public.quiz_results (
  user_id uuid not null references public.profiles on delete cascade,
  lesson text not null check (private.is_lesson(lesson)),
  right_count smallint not null,
  total smallint not null check (total between 1 and 50 and right_count between 0 and total),
  primary key (user_id, lesson)
);
create table public.notes (
  user_id uuid not null references public.profiles on delete cascade,
  lesson text not null check (private.is_lesson(lesson)),
  body text not null check (char_length(body) <= 5000),
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson)
);
create table public.practice_days (
  user_id uuid not null references public.profiles on delete cascade,
  day date not null,
  primary key (user_id, day)
);

-- One file per lesson, in the private "submissions" bucket at `path`. Written only by hand_in().
-- Each lesson has two possible object names, so a new upload never touches the file in use and storage per person is bounded.
create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  lesson text not null check (private.is_lesson(lesson)),
  path text not null unique,
  -- this becomes the name on the instructor's computer, so it has to end like a design file and hide nothing
  filename text not null check (char_length(filename) between 1 and 200 and filename !~ '[[:cntrl:]/\\\u200e\u200f\u202a-\u202e\u2066-\u2069]'
    and lower(filename) ~ '\.(ai|svg|afdesign|afphoto|cdr|pdf|png|psd|kra|xcf)$'),
  size integer not null check (size between 1 and 10485760),
  created_at timestamptz not null default now(),
  feedback text check (char_length(feedback) <= 1000),
  reviewed_at timestamptz,
  unique (user_id, lesson),
  -- without this, a row could point at somebody else's file and hand it to the class owner
  check (path in (user_id::text || '/' || replace(lesson, '/', '-') || '-0', user_id::text || '/' || replace(lesson, '/', '-') || '-1'))
);

-- ---------- checks used by the policies ----------

create function private.allowed() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.sessions s where s.id = nullif(auth.jwt() ->> 'session_id', '')::uuid and s.user_id = auth.uid())
    and (coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified'))
$$;

/** Same rule for functions, with a reason the app can act on. Returns the caller's id. */
create function private.caller() returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from auth.sessions s where s.id = nullif(auth.jwt() ->> 'session_id', '')::uuid and s.user_id = auth.uid()) then
    raise exception 'session_ended' using errcode = '28000';
  end if;
  if not private.allowed() then raise exception 'mfa_required' using errcode = '28000'; end if;
  return auth.uid();
end $$;

create function private.teaches(student uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p join public.classes c on c.id = p.class_id where p.id = student and c.owner_id = auth.uid())
$$;
create function private.my_class() returns uuid language sql stable security definer set search_path = '' as $$
  select class_id from public.profiles where id = auth.uid()
$$;
create function private.file_count() returns bigint language sql stable security definer set search_path = '' as $$
  select count(*) from storage.objects where bucket_id = 'submissions' and name like auth.uid()::text || '/%'
$$;

-- ---------- row level security ----------

alter table public.profiles enable row level security;
alter table public.classes enable row level security;
alter table public.steps enable row level security;
alter table public.scores enable row level security;
alter table public.quiz_results enable row level security;
alter table public.notes enable row level security;
alter table public.practice_days enable row level security;
alter table public.submissions enable row level security;

grant select on public.profiles, public.classes, public.steps, public.scores, public.quiz_results, public.notes, public.practice_days, public.submissions to authenticated;

create policy "own profile" on public.profiles for select to authenticated using (id = (select auth.uid()) and (select private.allowed()));
create policy "edit own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid()) and (select private.allowed())) with check (id = (select auth.uid()));
grant update (name, role, bio, avatar, photo, notify, show_profile, show_activity, show_personal, seen_at) on public.profiles to authenticated;

create policy "classes I teach or joined" on public.classes for select to authenticated
  using ((owner_id = (select auth.uid()) or id = (select private.my_class())) and (select private.allowed()));
create policy "create a class" on public.classes for insert to authenticated
  with check (owner_id = (select auth.uid()) and (select private.allowed()));
create policy "rename my class" on public.classes for update to authenticated
  using (owner_id = (select auth.uid()) and (select private.allowed())) with check (owner_id = (select auth.uid()));
create policy "delete my class" on public.classes for delete to authenticated using (owner_id = (select auth.uid()) and (select private.allowed()));
grant insert (name), update (name), delete on public.classes to authenticated;

create policy "own steps" on public.steps for select to authenticated using (user_id = (select auth.uid()) and (select private.allowed()));
create policy "own scores" on public.scores for select to authenticated using (user_id = (select auth.uid()) and (select private.allowed()));
create policy "own quizzes" on public.quiz_results for select to authenticated using (user_id = (select auth.uid()) and (select private.allowed()));
create policy "own notes" on public.notes for select to authenticated using (user_id = (select auth.uid()) and (select private.allowed()));
create policy "own days" on public.practice_days for select to authenticated using (user_id = (select auth.uid()) and (select private.allowed()));

create policy "my files, or files from my class" on public.submissions for select to authenticated
  using ((user_id = (select auth.uid()) or private.teaches(user_id)) and (select private.allowed()));
create policy "take back my file" on public.submissions for delete to authenticated using (user_id = (select auth.uid()) and (select private.allowed()));
create policy "class owner gives feedback" on public.submissions for update to authenticated
  using (private.teaches(user_id) and (select private.allowed())) with check (private.teaches(user_id));
grant update (feedback), delete on public.submissions to authenticated;

-- ---------- triggers ----------

/** 8 characters from 32 that are hard to misread: about 10^12 codes. */
create function private.new_code() returns text language sql volatile set search_path = '' as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', get_byte(b, i) % 32 + 1, 1), '')
  from (select extensions.gen_random_bytes(8) as b) r, generate_series(0, 7) i
$$;
create function private.set_code() returns trigger language plpgsql security definer set search_path = '' as $$
begin new.code := private.new_code(); return new; end $$;
create trigger set_code before insert on public.classes for each row execute function private.set_code();

/** Counts after the whole insert, behind a lock, so neither a bulk insert nor parallel requests get past it. */
create function private.limit_classes() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(o.owner_id::text, 0)) from (select distinct owner_id from added) o;
  if exists (select 1 from public.classes c where c.owner_id in (select owner_id from added) group by c.owner_id having count(*) > 20) then
    raise exception 'too_many_classes' using errcode = '54000';
  end if;
  return null;
end $$;
create trigger limit_classes after insert on public.classes referencing new table as added for each statement execute function private.limit_classes();

create function private.stamp_review() returns trigger language plpgsql set search_path = '' as $$
begin
  new.feedback := nullif(btrim(new.feedback), '');
  new.reviewed_at := case when new.feedback is null then null else now() end;
  return new;
end $$;
create trigger stamp_review before update of feedback on public.submissions for each row execute function private.stamp_review();

create function private.new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name) values (new.id, coalesce(
    nullif(btrim(left(btrim(new.raw_user_meta_data ->> 'name'), 60)), ''),
    nullif(btrim(left(btrim(new.raw_user_meta_data ->> 'full_name'), 60)), ''), 'Learner'));
  return new;
end $$;
create trigger new_user after insert on auth.users for each row execute function private.new_user();

-- ---------- progress ----------

create function private.obj(p jsonb, k text) returns jsonb language sql immutable set search_path = ''
  return case when jsonb_typeof(p -> k) = 'object' then p -> k else '{}'::jsonb end;
create function private.int_of(v jsonb) returns integer language sql immutable set search_path = ''
  return case when jsonb_typeof(v) = 'number' and v::numeric between 0 and 100000 then round(v::numeric)::integer end;

/** Same sums as xp() in js/store.js. */
create function private.xp(uid uuid) returns integer language sql stable set search_path = '' as $$
  select (coalesce((select sum(case when key like '%/about/%' then 10 else case split_part(key, '/', 3)
      when 'read' then 40 when 'drill' then 60 when 'transfer' then 50 when 'check' then 40 when 'reflect' then 20 else 0 end end)
    from public.steps where user_id = uid), 0)
    + round(coalesce((select sum(best) from public.scores where user_id = uid and game like 'bezier/%'), 0) / 10.0))::integer
$$;

/**
 * Merge what one browser changed, then return everything. Entries that make no sense are skipped, never fatal,
 * so one bad entry cannot block a learner's sync for good. Scores come from the browser: they are range-checked, not proven.
 */
create function public.sync_progress(p jsonb default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := private.caller();
begin
  if char_length(p::text) > 200000 then raise exception 'too_large' using errcode = '22023'; end if;
  -- another tab may have logged in as someone else: never file one person's work under another
  if p ->> 'user' <> me::text then raise exception 'other_account' using errcode = '22023'; end if;

  insert into public.steps (user_id, key, done_at)
    select me, e.key, least(to_timestamp(case when jsonb_typeof(e.value) = 'number' and e.value::numeric between 1.6e12 and 1e14 then e.value::numeric else extract(epoch from now()) * 1000 end / 1000), now())
    from jsonb_each(private.obj(p, 'done')) e where private.is_step(e.key)
    on conflict (user_id, key) do update set done_at = least(steps.done_at, excluded.done_at);

  insert into public.scores (user_id, game, best)
    select me, e.key, private.int_of(e.value) from jsonb_each(private.obj(p, 'best')) e where private.is_score(e.key, private.int_of(e.value))
    on conflict (user_id, game) do update set best = greatest(scores.best, excluded.best);

  insert into public.quiz_results (user_id, lesson, right_count, total)
    select me, q.key, q.r, q.t from (select e.key, private.int_of(e.value -> 'right') r, private.int_of(e.value -> 'total') t from jsonb_each(private.obj(p, 'quiz')) e) q
    where private.is_lesson(q.key) and q.t between 1 and 50 and q.r between 0 and q.t
    on conflict (user_id, lesson) do update set right_count = excluded.right_count, total = excluded.total
      where excluded.right_count::numeric / excluded.total > quiz_results.right_count::numeric / quiz_results.total;

  insert into public.notes (user_id, lesson, body)
    select me, e.key, left(e.value #>> '{}', 5000) from jsonb_each(private.obj(p, 'notes')) e where private.is_lesson(e.key) and jsonb_typeof(e.value) = 'string'
    on conflict (user_id, lesson) do update set body = excluded.body, updated_at = now();

  insert into public.practice_days (user_id, day)
    select me, d.day from (select case when pg_input_is_valid(v #>> '{}', 'date') then (v #>> '{}')::date end as day
      from jsonb_array_elements(case when jsonb_typeof(p -> 'days') = 'array' then p -> 'days' else '[]' end) v) d
    where d.day between current_date - 400 and current_date + 1
    on conflict do nothing;

  return jsonb_build_object(
    'done', coalesce((select jsonb_object_agg(key, floor(extract(epoch from done_at) * 1000)::bigint) from public.steps where user_id = me), '{}'),
    'best', coalesce((select jsonb_object_agg(game, best) from public.scores where user_id = me), '{}'),
    'quiz', coalesce((select jsonb_object_agg(lesson, jsonb_build_object('right', right_count, 'total', total)) from public.quiz_results where user_id = me), '{}'),
    'notes', coalesce((select jsonb_object_agg(lesson, body) from public.notes where user_id = me), '{}'),
    'days', coalesce((select jsonb_agg(day order by day) from public.practice_days where user_id = me), '[]'));
end $$;

create function public.erase_progress() returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.caller();
begin
  delete from public.steps where user_id = me;
  delete from public.scores where user_id = me;
  delete from public.quiz_results where user_id = me;
  delete from public.notes where user_id = me;
  delete from public.practice_days where user_id = me;
end $$;

-- ---------- classes ----------

create function public.join_class(p_code text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := private.caller(); c public.classes;
begin
  select * into c from public.classes where code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if c.id is null then raise exception 'class_not_found' using errcode = 'P0002'; end if;
  if c.owner_id = me then raise exception 'own_class' using errcode = '22023'; end if;
  update public.profiles set class_id = c.id where id = me;
  return jsonb_build_object('id', c.id, 'name', c.name);
end $$;

create function public.leave_class() returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.caller();
begin update public.profiles set class_id = null where id = me; end $$;

create function public.remove_student(p_student uuid) returns void language plpgsql security definer set search_path = '' as $$
declare cid uuid;
begin
  perform private.caller();
  if not private.teaches(p_student) then raise exception 'not_your_student' using errcode = '42501'; end if;
  select class_id into cid from public.profiles where id = p_student;
  update public.profiles set class_id = null where id = p_student;
  update public.classes set code = private.new_code() where id = cid; -- they know the old code
end $$;

/** What classmates may see. Privacy switches are applied here; no ids leave this function. */
create function public.class_board() returns table (name text, photo text, avatar smallint, xp integer, me boolean)
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.caller(); cid uuid := private.my_class();
begin
  return query select
      case when p.show_profile or p.id = uid then p.name else 'Hidden learner' end,
      case when p.show_profile or p.id = uid then p.photo end,
      case when p.show_profile or p.id = uid then p.avatar else 5::smallint end,
      case when p.show_activity or p.id = uid then private.xp(p.id) end,
      p.id = uid
    from public.profiles p where p.class_id = cid
    order by 4 desc nulls last, 1 limit 200;
end $$;

/** What the class owner sees. Email and bio only when the learner allows it. */
create function public.class_roster(p_class uuid) returns table (id uuid, name text, photo text, avatar smallint, xp integer, steps bigint, last_day date, email text, bio text)
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.caller();
begin
  if not exists (select 1 from public.classes c where c.id = p_class and c.owner_id = uid) then raise exception 'not_your_class' using errcode = '42501'; end if;
  return query select p.id, p.name, p.photo, p.avatar, private.xp(p.id),
      (select count(*) from public.steps s where s.user_id = p.id and s.key ~ '/l[1-9]/'),
      (select max(d.day) from public.practice_days d where d.user_id = p.id),
      case when p.show_personal then u.email::text end, case when p.show_personal then p.bio end
    from public.profiles p join auth.users u on u.id = p.id where p.class_id = p_class order by p.name limit 500;
end $$;

-- ---------- hand-ins ----------

/** Swap in a file that is already uploaded, all or nothing. Returns the path it replaced, for the app to remove. */
create function public.hand_in(p_lesson text, p_path text, p_filename text, p_size integer) returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := private.caller(); old text;
begin
  if not exists (select 1 from storage.objects where bucket_id = 'submissions' and name = p_path) then raise exception 'file_missing' using errcode = 'P0002'; end if;
  delete from public.submissions where user_id = me and lesson = p_lesson returning path into old;
  insert into public.submissions (user_id, lesson, path, filename, size) values (me, p_lesson, p_path, p_filename, p_size);
  return nullif(old, p_path);
end $$;

-- ---------- account ----------

create function public.my_sessions() returns table (id uuid, user_agent text, created_at timestamptz, last_seen timestamptz, current boolean)
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.caller();
begin
  return query select s.id, s.user_agent, s.created_at, coalesce(s.refreshed_at at time zone 'utc', s.updated_at, s.created_at), s.id = (auth.jwt() ->> 'session_id')::uuid
    from auth.sessions s where s.user_id = uid order by 5 desc, 4 desc limit 50;
end $$;

create function public.end_session(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.caller();
begin delete from auth.sessions s where s.id = p_id and s.user_id = uid; end $$;

/** The app removes the files first. Refusing while any remain means none are left behind without an owner. */
create function public.delete_account() returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.caller();
begin
  if private.file_count() > 0 then raise exception 'files_remain' using errcode = '55000'; end if;
  delete from auth.users where id = uid;
end $$;

-- ---------- files ----------

insert into storage.buckets (id, name, public, file_size_limit) values ('submissions', 'submissions', false, 10485760);

-- Signed links and signed upload tokens keep working after a session ends or a learner leaves, so none are issued.
create function private.not_signing() returns boolean language sql stable set search_path = '' as $$
  select coalesce(storage.operation(), '') not like '%sign%'
$$;

create policy "upload my own files" on storage.objects for insert to authenticated with check (
  bucket_id = 'submissions' and (select private.allowed()) and (select private.not_signing())
  and name ~ ('^' || (select auth.uid())::text || '/(pen|color|letter|type)-l[1-5]-[01]$'));
create policy "read my files, or files handed in to my class" on storage.objects for select to authenticated using (
  bucket_id = 'submissions' and (select private.allowed()) and (select private.not_signing()) and (name like (select auth.uid())::text || '/%'
    or exists (select 1 from public.submissions s where s.path = objects.name and private.teaches(s.user_id))));
create policy "delete my own files" on storage.objects for delete to authenticated using (
  bucket_id = 'submissions' and (select private.allowed()) and name like (select auth.uid())::text || '/%');

-- ---------- who may run what ----------

revoke execute on all functions in schema public from public, anon;
revoke execute on all functions in schema private from public, anon;
grant execute on function public.sync_progress(jsonb), public.erase_progress(), public.join_class(text), public.leave_class(), public.remove_student(uuid),
  public.class_board(), public.class_roster(uuid), public.hand_in(text, text, text, integer), public.my_sessions(), public.end_session(uuid), public.delete_account() to authenticated;
grant execute on function private.allowed(), private.teaches(uuid), private.my_class(), private.not_signing(), private.is_lesson(text) to authenticated; -- is_lesson: feedback updates re-check the row
