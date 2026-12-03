# NeuroLabSQL

The database setup for NeuroLab's Supabase project. Run the files in number order: in the Supabase dashboard, open **SQL Editor**, click **New query**, paste the whole file and click **Run**. Every file is safe to run again.

| File | What it sets up |
|---|---|
| `01_accounts.sql` | Guest accounts that open on any device with six words |

## Supabase settings

These live in the dashboard, not in SQL:

- **Authentication > Sign In / Providers:** turn on **Allow anonymous sign-ins**. Guest accounts need it.
- **Authentication > Rate Limits:** Supabase allows 30 anonymous sign-ins per hour from one IP address. Everyone in a classroom or lab usually shares one address, so raise this before a group session such as user testing.

## How guest accounts work

1. **Continue as guest:** the app signs this device in to Supabase anonymously. It picks six random words from a list of 2,048, then calls `create_guest_account`.
2. **Six words on another device:** that device also signs in anonymously, then calls `open_account` with the words, which joins it to the same account.
3. **Log out:** `leave_account` removes the device from its account, and the device's session ends.

The database stores only a SHA-256 hash of the words, never the words themselves. With 2048^6 (about 7 × 10^19) possible combinations, guessing an account's words isn't practical. Both tables are locked: Row Level Security is on with no policies, and the app has no direct access. The Security Advisor will list both tables under "RLS enabled, no policy"; that's intended. Tables added later can find the account that owns a row through `account_devices`, using `auth.uid()`.

## Housekeeping

Each failed or logged-out device leaves an unused anonymous user behind. This removes the ones older than 30 days that aren't joined to an account:

```sql
delete from auth.users u
where u.is_anonymous
  and u.created_at < now() - interval '30 days'
  and not exists (select 1 from public.account_devices d where d.user_id = u.id);
```
