/* Raunak Club — how an activity is drawn on the page. Shared by the activity library and the daily plan.
   Needs activities.js (LIBRARY) and figures.js (FIG). */
const AV = (() => {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const LV = Object.fromEntries(LIBRARY.levels.map((l) => [l.id, l]));
  const KEY = "raunaq-level";
  const listeners = [];

  let level = "steady";
  try { const saved = localStorage.getItem(KEY); if (LV[saved]) level = saved; } catch (e) { /* storage unavailable */ }

  function setLevel(id) {
    if (!LV[id] || id === level) return;
    level = id;
    try { localStorage.setItem(KEY, id); } catch (e) { /* fine without */ }
    listeners.forEach((fn) => fn(id));
  }

  /* Any element with data-level="<id>" inside the page switches the level. */
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-level]");
    if (!b) return;
    const group = b.closest("[role=group]");
    const cls = group ? group.className.split(" ")[0] : "";
    setLevel(b.dataset.level);
    // The page redraws; put focus back on the same button so keyboard users don't lose their place.
    if (!document.body.contains(b) && cls) {
      const again = document.querySelector(`.${cls} [data-level="${b.dataset.level}"]`);
      if (again) again.focus({ preventScroll: true });
    }
  });

  const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  const chips = (a) => a.focus.map((f) => `<span class="chip chip--${f}">${esc(LIBRARY.focus[f])}</span>`).join("");

  /* The three-way switch: Active, Steady, Gentle. */
  function levelSwitch(label = "Show the version for") {
    return `<div class="lvl-switch" role="group" aria-label="${esc(label)}">${LIBRARY.levels.map((l) =>
      `<button type="button" data-level="${l.id}" class="lvl lvl--${l.id}" aria-pressed="${l.id === level}"><strong>${esc(l.name)}</strong><span>${esc(l.plain)}</span></button>`).join("")}</div>`;
  }

  /* Every step with its own moving picture, plus the whole level as one GIF to share. */
  function stepList(steps, show, gif, gifLabel = "Save all the steps as one GIF for WhatsApp") {
    return `<ol class="anim-steps">${steps.map((t, i) => `<li>
        <figure class="anim-fig">${show && show[i] ? FIG(show[i]) : ""}</figure>
        <div><span class="step-n">Step ${i + 1}</span> ${esc(t)}</div>
      </li>`).join("")}</ol>
      ${gif ? `<p class="gif-link"><a href="assets/gif/steps/${gif}.gif" download>▶ ${esc(gifLabel)}</a></p>` : ""}`;
  }

  /* All three versions side by side, one line each; tapping one switches to it. */
  function glance(a) {
    return `<div class="glance" role="group" aria-label="All three levels at a glance">${LIBRARY.levels.map((l) => {
      const v = a.levels[l.id];
      return `<button type="button" data-level="${l.id}" class="glance-col lvl--${l.id}" aria-pressed="${l.id === level}">
        <span class="glance-lvl">${esc(l.name)}</span>
        <strong>${esc(v.title)}</strong>
        <span>${esc(v.dose)}</span>
      </button>`;
    }).join("")}</div>`;
  }

  /* The full activity card. opts.time adds a time line above the name; opts.compact drops the extras. */
  function detail(a, opts = {}) {
    const v = a.levels[level];
    const l = LV[level];
    const type = LIBRARY.types[a.type];
    const fig = ""; // each step now has its own moving picture (stepList)
    const sources = (a.sources || []).map((s) => `<li><a href="${esc(LIBRARY.sources[s].url)}" rel="noopener">${esc(LIBRARY.sources[s].label)}</a></li>`).join("");
    return `
      <article class="game act act--${a.type}" data-activity="${a.id}">
        <header>
          <p class="game-time">${opts.time ? esc(opts.time) : esc(type.name)}</p>
          <h3>${opts.link ? `<a href="activities.html#${a.id}">${esc(a.name)}</a>` : esc(a.name)}</h3>
          <p class="act-hook">${esc(a.hook)}</p>
          <p>${esc(a.summary)}</p>
          <p class="chips">${chips(a)}</p>
        </header>
        <p class="act-setup"><strong>Set-up:</strong> ${esc(a.setup)}</p>
        ${a.contest ? `<div class="contest">
          <div><h4>How you win</h4><p>${esc(a.contest.play)}</p></div>
          <div><h4>Who keeps it fair</h4><p>${esc(a.contest.fair)}</p></div>
        </div>` : ""}
        <div class="act-levels">
          <p class="act-levels-head">One batch, three levels. Everyone plays together, each at their own level.</p>
          ${glance(a)}
        </div>
        <div class="game-body${fig ? "" : " game-body--nofig"}">
          ${fig}
          <div>
            <p class="lvl-tag lvl--${level}"><strong>${esc(l.name)}</strong> ${esc(v.title)}</p>
            <h4>Step by step</h4>
            ${stepList(v.steps, v.show, `${a.id}-${level}`)}
            <dl class="facts">
              <div><dt>How much</dt><dd>${esc(v.dose)}</dd></div>
              ${v.score ? `<div><dt>Your points</dt><dd>${esc(v.score)}</dd></div>` : ""}
              ${v.harder ? `<div><dt>Too easy?</dt><dd>${esc(v.harder)}</dd></div>` : ""}
              <div><dt>Effort</dt><dd>${esc(l.effort)}</dd></div>
              ${opts.compact ? "" : `<div><dt>The leader says</dt><dd><ul class="cues">${a.cues.map((c) => `<li>${esc(c)}</li>`).join("")}</ul></dd></div>`}
              ${a.kit.length ? `<div><dt>You need</dt><dd>${a.kit.map(esc).join("; ")}</dd></div>` : ""}
              <div><dt>Make it lively</dt><dd>🎵 ${esc(a.energy.music)}. 📣 ${esc(a.energy.call)}${a.energy.twist ? `. ✨ ${esc(a.energy.twist)}` : ""}</dd></div>
              <div class="care"><dt>Take care</dt><dd>${esc(a.safety)} Calling a rest for yourself or a team-mate never costs a point.</dd></div>
            </dl>
            ${!opts.compact && sources ? `<details class="sources"><summary>Where this comes from</summary><ul>${sources}</ul></details>` : ""}
          </div>
        </div>
      </article>`;
  }

  /* A short line for the plan's warm-up and cool-down slots. */
  function brief(a) {
    const v = a.levels[level];
    return `<strong>${esc(LIBRARY.types[a.type].slot)}: ${esc(a.name)}</strong>
      <p>${esc(a.hook)}</p>
      <p><span class="lvl-tag lvl--${level}"><strong>${esc(LV[level].name)}</strong> ${esc(v.title)}</span></p>
      <ol class="how how--brief">${v.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
      <p class="small">${esc(v.dose)} <a href="activities.html#${a.id}">All three levels</a></p>`;
  }

  return {
    esc, chips, levelSwitch, glance, detail, brief, stepList,
    get level() { return level; },
    setLevel,
    onLevel: (fn) => listeners.push(fn),
    levels: LIBRARY.levels,
  };
})();
