// ==========================================================================
// CodeTrack — Unified Client Application & Supabase Auth Engine
// ==========================================================================

const $ = (id) => document.getElementById(id);

// Application State
let isDarkMode = localStorage.getItem('codetrack_dark_mode') === 'true';
let currentUser = null;
let handleOwner;
let handleEditVersion = 0;
let handleCloudWrites = Promise.resolve();
let profileLoadVersion = 0;
let supabaseClient = null;
let leetcodeData = null;
let codeforcesData = null;
let codechefData = null;
let githubData = null;

let combinedContests = [];
let upcomingContests = [];
let currentContestFilter = "all";

const profileSources = [
  {
    platform: "leetcode", name: "LeetCode", prefix: "lc", render: renderLeetcode,
    reset: { Solved: "—", Easy: "—", Medium: "—", Hard: "—", Rating: "—", GlobalRank: "—", Contests: "—" },
    home: "https://leetcode.com",
    setData: data => { leetcodeData = data; }
  },
  {
    platform: "codeforces", name: "Codeforces", prefix: "cf", render: renderCodeforces,
    reset: { Rating: "—", RankTitle: "current rating", Max: "—", Best: "—", Rank: "—", Contests: "—", Solved: "—" },
    home: "https://codeforces.com",
    setData: data => { codeforcesData = data; }
  },
  {
    platform: "codechef", name: "CodeChef", prefix: "cc", render: renderCodechef,
    reset: { Rating: "—", Stars: "No rating loaded", Division: "Division —", GlobalRank: "Global: —", CountryRank: "Country: —", Max: "—", Best: "—", Contests: "—", Solved: "—" },
    home: "https://www.codechef.com",
    setData: data => { codechefData = data; }
  },
  {
    platform: "github", name: "GitHub", prefix: "gh", render: renderGithub,
    reset: { Stars: "—", Repos: "—", Followers: "—", Forks: "—", Languages: "No repositories loaded" },
    home: "https://github.com",
    setData: data => { githubData = data; }
  }
];

// Command Center State
let isCommandCenterManuallyExpanded = false;

function hasGivenDetails() {
  const lc = $("leetcodeUser")?.value?.trim();
  const cf = $("codeforcesUser")?.value?.trim();
  const cc = $("codechefUser")?.value?.trim();
  const gh = $("githubUser")?.value?.trim();
  return Boolean(lc || cf || cc || gh);
}

function renderCompressedPlatformPills() {
  const container = $("cccPlatformPills");
  if (!container) return;

  const platforms = [
    { name: "LeetCode", val: $("leetcodeUser")?.value?.trim(), icon: "assets/icons/leetcode.png" },
    { name: "Codeforces", val: $("codeforcesUser")?.value?.trim(), icon: "assets/icons/codeforces.png" },
    { name: "CodeChef", val: $("codechefUser")?.value?.trim(), icon: "assets/icons/codechef.png" },
    { name: "GitHub", val: $("githubUser")?.value?.trim(), icon: "assets/icons/github.png" },
  ];

  const linked = platforms.filter((p) => Boolean(p.val));
  if (linked.length === 0) {
    container.innerHTML = `<span class="ccc-pill-empty">No platforms connected yet</span>`;
    return;
  }

  container.innerHTML = linked
    .map(
      (p) => `
    <span class="ccc-pill" title="${p.name}: ${escapeHtml(p.val)}">
      <img src="${p.icon}" alt="${p.name}" class="ccc-pill-icon">
      <span>${escapeHtml(p.val)}</span>
    </span>
  `
    )
    .join("");
}

function updateCommandCenterState(forceExpand = null) {
  if (forceExpand !== null) isCommandCenterManuallyExpanded = forceExpand;

  const expanded = isCommandCenterManuallyExpanded || !hasGivenDetails();
  $("dash-connect").style.display = expanded ? "block" : "none";
  $("commandCenterCompressed").style.display = expanded ? "none" : "flex";
  $("collapseCommandCenterBtn").hidden = !hasGivenDetails();
  if (!expanded) renderCompressedPlatformPills();
}

function uiIcon(name) {
  return `<svg class="icon" aria-hidden="true"><use href="#icon-${name}"/></svg>`;
}

function applyTheme() {
  document.documentElement.dataset.theme = isDarkMode ? "dark" : "light";
  for (const id of ["navThemeToggleLanding", "navThemeToggleDash"]) {
    const button = $(id);
    button.innerHTML = uiIcon(isDarkMode ? "sun" : "moon");
    button.setAttribute("aria-label", isDarkMode ? "Switch to light mode" : "Switch to dark mode");
  }
}

function setupProductPreview() {
  const heatmap = $("previewHeatmap");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  for (let week = 0; week < 20; week++) {
    for (let day = 0; day < 7; day++) {
      const rhythm = Math.floor((Math.sin((week + 1) * 23.84 + day * 71.28) + 1) * 2.5);
      const level = day === 0 || day === 6 ? Math.max(0, rhythm - 2) : rhythm;
      const cell = document.createElement("i");
      cell.dataset.level = level;
      cell.style.setProperty("--activity-delay", (week * 31 + day * 12) + "ms");
      heatmap.appendChild(cell);
    }
  }

  function replayActivity() {
    heatmap.classList.remove("preview-animating");
    if (reducedMotion.matches) return;
    requestAnimationFrame(() => requestAnimationFrame(() => heatmap.classList.add("preview-animating")));
  }

  $("replayPreview").addEventListener("click", replayActivity);
  if ("IntersectionObserver" in window) {
    const reveal = new IntersectionObserver(([entry], observer) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      if (!heatmap.closest("[hidden]")) replayActivity();
    }, { threshold: 0.5 });
    reveal.observe(heatmap);
  } else {
    replayActivity();
  }

  const switches = document.querySelectorAll("[data-preview]");
  const panels = document.querySelectorAll("[data-preview-panel]");
  switches.forEach(button => {
    button.addEventListener("click", () => {
      switches.forEach(item => item.setAttribute("aria-pressed", String(item === button)));
      panels.forEach(panel => { panel.hidden = panel.dataset.previewPanel !== button.dataset.preview; });
      if (button.dataset.preview === "activity") replayActivity();
    });
  });
}

function toggleDarkMode() {
  isDarkMode = !isDarkMode;
  localStorage.setItem('codetrack_dark_mode', isDarkMode);
  applyTheme();
}

const formatDate = (d) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;

// Initialize on DOM Ready
document.addEventListener("DOMContentLoaded", () => {
  applyTheme();
  setupProductPreview();
  initSupabase();
  setupEventListeners();
  updatePlatformLinkBadges();
  updateCommandCenterState();
  renderHeatmap({});
  fetchUpcomingContests();

  // Route Handling: Check if opening directly to dashboard or landing
  handleInitialRoute();
  window.addEventListener("hashchange", handleInitialRoute);
});

// ==========================================================================
// View Routing: Landing Page vs. Fresh Dashboard Page
// ==========================================================================

