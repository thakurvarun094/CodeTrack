import { Router } from "express";
import { getLeetcode } from "../services/leetcodeService.js";
import { getCodeforces } from "../services/codeforcesService.js";
import { getCodechef } from "../services/codechefService.js";
import { getGithub } from "../services/githubService.js";
import { fetchWithTimeout } from "../utils/http.js";
import { isValidHandle } from "../utils/validate.js";
import { noCache } from "../utils/cache.js";

const router = Router();
const providers = { leetcode: getLeetcode, codeforces: getCodeforces, codechef: getCodechef, github: getGithub };
const day = (time) => new Date(time).toISOString().slice(0, 10);
const daysAgo = (days) => day(Date.now() - days * 86400000);

export function campusScores(profiles) {
  const solves = new Map();
  const contests = {};
  const profileHandles = {};
  const activity = new Set();
  const ratings = {};
  function addSolve(platform, id, date) {
    if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    const key = platform + ":" + id;
    if (!solves.has(key) || date < solves.get(key).day) solves.set(key, { key, day: date });
  }
  for (const [platform, profile] of Object.entries(profiles)) {
    profileHandles[platform] = String(profile.username || "").toLowerCase();
    for (const [date, count] of Object.entries(profile.activity || {})) {
      if (count > 0) activity.add(date);
    }
    if (platform === "leetcode") {
      ratings.leetcode = profile.contestRating;
      for (const row of profile.recentSubmissions || []) {
        const timestamp = Number(row.timestamp);
        if (timestamp > 0 && timestamp < 10 ** 11) addSolve(platform, row.titleSlug, day(timestamp * 1000));
      }
    }
    if (platform === "codeforces") {
      ratings.codeforces = profile.rating;
      for (const row of profile.solvedProblems || []) addSolve(platform, row.id, row.day);
    }
    if (platform === "codechef") ratings.codechef = profile.rating;
    for (const row of profile.contests || []) {
      const key = platform === "codeforces" && row.contestId ? "cf-" + row.contestId
        : platform === "codechef" && (row.code || row.contestCode) ? "cc-" + (row.code || row.contestCode).toLowerCase().replace(/div[1-4]$/, "")
        : platform === "leetcode" && row.slug ? "lc-" + row.slug : null;
      const timestamp = Date.parse(row.date);
      if (key && Number.isFinite(timestamp)) contests[key] = { day: day(timestamp), rank: row.rank ?? null };
    }
  }

  return {
    solves: [...solves.values()].filter(row => row.day >= daysAgo(120)),
    activeDays: [...activity].filter(date => date >= daysAgo(120)),
    contestResults: contests,
    ratings,
    profileHandles
  };
}

router.post("/sync", async (req, res) => {
  noCache(res);
  const project = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const token = req.get("authorization");
  if (!token?.startsWith("Bearer ")) return res.status(401).json({ error: "Sign in to sync campus scores." });
  if (!project || !key) return res.status(503).json({ error: "Campus score sync is awaiting server configuration." });

  const handles = Object.entries(req.body?.handles || {});
  if (!handles.length || handles.some(([source, handle]) => !Object.hasOwn(providers, source)
      || typeof handle !== "string" || !isValidHandle(handle))) {
    return res.status(400).json({ error: "Connect valid profile handles before syncing." });
  }
  try {
    const auth = await fetchWithTimeout(project + "/auth/v1/user", { headers: { apikey: key, Authorization: token } });
    if (!auth.ok) return res.status(401).json({ error: "Sign in again to sync campus scores." });
    const { id } = await auth.json();
    const headers = { apikey: key, Authorization: "Bearer " + key };
    const member = await fetchWithTimeout(project + "/rest/v1/ct_members?select=college_id&user_id=eq." + encodeURIComponent(id), { headers });
    if (!member.ok) throw new Error("Membership lookup failed");
    if (!(await member.json()).length) return res.status(403).json({ error: "Join a college before syncing campus scores." });

    const results = await Promise.allSettled(handles.map(async ([source, handle]) => [source, await providers[source](handle)]));
    if (results.some(result => result.status === "rejected" || result.value[1].activityAvailable === false)) {
      return res.status(502).json({ error: "A connected platform is unavailable. Your previous campus scores are still saved." });
    }
    const scores = campusScores(Object.fromEntries(results.map(result => result.value)));
    const response = await fetchWithTimeout(project + "/rest/v1/rpc/ct_save_scores", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ account_id: id, latest: scores })
    });
    if (!response.ok) throw new Error("Score persistence failed");
    res.json({ ok: true });
  } catch {
    res.status(502).json({ error: "Campus score sync failed. Try again shortly." });
  }
});

export default router;
