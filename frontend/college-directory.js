(() => {
  const location = row => [...new Set([row.district ?? row.campus, row.state].filter(Boolean))].join(", ");
  const label = row => [row.name, location(row)].filter(Boolean).join(" · ");
  const markup = `<div class="college-directory" data-college-directory>
    <label for="campus-college-search">College or institution</label>
    <input id="campus-college-search" name="college-search" type="search" role="combobox" aria-autocomplete="list"
      aria-expanded="false" aria-controls="campus-college-suggestions" maxlength="120"
      placeholder="Type a name, city, state, or AISHE code" autocomplete="off">
    <div class="college-suggestions" hidden>
      <p data-college-status role="status"></p>
      <ul id="campus-college-suggestions" role="listbox" aria-label="College suggestions"></ul>
    </div>
  </div>`;

  function mount(panel, initial, findLocal) {
    const input = panel.querySelector("input");
    const popup = panel.querySelector(".college-suggestions");
    const list = panel.querySelector("[role=listbox]");
    const status = panel.querySelector("[data-college-status]");
    let selected = initial;
    let rows = [];
    let activeIndex = -1;
    let controller;
    let timeout;
    if (selected) input.value = label(selected);

    function show() {
      popup.hidden = false;
      input.setAttribute("aria-expanded", "true");
    }

    function close() {
      clearTimeout(timeout);
      controller?.abort();
      activeIndex = -1;
      input.removeAttribute("aria-activedescendant");
      input.setAttribute("aria-expanded", "false");
      popup.hidden = true;
    }

    function highlight(index) {
      if (!rows.length) return;
      activeIndex = (index + rows.length) % rows.length;
      for (const [position, option] of [...list.children].entries()) {
        option.setAttribute("aria-selected", String(position === activeIndex));
      }
      const option = list.children[activeIndex];
      input.setAttribute("aria-activedescendant", option.id);
      option.scrollIntoView({ block: "nearest" });
    }

    function choose(index) {
      if (!rows[index]) return;
      selected = rows[index];
      input.value = label(selected);
      close();
    }

    async function search(term) {
      const request = new AbortController();
      controller = request;
      try {
        const response = await fetch("/api/colleges?" + new URLSearchParams({ q: term }), { signal: request.signal });
        if (!response.ok) throw new Error("Directory unavailable");
        const data = await response.json();
        const matches = data.colleges.length || !findLocal ? data.colleges : await findLocal(term).catch(() => []);
        if (!panel.isConnected || request.signal.aborted) return;
        rows = matches;
        for (const [index, row] of rows.entries()) {
          const option = document.createElement("li");
          option.id = "campus-college-option-" + index;
          option.dataset.index = index;
          option.setAttribute("role", "option");
          option.setAttribute("aria-selected", "false");
          const name = document.createElement("strong");
          name.textContent = row.name;
          const detail = document.createElement("small");
          detail.textContent = [location(row), row.code].filter(Boolean).join(" · ");
          option.append(name, detail);
          list.append(option);
        }
        status.textContent = !rows.length ? "No colleges found. Try a different spelling or location."
          : data.total > rows.length ? "Showing the closest matches. Add a city or state to narrow the list."
          : rows.length === 1 ? "One suggestion" : rows.length + " suggestions";
      } catch {
        if (!request.signal.aborted && panel.isConnected) status.textContent = "Search is unavailable. Try again in a moment.";
      }
    }

    function queueSearch() {
      close();
      rows = [];
      list.replaceChildren();
      const term = input.value.trim();
      if (term.length < 2) return;
      show();
      status.textContent = "Searching…";
      timeout = setTimeout(() => search(term), 180);
    }

    input.addEventListener("input", () => {
      selected = null;
      queueSearch();
    });
    input.addEventListener("blur", close);
    input.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        if (!popup.hidden) { event.preventDefault(); close(); }
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        if (popup.hidden && !selected && input.value.trim().length >= 2) queueSearch();
        if (popup.hidden) return;
        event.preventDefault();
        highlight(event.key === "ArrowDown" ? activeIndex + 1 : activeIndex < 0 ? rows.length - 1 : activeIndex - 1);
      } else if (event.key === "Enter" && !popup.hidden) {
        event.preventDefault();
        if (activeIndex >= 0) choose(activeIndex);
      }
    });
    list.addEventListener("pointerdown", event => {
      if (event.target.closest("[data-index]")) event.preventDefault();
    });
    list.addEventListener("click", event => {
      const option = event.target.closest("[data-index]");
      if (option) choose(Number(option.dataset.index));
    });
    return () => selected;
  }

  window.CodeTrackCollegeDirectory = { markup, mount };
})();
