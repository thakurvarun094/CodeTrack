(() => {
  const label = row => [row.name, row.district ?? row.campus, row.state].filter(Boolean).join(" · ");
  const markup = `<div class="college-directory" data-college-directory>
    <div class="workspace-fields">
      <label>Search by name, district, or AISHE code<input name="college-search" type="search" maxlength="120" placeholder="e.g. IIT Bombay or Pune" autocomplete="off"></label>
      <label>State or union territory<select name="college-state"><option value="">All India</option></select></label>
    </div>
    <label class="college-matches">Matching institutions<select name="college-result" aria-describedby="college-search-status">
      <option value="">Choose a result</option>
    </select></label>
    <div class="college-paging">
      <button type="button" class="btn-outline btn-sm" data-college-page="-1" disabled>Previous</button>
      <p id="college-search-status" role="status"></p>
      <button type="button" class="btn-outline btn-sm" data-college-page="1" disabled>Next</button>
    </div>
    <p data-college-picked></p>
  </div>`;

  function mount(panel, initial, findLocal) {
    const query = panel.querySelector("[name=college-search]");
    const state = panel.querySelector("[name=college-state]");
    const results = panel.querySelector("[name=college-result]");
    const status = panel.querySelector("[role=status]");
    const previous = panel.querySelector('[data-college-page="-1"]');
    const next = panel.querySelector('[data-college-page="1"]');
    const summary = panel.querySelector("[data-college-picked]");
    let selected = initial;
    let rows = [];
    let page = 1;
    let controller;
    let timeout;
    let statesLoaded = false;
    const key = row => row.code || "local-" + row.id;

    function showSelection() {
      summary.textContent = selected ? "Selected: " + label(selected) : "";
    }

    async function search() {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      rows = [];
      results.disabled = previous.disabled = next.disabled = true;
      status.textContent = "Searching…";
      try {
        const params = new URLSearchParams({ q:query.value.trim(), state:state.value, page });
        const response = await fetch("/api/colleges?" + params, { signal:request.signal });
        if (!response.ok) throw new Error("Directory unavailable");
        const data = await response.json();
        if (!panel.isConnected || request.signal.aborted) return;
        if (!statesLoaded) {
          for (const name of data.states) state.add(new Option(name,name));
          statesLoaded = true;
        }
        rows = data.colleges;
        if (!rows.length && !state.value && query.value.trim().length >= 2 && findLocal) {
          rows = await findLocal(query.value.trim()).catch(() => []);
          if (!panel.isConnected || request.signal.aborted) return;
        }
        results.replaceChildren(new Option(rows.length ? "Choose a result" : "No matches found", ""));
        for (const row of rows) results.add(new Option(label(row) + (row.code ? " (" + row.code + ")" : ""), key(row)));
        if (selected && rows.some(row => key(row) === key(selected))) results.value = key(selected);
        results.disabled = !rows.length;
        previous.disabled = data.page <= 1;
        next.disabled = data.page * data.pageSize >= data.total;
        const first = (data.page - 1) * data.pageSize + 1;
        status.textContent = data.total && rows.length ? `${first}–${first + rows.length - 1} of ${data.total.toLocaleString()}` : rows.length ? "Matches from College Hub" : "Try a different name or state.";
      } catch {
        if (!panel.isConnected || request.signal.aborted) return;
        status.textContent = "College search is unavailable. Change the search to try again.";
      }
    }

    function reset(immediate) {
      clearTimeout(timeout);
      controller?.abort();
      page = 1;
      rows = [];
      results.disabled = previous.disabled = next.disabled = true;
      if (immediate) void search();
      else timeout = setTimeout(search, 240);
    }
    query.addEventListener("input", () => reset(false));
    state.addEventListener("change", () => reset(true));
    results.addEventListener("change", () => {
      if (results.value) selected = rows.find(row => key(row) === results.value) || selected;
      showSelection();
    });
    panel.addEventListener("click", event => {
      const button = event.target.closest("[data-college-page]");
      if (!button || button.disabled) return;
      page += Number(button.dataset.collegePage);
      void search();
    });
    showSelection();
    void search();
    return () => selected;
  }

  window.CodeTrackCollegeDirectory = { markup, mount, label };
})();