// ==========================================================================
// View Routing & UI Feedback Helpers
// ==========================================================================

const DEFAULT_SB_URL = "https://znynzlweuwtehigifoqy.supabase.co";
const DEFAULT_SB_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpueW56bHdldXd0ZWhpZ2lmb3F5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA1OTkwOTEsImV4cCI6MjEwNjE3NTA5MX0.jkFOCo0Hp1t_SCJyfkGIARFfFGkZbUf4x3cPWzwaLuI";

function showAuthNotice(message, type = "info") {
  const el = $("authNotice");
  if (!el) return;
  el.className = `auth-notice-box ${type}`;
  el.textContent = message;
  el.style.display = "block";
}

function hideAuthNotice() {
  const el = $("authNotice");
  if (el) {
    el.style.display = "none";
    el.innerHTML = "";
  }
}

function cleanAuthUrl() {
  const cleanUrl = window.location.origin + window.location.pathname + "#/dashboard";
  window.history.replaceState({}, document.title, cleanUrl);
}

function handleInitialRoute() {
  const hash = window.location.hash;
  const savedGuest = localStorage.getItem("codetrack_guest_user");

  // If returning from Supabase OAuth redirect, preserve view until session resolves
  if (hash.includes("access_token") || window.location.search.includes("code=")) {
    return;
  }

  if (hash && !hash.startsWith("#/") && $("landingView").style.display !== "none") return;
  if (hash === "#/dashboard" || (savedGuest && !hash)) {
    switchView("dashboard");
  } else {
    switchView("landing");
  }
}

function switchView(viewName) {
  const landing = $("landingView");
  const dashboard = $("dashboardView");

  if (viewName === "dashboard") {
    if (landing) landing.style.display = "none";
    if (dashboard) dashboard.style.display = "block";
    window.location.hash = "#/dashboard";
    window.scrollTo(0, 0);

    setHandleOwner(currentUser);
    updateDashboardUserUI();
    window.CodeTrackCampus.load(currentUser);

    // Check command center compression state
    updateCommandCenterState();

    // If handles exist, trigger live load
    const hasHandles = hasGivenDetails();
    if (hasHandles && !leetcodeData && !codeforcesData && !codechefData && !githubData) {
      loadProfiles();
    }
  } else {
    if (landing) landing.style.display = "block";
    if (dashboard) dashboard.style.display = "none";
    if (window.location.hash === "#/dashboard") {
      window.location.hash = "#/";
    }
    window.scrollTo(0, 0);
    updateLandingUserUI();
  }
}

// ==========================================================================
// Supabase Authentication & Session Management
// ==========================================================================

function initSupabase() {
  const customUrl = localStorage.getItem("codetrack_sb_url") || DEFAULT_SB_URL;
  const customKey = localStorage.getItem("codetrack_sb_key") || DEFAULT_SB_KEY;

  if (window.supabase) {
    try {
      supabaseClient = window.supabase.createClient(customUrl, customKey);
      checkSupabaseSession();
    } catch (e) {
      console.warn("Supabase init failed:", e.message);
      checkGuestSession();
    }
  } else {
    checkGuestSession();
  }
}

async function checkSupabaseSession() {
  if (!supabaseClient) {
    checkGuestSession();
    return;
  }

  const urlParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));

  // 1. Detect any OAuth error reported in query or hash (e.g. access_denied, invalid_request)
  const errorMsg = urlParams.get("error_description") || urlParams.get("error") ||
                   hashParams.get("error_description") || hashParams.get("error");
  if (errorMsg) {
    console.warn("OAuth redirect error:", errorMsg);
    // Clean up URL so page refresh doesn't loop error
    window.history.replaceState({}, document.title, window.location.origin + window.location.pathname + "#/");

    showAuthNotice(
      `Google sign-in: ${errorMsg}. Please ensure your Google account is authorized or Google OAuth is enabled in Supabase.`,
      "error"
    );
    checkGuestSession();
    return;
  }

  // 2. Detect OAuth code (PKCE) or access_token in URL
  const code = urlParams.get("code");
  const hasToken = hashParams.has("access_token");

  if (code || hasToken) {
    showAuthNotice("Completing Google sign-in…", "info");

    if (code) {
      try {
        const { data, error } = await supabaseClient.auth.exchangeCodeForSession(code);
        if (!error && data?.session?.user) {
          cleanAuthUrl();
          hideAuthNotice();
          handleUserLoggedIn({
            id: data.session.user.id,
            name: data.session.user.user_metadata?.full_name || data.session.user.email?.split("@")[0] || "User",
            email: data.session.user.email,
            avatar: data.session.user.user_metadata?.avatar_url || "https://api.dicebear.com/7.x/bottts/svg?seed=coder",
            provider: "google"
          });
          return;
        }
      } catch (err) {
        console.warn("Manual exchangeCodeForSession notice:", err.message);
      }
    }
  }

  // 3. Check for existing Supabase session
  try {
    const { data: { session } } = await supabaseClient.auth.getSession();
    if (session?.user) {
      currentUser = {
        id: session.user.id,
        name: session.user.user_metadata?.full_name || session.user.email?.split("@")[0] || "User",
        email: session.user.email,
        avatar: session.user.user_metadata?.avatar_url || "https://api.dicebear.com/7.x/bottts/svg?seed=coder",
        provider: "google"
      };
      hideAuthNotice();
      if (window.location.hash === "#/dashboard" || code || hasToken) {
        cleanAuthUrl();
        switchView("dashboard");
      } else {
        updateLandingUserUI();
      }
      return;
    }
  } catch (err) {
    console.warn("Supabase session check error:", err.message);
  }

  // 4. Listen for auth changes
  supabaseClient.auth.onAuthStateChange((event, session) => {
    if (session?.user) {
      currentUser = {
        id: session.user.id,
        name: session.user.user_metadata?.full_name || session.user.email?.split("@")[0] || "User",
        email: session.user.email,
        avatar: session.user.user_metadata?.avatar_url || "https://api.dicebear.com/7.x/bottts/svg?seed=coder",
        provider: "google"
      };
      cleanAuthUrl();
      hideAuthNotice();
      if (window.location.hash === "#/dashboard" || event === "SIGNED_IN") {
        switchView("dashboard");
      } else {
        updateLandingUserUI();
      }
    } else if (event === "SIGNED_OUT") {
      handleUserLoggedOut();
    }
  });

  // 5. Safety timeout if OAuth callback was requested but not resolved in 4 seconds
  if (code || hasToken) {
    setTimeout(async () => {
      if (!currentUser) {
        const { data: { session } } = await supabaseClient.auth.getSession().catch(() => ({ data: {} }));
        if (session?.user) {
          cleanAuthUrl();
          hideAuthNotice();
          handleUserLoggedIn({
            id: session.user.id,
            name: session.user.user_metadata?.full_name || session.user.email?.split("@")[0] || "User",
            email: session.user.email,
            avatar: session.user.user_metadata?.avatar_url || "https://api.dicebear.com/7.x/bottts/svg?seed=coder",
            provider: "google"
          });
        } else {
          showAuthNotice("Google session verification took longer than expected. Please try clicking 'Continue with Google' again.", "error");
        }
      }
    }, 4000);
  } else {
    checkGuestSession();
  }
}

