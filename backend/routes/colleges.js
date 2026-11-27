import { Router } from "express";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { noCache, setCache } from "../utils/cache.js";

const router = Router();
const source = JSON.parse(gunzipSync(readFileSync(new URL("../data/aishe-directory.json.gz", import.meta.url))));
const pageSize = 24;
const normalize = value => value.normalize("NFKD").toLowerCase().replace(/\p{Mark}/gu, "")
  .replace(/[^\p{Letter}\p{Number}]+/gu, " ").trim();
const aliases = [
  [/^indian institutes? of technology\b/, "iit"],
  [/^national institutes? of technology\b/, "nit"],
  [/^indian institutes? of information technology\b/, "iiit"],
  [/^indian institutes? of management\b/, "iim"],
  [/^all india institutes? of medical sciences\b/, "aiims"],
  [/^birla institute of technology (?:and|&) science/, "bits"],
  [/^vellore institute of technology\b/, "vit"]
];
const entries = source.institutions.map(([code,name,district,state]) => {
  const nameKey = normalize(name);
  const short = aliases.find(([pattern]) => pattern.test(nameKey))?.[1] || "";
  return { code, name, district, state, nameKey, search: normalize([name, district, state, code, short].join(" ")) };
}).sort((a,b) => a.name.localeCompare(b.name) || a.district.localeCompare(b.district) || a.code.localeCompare(b.code));
const states = [...new Set(entries.map(row => row.state).filter(Boolean))].sort((a,b) => a.localeCompare(b));

router.get("/", (req, res) => {
  const { q = "", state = "", page = "1" } = req.query;
  if (typeof q !== "string" || q.length > 120 || typeof state !== "string" || (state && !states.includes(state))
      || typeof page !== "string" || !/^\d{1,5}$/.test(page) || Number(page) < 1) {
    noCache(res);
    return res.status(400).json({ error: "Invalid college search." });
  }
  const key = normalize(q);
  const words = key.split(" ").filter(Boolean);
  const results = entries.filter(row => (!state || row.state === state) && words.every(word => row.search.includes(word)));
  if (words.length) {
    const rank = row => normalize(row.code) === key ? 0 : row.nameKey === key ? 1
      : row.nameKey.startsWith(key) ? 2 : row.nameKey.includes(key) ? 3 : 4;
    results.sort((a,b) => rank(a) - rank(b));
  }

  const start = (Number(page) - 1) * pageSize;
  setCache(res, 3600);
  res.json({
    colleges: results.slice(start, start + pageSize).map(({code,name,district,state}) => ({code,name,district,state})),
    states,
    total: results.length,
    page: Number(page),
    pageSize
  });
});

export default router;
