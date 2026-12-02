# Moonhaven on Supabase (not connected yet)

These SQL files describe the database the friends layer will use. **Nothing here has been applied.** The game today runs entirely on the device with sample friends (`src/services/social.ts`). No keys, no project, no network calls.

## Files

| File | What it makes |
| --- | --- |
| `migrations/20261202000001_core_tables.sql` | friendships, saves, colony_snapshots, visit_actions, postcards, crews, crew_members, crew_contracts, score_events, contract_progress. Row level security on every table, grants, indexes. |
| `migrations/20261202000002_functions.sql` | `record_action(kind, client_at)`: the only way points are written. Checks the time, the pace and caps points at 600 an hour. `crew_week_board(crew)`: this week's points for a crew. |

## Safety rules built in

- Every table has row level security turned on. Players read and write only their own rows.
- Friends can read your current colony snapshot (layout and keepsakes only), and nothing else.
- Visits are read-only. The only visit action is a wave, once a day per friend (a unique key enforces it).
- Postcards are preset ids only. There is no free-text column anywhere, so there is nothing to moderate.
- Points never come from the client. `record_action` sets the points per kind, rejects times in the future or more than 10 minutes old, rejects actions faster than a person can play, and caps 600 points per rolling hour.
- Contracts are created by the server (service role), not by players.
- `anon` has no access to any table.

## Before applying (checklist for review)

1. Read both files top to bottom. Check every policy matches the rules above.
2. Apply to a **local** or **branch** database first: `supabase db reset` on a local stack.
3. Test with two signed-in test users: a non-friend must not see your snapshot or wave at you.
4. Call `record_action('order', now())` quickly many times: points should stop at the cap.
5. Run Supabase's security advisor and fix anything it flags.
6. Only then plan a production rollout, and add the client keys through the hosting platform's secret settings, never in the repo.

## Plugging it into the game

Write `SupabaseFriendService` and `SupabaseLeaderboardService` that implement the interfaces in `src/services/social.ts`, and swap the two exports at the bottom of that file. The screens do not need to change.