function checkGuestSession() {
  const savedGuest = localStorage.getItem("codetrack_guest_user");
  if (savedGuest) {
    try {
      currentUser = JSON.parse(savedGuest);
    } catch {
      currentUser = null;
    }
  }
  updateLandingUserUI();
}

async function handleGoogleLogin() {
  hideAuthNotice();

  if (window.location.protocol === "file:") {
    showAuthNotice("Open CodeTrack through its web server to sign in with Google.", "error");
    return;
  }

  if (!supabaseClient) {
    try {
      supabaseClient = window.supabase.createClient(DEFAULT_SB_URL, DEFAULT_SB_KEY);
    } catch (e) {
      showAuthNotice("Could not connect to Supabase: " + e.message, "error");
      return;
    }
  }

  const btn = $("landingGoogleSignInBtn");
  const gText = $("googleBtnText");
  const origText = gText ? gText.textContent : "Continue with Google";
  if (btn) btn.disabled = true;
  if (gText) gText.textContent = "Connecting to Google...";

  try {
    const redirectUrl = window.location.origin + window.location.pathname;
    const { data, error } = await supabaseClient.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: redirectUrl,
        queryParams: {
          access_type: "offline",
          prompt: "consent"
        }
      }
    });

    if (error) throw error;
    if (data?.url) {
      window.location.href = data.url;
    }
  } catch (err) {
    console.error("Google sign in error:", err);
    if (btn) btn.disabled = false;
    if (gText) gText.textContent = origText;

    showAuthNotice(`Google sign-in: ${err.message}`, "error");
  }
}

function handleGuestLogin() {
  const guest = {
    name: "Alex Coder",
    email: "alex.coder@example.com",
    avatar: "https://api.dicebear.com/7.x/bottts/svg?seed=alexcoder",
    provider: "guest"
  };
  currentUser = guest;
  localStorage.setItem("codetrack_guest_user", JSON.stringify(guest));

  // If no handles filled yet, preload demo handles
  setHandleOwner(guest);
  if (!hasGivenDetails()) {
    applyPreset("tourist");
  }

  // Switch cleanly to the fresh dashboard webpage view
  switchView("dashboard");
}

function handleUserLoggedIn(user) {
  currentUser = user;
  switchView("dashboard");
}

function handleUserLoggedOut() {
  currentUser = null;
  window.CodeTrackCampus.load(null);
  setHandleOwner(null);
  localStorage.removeItem("codetrack_guest_user");
  switchView("landing");
}

function updateDashboardUserUI() {
  if (currentUser) {
    if ($("dashUserAvatar")) $("dashUserAvatar").src = currentUser.avatar || "https://api.dicebear.com/7.x/bottts/svg?seed=coder";
    if ($("dashUserName")) $("dashUserName").textContent = currentUser.name || "Coder";
  } else {
    $("dashUserAvatar").src = "assets/codetrack.svg";
    $("dashUserName").textContent = "Guest";
  }
}

function updateLandingUserUI() {
  const signedInState = $("landingSignedInState");
  const signedOutState = $("landingSignedOutState");
  const navLoginBtn = $("navLoginTriggerBtn");
  const navDashBtn = $("navGoToDashboardBtn");

  if (currentUser) {
    if (signedInState) signedInState.style.display = "block";
    if (signedOutState) signedOutState.style.display = "none";
    if (navLoginBtn) navLoginBtn.style.display = "none";
    if (navDashBtn) navDashBtn.style.display = "inline-flex";

    if ($("landingUserAvatar")) {
      $("landingUserAvatar").src = currentUser.avatar || "https://api.dicebear.com/7.x/bottts/svg?seed=coder";
    }
    if ($("landingUserName")) {
      $("landingUserName").textContent = currentUser.name ? `Welcome back, ${currentUser.name}` : "Welcome back";
    }
    if ($("landingUserEmail")) {
      $("landingUserEmail").textContent = currentUser.provider === "guest" ? "Guest session" : currentUser.email || "Google account connected";
    }
  } else {
    if (signedInState) signedInState.style.display = "none";
    if (signedOutState) signedOutState.style.display = "block";
    if (navLoginBtn) navLoginBtn.style.display = "inline-flex";
    if (navDashBtn) navDashBtn.style.display = "none";
  }
}

function signOut() {
  if (supabaseClient) {
    supabaseClient.auth.signOut().catch(() => {});
  }
  handleUserLoggedOut();
}

// ==========================================================================
// Event Listeners Setup
// ==========================================================================

