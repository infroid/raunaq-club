/* Raunak Club — the daily plan page. Needs plan.js, activities.js, figures.js and activity-view.js. */
(() => {
  const WD = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const parse = (iso) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d); };
  const iso = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  const longDate = (i) => { const d = parse(i); return `${WD[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`; };
  const shortDate = (i) => { const d = parse(i); return `${WD[d.getDay()].slice(0, 3)} ${d.getDate()} ${MON[d.getMonth()].slice(0, 3)}`; };

  const days = PLAN.days;
  const ACT = LIBRARY.activities;
  const byDate = Object.fromEntries(days.map((x) => [x.date, x]));
  const first = days[0].date;
  const last = days[days.length - 1].date;

  let batch = PLAN.batches[0];
  try {
    const saved = localStorage.getItem("raunaq-batch");
    batch = PLAN.batches.find((b) => b.id === saved) || batch;
  } catch (e) { /* storage unavailable */ }
  let current = first;

  // "08:30" + 25 minutes -> "8:55"
  function clock(offset) {
    const [h, m] = batch.start.split(":").map(Number);
    const t = h * 60 + m + offset;
    return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
  }

  function startDay() {
    const m = /^#day-(\d{4}-\d{2}-\d{2})$/.exec(location.hash);
    if (m && byDate[m[1]]) return m[1];
    const today = iso(new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" })));
    if (today <= first) return first;
    if (today >= last) return last;
    return days.find((x) => x.date >= today).date;
  }

  function renderBatches() {
    $("#batches").innerHTML = PLAN.batches.map((b) =>
      `<button type="button" data-batch="${b.id}" aria-pressed="false"><strong>${esc(b.name)}</strong><span>${clockOf(b, 0)} to ${clockOf(b, PLAN.minutes)}</span></button>`).join("");
    document.querySelectorAll("[data-batch]").forEach((el) => el.addEventListener("click", () => setBatch(el.dataset.batch)));
  }
  function clockOf(b, offset) { const keep = batch; batch = b; const c = clock(offset); batch = keep; return c; }

  function renderStrip() {
    const strip = $("#strip");
    let html = "";
    let month = -1;
    for (let d = parse(first); iso(d) <= last; d.setDate(d.getDate() + 1)) {
      const i = iso(d);
      if (d.getMonth() !== month) { month = d.getMonth(); html += `<span class="strip-month">${MON[month].slice(0, 3)}</span>`; }
      const day = byDate[i];
      const wd = WD[d.getDay()];
      html += day
        ? `<button type="button" class="day-btn${day.phase === "trial" ? " day-btn--trial" : ""}" data-date="${i}" aria-label="${longDate(i)}, ${esc(ACT[day.game].name)}"><span>${wd.slice(0, 3)}</span><strong>${d.getDate()}</strong></button>`
        : `<button type="button" class="day-btn" disabled aria-label="${longDate(i)}, rest day"><span>${wd.slice(0, 3)}</span><strong>${d.getDate()}</strong></button>`;
    }
    strip.innerHTML = html;
    strip.querySelectorAll("[data-date]").forEach((b) => b.addEventListener("click", () => select(b.dataset.date, true)));
  }

  function slot(i, title, body) {
    return `<li class="slot"><span class="slot-time">${clock(PLAN.slots[i])}</span><div><strong>${esc(title)}</strong><p>${body}</p></div></li>`;
  }

  /* ---------- The day, as a lively programme of six parts ---------- */
  const lv = () => AV.level;
  const LVN = () => AV.levels.find((l) => l.id === lv()).name;
  const steps = (list, show, gif) => AV.stepList(list, show, gif);
  const energy = (e) => `<ul class="energy">
      <li><span aria-hidden="true">🎵</span><span><strong>Music</strong> ${esc(e.music)}</span></li>
      <li><span aria-hidden="true">📣</span><span><strong>Leader calls</strong> ${esc(e.call)}</span></li>
      ${e.twist ? `<li><span aria-hidden="true">✨</span><span><strong>Twist</strong> ${esc(e.twist)}</span></li>` : ""}
    </ul>`;
  const lvTag = (v) => `<p class="lvl-tag lvl--${lv()}"><strong>${esc(LVN())}</strong> ${esc(v.title)}</p>`;

  function part(i, ico, title, mins, body, cls = "") {
    return `<li class="prog-card ${cls}">
      <div class="prog-head"><span class="prog-ico" aria-hidden="true">${ico}</span>
        <div><span class="prog-time">${clock(PLAN.slots[i])}</span><h3>${esc(title)}</h3></div>
        <span class="prog-min">${mins} min</span></div>
      ${body}
    </li>`;
  }

  function activityBlock(a, extra = "") {
    const v = a.levels[lv()];
    return `<p class="prog-name">${esc(a.name)}</p>
      <p class="prog-hook">${esc(a.hook)}</p>
      ${lvTag(v)}${steps(v.steps, v.show, `${a.id}-${lv()}`)}<p class="dose">⏱ ${esc(v.dose)}</p>
      ${extra}${energy(a.energy)}
      <p class="small"><a href="activities.html#${a.id}">All three levels and safety notes</a></p>`;
  }

  function dailyFive(stageId) {
    const D = LIBRARY.dailyFive;
    const st = D.stages[stageId];
    return `<p class="prog-name">This week: ${esc(st.name)}</p>
      <p class="prog-hook">Five moves, five minutes, every morning. This is where the strength comes from.</p>
      <p class="dose-banner"><span class="lvl-tag lvl--${lv()}"><strong>${esc(LVN())}</strong></span> ${esc(st.dose[lv()])}</p>
      <ol class="five">${D.moves.map((m, i) => `<li><span class="five-n">${i + 1}</span>${FIG(m.show[lv()])}<strong>${esc(m.name)}</strong><span>${esc(m.levels[lv()])}</span><em>${esc(m.why)}</em></li>`).join("")}</ol>
      <p class="gif-link"><a href="assets/gif/steps/daily-five-${lv()}.gif" download>▶ Save the Daily Five as one GIF for WhatsApp</a></p>`;
  }

  function contestBlock(g) {
    const v = g.levels[lv()];
    return `<div class="contest-card">
      <p class="prog-name">${esc(g.name)}</p>
      <p class="prog-hook">${esc(g.hook)}</p>
      <p class="setup"><strong>Set-up:</strong> ${esc(g.setup)}</p>
      <p class="win-line"><strong>🏆 How your team wins:</strong> ${esc(g.contest.play)}</p>
      <div class="your-turn">${lvTag(v)}${steps(v.steps, v.show, `${g.id}-${lv()}`)}<p class="dose">⏱ ${esc(v.dose)}${v.score ? ` <strong>Points:</strong> ${esc(v.score)}` : ""}</p></div>
      ${energy(g.energy)}
      <details class="more"><summary>Umpires and safety</summary><p><strong>Who keeps it fair:</strong> ${esc(g.contest.fair)}</p><p><strong>Take care:</strong> ${esc(g.safety)} Calling a rest never costs a point.</p><p><strong>Kit:</strong> ${esc(g.kit.join("; "))}</p></details>
      <p class="small"><a href="activities.html#${g.id}">Full card with all three levels</a></p>
    </div>`;
  }

  function gyanBlock(day) {
    const G = LIBRARY.gyan[day.gyan];
    const key = Object.keys(LIBRARY.brainGames).find((k) => day.brain.startsWith(k));
    const bg = LIBRARY.brainGames[key];
    return `<div class="ask"><p><strong>Hands up!</strong> ${esc(G.ask.q)}</p><details><summary>Show the answer</summary><p>${esc(G.ask.a)}</p></details></div>
      <p class="prog-name">${esc(G.title)}</p>
      <ul class="points">${G.points.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
      <p class="action"><strong>Your one thing to do today:</strong> ${esc(G.action)}</p>
      <div class="brain"><p class="prog-name">🧠 ${esc(day.brain)}</p>${steps(bg.how, bg.show, `brain-${key.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`)}<p><strong>Win:</strong> ${esc(bg.win)}</p>
      ${bg.examples.length ? `<details class="more"><summary>Examples for the leader</summary><ul>${bg.examples.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></details>` : ""}</div>`;
  }

  const M = LIBRARY.morning;

  function renderDay() {
    const day = byDate[current];
    const g = ACT[day.game];
    const wk = PLAN.weeks[day.w];
    const idx = days.indexOf(day);
    const prev = days[idx - 1];
    const next = days[idx + 1];
    const teams = g.contest.teams === 2 ? 2 : 4;
    const tag = day.phase === "trial" ? "Free trial week" : `January, week ${day.w}: ${wk.name}`;
    const checkDay = day.game === "know-your-numbers";
    const cheers = PLAN.teams.slice(0, teams === 2 ? 2 : 4).map((t) =>
      `<li style="--team:${PLAN.cheers[t].colour}"><strong>${esc(t)}</strong><span>“${esc(PLAN.cheers[t].cheer)}”</span></li>`).join("");
    const chat = PLAN.chats[idx % PLAN.chats.length];

    $("#day").innerHTML = `
      <p class="week-tag">${esc(tag)}</p>${day.label ? ` <p class="week-tag week-tag--hot">${esc(day.label)}</p>` : ""}
      <h2 tabindex="-1" id="day-title">${longDate(day.date)}</h2>
      <p class="week-note">${esc(batch.name)}, ${clock(0)} to ${clock(PLAN.minutes)}. ${esc(wk.note)}</p>
      <div class="today-win"><span>Today’s everyday win</span><strong>${esc(day.win)}</strong><em>Today trains: ${esc(PLAN.themes[day.theme].name)}</em></div>
      <div class="day-level"><p>Show every part of the morning for</p>${AV.levelSwitch("Show the morning for")}</div>

      <ol class="prog">
        ${part(0, "🙏", "Namaste and team draw", 10, `
          <p class="prog-hook">${esc(day.open)}.</p>
          ${steps(M.start.how.map((t) => t.replace("{teams}", teams)), M.start.show, "morning-start")}
          <ul class="cheers">${cheers}</ul>`)}
        ${part(1, "🎵", "Warm-up game", 10, activityBlock(ACT[day.warm]))}
        ${checkDay ? "" : part(1, "💪", "Daily Five", 5, dailyFive(wk.stage), "prog--five").replace(clock(PLAN.slots[1]), clock(PLAN.slots[2] - LIBRARY.dailyFive.minutes))}
        ${part(2, "🏆", "Team contest", 20, contestBlock(g), "prog--contest")}
        ${part(3, "💬", "Gupshup and rest", 15, `
          ${steps(M.break.how, M.break.show, "morning-break")}
          <p class="chat">“${esc(chat)}”</p>`)}
        ${part(4, "🌿", "Breathe and stretch", 15, activityBlock(ACT[day.cool]))}
        ${part(5, "💡", "Gyan and brain game", 15, gyanBlock(day), "prog--gyan")}
      </ol>
      <p class="small">Every rival umpire gives one fair-play star before everyone goes home.</p>

      <div class="day-nav">
        ${prev ? `<button type="button" class="btn btn--plain" data-go="${prev.date}">Previous: ${shortDate(prev.date)}</button>` : "<span></span>"}
        ${next ? `<button type="button" class="btn" data-go="${next.date}">Next: ${shortDate(next.date)}</button>` : ""}
      </div>`;

    document.querySelectorAll("#day [data-go]").forEach((b) => b.addEventListener("click", () => select(b.dataset.go, true)));

    document.querySelectorAll(".day-btn").forEach((b) => {
      const on = b.dataset.date === current;
      b.setAttribute("aria-current", on ? "date" : "false");
      if (on) {
        const strip = $("#strip");
        strip.scrollTo({ left: b.offsetLeft - strip.clientWidth / 2 + b.clientWidth / 2, behavior: "auto" });
      }
    });
    document.querySelectorAll("#month [data-go]").forEach((b) => b.setAttribute("aria-current", b.dataset.go === current ? "true" : "false"));
    document.querySelectorAll("[data-phase]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.phase === day.phase ? "true" : "false"));
  }

  function renderMonth() {
    let html = "";
    Object.entries(PLAN.weeks).forEach(([n, wk]) => {
      const rows = days.filter((x) => String(x.w) === n);
      if (!rows.length) return;
      html += `<h3>${n === "t" ? esc(wk.name) + ", " + PLAN.phases.trial.dates : `January, week ${n}: ${esc(wk.name)}`}</h3><ul class="month-list">`;
      rows.forEach((x) => {
        html += `<li><button type="button" data-go="${x.date}"><span class="ml-date">${shortDate(x.date).replace(/ \w+$/, "")}</span><span class="ml-name">${esc(ACT[x.game].name)}${x.label ? ` <em>${esc(x.label)}</em>` : ""}</span><span class="ml-goal">${esc(x.win)}</span></button></li>`;
      });
      html += "</ul>";
    });
    $("#month").innerHTML = html;
    document.querySelectorAll("#month [data-go]").forEach((b) => b.addEventListener("click", () => {
      select(b.dataset.go, true);
      $("#plan").scrollIntoView();
    }));
  }

  function calendarLinks() {
    const page = location.href.split("#")[0];
    const hhmm = (offset) => clock(offset).replace(":", "").padStart(4, "0");
    const q = new URLSearchParams({
      action: "TEMPLATE",
      text: `Raunak Club, ${batch.name}`,
      dates: `20270101T${hhmm(0)}00/20270101T${hhmm(PLAN.minutes)}00`,
      ctz: "Asia/Kolkata",
      recur: "RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR,SA;UNTIL=20270130T183000Z",
      details: `Today's contest and how it is played: ${page}`,
      location: "Society clubhouse",
    });
    $("#gcal").href = `https://calendar.google.com/calendar/render?${q}`;
    $("#ics").href = `raunak-club-${batch.id}-batch.ics`;
  }

  function setBatch(id) {
    batch = PLAN.batches.find((b) => b.id === id) || batch;
    try { localStorage.setItem("raunaq-batch", batch.id); } catch (e) { /* fine without */ }
    document.querySelectorAll("[data-batch]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.batch === batch.id ? "true" : "false"));
    calendarLinks();
    renderDay();
  }

  function select(date, byUser) {
    current = date;
    renderDay();
    if (byUser) { try { history.replaceState(null, "", `#day-${date}`); } catch (e) { /* ignore */ } }
  }

  document.addEventListener("DOMContentLoaded", () => {
    renderBatches();
    renderStrip();
    renderMonth();
    current = startDay();
    document.querySelectorAll("[data-phase]").forEach((b) => b.addEventListener("click", () => select(days.find((x) => x.phase === b.dataset.phase).date, true)));
    setBatch(batch.id);
    AV.onLevel(() => renderDay());
    window.addEventListener("hashchange", () => { const d = startDay(); if (d !== current) select(d, false); });
  });
})();
