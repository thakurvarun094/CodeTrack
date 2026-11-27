# CodeTrack

CodeTrack combines coding activity, contest results, and GitHub contributions in one dashboard.

## Run locally

Run `npm install` and `npm start`, then open `http://localhost:3000` and select **Try guest dashboard**. Guest handles stay in the browser. The homepage includes an animated sample activity calendar.

## Workspace

- **Analytics** shows platform stats, activity by source, rated contests, and a shareable progress summary. Problem-level history is partial. Codeforces fetches up to 1,000 recent submissions and LeetCode exposes up to 20 recent accepted submissions for matching campus practice problems.
- **College Hub** provides a college directory, opt-in leaderboards, challenges, groups, contest watchlists, and inter-college standings.

## Supabase and deployment

Apply the files in `supabase/migrations` in order to the project used by CodeTrack Google sign-in. The first migration creates the College Hub tables and policies. The second creates account-scoped linked handles. Review college requests in `ct_college_requests` and add accepted entries to `ct_colleges`. Assign club organizers in `ct_organizers` using their account UUID and college ID.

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