function cleanHandle(input) {
  if (!input) return "";
  let str = input.trim();
  str = str.replace(/\/+$/, "");
  if (str.includes("leetcode.com")) {
    const m = str.match(/leetcode\.com\/(?:u\/|profile\/)?([^\/\?#]+)/i);
    if (m) return m[1];
  }
  if (str.includes("codeforces.com")) {
    const m = str.match(/codeforces\.com\/profile\/([^\/\?#]+)/i);
    if (m) return m[1];
  }
  if (str.includes("codechef.com")) {
    const m = str.match(/codechef\.com\/users\/([^\/\?#]+)/i);
    if (m) return m[1];
  }
  if (str.includes("github.com")) {
    const m = str.match(/github\.com\/([^\/\?#]+)/i);
    if (m) return m[1];
  }
  return str.replace(/^@/, "");
}

function updatePlatformLinkBadges() {
  const setStatus = (id, val) => {
    const el = $(id);
    if (!el) return;
    if (val && val.trim()) {
      el.textContent = "Added";
      el.className = "platform-link-status linked";
    } else {
      el.textContent = "Optional";
      el.className = "platform-link-status";
    }
  };
  setStatus("lcLinkStatus", $("leetcodeUser")?.value);
  setStatus("cfLinkStatus", $("codeforcesUser")?.value);
  setStatus("ccLinkStatus", $("codechefUser")?.value);
  setStatus("ghLinkStatus", $("githubUser")?.value);
}

function setupEventListeners() {
  $("navThemeToggleLanding").addEventListener("click", toggleDarkMode);
  $("navThemeToggleDash").addEventListener("click", toggleDarkMode);

  const dashboardLinks = document.querySelectorAll(".dashboard-nav a");
  function jump(hash) {
    const section = document.getElementById(hash.slice(1));
    if (!section) return;
    dashboardLinks.forEach(item => {
      if (item.hash === hash) item.setAttribute("aria-current", "location");
      else item.removeAttribute("aria-current");
    });
    section.tabIndex = -1;
    section.focus({ preventScroll: true });
    section.scrollIntoView();
  }
  $("dashboardView").addEventListener("click", event => {
    const link = event.target.closest(".dashboard-nav a, [data-dash-jump]");
    if (!link) return;
    event.preventDefault();
    jump(link.hash);
  });
  $("landingView").addEventListener("click", event => {
    const link = event.target.closest("[data-open-dashboard]");
    if (!link) return;
    event.preventDefault();
    if (currentUser) switchView("dashboard");
    else handleGuestLogin();
  });

  $("navLoginTriggerBtn").addEventListener("click", () => $("landingGoogleSignInBtn").focus());

  $("landingGoogleSignInBtn")?.addEventListener("click", handleGoogleLogin);
  $("landingGuestBtn").addEventListener("click", handleGuestLogin);
  $("activitySource").addEventListener("change", renderCombinedDashboard);
  $("landingSignOutBtn")?.addEventListener("click", signOut);

  // Top Left Logo navigation & Back to Landing/Main buttons
  $("dashBrandLogo")?.addEventListener("click", (e) => {
    e.preventDefault();
    switchView("landing");
  });
  $("landingBrandLogo")?.addEventListener("click", (e) => {
    e.preventDefault();
    switchView("landing");
  });
  $("navGoToDashboardBtn")?.addEventListener("click", (e) => {
    e.preventDefault();
    switchView("dashboard");
  });
  $("heroGoToDashboardBtn")?.addEventListener("click", (e) => {
    e.preventDefault();
    switchView("dashboard");
  });

  // Dashboard Nav Buttons
  $("dashSignOutBtn")?.addEventListener("click", signOut);

  // Command Center Expand / Collapse Controls
  $("expandCommandCenterBtn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    updateCommandCenterState(true);
    $("dash-connect")?.scrollIntoView({ behavior: "smooth", block: "start" });
    $("leetcodeUser")?.focus();
  });

  $("quickSyncBtn")?.addEventListener("click", (e) => {
    e.stopPropagation();
    loadProfiles();
  });

  $("collapseCommandCenterBtn").addEventListener("click", () => {
    updateCommandCenterState(false);
    $("expandCommandCenterBtn").focus();
  });

  // Share Modal
  $("openShareModalBtn")?.addEventListener("click", openShareModal);
  $("closeShareModalBtn")?.addEventListener("click", closeShareModal);
  $("closeShareModalBtn2")?.addEventListener("click", closeShareModal);
  $("copyShareTextBtn").addEventListener("click", copyShareSummary);
  $("shareModal").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) closeShareModal();
  });

  // Profile Loading & Presets
  $("profileForm").addEventListener("submit", event => {
    event.preventDefault();
    loadProfiles();
  });
  $("refreshPlatformsBtn")?.addEventListener("click", () => loadProfiles());
  $("presetClear")?.addEventListener("click", () => clearAll());

  // Contest Filtering Tabs
  document.querySelectorAll(".filter-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".filter-tab").forEach((item) => {
        item.classList.toggle("active", item === tab);
        item.setAttribute("aria-pressed", String(item === tab));
      });
      currentContestFilter = tab.dataset.filter;
      renderContests();
    });
  });

  // Auto-save handles on typing / pasting URL
  ["leetcodeUser", "codeforcesUser", "codechefUser", "githubUser"].forEach((id) => {
    const input = $(id);
    if (!input) return;

    const updateHandle = () => {
      const cleaned = cleanHandle(input.value);
      if (cleaned !== input.value) input.value = cleaned;
      saveHandles();
      updatePlatformLinkBadges();
      renderCompressedPlatformPills();
      $("collapseCommandCenterBtn").hidden = !hasGivenDetails();
    };

    input.addEventListener("input", updateHandle);
    input.addEventListener("change", updateHandle);
  });
}

function openShareModal() {
  updateShareCard();
  $("shareCopyStatus").textContent = "";
  $("shareModal").showModal();
}

function closeShareModal() {
  $("shareModal").close();
}

function handleStorageKey() {
  return "codetrack_saved_handles:" + handleOwner;
}

function saveHandles() {
  if (!handleOwner) return;
  handleEditVersion++;
  const identity = handleOwner;
  const handles = getWorkspaceHandles();
  localStorage.setItem(handleStorageKey(), JSON.stringify(handles));
  if (identity !== "guest") syncHandleWrite(identity, handles);
}

function syncHandleWrite(identity, handles) {
  const pendingKey = "codetrack_handle_sync:" + identity;
  const payload = JSON.stringify(handles);
  localStorage.setItem(pendingKey, payload);
  handleCloudWrites = handleCloudWrites.then(async () => {
    if (handleOwner !== identity || localStorage.getItem(pendingKey) !== payload) return;
    const { error } = await supabaseClient.from("ct_linked_handles").upsert({user_id:identity, handles});
    if (!error && localStorage.getItem(pendingKey) === payload) localStorage.removeItem(pendingKey);
  }).catch(() => {});
}

async function loadAccountHandles(identity, local, version) {
  try {
    const pending = localStorage.getItem("codetrack_handle_sync:" + identity);
    if (pending) { syncHandleWrite(identity, JSON.parse(pending)); return; }
    const { data, error } = await supabaseClient.from("ct_linked_handles").select("handles").eq("user_id",identity).maybeSingle();
    if (handleOwner !== identity || handleEditVersion !== version || error) return;
    if (!data) {
      if (Object.keys(local).length) syncHandleWrite(identity, local);
      return;
    }
    if (JSON.stringify(getWorkspaceHandles()) === JSON.stringify(data.handles)) return;
    profileLoadVersion++;
    setLoadingState(false);
    for (const source of profileSources) {
      $(source.platform + "User").value = data.handles[source.platform] || "";
      resetProfileCard(source);
    }
    localStorage.setItem(handleStorageKey(), JSON.stringify(data.handles));
    updatePlatformLinkBadges();
    updateCommandCenterState();
    if (hasGivenDetails()) loadProfiles();
    else {
      renderCombinedDashboard();
      combinedContests = [];
      renderContests();
      hideStatus();
    }
  } catch {
    // The local copy still supports platform sync.
  }
}

function setHandleOwner(user) {
  const identity = user?.id || (user?.provider === "guest" ? "guest" : null);
  if (identity === handleOwner) return;
  handleOwner = identity;
  handleEditVersion++;
  profileLoadVersion++;
  setLoadingState(false);
  let handles = {};
  if (identity) {
    try {
      const existing = localStorage.getItem(handleStorageKey());
      const legacy = identity !== "guest" && !existing ? localStorage.getItem("codetrack_saved_handles") : null;
      handles = JSON.parse(existing || legacy || "{}");
      if (legacy) {
        localStorage.setItem(handleStorageKey(), legacy);
        localStorage.removeItem("codetrack_saved_handles");
      }
    } catch {}
  }
  for (const source of profileSources) {
    $(source.platform + "User").value = handles[source.platform] || "";
    resetProfileCard(source);
  }
  combinedContests = [];
  $("activitySource").value = "all";
  hideStatus();
  renderCombinedDashboard();
  renderContests();
  updatePlatformLinkBadges();
  if (user?.id) loadAccountHandles(identity, handles, handleEditVersion);
}

function applyPreset(name) {
  if (name === "tourist") {
    $("leetcodeUser").value = "neal_wu";
    $("codeforcesUser").value = "tourist";
    $("codechefUser").value = "gennady.korotkevich";
    $("githubUser").value = "torvalds";
  } else if (name === "nealwu") {
    $("leetcodeUser").value = "neal_wu";
    $("codeforcesUser").value = "neal";
    $("codechefUser").value = "tourist";
    $("githubUser").value = "nealwu";
  } else if (name === "striver") {
    $("leetcodeUser").value = "takeUforward";
    $("codeforcesUser").value = "striver_79";
    $("codechefUser").value = "takeUforward";
    $("githubUser").value = "striver79";
  } else if (name === "colin") {
    $("leetcodeUser").value = "ColinGalen";
    $("codeforcesUser").value = "ColinGalen";
    $("codechefUser").value = "colingalen";
    $("githubUser").value = "colingalen";
  } else if (name === "benq") {
    $("leetcodeUser").value = "benq";
    $("codeforcesUser").value = "benq";
    $("codechefUser").value = "benq";
    $("githubUser").value = "bqi343";
  }
  saveHandles();
  updatePlatformLinkBadges();
  loadProfiles();
}

function clearAll() {
  if ($("leetcodeUser")) $("leetcodeUser").value = "";
  if ($("codeforcesUser")) $("codeforcesUser").value = "";
  if ($("codechefUser")) $("codechefUser").value = "";
  if ($("githubUser")) $("githubUser").value = "";
  saveHandles();
  updatePlatformLinkBadges();
  updateCommandCenterState(true);

  profileSources.forEach(source => resetProfileCard(source));
  combinedContests = [];

  // Reset Overview Metrics
  $("totalSolved").textContent = "—";
  $("contests").textContent = "—";
  $("streak").textContent = "—";
  $("consistencyScore").textContent = "—";
  $("activeDaysSub").textContent = "Consistent practice days";
  $("consistencyGrade").textContent = "Based on coding activity";
  $("activityTotal").textContent = "0";

  hideStatus();
  renderCombinedDashboard();
  renderContests();
}

// ==========================================================================
// Parallel Live Synchronization
// ==========================================================================

function resetProfileCard(source, message = "Not connected") {
  $("card" + source.platform[0].toUpperCase() + source.platform.slice(1)).dataset.loaded = "false";
  const note = $(source.prefix + "Coverage");
  if (note) note.textContent = "Connect a profile to see its stats.";
  source.setData(null);
  $(source.prefix + "User").textContent = message;
  $(source.prefix + "Link").href = source.home;
  for (const [field, value] of Object.entries(source.reset)) {
    $(source.prefix + field).textContent = value;
  }
}

async function fetchProfile(source, handle, version) {
  try {
    const response = await fetch(`/api/${source.platform}/${encodeURIComponent(handle)}`);
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      const message = response.status === 404 ? "User not found" : "Profile unavailable";
      resetProfileCard(source, message);
      return `${source.name}: ${error.error || message}`;
    }

    const data = await response.json();
    if (version !== profileLoadVersion) return null;
    source.render(data);
    $("card" + source.platform[0].toUpperCase() + source.platform.slice(1)).dataset.loaded = "true";
    source.setData(data);
    return null;
  } catch {
    if (version !== profileLoadVersion) return null;
    resetProfileCard(source, "Profile unavailable");
    return `${source.name}: Profile unavailable. Try again.`;
  }
}

function getWorkspaceHandles() {
  return Object.fromEntries(profileSources.map(source => [source.platform, cleanHandle($(source.platform + "User").value)])
    .filter(([, handle]) => handle));
}

async function loadProfiles() {
  if ($("loadBtn").disabled) return;

  const selected = [];
  for (const source of profileSources) {
    const handle = $(source.platform + "User").value.trim();
    if (handle) selected.push({ source, handle });
    else resetProfileCard(source);
  }

  if (!selected.length) {
    renderCombinedDashboard();
    buildCombinedContests();
    renderContests();
    showStatus("Enter at least one platform handle or profile URL.", "error");
    return;
  }

  const version = ++profileLoadVersion;
  setLoadingState(true);
  showStatus("Fetching data for your connected profiles…", "info");

  try {
    const errors = (await Promise.all(
      selected.map(({ source, handle }) => fetchProfile(source, handle, version))
    )).filter(Boolean);
    if (version !== profileLoadVersion) return;

    renderCombinedDashboard();
    buildCombinedContests();
    renderContests();
    updatePlatformLinkBadges();
    if (!errors.length && hasGivenDetails()) {
      const syncHadFocus = document.activeElement === $("loadBtn");
      updateCommandCenterState(false);
      if (syncHadFocus) $("expandCommandCenterBtn").focus();
    }

    if (errors.length && errors.length === selected.length) {
      showStatus(errors.join(" | "), "error");
    } else if (errors.length) {
      showStatus(`Partially loaded: ${errors.join(" | ")}`, "info");
    } else {
      showStatus("Connected profiles are up to date.", "success");
    }
  } catch (err) {
    if (version === profileLoadVersion) showStatus(err.message || "Failed to load platform data", "error");
  } finally {
    if (version === profileLoadVersion) setLoadingState(false);
  }
}

function setLoadingState(isLoading) {
  for (const id of ["loadBtn", "quickSyncBtn", "refreshPlatformsBtn", "presetClear",
    "leetcodeUser", "codeforcesUser", "codechefUser", "githubUser"]) {
    $(id).disabled = isLoading;
  }
  $("btnText").textContent = isLoading ? "Syncing profiles…" : "Sync profiles";
  $("dash-connect").setAttribute("aria-busy", String(isLoading));
}

function showStatus(message, type = "info") {
  const banner = $("statusBanner");
  const text = $("statusText");
  if (!banner || !text) return;
  banner.style.display = "flex";
  banner.className = `status-banner ${type}`;
  text.textContent = message;
}

function hideStatus() {
  const banner = $("statusBanner");
  if (banner) banner.style.display = "none";
}

// ==========================================================================
// Platform Renderers
// ==========================================================================

function renderLeetcode(data) {
  $("lcUser").textContent = `@${data.username}`;
  $("lcCoverage").textContent = "Activity and solve totals are based on your public profile.";
  $("lcSolved").textContent = data.totalSolved.toLocaleString();
  $("lcEasy").textContent = data.easy.toLocaleString();
  $("lcMedium").textContent = data.medium.toLocaleString();
  $("lcHard").textContent = data.hard.toLocaleString();

  $("lcRating").textContent = data.contestRating ? Math.round(data.contestRating).toLocaleString() : "Unrated";
  $("lcGlobalRank").textContent = data.globalRanking
    ? `#${data.globalRanking.toLocaleString()}`
    : data.ranking
    ? `#${data.ranking.toLocaleString()}`
    : "—";
  $("lcContests").textContent = data.contestsParticipated || 0;
  $("lcLink").href = `https://leetcode.com/${encodeURIComponent(data.username)}`;
}

function renderCodeforces(data) {
  $("cfUser").textContent = `@${data.username}`;
  $("cfCoverage").textContent = "Solve count from " + (data.submissionsFetched || 0).toLocaleString() + " recent submissions.";
  $("cfRating").textContent = (data.rating || 0).toLocaleString();
  $("cfRankTitle").textContent = data.rank ? data.rank.toUpperCase() : "UNRATED";
  $("cfMax").textContent = (data.maxRating || 0).toLocaleString();
  $("cfBest").textContent = data.bestRank ? `#${data.bestRank.toLocaleString()}` : "—";
  $("cfRank").textContent = data.rank ? capitalize(data.rank) : "Unrated";
  $("cfContests").textContent = data.contestsParticipated || 0;
  $("cfSolved").textContent = data.problemsSolvedFromFetchedSubmissions || 0;
  $("cfLink").href = `https://codeforces.com/profile/${encodeURIComponent(data.username)}`;
}

function renderCodechef(data) {
  $("ccUser").textContent = `@${data.username}`;
  $("ccRating").textContent = (data.rating || 0).toLocaleString();

  // Render Stars
  const starsContainer = $("ccStars");
  if (data.stars && data.stars > 0) {
    const starString = "★".repeat(data.stars);
    starsContainer.innerHTML = `<span class="star-filled" aria-hidden="true">${starString}</span> <span>${data.stars}-star rating</span>`;
  } else {
    starsContainer.innerHTML = `<span class="star-empty">Unrated</span>`;
  }

  // Render Division & Ranks
  $("ccDivision").textContent = data.division || "Div 4";

  const gRank = data.globalRank;
  $("ccGlobalRank").textContent = gRank && gRank !== "Inactive" && gRank !== "—"
    ? `Global #${gRank}`
    : gRank === "Inactive"
    ? "Global: Inactive"
    : "Global: —";

  const cRank = data.countryRank;
  $("ccCountryRank").textContent = cRank && cRank !== "Inactive" && cRank !== "—"
    ? `Country #${cRank}`
    : cRank === "Inactive"
    ? "Country: Inactive"
    : "Country: —";

  $("ccMax").textContent = (data.highestRating || data.rating || 0).toLocaleString();
  $("ccBest").textContent = data.bestRank && data.bestRank > 0 ? `#${data.bestRank.toLocaleString()}` : "—";
  $("ccContests").textContent = data.contestsParticipated || 0;
  $("ccSolved").textContent = (data.totalSolved || 0).toLocaleString();
  $("ccLink").href = data.profileUrl || `https://www.codechef.com/users/${encodeURIComponent(data.username)}`;
}

function renderGithub(data) {
  if (!data) return;
  $("ghUser").textContent = `@${data.username}`;
  $("ghCoverage").textContent = data.activityAvailable === false ? "Contribution calendar currently unavailable." : "Daily contributions are available in the activity calendar.";
  $("ghStars").textContent = (data.totalStars || 0).toLocaleString();
  $("ghRepos").textContent = (data.publicRepos || 0).toLocaleString();
  $("ghFollowers").textContent = (data.followers || 0).toLocaleString();
  $("ghForks").textContent = (data.totalForks || 0).toLocaleString();
  $("ghLink").href = data.profileUrl || `https://github.com/${encodeURIComponent(data.username)}`;

  const langsContainer = $("ghLanguages");
  if (langsContainer) {
    if (data.topLanguages && Array.isArray(data.topLanguages) && data.topLanguages.length) {
      langsContainer.innerHTML = data.topLanguages
        .map((item) => {
          const lang = typeof item === "object" ? (item.name || item.lang || item[0] || "Code") : String(item);
          const count = typeof item === "object" ? (item.count ?? item[1] ?? "") : "";
          return `<span class="lang-tag">${escapeHtml(lang)}${count ? ` (${count})` : ""}</span>`;
        })
        .join("");
    } else {
      langsContainer.innerHTML = `<span class="lang-tag">Open Source Contributor</span>`;
    }
  }
}

// ==========================================================================
// Essential Feature #1: Unified Coding Dashboard Overview
// ==========================================================================

function renderCombinedDashboard() {
  const lcSolved = leetcodeData?.totalSolved || 0;
  const cfSolved = codeforcesData?.problemsSolvedFromFetchedSubmissions || 0;
  const ccSolved = codechefData?.totalSolved || 0;

  const hasAnyData = leetcodeData || codeforcesData || codechefData || githubData;

  const totalProblemsSolved = lcSolved + cfSolved + ccSolved;
  $("totalSolved").textContent = hasAnyData ? totalProblemsSolved.toLocaleString() : "—";

  const totalContests =
    (leetcodeData?.contestsParticipated || 0) +
    (codeforcesData?.contestsParticipated || 0) +
    (codechefData?.contestsParticipated || 0);

  $("contests").textContent = hasAnyData ? totalContests.toLocaleString() : "—";

  // Merge Heatmap Activity from all platforms
  const merged = mergeActivity(
    leetcodeData?.activity || {},
    codeforcesData?.activity || {},
    codechefData?.activity || {},
    githubData?.activity || {}
  );

  const { activeDays, streak } = activityStats(merged);

  $("activeDaysSub").textContent = hasAnyData ? `${activeDays} active days recorded` : "Consistent practice days";
  $("streak").textContent = hasAnyData ? `${streak} ${streak === 1 ? "day" : "days"}` : "—";

  const source = $("activitySource").value;
  const sources = {
    all: [merged, "activity entries", "activity entry"],
    leetcode: [leetcodeData?.activity || {}, "LeetCode submissions", "submission"],
    codeforces: [codeforcesData?.activity || {}, "Codeforces submissions", "submission"],
    codechef: [codechefData?.activity || {}, "CodeChef activity entries", "activity entry"],
    github: [githubData?.activity || {}, "GitHub contributions", "contribution"]
  };
  const [displayed, activityLabel, unit] = sources[source] || sources.all;
  const today = new Date();
  const earliest = new Date(today);
  earliest.setDate(today.getDate() - 364);
  const end = formatDate(today);
  const start = formatDate(earliest);
  const visible = Object.fromEntries(Object.entries(displayed).filter(([date]) => date >= start && date <= end));
  $("activityTotal").textContent = Object.values(visible).reduce((sum, count) => sum + count, 0).toLocaleString();
  $("activityUnit").textContent = activityLabel;
  $("activityAvailability").textContent = githubData?.activityAvailable === false ? "GitHub’s contribution calendar is unavailable. Refresh profiles to retry."
    : source === "github" && !githubData ? "Connect and sync a GitHub profile to see its contributions." : "";

  // Calculate Consistency Score (0 - 100)
  if (hasAnyData) {
    const rawScore = Math.min(
      100,
      Math.round(activeDays * 0.25 + streak * 3.5 + Math.min(totalProblemsSolved * 0.05, 30) + totalContests * 0.5)
    );
    $("consistencyScore").textContent = `${rawScore} / 100`;
    $("consistencyGrade").textContent =
      rawScore >= 85 ? "Elite polyglot" : rawScore >= 60 ? "Consistent solver" : "Active developer";
  } else {
    $("consistencyScore").textContent = "—";
    $("consistencyGrade").textContent = "Based on coding activity";
  }

  renderHeatmap(visible, unit);
}

function mergeActivity(...activityMaps) {
  const result = {};
  for (const map of activityMaps) {
    for (const [date, count] of Object.entries(map || {})) {
      result[date] = (result[date] || 0) + count;
    }
  }
  return result;
}

function activityStats(activity) {
  const days = Object.keys(activity)
    .filter((d) => activity[d] > 0)
    .sort();

  if (!days.length) return { activeDays: 0, streak: 0, maxStreak: 0 };

  // Calculate Max Streak
  let maxStreak = 1;
  let cur = 1;
  for (let i = 1; i < days.length; i++) {
    const prev = new Date(days[i - 1]);
    const current = new Date(days[i]);
    const diff = Math.round((current - prev) / 86400000);
    if (diff === 1) {
      cur++;
      maxStreak = Math.max(maxStreak, cur);
    } else {
      cur = 1;
    }
  }

  // Calculate Current Streak
  let streak = 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const activeDaysSet = new Set(days);
  let checkDate = new Date(today);
  const todayKey = formatDate(checkDate);

  if (!activeDaysSet.has(todayKey)) {
    checkDate.setDate(checkDate.getDate() - 1);
  }

  while (activeDaysSet.has(formatDate(checkDate))) {
    streak++;
    checkDate.setDate(checkDate.getDate() - 1);
  }

  return {
    activeDays: days.length,
    streak,
    maxStreak
  };
}

// ==========================================================================
// Essential Feature #2: Coding Activity Heatmap
// ==========================================================================

function renderHeatmap(activity, unit = "activity entry") {
  const container = document.getElementById('heatmap');
  if (!container) return;
  
  // Find or create the scroll area wrapper
  const scrollArea = container.closest('.heatmap-scroll-area') || container.parentElement;
  
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setDate(start.getDate() - 364);
  start.setDate(start.getDate() - start.getDay());
  
  const cellsCount = 371;
  const values = Object.values(activity);
  const max = Math.max(...values, 1);
  
  // Build month labels
  let monthsHtml = '<div class="heatmap-months-row">';
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  let lastMonth = -1;
  let weekCounts = {};
  for (let i = 0; i < cellsCount; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    if (d.getDay() === 0) {
      const weekIdx = Math.floor(i / 7);
      const m = d.getMonth();
      if (m !== lastMonth) {
        weekCounts[weekIdx] = months[m];
        lastMonth = m;
      }
    }
  }
  const totalWeeks = Math.ceil(cellsCount / 7);
  for (let w = 0; w < totalWeeks; w++) {
    if (weekCounts[w]) {
      monthsHtml += `<span class="heatmap-month-label">${weekCounts[w]}</span>`;
    } else {
      monthsHtml += `<span class="heatmap-month-label"></span>`;
    }
  }
  monthsHtml += '</div>';
  
  // Day labels
  const dayLabels = '<div class="heatmap-day-labels"><span class="heatmap-day-label"></span><span class="heatmap-day-label">Mon</span><span class="heatmap-day-label"></span><span class="heatmap-day-label">Wed</span><span class="heatmap-day-label"></span><span class="heatmap-day-label">Fri</span><span class="heatmap-day-label"></span></div>';
  
  // Build cells
  container.innerHTML = '';
  for (let i = 0; i < cellsCount; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    const count = activity[key] || 0;
    const cell = document.createElement('div');
    cell.className = 'cell';
    if (count > 0) {
      const ratio = count / max;
      if (ratio <= 0.25) cell.classList.add('l1');
      else if (ratio <= 0.5) cell.classList.add('l2');
      else if (ratio <= 0.75) cell.classList.add('l3');
      else cell.classList.add('l4');
    } else {
      cell.classList.add('l0');
    }
    cell.title = `${key}: ${count} ${count === 1 ? unit : unit === "activity entry" ? "activity entries" : unit + "s"}`;
    container.appendChild(cell);
  }
  
  // Insert month labels and day labels
  const existingMonths = scrollArea.querySelector('.heatmap-months-row');
  if (existingMonths) existingMonths.remove();
  const existingDayLabels = scrollArea.querySelector('.heatmap-day-labels');
  if (existingDayLabels) existingDayLabels.remove();
  const existingWrapper = scrollArea.querySelector('.heatmap-wrapper');
  if (existingWrapper) existingWrapper.remove();
  
  scrollArea.innerHTML = '';
  const monthDiv = document.createElement('div');
  monthDiv.innerHTML = monthsHtml;
  scrollArea.appendChild(monthDiv.firstElementChild);
  
  const wrapper = document.createElement('div');
  wrapper.className = 'heatmap-wrapper';
  const dayDiv = document.createElement('div');
  dayDiv.innerHTML = dayLabels;
  wrapper.appendChild(dayDiv.firstElementChild);
  wrapper.appendChild(container);
  scrollArea.appendChild(wrapper);
  requestAnimationFrame(() => { scrollArea.scrollLeft = scrollArea.scrollWidth; });
}



// ==========================================================================
// Unique Feature: Smart Upcoming Contest Calendar
// ==========================================================================

async function fetchUpcomingContests() {
  const container = $("upcomingContestsGrid");
  if (!container) return;

  try {
    const res = await fetch("/api/contests/upcoming");
    if (!res.ok) throw new Error("Contests unavailable");
    const data = await res.json();
    upcomingContests = data.contests || [];
    window.CodeTrackCampus.updateContests(upcomingContests);
    renderUpcomingContests();
  } catch {
    container.innerHTML = `
      <div class="contest-schedule-card loading-card">
        <span>Could not load upcoming contests.</span>
        <button class="btn-outline btn-sm" type="button">Try again</button>
      </div>
    `;
    container.querySelector("button").addEventListener("click", event => {
      event.currentTarget.disabled = true;
      event.currentTarget.textContent = "Loading…";
      fetchUpcomingContests();
    });
  }
}

function renderUpcomingContests() {
  const container = $("upcomingContestsGrid");
  if (!container) return;

  if (!upcomingContests.length) {
    container.innerHTML = `
      <div class="contest-schedule-card loading-card">
        <span>No upcoming contests scheduled right now. Check back soon!</span>
      </div>
    `;
    return;
  }

  container.innerHTML = upcomingContests.slice(0, 6).map((c) => {
    const startTime = new Date(c.startTime);
    const timeFormatted = startTime.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });

    const diffMs = startTime.getTime() - Date.now();
    const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diffMs / (1000 * 60 * 60)) % 24);
    const countdownStr = diffMs <= 0 ? "Started" : days > 0
      ? `Starts in ${days}d ${hours}h`
      : hours ? `Starts in ${hours}h` : "Starts within an hour";

    const iconSrc = c.platformCode === "CF" ? "assets/icons/codeforces.png" : c.platformCode === "CC" ? "assets/icons/codechef.png" : "assets/icons/leetcode.png";
    const tagBg = c.platformCode === "CF" ? "tag-cf" : c.platformCode === "CC" ? "tag-cc" : "lc-bg";

    return `
      <div class="contest-schedule-card">
        <div>
          <div class="cs-head">
            <span class="cs-platform-pill ${tagBg}"><img src="${iconSrc}" class="contest-pill-icon" alt="${c.platformCode}"> ${c.platformCode}</span>
            <span class="cs-countdown">${countdownStr}</span>
          </div>
          <h4 class="cs-name">${escapeHtml(c.name)}</h4>
        </div>
        <div class="cs-time-row">
          <time datetime="${startTime.toISOString()}">${timeFormatted}</time>
          <a href="${c.url}" target="_blank" rel="noreferrer" class="cs-register-btn">Register &rarr;</a>
        </div>
      </div>
    `;
  }).join("");
}

