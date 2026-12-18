# Kenya Football Scouts (KFS)

This is the existing KFS React + Vite + Firebase project with a refreshed, responsive interface and the supplied local football photographs.

## What changed in this refresh

- Reworked the public landing page around KFS's purpose: preserving grassroots football records and player journeys.
- Added the supplied KFS mark, team photograph and player photograph to `web/public`.
- Reworked the visual system to use a restrained green/off-white editorial style, with responsive layouts for phones and desktop.
- Kept the existing tournament, passport, squad, matchday and match-verification components in place.
- Updated tournament official capacity to **4 total** (the creator/lead official plus up to 3 additional officials).
- Updated team official management to allow **4 total** (the lead team official plus up to 3 additional officials).
- Corrected team roster writes to target the tournament's nested team document (`tournaments/{tournamentId}/teams/{teamId}`), matching where the app reads those records.
- Team creation in the tournament form now requires an initial team official UID.

## Run locally

1. Install Node.js 24.12 or newer and npm (the current Firebase package versions specify Node 24.12+).
2. In `web`, copy `.env.example` to `.env.local` and enter the Firebase web app configuration.
3. Install dependencies and start the development server:

   ```bash
   cd web
   npm install
   npm run dev
   ```

4. Build the web app:

   ```bash
   npm run build
   ```

The Firebase project alias in `.firebaserc` is `kfs-e0045`. Deploy only after checking the Firebase project, environment variables, Firestore rules, and data backup.

## Important before deployment

This archive is a source-code update, not a live deployment. It has not been connected to your Firebase account or published to hosting. The existing Firestore rules contain broad write permissions in some collections; have those rules reviewed and tightened before public deployment. Do not replace production rules or deploy until the current live data has been backed up and the updated workflows have been tested with organizer, team-official and public accounts.

The photos provided for this refresh are used as the real team and player imagery. Replace or add individual player portraits through the existing player passport/profile upload workflow.


## Homepage improvements (December 2026)

- Added a homepage search covering player passport name/code/team/county and tournament name/location.
- Search results for a player open the Passports directory with that player's name pre-filled.
- Added Featured tournaments using documents from the Firestore `tournaments` collection.
- Added Recently updated player profiles using `role == 'player'` documents from the Firestore `passports` collection. Ordering uses `updated_at`, falling back to `created_at`.
- Added clear loading, empty and Firebase-read-error states; no sample player or tournament records are inserted.
- Added responsive layouts for the new sections and safe-area-aware mobile bottom navigation.

The homepage reads live records from Firestore. Ensure the configured Firebase project contains the expected `tournaments` and `passports` collections and that its Firestore rules permit the intended public reads. The player directory is still the existing Passports view; selecting a recent/search result opens that view with the player's name prefilled.


## Firebase sign-in and first Super Admin account

The earlier demo defaults (`demo-key`, `demo-project`) have been removed. The app now reports a clear setup error if any Firebase web config value is missing. Copy `.env.example` to `.env.local`, enter all six values from Firebase Console > Project settings > General > Your apps > Web app, then stop and restart `npm run dev`.

In Firebase Console, open Authentication > Sign-in method and enable Google. Under Authentication > Settings > Authorized domains, ensure `localhost` is present for local testing and your production domain is present after deployment. The account that signs in with Google is created automatically in Firebase Authentication on its first successful sign-in; there is no separate manual account-creation form in this version.

The AdminConsole currently has a designated primary administrator UID in `src/components/AdminConsole.tsx` (`PRIMARY_ADMIN_UID`). For the primary Super Admin account, sign in with the Google account whose Firebase Authentication UID exactly matches that configured value. Do not assign administrator status by editing a public profile document. Before production, administrator privileges should be enforced by trusted server-side custom claims or tightly restricted admin documents and matching Firestore rules; the current hard-coded UID is an initial bootstrap mechanism, not a complete admin-user management workflow.

## Passport search filters

The Passports directory now includes filters for profile type, player position, county/ward and current team, plus a clear-filters action. Filters combine with the text search.
