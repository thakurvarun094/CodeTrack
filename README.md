# CodeTrack

CodeTrack combines coding activity, contest results, and GitHub contributions in one dashboard.

## Run locally

Run `npm install` and `npm start`, then open `http://localhost:3000`. Sign in with email and password or Google.

## Workspace

- **Analytics** shows platform stats, activity by source, rated contests, and a shareable progress summary. Problem-level history is partial. Codeforces fetches up to 1,000 recent submissions and LeetCode exposes up to 20 recent accepted submissions for matching campus practice problems.
- **College Hub** provides a college directory, opt-in leaderboards, challenges, groups, contest watchlists, and inter-college standings.

## College directory

The India picker contains 72,428 unique AISHE records across 36 states and union territories. It includes 54,329 colleges from the public [Ministry of Education AISHE directory](https://dashboard.aishe.gov.in/hedirectory/#/hedirectory), retrieved on 28 November 2026, plus 1,400 university and 16,699 standalone records from the [MIT-licensed AISHE mirror snapshot dated 31 March 2026](https://github.com/arpitagarwala/indian-institutions-data/tree/1157a585fd330afd71406dfb39d6f532589b9d2a). Only the institution identifier, published name, district, and state are included. New or unlisted institutions can be requested from College Hub after signing in.

The college picker uses the bundled search catalog. Membership requires applying the AISHE directory migration to the hosted Supabase project. Apply it with the other migrations through the Supabase CLI (`supabase db push` on a linked project). Existing starter campuses retain their IDs through the import. The `scripts/import-aishe.py` script rebuilds the search snapshot and initial migration from the source files. Once applied to a hosted database, use a new migration for directory updates.

## Supabase and deployment

For production sign-in, set the Supabase Site URL to https://codetrack.cv and allow the specific origins that should receive sign-in, confirmation, and recovery redirects. Keep email confirmation enabled and configure custom SMTP in Supabase for confirmation and password reset delivery. Use a verified sender under the CodeTrack domain and leave email link tracking disabled.

Set the Google Auth Platform branding name to **CodeTrack**, upload the CodeTrack logo, and submit brand verification if required. A Supabase custom Auth domain can also replace the project hostname displayed by Google. If you enable one, add its OAuth callback in Google and update the app’s Supabase URL.


Apply the files in `supabase/migrations` in order to the project used by CodeTrack Google sign-in. The first migration creates the College Hub tables and policies. The second creates account-scoped linked handles, and the third imports the national institution directory. Review college requests in `ct_college_requests` and add accepted entries to `ct_colleges`. Assign club organizers in `ct_organizers` using their account UUID and college ID.

For campus score sync, set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` on the server. Keep the service role key out of frontend files. Scores use self-linked handles and the history each platform exposes. An optional `GITHUB_TOKEN` enables GitHub GraphQL activity counts. The public profile calendar is the fallback.

Use `node --env-file=.env backend/server.js` for a local run with environment variables. Use `npm test` for the API checks.

### Edge & In-Memory Caching Architecture
- **Platform Endpoints (10-minute cache)**:
  - Responses for `/api/leetcode/:handle`, `/api/codeforces/:handle`, `/api/codechef/:handle`, and `/api/github/:handle` are cached at Vercel's edge CDN for 10 minutes (`s-maxage=600, stale-while-revalidate=1200`). Subsequent views of identical handles are served instantly from the CDN without hitting upstream platforms.
  - Error responses (4xx/5xx) are never cached (`Cache-Control: no-store`).
- **Upcoming Contests (15-minute cache)**:
  - `/api/contests/upcoming` is cached at the edge CDN for 15 minutes (`s-maxage=900, stale-while-revalidate=1800`) and backed by an in-memory stale-on-error cache in `contestService.js` with a 15-minute TTL. Even if an upstream contest provider temporarily fails, stale contest schedules continue to serve seamlessly.

### Load Testing
Run the k6 load testing script located at `loadtest/k6.js`:
```bash
k6 run loadtest/k6.js
```
> [!NOTE]
> Run load tests against a **preview deployment**, and use a small set of real test handles with `/api/<platform>/<handle>`, because heavy testing can get your IP rate-limited by the upstream sites.

---

## License

MIT License. Open source and available for modification and distribution.