// ==========================================================================
// Historical Contest Timeline
// ==========================================================================

function buildCombinedContests() {
  combinedContests = [];

  if (codeforcesData?.contests?.length) {
    codeforcesData.contests.forEach((c) => {
      combinedContests.push({
        platform: "Codeforces",
        platformCode: "CF",
        contestName: c.contestName,
        rank: c.rank,
        rating: c.newRating,
        ratingChange: c.ratingChange,
        date: c.date
      });
    });
  }

  if (codechefData?.contests?.length) {
    codechefData.contests.forEach((c) => {
      combinedContests.push({
        platform: "CodeChef",
        platformCode: "CC",
        contestName: c.contestName,
        rank: c.rank,
        rating: c.rating,
        ratingChange: c.ratingChange,
        date: c.date
      });
    });
  }
  
  if (leetcodeData?.contestHistory?.length) {
    leetcodeData.contestHistory.forEach((c) => {
      combinedContests.push({
        platform: "LeetCode",
        platformCode: "LC",
        contestName: c.contest?.title || c.contestName || "LeetCode Contest",
        rank: c.ranking || c.rank,
        rating: Math.round(c.rating || 0),
        ratingChange: Math.round(c.ratingChange || 0),
        date: c.contest?.startTime ? new Date(c.contest.startTime * 1000).toISOString() : c.date
      });
    });
  }

  // Sort newest first
  combinedContests.sort((a, b) => new Date(b.date) - new Date(a.date));
}

