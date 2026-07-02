(() => {
  "use strict";

  /* ---------------------------------------------------------------------
     Storage keys
  --------------------------------------------------------------------- */
  const LS_RIDES = "carpool.rides.v1";
  const LS_THEME = "carpool.theme.v1";
  const LS_SEEDED = "carpool.seeded.v1";

  /* ---------------------------------------------------------------------
     Theme
  --------------------------------------------------------------------- */
  const root = document.documentElement;
  const sunIcon = document.getElementById("themeIconSun");
  const moonIcon = document.getElementById("themeIconMoon");

  function applyTheme(theme) {
    root.setAttribute("data-theme", theme);
    sunIcon.style.display = theme === "dark" ? "none" : "block";
    moonIcon.style.display = theme === "dark" ? "block" : "none";
    localStorage.setItem(LS_THEME, theme);
  }

  function initTheme() {
    const saved = localStorage.getItem(LS_THEME);
    if (saved) return applyTheme(saved);
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    applyTheme(prefersDark ? "dark" : "light");
  }

  document.getElementById("themeToggle").addEventListener("click", () => {
    const current = root.getAttribute("data-theme") || "light";
    applyTheme(current === "dark" ? "light" : "dark");
  });

  initTheme();

  /* ---------------------------------------------------------------------
     Seed data — mirrors the shape of real listings (route, seats, luggage,
     driver vs. passenger post) so the board isn't empty on first run.
  --------------------------------------------------------------------- */
  function fmtDate(offsetDays) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  }

  function seedRides() {
    const raw = [
      ["driver", "Rīga", "Liepāja", 1, "16:00", 3, true, 9, "Kaspars", "Departing from Origo, one stop in Tukums."],
      ["driver", "Rīga", "Balvi", 1, "17:30", 3, true, 11, "Ilze", "Comfortable estate car, room for bikes."],
      ["passenger", "Liepāja", "Rīga", 2, "07:00", 1, false, null, "Marta", "Flexible on time ±1 hour, light bag only."],
      ["driver", "Valmiera", "Rīga", 2, "08:00", 3, true, 6, "Artūrs", "Regular commute, quiet ride."],
      ["driver", "Rīga", "Rēzekne", 3, "14:00", 4, true, 12, "Dāvis", "Can drop off along the A12."],
      ["passenger", "Rīga", "Jelgava", 3, "12:00", 1, true, null, "Elīna", "Small suitcase, happy to chip in for fuel."],
      ["driver", "Jelgava", "Rīga", 4, "10:00", 4, true, 6, "Roberts", "Leaving right after work."],
      ["driver", "Rīga", "Daugavpils", 4, "11:00", 3, true, 14, "Signe", "One short stop in Krustpils."],
      ["passenger", "Saldus", "Liepāja", 5, "12:00", 1, true, null, "Anna", "Weekend trip, open to any driver."],
      ["driver", "Sigulda", "Rīga", 6, "07:40", 3, false, 5, "Toms", "Early bird commuter route."],
      ["driver", "Rīga", "Ventspils", 7, "16:30", 3, true, 13, "Laura", "Music on, pets welcome."],
      ["passenger", "Rēzekne", "Gulbene", 8, "12:30", 1, false, null, "Kristers", "Student, travelling light."],
      ["driver", "Cēsis", "Rīga", 9, "18:00", 2, true, 7, "Zane", "Comfortable ride, non-smoking."],
      ["driver", "Rīga", "Kuldīga", 10, "15:00", 3, true, 10, "Mārtiņš", "Scenic route via Talsi, happy to chat or stay quiet."]
    ];
    return raw.map(([type, from, to, offset, time, seats, luggage, price, name, note], i) => ({
      id: "seed-" + i,
      type, from, to,
      date: fmtDate(offset),
      time, seats, luggage, price, name, note,
      postedAt: Date.now() - (raw.length - i) * 3600_000,
      mine: false
    }));
  }

  function loadRides() {
    let rides = JSON.parse(localStorage.getItem(LS_RIDES) || "[]");
    if (!localStorage.getItem(LS_SEEDED)) {
      rides = seedRides().concat(rides);
      localStorage.setItem(LS_SEEDED, "1");
      saveRides(rides);
    }
    return rides;
  }

  function saveRides(rides) {
    localStorage.setItem(LS_RIDES, JSON.stringify(rides));
  }

  let rides = loadRides();

  /* ---------------------------------------------------------------------
     Populate city selects
  --------------------------------------------------------------------- */
  function fillCitySelect(select, includeAny) {
    select.innerHTML = "";
    if (includeAny) {
      const opt = document.createElement("option");
      opt.value = ""; opt.textContent = "Any city";
      select.appendChild(opt);
    }
    CITIES.forEach(city => {
      const opt = document.createElement("option");
      opt.value = city; opt.textContent = city;
      select.appendChild(opt);
    });
  }

  const fromCity = document.getElementById("fromCity");
  const toCity = document.getElementById("toCity");
  fillCitySelect(fromCity, true);
  fillCitySelect(toCity, true);
  fromCity.value = "";
  toCity.value = "";

  const formFrom = document.getElementById("formFrom");
  const formTo = document.getElementById("formTo");
  fillCitySelect(formFrom, false);
  fillCitySelect(formTo, false);
  formFrom.value = "Rīga";
  formTo.value = "Liepāja";

  /* ---------------------------------------------------------------------
     Filters state
  --------------------------------------------------------------------- */
  const state = { type: "all", from: "", to: "", date: "" };

  document.querySelectorAll(".chip[data-filter]").forEach(chip => {
    chip.addEventListener("click", () => {
      document.querySelectorAll(".chip[data-filter]").forEach(c => c.setAttribute("aria-pressed", "false"));
      chip.setAttribute("aria-pressed", "true");
      state.type = chip.dataset.filter;
      render();
    });
  });

  fromCity.addEventListener("change", () => { state.from = fromCity.value; render(); });
  toCity.addEventListener("change", () => { state.to = toCity.value; render(); });
  document.getElementById("dateFilter").addEventListener("change", e => { state.date = e.target.value; render(); });

  document.getElementById("swapBtn").addEventListener("click", () => {
    const a = fromCity.value, b = toCity.value;
    fromCity.value = b; toCity.value = a;
    state.from = fromCity.value; state.to = toCity.value;
    render();
  });

  /* ---------------------------------------------------------------------
     Rendering: stats
  --------------------------------------------------------------------- */
  function renderStats() {
    const upcoming = rides.filter(r => r.date >= todayISO());
    const drivers = upcoming.filter(r => r.type === "driver").length;
    const seatsOpen = upcoming.filter(r => r.type === "driver").reduce((s, r) => s + Number(r.seats || 0), 0);
    const cities = new Set(upcoming.flatMap(r => [r.from, r.to])).size;
    document.getElementById("statsStrip").innerHTML = `
      <div class="stat"><b>${upcoming.length}</b><span>Live posts</span></div>
      <div class="stat"><b>${seatsOpen}</b><span>Open seats</span></div>
      <div class="stat"><b>${cities}</b><span>Cities covered</span></div>
    `;
  }

  function todayISO() { return new Date().toISOString().slice(0, 10); }

  /* ---------------------------------------------------------------------
     Rendering: board (the "departure board" signature element)
  --------------------------------------------------------------------- */
  const board = document.getElementById("board");
  const resultCount = document.getElementById("resultCount");

  const typeIcon = {
    driver: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 17h14M6 17l1.5-5h9L18 17M9 17v2M15 17v2M4 12l1-4a2 2 0 0 1 2-1.5h10A2 2 0 0 1 19 8l1 4"/></svg>`,
    passenger: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="3.2"/><path d="M5 20c0-3.9 3.1-7 7-7s7 3.1 7 7"/></svg>`
  };

  function weekdayShort(iso) {
    const d = new Date(iso + "T00:00:00");
    return d.toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short" });
  }

  function filteredRides() {
    return rides
      .filter(r => state.type === "all" || r.type === state.type)
      .filter(r => !state.from || r.from === state.from)
      .filter(r => !state.to || r.to === state.to)
      .filter(r => !state.date || r.date === state.date)
      .filter(r => r.date >= todayISO())
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  }

  function render() {
    const list = filteredRides();
    resultCount.textContent = list.length + (list.length === 1 ? " ride" : " rides");

    if (!list.length) {
      board.innerHTML = `
        <div class="board-empty">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>
          <p class="empty-title">No rides match yet</p>
          <p>Try a wider date range, or be the first to post this route.</p>
        </div>`;
      renderStats();
      return;
    }

    board.innerHTML = `
      <div class="board-head">
        <span>When</span><span></span><span>Route</span><span style="text-align:right">Seats</span>
      </div>
    ` + list.map((r, i) => rideRowHTML(r, i)).join("");

    board.querySelectorAll(".ride").forEach(el => {
      el.addEventListener("click", () => openDetail(el.dataset.id));
    });

    renderStats();
  }

  function rideRowHTML(r, i) {
    const low = r.type === "driver" && r.seats <= 1;
    return `
      <div class="ride" data-id="${r.id}" data-type="${r.type}" style="animation-delay:${Math.min(i * 28, 260)}ms">
        <div class="ride-when"><span class="d">${weekdayShort(r.date)}</span><span class="t">${r.time}</span></div>
        <div class="ride-type">${typeIcon[r.type]}</div>
        <div class="ride-route-wrap">
          <div class="ride-route"><span>${r.from}</span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
            <span>${r.to}</span>
          </div>
          <div class="ride-meta">${r.type === "driver" ? "Offering seats" : "Looking for a ride"} · ${r.name}${r.price ? " · €" + r.price : ""}</div>
        </div>
        <div class="ride-seats ${low ? "low" : ""}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21a8 8 0 1 0-16 0"/><circle cx="12" cy="7" r="4"/></svg>
          ${r.seats}
        </div>
      </div>`;
  }

  /* ---------------------------------------------------------------------
     Detail sheet
  --------------------------------------------------------------------- */
  const overlay = document.getElementById("overlay");
  const detailSheet = document.getElementById("detailSheet");
  let activeRideId = null;

  function openDetail(id) {
    const r = rides.find(x => x.id === id);
    if (!r) return;
    activeRideId = id;

    document.getElementById("detailKind").textContent = r.type === "driver" ? "Offering seats" : "Looking for a ride";
    document.getElementById("detailTitle").textContent = `${r.from} → ${r.to}`;
    document.getElementById("detailSub").textContent = `${weekdayShort(r.date)} · departs ${r.time}`;
    document.getElementById("detailRoute").innerHTML = `
      <span class="city">${r.from}</span>
      <span class="arrow"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>
      <span class="city">${r.to}</span>`;
    document.getElementById("detailSeats").textContent = r.seats + (r.seats === 1 ? " seat" : " seats");
    document.getElementById("detailLuggage").textContent = r.luggage ? "Has room" : "Not available";
    document.getElementById("detailPrice").textContent = r.price ? "€" + r.price : "Not set";
    document.getElementById("detailPosted").textContent = timeAgo(r.postedAt);
    document.getElementById("detailAvatar").textContent = (r.name || "?").slice(0, 1).toUpperCase();
    document.getElementById("detailName").textContent = r.name;
    document.getElementById("detailRating").innerHTML = r.mine
      ? "Your post"
      : `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.7 7-6.3-3.9L5.7 21l1.7-7L2 9.2l7.1-.6z"/></svg> Community member`;
    document.getElementById("detailNote").textContent = r.note || "No extra notes from the poster.";

    const contactBtn = document.getElementById("contactBtn");
    contactBtn.textContent = "";
    contactBtn.innerHTML = r.type === "driver"
      ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg> Request a seat`
      : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg> Offer this rider a seat`;

    overlay.classList.add("open");
    detailSheet.classList.add("open");
  }

  function closeDetail() {
    overlay.classList.remove("open");
    detailSheet.classList.remove("open");
    activeRideId = null;
  }

  document.getElementById("closeSheet").addEventListener("click", closeDetail);
  overlay.addEventListener("click", closeDetail);
  document.getElementById("contactBtn").addEventListener("click", () => {
    showToast("Contact details would open here — connect a messaging integration to go live.");
  });

  function timeAgo(ts) {
    const mins = Math.round((Date.now() - ts) / 60000);
    if (mins < 60) return mins + " min ago";
    const hrs = Math.round(mins / 60);
    if (hrs < 24) return hrs + " h ago";
    return Math.round(hrs / 24) + " d ago";
  }

  /* ---------------------------------------------------------------------
     Post-ride form sheet
  --------------------------------------------------------------------- */
  const overlayForm = document.getElementById("overlayForm");
  const formSheet = document.getElementById("formSheet");
  const rideForm = document.getElementById("rideForm");
  let formType = "driver";

  function openForm() {
    document.getElementById("formDate").value = todayISO();
    document.getElementById("formDate").min = todayISO();
    overlayForm.classList.add("open");
    formSheet.classList.add("open");
  }
  function closeForm() {
    overlayForm.classList.remove("open");
    formSheet.classList.remove("open");
  }

  document.getElementById("ctaPost").addEventListener("click", openForm);
  document.getElementById("cancelForm").addEventListener("click", closeForm);
  overlayForm.addEventListener("click", closeForm);

  document.querySelectorAll("#typeSegment button").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#typeSegment button").forEach(b => b.setAttribute("aria-pressed", "false"));
      btn.setAttribute("aria-pressed", "true");
      formType = btn.dataset.type;
    });
  });

  let seatCount = 3;
  const seatValue = document.getElementById("seatValue");
  document.getElementById("seatMinus").addEventListener("click", () => {
    seatCount = Math.max(1, seatCount - 1); seatValue.textContent = seatCount;
  });
  document.getElementById("seatPlus").addEventListener("click", () => {
    seatCount = Math.min(8, seatCount + 1); seatValue.textContent = seatCount;
  });

  rideForm.addEventListener("submit", e => {
    e.preventDefault();
    const from = formFrom.value, to = formTo.value;
    if (from === to) { showToast("Pick two different cities."); return; }

    const ride = {
      id: "r-" + Date.now(),
      type: formType,
      from, to,
      date: document.getElementById("formDate").value,
      time: document.getElementById("formTime").value || "08:00",
      seats: seatCount,
      luggage: document.getElementById("formLuggage").checked,
      price: document.getElementById("formPrice").value ? Number(document.getElementById("formPrice").value) : null,
      name: document.getElementById("formName").value.trim() || "Anonymous",
      note: document.getElementById("formNote").value.trim(),
      postedAt: Date.now(),
      mine: true
    };
    rides.unshift(ride);
    saveRides(rides);
    closeForm();
    rideForm.reset();
    seatCount = 3; seatValue.textContent = 3;
    document.querySelector('#typeSegment button[data-type="driver"]').click();
    render();
    renderMine();
    showToast("Ride published to the board");
    goTo("home");
  });

  /* ---------------------------------------------------------------------
     My rides view
  --------------------------------------------------------------------- */
  function renderMine() {
    const mine = rides.filter(r => r.mine).sort((a, b) => b.postedAt - a.postedAt);
    const list = document.getElementById("myList");
    if (!mine.length) {
      list.innerHTML = `
        <div class="board-empty" style="border:1px solid var(--border);border-radius:var(--radius-lg);background:var(--surface)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>
          <p class="empty-title">Nothing posted yet</p>
          <p>Rides you publish will show up here so you can manage them.</p>
        </div>`;
      return;
    }
    list.innerHTML = mine.map(r => `
      <div class="my-card">
        <div>
          <div class="route">${r.from} → ${r.to}</div>
          <div class="when">${weekdayShort(r.date)} · ${r.time}</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          <span class="status-pill ${r.date >= todayISO() ? "active" : "past"}">${r.date >= todayISO() ? "Active" : "Past"}</span>
          <button class="icon-btn" data-remove="${r.id}" aria-label="Remove ride">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6"/></svg>
          </button>
        </div>
      </div>
    `).join("");

    list.querySelectorAll("[data-remove]").forEach(btn => {
      btn.addEventListener("click", () => {
        rides = rides.filter(r => r.id !== btn.dataset.remove);
        saveRides(rides);
        render(); renderMine();
        showToast("Ride removed");
      });
    });
  }

  /* ---------------------------------------------------------------------
     Navigation between views
  --------------------------------------------------------------------- */
  const viewHome = document.getElementById("view-home");
  const viewMine = document.getElementById("view-mine");

  function goTo(name) {
    document.querySelectorAll(".nav-item[data-nav]").forEach(b => b.removeAttribute("aria-current"));
    if (name === "mine") {
      viewHome.hidden = true; viewMine.hidden = false;
      document.querySelector('[data-nav="mine"]').setAttribute("aria-current", "true");
      renderMine();
    } else {
      viewHome.hidden = false; viewMine.hidden = true;
      document.querySelector('[data-nav="home"]').setAttribute("aria-current", "true");
      if (name === "search") {
        document.querySelector(".search-card").scrollIntoView({ behavior: "smooth", block: "start" });
        setTimeout(() => fromCity.focus(), 300);
      } else {
        document.getElementById("mainScroll").scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  }

  document.querySelectorAll(".nav-item[data-nav]").forEach(btn => {
    btn.addEventListener("click", () => {
      const nav = btn.dataset.nav;
      if (nav === "post") { openForm(); return; }
      goTo(nav);
    });
  });

  document.getElementById("ctaFind").addEventListener("click", () => goTo("search"));

  /* ---------------------------------------------------------------------
     Toast
  --------------------------------------------------------------------- */
  const toast = document.getElementById("toast");
  const toastMsg = document.getElementById("toastMsg");
  let toastTimer = null;
  function showToast(msg) {
    toastMsg.textContent = msg;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
  }

  /* ---------------------------------------------------------------------
     Offline detection
  --------------------------------------------------------------------- */
  const offlineBanner = document.getElementById("offlineBanner");
  function updateOnlineStatus() {
    offlineBanner.classList.toggle("show", !navigator.onLine);
  }
  window.addEventListener("online", updateOnlineStatus);
  window.addEventListener("offline", updateOnlineStatus);
  updateOnlineStatus();

  /* ---------------------------------------------------------------------
     Install prompt (PWA)
  --------------------------------------------------------------------- */
  let deferredPrompt = null;
  const installBanner = document.getElementById("installBanner");

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (!sessionStorage.getItem("carpool.installDismissed")) {
      installBanner.style.display = "flex";
    }
  });

  document.getElementById("installBtn").addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    installBanner.style.display = "none";
  });

  document.getElementById("installDismiss").addEventListener("click", () => {
    installBanner.style.display = "none";
    sessionStorage.setItem("carpool.installDismissed", "1");
  });

  window.addEventListener("appinstalled", () => {
    installBanner.style.display = "none";
    showToast("Carpool installed");
  });

  /* ---------------------------------------------------------------------
     Service worker
  --------------------------------------------------------------------- */
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("service-worker.js").catch(() => {});
    });
  }

  /* ---------------------------------------------------------------------
     Init
  --------------------------------------------------------------------- */
  render();
  renderMine();
})();
