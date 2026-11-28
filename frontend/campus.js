(() => {
  const escape = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[char]);
  const root = () => document.getElementById("dash-campus");
  const { topics, problems } = window.CodeTrackCampusPractice;
  const directory = window.CodeTrackCollegeDirectory;
  const guestSelectionKey = "codetrack_guest_college";
  let currentCollege;
  let selectedCollege;
  let activeSheet = "";
  let solved = new Set();
  const fmt = n => Number(n || 0).toLocaleString();
  const collegeLabel = row => row.name + (row.campus ? " · " + row.campus : "");
  const take = result => { if (result.error) throw result.error; return result.data; };
  const options = (rows, current, empty) => (empty ? `<option value="">${empty}</option>` : "") + rows.map(([id,name]) =>
    `<option value="${escape(id)}" ${String(id) === String(current) ? "selected" : ""}>${escape(name)}</option>`).join("");
  let account, membership, snapshot, organizer, loading, loadError, pending, notice, settings, tab, filters;
  let events = [], joined = [], contests = [];
  let version = 0;

  async function refresh() {
    const identity = account.id;
    const run = ++version;
    loading = true;
    loadError = "";
    render();
    try {
      const own = await supabaseClient.from("ct_members").select("*").eq("user_id", identity).maybeSingle();
      if (run !== version) return;
      membership = take(own);
      if (!membership) { currentCollege = null; return; }
      const campus = membership.college_id;
      const response = await Promise.all([
        supabaseClient.rpc("ct_campus_snapshot"),
        supabaseClient.from("ct_events").select("*").eq("college_id", campus).order("created_at", { ascending: false }).limit(100),
        supabaseClient.from("ct_event_members").select("event_id,share_name,sheet_progress").eq("user_id", identity),
        supabaseClient.from("ct_organizers").select("college_id").eq("college_id", campus),
        supabaseClient.from("ct_colleges").select("id,name,campus").eq("id", campus).single()
      ]);
      if (run !== version) return;
      const [data, activities, entries, roles, current] = response.map(take);
      snapshot = data;
      events = activities;
      joined = entries;
      organizer = roles.length > 0;
      currentCollege = current;
    } catch (error) {
      if (run === version) {
        loadError = ["PGRST202", "PGRST205", "42P01", "42883"].includes(error?.code)
          ? "College Hub setup is incomplete. The server needs the Supabase migrations before classmates can load."
          : "Campus data is unavailable. Try loading it again.";
      }
    } finally {
      if (run === version) { loading = false; render(); }
    }
  }

  function load(user) {
    if (account?.id === user?.id && account?.provider === user?.provider && filters) return;
    ++version;
    account = user;
    activeSheet = "";
    solved = new Set();
    if (user?.id) {
      try {
        const stored = localStorage.getItem("codetrack_campus_practice:" + user.id);
        if (stored) solved = new Set(JSON.parse(stored));
        else {
          const previous = JSON.parse(localStorage.getItem("codetrack_roadmap:" + user.id) || "{}");
          solved = new Set(Object.entries(previous.problems || {})
            .filter(([, record]) => record.status === "Solved").map(([slug]) => slug));
        }
      } catch {}
    }
    membership = snapshot = null;
    currentCollege = null;
    events = []; joined = [];
    organizer = loading = pending = settings = false;
    notice = loadError = "";
    tab = "overview";
    filters = { branch: "", year: "", period: "week", metric: "Solves" };
    if (user?.id) refresh();
    else render();
  }

  function membershipForm() {
    return `<h3>${membership ? "Campus settings" : "Find your college"}</h3>
      <form class="workspace-fields" data-campus-form="join">
      ${directory.markup}
      <label>Display name<input name="display" maxlength="60" value="${escape(membership?.display_name || account.name?.slice(0,60))}" required></label>
      <label>Branch (optional)<input name="branch" maxlength="60" value="${escape(membership?.branch)}"></label>
      <label>Graduation year (optional)<input name="year" type="number" min="2000" max="2100" value="${escape(membership?.graduation_year)}"></label>
      <label class="workspace-choice"><input name="directory" type="checkbox" ${membership?.show_directory ? "checked" : ""}> Show my name, branch, and graduation year to classmates</label>
      <label class="workspace-choice"><input name="scores" type="checkbox" ${membership?.show_scores ? "checked" : ""}> Include me in leaderboards</label>
      <button type="submit" class="btn-primary">${membership ? "Save preferences" : "Join college"}</button>
      ${membership ? '<button type="button" class="btn-outline" data-campus-action="leave">Leave college</button>' : ""}
      </form><details class="workspace-disclosure"><summary>Request a missing college</summary><form class="workspace-fields" data-campus-form="request">
      <label>College name<input name="name" minlength="2" maxlength="120" required></label>
      <label>Campus or city<input name="campus" maxlength="100"></label><button type="submit" class="btn-outline">Submit request</button></form></details>`;
  }

  const distinct = values => [...new Set(values.filter(Boolean))].sort((a,b) => String(a).localeCompare(String(b))).map(x => [x,x]);
  function overview() {
    const roster = snapshot?.roster || [];
    const rows = roster.filter(row => (!filters.branch || row.branch === filters.branch) && (!filters.year || String(row.year) === filters.year));
    const scoring = rows.filter(row => row.scores);
    const metric = filters.metric.startsWith("rating-") ? row => row.scores.ratings?.[filters.metric.slice(7)] : row => row.scores[filters.period + filters.metric];
    const ranked = scoring.filter(row => metric(row) > 0).sort((a,b) => metric(b) - metric(a) || a.name.localeCompare(b.name));
    return `<div class="workspace-stats"><div><strong>${fmt(filters.branch || filters.year ? rows.length : snapshot?.members)}</strong><span>${filters.branch || filters.year ? "Visible members in cohort" : "Campus members"}</span></div>
      <div><strong>${fmt(scoring.filter(row => row.scores.weekDays > 0).length)}</strong><span>Active this week</span></div>
      <div><strong>${fmt(scoring.reduce((total,row) => total + Number(row.scores.monthSolves || 0), 0))}</strong><span>Recorded solves this month</span></div></div>
      <div class="workspace-fields"><label>Branch<select data-campus-filter="branch">${options(distinct(roster.map(row => row.branch)), filters.branch, "All branches")}</select></label>
      <label>Graduation year<select data-campus-filter="year">${options(distinct(roster.map(row => row.year)), filters.year, "All years")}</select></label>
      <label>Period<select data-campus-filter="period">${options([["week","Last 7 days"],["month","This month"]], filters.period)}</select></label>
      <label>Leaderboard metric<select data-campus-filter="metric">${options([["Solves","Recorded unique solves"],["Contests","Rated contests"],["Days","Active days"],["rating-leetcode","LeetCode rating"],["rating-codeforces","Codeforces rating"],["rating-codechef","CodeChef rating"]], filters.metric)}</select></label></div>
      <div class="workspace-split"><div><h3>Leaderboard</h3><p>Scores use available activity from opted-in members’ public profiles.</p>
      ${ranked.length ? `<ol class="workspace-rows">${ranked.map((row,index) => `<li class="workspace-row"><div><strong>${index+1}. ${escape(row.name)}</strong><small>${escape(row.branch)}${row.syncedAt ? " · Synced " + escape(new Date(row.syncedAt).toLocaleDateString()) : ""}</small></div><strong>${fmt(metric(row))}</strong></li>`).join("")}</ol>` : "<p>No matching scores yet. Opt into leaderboards and sync to add yours.</p>"}</div>
      <div><h3>Classmates</h3><p>Browse students who choose to appear in your college directory.</p>
      <button type="button" class="btn-outline btn-sm" data-campus-tab="classmates">View classmates</button></div></div>`;
  }

  function classmates() {
    const students = (snapshot?.roster || []).filter(row => row.directory)
      .sort((a,b) => a.name.localeCompare(b.name));
    if (!students.length) {
      return `<h3>Classmates</h3><p>No students at your college have chosen to appear in the directory yet.</p>
        ${membership.show_directory ? "" : '<button type="button" class="btn-outline btn-sm" data-campus-action="settings">Manage directory visibility</button>'}`;
    }
    return `<h3>Classmates</h3><p>Students from your college who chose to appear in the directory.</p>
      <div class="workspace-fields classmate-filter"><label>Find a classmate<input type="search" name="classmate-search" placeholder="Name, branch, or graduation year" autocomplete="off" maxlength="100"></label></div>
      <p data-classmate-empty hidden>No classmates match your search.</p>
      <ul class="classmate-list">${students.map(row => {
        const year = row.year ? "Class of " + row.year : "";
        const ratings = [["LeetCode rating", row.scores?.ratings?.leetcode], ["Codeforces rating", row.scores?.ratings?.codeforces], ["CodeChef rating", row.scores?.ratings?.codechef]]
          .filter(([, rating]) => rating > 0);
        return `<li data-classmate-search="${escape([row.name,row.branch,row.year].filter(Boolean).join(" ").toLowerCase())}">
          <details><summary><span><strong>${escape(row.name)}</strong>
            <small>${escape([row.branch,year].filter(Boolean).join(" · ") || "College directory member")}</small></span>
            <span class="classmate-summary-action"><span>View details</span><span>Hide details</span></span></summary>
            <dl><div><dt>Branch</dt><dd>${escape(row.branch || "Not shared")}</dd></div><div><dt>Graduation year</dt><dd>${escape(row.year || "Not shared")}</dd></div>
            ${row.scores ? `<div><dt>Problems solved this month</dt><dd>${fmt(row.scores.monthSolves)}</dd></div>
            <div><dt>Active days in the last week</dt><dd>${fmt(row.scores.weekDays)}</dd></div>
            ${ratings.map(([title,rating]) => `<div><dt>${title}</dt><dd>${fmt(rating)}</dd></div>`).join("")}` : ""}</dl>
            ${row.scores ? "" : "<p>Activity is shown when the student shares and syncs their scores.</p>"}
          </details></li>`;
      }).join("")}</ul>`;
  }

  function eventForm(kind) {
    return `<form class="workspace-fields" data-campus-form="${kind}"><label>${kind === "group" ? "Group name" : "Challenge name"}<input name="title" maxlength="140" required></label>
      <label>Description<input name="details" maxlength="400"></label><label>Shared practice sheet<select name="sheet">${options(topics, "", "No practice sheet")}</select></label>
      ${kind === "challenge" ? '<label>Recorded solve goal<input name="goal" type="number" min="1" max="100000" required></label><label>Days<input name="days" type="number" min="1" max="90" value="7" required></label><label class="workspace-choice"><input type="checkbox" name="team"> Shared campus goal</label>' : ""}
      <button type="submit" class="btn-primary">${kind === "group" ? "Create study group" : "Publish challenge"}</button></form>`;
  }

  function eventRow(event) {
    const entry = joined.find(row => row.event_id === event.id);
    const stats = snapshot?.events?.find(row => row.id === event.id);
    const ended = event.ends_at && Date.parse(event.ends_at) < Date.now();
    const people = stats?.attendees || [];
    const button = (action, label, id = event.id) => `<button class="btn-outline btn-sm" data-campus-action="${action}" data-id="${escape(id)}">${label}</button>`;
    return `<li class="workspace-row"><div class="workspace-row-main"><h4>${escape(event.title)}</h4>
      <small>${fmt(stats?.total)} joined${event.ends_at ? " · " + (ended ? "Ended " : "Ends ") + escape(new Date(event.ends_at).toLocaleDateString()) : ""}</small>
      ${event.details ? `<p>${escape(event.details)}</p>` : ""}
      ${event.kind === "group" && event.sheet && stats?.contributors ? `<p>${fmt(stats.sheet_progress)} sheet solves reported by ${fmt(stats.contributors)} members</p>` : ""}
      ${event.goal ? `<p>${event.team_goal ? fmt(stats?.solves) + " of " + fmt(event.goal) + " shared solves" : fmt(stats?.completed) + " reached " + fmt(event.goal) + " solves"}</p>` : ""}
      ${people.length ? `<p>${people.map(({name,result}) => escape(name) + (result?.rank > 0 ? " (rank " + fmt(result.rank) + ")" : "")).join(", ")}</p>` : ""}
      </div><div class="workspace-actions">${event.sheet ? button("sheet","Open practice sheet", event.sheet) : ""}
      ${entry ? button("visibility", entry.share_name ? "Hide my name" : "Share my name") : ""}
      ${entry && event.kind === "group" && event.sheet ? button("share-progress", entry.sheet_progress == null ? "Share sheet progress" : "Update sheet progress") : ""}
      ${entry?.sheet_progress != null ? button("hide-progress", "Stop sharing progress") : ""}
      ${entry || !ended ? button(entry ? "withdraw" : "register", entry ? "Leave" : "Join") : ""}</div></li>`;
  }

  function isSolved(slug) {
    return solved.has(slug) || Boolean(leetcodeData?.recentSubmissions?.some(row => row.titleSlug === slug));
  }

  function practiceSheet() {
    const topic = topics.find(([id]) => id === activeSheet);
    if (!topic) return "";
    const rows = problems.filter(row => row[2] === activeSheet);
    return `<section class="campus-sheet" id="campus-practice-sheet" aria-labelledby="campus-sheet-title" tabindex="-1">
      <div class="campus-sheet-header"><h3 id="campus-sheet-title">${topic[1]} practice sheet</h3>
      <button type="button" class="btn-outline btn-sm" data-campus-action="close-sheet">Close sheet</button></div>
      <p data-sheet-count>${rows.filter(([slug]) => isSolved(slug)).length} of ${rows.length} solved</p>
      <ul class="workspace-rows">${rows.map(([slug, title, , difficulty]) => {
        const imported = leetcodeData?.recentSubmissions?.some(row => row.titleSlug === slug);
        return `<li class="workspace-row"><a href="https://leetcode.com/problems/${slug}/" target="_blank" rel="noopener">${title}</a>
          <small>${difficulty}</small><label class="workspace-choice"><input type="checkbox" data-sheet-problem="${slug}" aria-label="Mark ${title} solved" ${isSolved(slug) ? "checked" : ""} ${imported ? "disabled" : ""}> ${imported ? "Imported solve" : "Solved"}</label></li>`;
      }).join("")}</ul></section>`;
  }

  function activities() {
    const groups = events.filter(event => event.kind === "group");
    const challenges = events.filter(event => event.kind === "challenge");
    const cohorts = snapshot?.cohorts || [];
    return `<h3>Study groups</h3>${eventForm("group")}<ul class="workspace-rows">${groups.map(eventRow).join("")}</ul>
      ${groups.length ? "" : "<p>Create a group to practice with classmates.</p>"}
      ${practiceSheet()}
      <h3>Campus challenges</h3><ul class="workspace-rows">${challenges.map(eventRow).join("")}</ul>
      ${challenges.length ? "" : "<p>Club organizers can publish campus challenges.</p>"}
      ${organizer ? `<h3>Coding club dashboard</h3>${eventForm("challenge")}<details class="workspace-disclosure"><summary>Challenge participation by cohort</summary><ul class="workspace-rows">
      ${cohorts.map(row => `<li class="workspace-row"><div><strong>${escape(row.title)}</strong><small>${escape([row.branch,row.year].filter(Boolean).join(" · ") || "Unspecified cohort")}</small></div><span>${fmt(row.completed)} of ${fmt(row.joined)} completed</span></li>`).join("") || "<li>No participants yet.</li>"}</ul></details>` : ""}`;
  }

  function watchlist() {
    const existing = events.filter(row => row.kind === "contest");
    const upcoming = contests.filter(row => row.startTimeSeconds * 1000 > Date.now() && !existing.some(event => event.contest_key === row.id)).slice(0, 12);
    return `<h3>Contest watchlist</h3><p>Join with your campus and choose whether to share your name and available results.</p>
      <ul class="workspace-rows">${existing.map(eventRow).join("")}${upcoming.map(row => `<li class="workspace-row"><div><strong>${escape(row.name)}</strong><small>${escape(row.platform)} · ${escape(new Date(row.startTime).toLocaleString())}</small></div>
      <button class="btn-outline btn-sm" data-campus-action="rsvp" data-id="${escape(row.id)}">Join contest</button></li>`).join("")}</ul>
      ${existing.length || upcoming.length ? "" : "<p>There are no upcoming contests in the feed.</p>"}`;
  }

  function competition() {
    const campuses = (snapshot?.competition || []).slice().sort((a,b) => b.solves / b.members - a.solves / a.members);
    return `<h3>Inter-college standings</h3><p>Campuses with at least three opted-in members qualify. Standings use recorded solves per participant over seven days.</p>
      <ol class="workspace-rows">${campuses.map((row,index) => `<li class="workspace-row"><div><strong>${index+1}. ${escape(collegeLabel(row))}</strong><small>${fmt(row.solves)} solves · ${fmt(row.members)} opted-in members · ${Math.round(row.active / row.members * 100)}% active</small></div><strong>${(row.solves / row.members).toFixed(1)} / member</strong></li>`).join("")}</ol>`
      + (campuses.length ? "" : "<p>No campuses qualify yet.</p>");
  }

  function render(focus) {
    if (!root() || !filters) return;
    const college = currentCollege;
    const tabs = { overview: "Campus overview", classmates: "Classmates", activities: "Groups and challenges", contests: "Contest watchlist", competition: "Inter-college" };
    const views = { overview, classmates, activities, contests: watchlist, competition };
    const guest = account?.provider === "guest";
    const panel = loading ? '<p aria-busy="true">Loading campus data…</p>' : loadError
      ? '<button type="button" class="btn-outline btn-sm" data-campus-action="retry">Retry loading</button>' : guest
      ? `<h3>Find your college</h3><p>Browse the directory as a guest. Sign in to join a college and see campus activity.</p>
         <form data-campus-form="guest-college">${directory.markup}<button type="submit" class="btn-primary">Save selection on this device</button></form>`
      : !account?.id ? "<p>Sign in to join a college and see campus activity.</p>"
      : !membership || settings ? membershipForm() : views[tab]();
    root().innerHTML = `<header class="workspace-heading"><div><h2>College Hub</h2><p>${college ? escape(collegeLabel(college)) : "Find your campus and practice with classmates."}</p></div>
      ${membership && !loadError ? `<div class="workspace-actions"><button class="btn-outline btn-sm" data-campus-action="settings">${settings ? "Back to campus" : "Campus settings"}</button><button class="btn-outline btn-sm" data-campus-action="sync">Sync campus scores</button></div>` : ""}
      </header>${membership && !settings && !loadError ? `<nav class="workspace-tabs" aria-label="College Hub sections">${Object.entries(tabs).map(([id,label]) => `<button class="filter-tab ${id === tab ? "active" : ""}" data-campus-tab="${id}" aria-pressed="${id === tab}">${label}</button>`).join("")}</nav>` : ""}
      <div class="workspace-panel"><p class="workspace-notice" data-campus-notice role="status" tabindex="-1">${escape(loadError || notice)}</p>${panel}</div>`;
    const picker = root().querySelector("[data-college-directory]");
    if (picker && !pending && !loading) {
      let initial = currentCollege;
      if (guest) {
        try { initial = JSON.parse(localStorage.getItem(guestSelectionKey)); } catch {}
      }
      const findLocal = account?.id ? async term => {
        const safeTerm = term.replace(/[%_*,().]/g," ").trim();
        if (safeTerm.length < 2) return [];
        const result = await supabaseClient.from("ct_colleges").select("id,name,campus").ilike("name","%" + safeTerm + "%").limit(24);
        return take(result);
      } : undefined;
      selectedCollege = directory.mount(picker, initial, findLocal);
    } else selectedCollege = null;
    if (pending || loading) for (const el of root().querySelectorAll("button, input, select")) el.disabled = true;
    if (focus) root().querySelector(focus)?.focus({ preventScroll: true });
  }

  async function mutate(task, message) {
    if (pending || !account?.id) return;
    const identity = account.id;
    pending = true;
    notice = "Saving…";
    render();
    try {
      await task(identity);
      if (account?.id !== identity) return;
      notice = message;
      await refresh();
    } catch (error) {
      if (account?.id === identity) notice = error?.uiMessage || (error?.code === "23505" ? "That entry already exists." : "The change could not be saved. Try again.");
    } finally {
      if (account?.id === identity) { pending = false; render("[data-campus-notice]"); }
    }
  }

  async function sync() {
    const { data } = await supabaseClient.auth.getSession();
    const response = await fetch("/api/campus/sync", {
      method: "POST", headers: { "Content-Type":"application/json", Authorization:"Bearer " + data.session?.access_token },
      body: JSON.stringify({ handles: getWorkspaceHandles() })
    });
    const result = await response.json();
    if (!response.ok) throw { uiMessage: result.error };
  }

  async function rsvp(id, identity) {
    const contest = contests.find(row => row.id === id);
    const college = membership.college_id;
    const result = await supabaseClient.from("ct_events").insert({
      college_id: college, kind:"contest", title: contest.name, contest_key:id,
      ends_at:new Date((contest.startTimeSeconds + (contest.durationSeconds || 0))*1000).toISOString()
    }).select().single();
    const entry = result.error?.code === "23505" ? take(await supabaseClient.from("ct_events").select("id").eq("college_id",college).eq("contest_key",id).single()) : take(result);
    take(await supabaseClient.from("ct_event_members").upsert({ event_id:entry.id, user_id:identity }, { ignoreDuplicates:true }));
  }

  function bind() {
    root().addEventListener("click", event => {
      const button = event.target.closest("button");
      if (!button) return;
      const { campusTab, campusAction, id } = button.dataset;
      if (campusTab) { tab = campusTab; render('[data-campus-tab="' + tab + '"]'); }
      if (campusAction === "settings") { settings = !settings; render('[data-campus-action="settings"]'); }
      if (campusAction === "retry") { notice = ""; refresh(); }
      if (campusAction === "sheet") {
        activeSheet = id;
        render("#campus-practice-sheet");
        document.getElementById("campus-practice-sheet")?.scrollIntoView({ block:"nearest" });
      }
      if (campusAction === "close-sheet") {
        const previous = activeSheet;
        activeSheet = "";
        render('[data-campus-action="sheet"][data-id="' + previous + '"]');
      }
      if (campusAction === "sync") mutate(sync, "Campus scores synced.");
      if (campusAction === "leave") mutate(async identity => {
        take(await supabaseClient.from("ct_members").delete().eq("user_id",identity));
        settings = false;
      }, "You left the college.");
      if (campusAction === "rsvp") mutate(identity => rsvp(id,identity), "Contest added to your campus watchlist.");
      if (campusAction === "register") mutate(async () => take(await supabaseClient.from("ct_event_members").insert({ event_id:Number(id) })), "Joined.");
      if (campusAction === "withdraw") mutate(async identity => take(await supabaseClient.from("ct_event_members").delete().eq("event_id",id).eq("user_id",identity)), "You left this activity.");
      if (campusAction === "share-progress" || campusAction === "hide-progress") mutate(async identity => {
        const entry = events.find(row => String(row.id) === id);
        const progress = campusAction === "hide-progress" ? null
          : problems.filter(([slug, , topic]) => topic === entry.sheet && isSolved(slug)).length;
        take(await supabaseClient.from("ct_event_members").update({ sheet_progress:progress }).eq("event_id",id).eq("user_id",identity));
      }, "Sheet progress sharing updated.");
      if (campusAction === "visibility") mutate(async identity => {
        const entry = joined.find(row => String(row.event_id) === id);
        take(await supabaseClient.from("ct_event_members").update({ share_name:!entry.share_name }).eq("event_id",id).eq("user_id",identity));
      }, "Sharing preference saved.");
    });
    root().addEventListener("change", event => {
      const slug = event.target.dataset.sheetProblem;
      if (slug && account?.id) {
        if (event.target.checked) solved.add(slug);
        else solved.delete(slug);
        try { localStorage.setItem("codetrack_campus_practice:" + account.id, JSON.stringify([...solved])); } catch {}
        const rows = problems.filter(row => row[2] === activeSheet);
        root().querySelector("[data-sheet-count]").textContent = rows.filter(([slug]) => isSolved(slug)).length + " of " + rows.length + " solved";
      }
      const name = event.target.dataset.campusFilter;
      if (name) { filters[name] = event.target.value; render('[data-campus-filter="' + name + '"]'); }
    });
    root().addEventListener("input", event => {
      if (event.target.name !== "classmate-search") return;
      const words = event.target.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
      let any = false;
      for (const row of root().querySelectorAll("[data-classmate-search]")) {
        row.hidden = !words.every(word => row.dataset.classmateSearch.includes(word));
        if (!row.hidden) any = true;
      }
      root().querySelector("[data-classmate-empty]").hidden = any;
    });
    root().addEventListener("submit", event => {
      event.preventDefault();
      const form = event.target;
      const data = new FormData(form);
      const kind = form.dataset.campusForm;
      const str = name => data.get(name)?.trim() || "";
      if (kind === "guest-college") {
        const college = selectedCollege?.();
        const message = root().querySelector("[data-campus-notice]");
        if (!college) { message.textContent = "Choose an institution from the results."; return; }
        try {
          localStorage.setItem(guestSelectionKey, JSON.stringify(college));
          message.textContent = "College selection saved on this device.";
        } catch { message.textContent = "This browser could not save your selection."; }
      }
      if (kind === "join") {
        const college = selectedCollege?.();
        if (!college) { root().querySelector("[data-campus-notice]").textContent = "Choose an institution from the results or submit a request below."; return; }
        mutate(async identity => {
          let collegeId = college.id;
          if (!collegeId && college.code) {
            const { data: found, error } = await supabaseClient.from("ct_colleges").select("id").eq("aishe_code",college.code).maybeSingle();
            if (error?.code === "42703" || (!error && !found)) {
              throw { uiMessage: "This college is in the directory. Campus joining requires the directory migration on this server." };
            }
            if (error) throw error;
            collegeId = found.id;
          }
          take(await supabaseClient.from("ct_members").upsert({ user_id:identity, college_id:collegeId, display_name:str("display"), branch:str("branch"),
            graduation_year:Number(data.get("year")) || null, show_directory:data.has("directory"), show_scores:data.has("scores") }));
          settings = false;
        }, "Campus preferences saved.");
      }
      if (kind === "request") mutate(async () => take(await supabaseClient.from("ct_college_requests").insert({ name:str("name"),campus:str("campus") })), "College request submitted.");
      if (kind === "group" || kind === "challenge") mutate(async () => {
        const challenge = kind === "challenge";
        take(await supabaseClient.from("ct_events").insert({ college_id:membership.college_id, kind, title:str("title"), details:str("details"), sheet:str("sheet"),
          goal:challenge ? Number(data.get("goal")) : null, team_goal:challenge && data.has("team"), ends_at:challenge ? new Date(Date.now()+Number(data.get("days"))*86400000).toISOString() : null }));
      }, kind === "group" ? "Study group created." : "Challenge published.");
    });
  }

  document.addEventListener("DOMContentLoaded", bind);
  window.CodeTrackCampus = { load, updateContests(value) { contests = value; if (tab === "contests" && !root().contains(document.activeElement)) render(); } };
})();