function renderContests() {
  const container = $("contestList");
  if (!container) return;

  let filtered = combinedContests;
  if (currentContestFilter === "codeforces") {
    filtered = combinedContests.filter((c) => c.platformCode === "CF");
  } else if (currentContestFilter === "codechef") {
    filtered = combinedContests.filter((c) => c.platformCode === "CC");
  } else if (currentContestFilter === "leetcode") {
    filtered = combinedContests.filter((c) => c.platformCode === "LC");
  }

  if (!filtered.length) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">${uiIcon("trophy")}</div>
        <p>${currentContestFilter === "all"
          ? "Sync a competitive programming profile to see past contests here."
          : "No past contests for this platform."}</p>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map((c) => {
    const isPos = c.ratingChange > 0;
    const isNeg = c.ratingChange < 0;
    const deltaClass = isPos ? "delta-pos" : isNeg ? "delta-neg" : "delta-zero";
    const deltaText = isPos ? `+${c.ratingChange}` : `${c.ratingChange || 0}`;

    const dateStr = c.date
      ? new Date(c.date).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })
      : "—";
    const tagClass = c.platformCode === "CF" ? "tag-cf" : c.platformCode === "CC" ? "tag-cc" : "tag-lc";
    const iconSrc = c.platformCode === "CF" ? "assets/icons/codeforces.png" : c.platformCode === "CC" ? "assets/icons/codechef.png" : "assets/icons/leetcode.png";

    return `
      <div class="contest-item">
        <div class="contest-left">
          <span class="contest-platform-tag ${tagClass}"><img src="${iconSrc}" class="contest-item-icon" alt="${c.platformCode}"> ${c.platformCode}</span>
          <div class="contest-details">
            <h4>${escapeHtml(c.contestName)}</h4>
            <p class="contest-date">${dateStr} &bull; ${escapeHtml(c.platform)}</p>
          </div>
        </div>
        <div class="contest-right">
          <div class="contest-rank-display">
            <span class="contest-rank-badge">#${c.rank}</span>
            <span class="contest-rank-label">Rank</span>
          </div>
          <div class="contest-rating-display">
            <span class="contest-rating-num">${c.rating || "—"}</span>
            <span class="${deltaClass}">${deltaText}</span>
          </div>
        </div>
      </div>
    `;
  }).join("");
}



