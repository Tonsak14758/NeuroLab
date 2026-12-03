-- NeuroLab 01: guest accounts
--
-- A guest account opens on any device with six words.
--   * Every device signs in to Supabase anonymously, so each device is its own auth user.
--   * Entering an account's six words on a device joins that device to the account.
--   * Only a SHA-256 hash of the words is stored, never the words themselves.
--   * Both tables are locked. The app only uses the three functions at the bottom.
--
-- Before running: Authentication > Sign In / Providers > turn on "Allow anonymous sign-ins".
-- To run: SQL Editor > New query > paste this whole file > Run. It is safe to run again.

-- Helpers that the app must not call directly. The Data API doesn't expose this schema.
create schema if not exists private;

-- One row per account.
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  words_hash bytea not null unique,
  created_at timestamptz not null default now()
);

-- One row per signed-in device: the account it has joined.
create table if not exists public.account_devices (
  user_id uuid primary key references auth.users (id) on delete cascade,
  account_id uuid not null references public.accounts (id) on delete cascade,
  joined_at timestamptz not null default now()
);

create index if not exists account_devices_account_id_idx on public.account_devices (account_id);

-- Locked: Row Level Security on with no policies, and no direct access from the app.
alter table public.accounts enable row level security;
alter table public.account_devices enable row level security;
revoke all on table public.accounts, public.account_devices from public, anon, authenticated;

-- Tidies six words ("  Apple   BANANA ..." becomes "apple banana ...") and hashes them.
create or replace function private.words_hash(words text)
returns bytea
language plpgsql
stable
set search_path = ''
as $$
declare
  tidy text := lower(btrim(regexp_replace(coalesce(words, ''), '\s+', ' ', 'g')));
begin
  if tidy !~ '^[a-z]+( [a-z]+){5}$' then
    raise exception 'Expected six words separated by spaces' using errcode = '22023';
  end if;
  return sha256(convert_to(tidy, 'UTF8'));
end;
$$;

revoke all on function private.words_hash(text) from public;

-- Creates an account and joins this device to it. The app picks the six words.
create or replace function public.create_guest_account(words text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  device uuid := auth.uid();
  new_account uuid;
begin
  if device is null then
    raise exception 'Sign in first' using errcode = '28000';
  end if;
  insert into public.accounts (words_hash)
  values (private.words_hash(words))
  returning id into new_account;
  insert into public.account_devices (user_id, account_id)
  values (device, new_account)
  on conflict (user_id) do update set account_id = excluded.account_id, joined_at = now();
  return new_account;
end;
$$;

-- Joins this device to the account with these six words. Returns null if no account has them.
create or replace function public.open_account(words text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  device uuid := auth.uid();
  existing uuid;
begin
  if device is null then
    raise exception 'Sign in first' using errcode = '28000';
  end if;
  select id into existing
  from public.accounts
  where words_hash = private.words_hash(words);
  if existing is null then
    return null;
  end if;
  insert into public.account_devices (user_id, account_id)
  values (device, existing)
  on conflict (user_id) do update set account_id = excluded.account_id, joined_at = now();
  return existing;
end;
$$;

-- Removes this device from its account (used when logging out).
create or replace function public.leave_account()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.account_devices where user_id = auth.uid();
$$;

-- Only signed-in devices, anonymous ones included, may call these.
revoke all on function
  public.create_guest_account(text),
  public.open_account(text),
  public.leave_account()
from public, anon;

grant execute on function
  public.create_guest_account(text),
  public.open_account(text),
  public.leave_account()
to authenticated;
