# TicTac Pro

A responsive React + Vite Tic-Tac-Toe experience with local multiplayer, easy computer opponent, Supabase authentication, and persistent match history.

## Requirements
- Node.js 18.18+ (Node 20 LTS recommended)
- npm
- A Supabase project for accounts and cloud match history (optional for guest play)

## Run locally
```bash
npm install
cp .env.example .env
npm run dev
```
On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`.

Open the local URL printed by Vite. Without Supabase credentials, the game works in guest mode; sign-in and cloud history are disabled.

## Enable accounts and saved match history
1. Create a project at https://supabase.com.
2. Open **Project Settings → API** and copy the Project URL and anon/public key.
3. Put them in `.env`:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. In Supabase **SQL Editor**, run all of `supabase/schema.sql`.
5. In **Authentication → URL Configuration**, add your local URL and deployed URL to the allowed redirect URLs.
6. Restart `npm run dev`.

The app uses Supabase Auth email/password. Match rows are saved only for the signed-in account. Row Level Security ensures a user can only read and insert their own records. Stats are calculated from those actual saved records; no sample/fake statistics are seeded.

> For production, configure email confirmation and SMTP in Supabase. If confirmation is enabled, users must verify their email before signing in.

## Deploy
### Vercel
1. Push this folder to a GitHub repository.
2. Import the repository in Vercel.
3. Framework preset: **Vite**. Build command: `npm run build`. Output directory: `dist`.
4. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under Project → Settings → Environment Variables.
5. Add the Vercel domain to Supabase Auth redirect URLs and redeploy.

### Netlify
- Build command: `npm run build`
- Publish directory: `dist`
- Add the same two environment variables.
- Add a redirect rule if deploying under client-side routes (the app currently uses a single-page route).

## Features
- Local two-player mode
- Player vs Computer (easy random legal-move AI)
- Correct win/draw detection and winning-cell highlight
- Match scoreboard, reset round, and new match
- Sound toggle using Web Audio (no external audio assets)
- Light/dark appearance toggle
- Responsive layout and keyboard-friendly controls
- Supabase signup/login/logout
- Dashboard with wins, losses, draws, games played, and recent match records
- Guest play remains available without a backend

## Notes
- The computer opponent is intentionally an easy difficulty and chooses randomly from legal squares.
- In local mode, the signed-in account's recorded result is from the perspective of Player X. In computer mode, it is from the human player's perspective (X).
- A match is recorded once when a round ends. Resetting an in-progress round does not create a history record.
- `npm run build` validates the production bundle.