// ==========================================================================
// Shareable Profile Modal
// ==========================================================================

function updateShareCard() {
  const totalSolved = (leetcodeData?.totalSolved || 0) + (codeforcesData?.problemsSolvedFromFetchedSubmissions || 0) + (codechefData?.totalSolved || 0);
  const totalContests = (leetcodeData?.contestsParticipated || 0) + (codeforcesData?.contestsParticipated || 0) + (codechefData?.contestsParticipated || 0);

  const merged = mergeActivity(leetcodeData?.activity || {}, codeforcesData?.activity || {}, codechefData?.activity || {});
  const { streak } = activityStats(merged);

  $("shareName").textContent = currentUser?.name || $("codeforcesUser").value || "Competitive Coder";
  $("shareHandles").textContent = [
    $("leetcodeUser").value ? `LC: @${$("leetcodeUser").value}` : null,
    $("codeforcesUser").value ? `CF: @${$("codeforcesUser").value}` : null,
    $("codechefUser").value ? `CC: @${$("codechefUser").value}` : null,
    $("githubUser").value ? `GH: @${$("githubUser").value}` : null
  ].filter(Boolean).join(" • ") || "CodeTrack Developer";

  $("shareSolved").textContent = totalSolved.toLocaleString();
  $("shareContests").textContent = totalContests.toLocaleString();
  const bestRank = combinedContests.reduce((best, contest) => {
    const rank = Number(contest.rank);
    return rank > 0 ? Math.min(best, rank) : best;
  }, Infinity);
  $("shareRank").textContent = Number.isFinite(bestRank) ? `#${bestRank.toLocaleString()}` : "—";
  $("shareStreak").textContent = `${streak} days`;
}

async function copyShareSummary() {
  const url = new URL(window.location.pathname, window.location.origin);
  const text = [
    `${$("shareName").textContent} · CodeTrack`,
    `Problems solved: ${$("shareSolved").textContent}`,
    `Contests entered: ${$("shareContests").textContent}`,
    `Current streak: ${$("shareStreak").textContent}`,
    url.href
  ].join("\n");

  try {
    await navigator.clipboard.writeText(text);
    $("shareCopyStatus").textContent = "Summary copied.";
  } catch {
    $("shareCopyStatus").textContent = "Clipboard unavailable. You can select and copy the card text.";
  }
}

// Helpers
function capitalize(str) {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
