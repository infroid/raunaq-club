/* Raunak Club — checks the activities and the plan, then writes the files the site reads.

     node scripts/build.js          check, then write assets/activities.js and one .ics per batch
     node scripts/build.js --check  check only; fail if a written file is out of date (for CI)

   No dependencies: plain Node 18 or later. */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const DIR = path.join(ROOT, "activities");
const CHECK_ONLY = process.argv.includes("--check");
const readJSON = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"));

const { PLAN } = require("../assets/plan.js");
const { FIG } = require("../assets/figures.js");
const levelsFile = readJSON("levels.json");
const { sources } = readJSON("sources.json");
const tags = readJSON("tags.json");
const assessment = readJSON("assessment.json");
const dailyFive = readJSON("daily-five.json");
const gyan = readJSON("gyan.json").topics;
const brainGames = readJSON("brain-games.json").games;
const morning = readJSON("morning.json");
const brainFor = (text) => Object.keys(brainGames).find((k) => text.startsWith(k));
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
// Every step needs its own moving picture: "show" lists one per step, optionally with a short caption ("swap|Change legs").
function checkShow(where, steps, show) {
  if (!Array.isArray(show) || !Array.isArray(steps) || show.length !== steps.length) return fail(where, `"show" must give one picture for each step (${(steps || []).length})`);
  show.forEach((k, i) => {
    if (!FIG.has(k)) fail(where, `step ${i + 1}: picture "${k}" does not exist in assets/figures.js`);
    const cap = String(k).split("|")[1];
    if (cap !== undefined && (!cap.trim() || cap.length > 25)) fail(where, `step ${i + 1}: caption must be 1 to 25 characters`);
  });
}
const LEVEL_IDS = levelsFile.levels.map((l) => l.id);

/* ---- Load and check every activity ---- */
const errors = [];
const fail = (where, msg) => errors.push(`${where}: ${msg}`);
const isText = (v) => typeof v === "string" && v.trim().length > 0;
const isTextList = (v, min = 1) => Array.isArray(v) && v.length >= min && v.every(isText);

const activities = {};
for (const type of Object.keys(tags.types)) {
  const files = fs.readdirSync(path.join(DIR, type)).filter((f) => f.endsWith(".json")).sort();
  for (const file of files) {
    const id = file.replace(/\.json$/, "");
    const where = `activities/${type}/${file}`;
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) fail(where, "file name must be lower-case words joined by hyphens");
    if (activities[id]) { fail(where, `id "${id}" is already used in ${activities[id].type}`); continue; }
    let a;
    try { a = JSON.parse(fs.readFileSync(path.join(DIR, type, file), "utf8")); } catch (e) { fail(where, `not valid JSON (${e.message})`); continue; }
    delete a.$schema;

    const known = ["name", "hook", "summary", "setup", "energy", "focus", "sources", "kit", "contest", "levels", "cues", "safety"];
    Object.keys(a).filter((k) => !known.includes(k)).forEach((k) => fail(where, `unknown field "${k}"`));
    ["name", "hook", "summary", "setup", "safety"].forEach((k) => { if (!isText(a[k])) fail(where, `"${k}" must be text`); });
    if (!a.energy || !isText(a.energy.music) || !isText(a.energy.call)) fail(where, `"energy" needs "music" and "call" (and an optional "twist")`);
    else Object.keys(a.energy).filter((k) => !["music", "call", "twist"].includes(k)).forEach((k) => fail(where, `unknown energy field "${k}"`));
    if (isText(a.hook) && a.hook.split(/\s+/).length > 16) fail(where, `"hook" should be 16 words or fewer`);
    if (!isTextList(a.cues)) fail(where, `"cues" must list at least one cue`);
    if (!Array.isArray(a.kit) || !a.kit.every(isText)) fail(where, `"kit" must be a list of text`);
    if (!isTextList(a.focus)) fail(where, `"focus" must list at least one of: ${Object.keys(tags.focus).join(", ")}`);
    else a.focus.filter((f) => !tags.focus[f]).forEach((f) => fail(where, `unknown focus "${f}"`));
    (a.sources || []).filter((s) => !sources[s]).forEach((s) => fail(where, `unknown source "${s}" (add it to activities/sources.json)`));

    if (type === "contests") {
      const c = a.contest;
      if (!c) fail(where, `contests need a "contest" block`);
      else {
        if (![2, 4].includes(c.teams)) fail(where, `"contest.teams" must be 2 or 4`);
        if (!isText(c.play)) fail(where, `"contest.play" must be text`);
        if (!isText(c.fair)) fail(where, `"contest.fair" must be text`);
      }
    } else if (a.contest) fail(where, `only contests have a "contest" block`);

    if (!a.levels || typeof a.levels !== "object") { fail(where, `"levels" is missing`); continue; }
    Object.keys(a.levels).filter((k) => !LEVEL_IDS.includes(k)).forEach((k) => fail(where, `unknown level "${k}"`));
    for (const lv of LEVEL_IDS) {
      const v = a.levels[lv];
      const w = `${where} > ${lv}`;
      if (!v) { fail(where, `missing the "${lv}" version`); continue; }
      Object.keys(v).filter((k) => !["title", "art", "steps", "show", "dose", "score", "harder"].includes(k)).forEach((k) => fail(w, `unknown field "${k}"`));
      if (!isText(v.title)) fail(w, `"title" must be text`);
      if (!isText(v.dose)) fail(w, `"dose" must be text`);
      if (!isTextList(v.steps, 2) || v.steps.length > 6) fail(w, `"steps" must list 2 to 6 steps`);
      if (v.art !== undefined && !FIG(v.art)) fail(w, `picture "${v.art}" does not exist in assets/figures.js`);
      checkShow(w, v.steps, v.show);
      if (!fs.existsSync(path.join(ROOT, "assets", "gif", "steps", `${id}-${lv}.gif`))) fail(w, `no step-by-step GIF; run node scripts/make-gifs.js`);
      ["score", "harder"].forEach((k) => { if (v[k] !== undefined && !isText(v[k])) fail(w, `"${k}" must be text`); });
      if (type === "contests" && !v.art) fail(w, `contests need a picture ("art")`);
      if (v.art && !fs.existsSync(path.join(ROOT, "assets", "gif", `${v.art}.gif`))) fail(w, `no GIF for picture "${v.art}"; run node scripts/make-gifs.js`);
    }
    activities[id] = { id, type, ...a };
  }
}

/* ---- Check the Daily Five ---- */
(() => {
  const where = "activities/daily-five.json";
  if (!isText(dailyFive.name) || !isText(dailyFive.summary)) fail(where, "needs a name and a summary");
  (dailyFive.sources || []).filter((k) => !sources[k]).forEach((k) => fail(where, `unknown source "${k}"`));
  if (!Array.isArray(dailyFive.moves) || dailyFive.moves.length !== 5) fail(where, "needs exactly five moves");
  (dailyFive.moves || []).forEach((m) => {
    if (!isText(m.name) || !isText(m.why)) fail(where, `move "${m.id}" needs a name and a why`);
    if (m.art && !FIG(m.art)) fail(where, `move "${m.id}": picture "${m.art}" does not exist`);
    LEVEL_IDS.forEach((lv) => { if (!isText((m.levels || {})[lv])) fail(where, `move "${m.id}" is missing the ${lv} version`); });
    LEVEL_IDS.forEach((lv) => checkShow(`${where}, move "${m.id}" ${lv}`, [m.levels && m.levels[lv]], [(m.show || {})[lv]]));
  });
  LEVEL_IDS.forEach((lv) => { if (!fs.existsSync(path.join(ROOT, "assets", "gif", "steps", `daily-five-${lv}.gif`))) fail(where, `no step-by-step GIF for ${lv}; run node scripts/make-gifs.js`); });
  Object.entries(dailyFive.stages || {}).forEach(([id, st]) => {
    if (!isText(st.name) || !isText(st.plain)) fail(where, `stage "${id}" needs a name and plain words`);
    LEVEL_IDS.forEach((lv) => { if (!isText((st.dose || {})[lv])) fail(where, `stage "${id}" is missing the ${lv} dose`); });
  });
})();

/* ---- Check the brain games ---- */
Object.entries(brainGames).forEach(([name, g]) => {
  const where = `activities/brain-games.json, ${name}`;
  checkShow(where, g.how, g.show);
  if (!fs.existsSync(path.join(ROOT, "assets", "gif", "steps", `brain-${slug(name)}.gif`))) fail(where, `no step-by-step GIF; run node scripts/make-gifs.js`);
});

["start", "break"].forEach((k) => {
  const where = `activities/morning.json, ${k}`;
  if (!morning[k] || !isText(morning[k].name)) return fail(where, "needs a name");
  checkShow(where, morning[k].how, morning[k].show);
  if (!fs.existsSync(path.join(ROOT, "assets", "gif", "steps", `morning-${k}.gif`))) fail(where, `no step-by-step GIF; run node scripts/make-gifs.js`);
});

/* ---- Check the gyan topics ---- */
Object.entries(gyan).forEach(([id, g]) => {
  const where = `activities/gyan.json, ${id}`;
  if (!isText(g.title) || !isText(g.action)) fail(where, "needs a title and an action");
  if (!isTextList(g.points, 2)) fail(where, "needs at least two talking points");
  if (!["physio", "leader"].includes(g.review)) fail(where, `"review" must be physio or leader`);
  if (!g.ask || !isText(g.ask.q) || !isText(g.ask.a)) fail(where, `"ask" needs a question (q) and an answer (a) to open the talk`);
  if (/\bchai\b/i.test(JSON.stringify(g))) fail(where, "no chai mentions (marketing rule)");
});

/* ---- Check the plan against the activities ---- */
const slotType = { warm: "warmups", game: "contests", cool: "cooldowns" };
const seenDates = new Set();
const seenGyan = {};
Object.entries(PLAN.weeks).forEach(([w, wk]) => { if (!dailyFive.stages[wk.stage]) fail(`assets/plan.js, week ${w}`, `unknown Daily Five stage "${wk.stage}"`); });
PLAN.days.forEach((d, i) => {
  const where = `assets/plan.js, ${d.date}`;
  if (seenDates.has(d.date)) fail(where, "date appears twice");
  if (i && d.date <= PLAN.days[i - 1].date) fail(where, "days must be in date order");
  seenDates.add(d.date);
  if (!PLAN.weeks[d.w]) fail(where, `unknown week "${d.w}"`);
  if (!PLAN.phases[d.phase]) fail(where, `unknown phase "${d.phase}"`);
  if (!PLAN.themes[d.theme]) fail(where, `unknown theme "${d.theme}"`);
  if (!isText(d.win)) fail(where, `"win" (the everyday skill) is missing`);
  if (!isText(d.brain) || !isText(d.open)) fail(where, `"open" and "brain" must be text`);
  else if (!brainFor(d.brain)) fail(where, `brain game "${d.brain}" doesn't start with a game name from activities/brain-games.json`);
  if (!gyan[d.gyan]) fail(where, `gyan "${d.gyan}" is not in activities/gyan.json`);
  else if (seenGyan[d.gyan]) fail(where, `gyan "${d.gyan}" already used on ${seenGyan[d.gyan]}`);
  else seenGyan[d.gyan] = d.date;
  if (/\bchai\b/i.test(JSON.stringify(d))) fail(where, "no chai mentions (marketing rule)");
  for (const [slot, type] of Object.entries(slotType)) {
    const a = activities[d[slot]];
    if (!a) fail(where, `${slot} "${d[slot]}" is not an activity`);
    else if (a.type !== type) fail(where, `${slot} "${d[slot]}" is a ${tags.types[a.type].name.toLowerCase()}, not a ${tags.types[type].name.toLowerCase()}`);
  }
});

/* ---- Variety and training-load rules ---- */
(() => {
  const V = PLAN.variety;
  const gapRule = (field, min, label, exempt = []) => {
    const last = {};
    PLAN.days.forEach((d, i) => {
      const k = d[field];
      if (!exempt.includes(k) && last[k] !== undefined && i - last[k] < min)
        fail(`assets/plan.js, ${d.date}`, `${label} "${k}" comes back after ${i - last[k]} sessions (${PLAN.days[last[k]].date}); the rule is at least ${min}`);
      last[k] = i;
    });
  };
  gapRule("game", V.contest, "contest", V.exempt);
  gapRule("warm", V.warm, "warm-up");
  gapRule("cool", V.cool, "cool-down");
  gapRule("brain", V.brain, "brain game");
  PLAN.days.forEach((d, i) => {
    const p = PLAN.days[i - 1];
    if (p && d.theme === "legs" && p.theme === "legs") fail(`assets/plan.js, ${d.date}`, "two leg-strength mornings in a row; legs need a day between");
    if (p && d.game === p.game) fail(`assets/plan.js, ${d.date}`, "same contest two mornings running");
  });
  /* WHO: strength on 2+ days and balance on 3+ days a week. The Daily Five gives both every day;
     on top of that, each full club week needs 2+ strength contests and 2+ balance contests. */
  Object.keys(PLAN.weeks).forEach((w) => {
    const ds = PLAN.days.filter((d) => String(d.w) === w && d.phase !== "trial"); // the trial week is a taster
    if (ds.length < 6) return;
    const count = (f) => ds.filter((d) => activities[d.game] && activities[d.game].focus.includes(f)).length;
    if (count("strength") < 2) fail(`assets/plan.js, week ${w}`, `only ${count("strength")} strength contests; need 2 or more`);
    if (count("balance") < 2) fail(`assets/plan.js, week ${w}`, `only ${count("balance")} balance contests; need 2 or more`);
  });
})();
PLAN.batches.forEach((b) => { if (!/^\d{2}:\d{2}$/.test(b.start)) fail(`assets/plan.js, batch ${b.id}`, "start must look like 08:30"); });

/* ---- Check the fitness check rules ---- */
(() => {
  const where = "activities/assessment.json";
  const outcomes = ["notEligible", "physioFirst"];
  const testIds = new Set();
  (assessment.screening.questions || []).forEach((q) => {
    if (!isText(q.id) || !isText(q.q)) fail(where, "every screening question needs an id and a question");
    if (!outcomes.includes(q.ifYes)) fail(where, `screening "${q.id}": ifYes must be one of ${outcomes.join(", ")}`);
  });
  (assessment.tests.questions || []).forEach((q) => {
    testIds.add(q.id);
    if (!isText(q.id) || !isText(q.q)) fail(where, "every test needs an id and a question");
    if (!Array.isArray(q.options) || q.options.length < 2) fail(where, `test "${q.id}" needs at least two options`);
    else q.options.forEach((o) => {
      if (!isText(o.label) || typeof o.points !== "number") fail(where, `test "${q.id}": each option needs a label and numeric points`);
      if (o.result !== undefined && o.result !== "notEligible") fail(where, `test "${q.id}": an option's result can only be notEligible`);
    });
  });
  let last = Infinity;
  (assessment.levels || []).forEach((r) => {
    if (!LEVEL_IDS.includes(r.level)) fail(where, `unknown level "${r.level}"`);
    if (typeof r.minScore !== "number" || r.minScore > last) fail(where, "levels must run from hardest to easiest with falling minScore");
    last = r.minScore;
    Object.keys(r.require || {}).filter((k) => !testIds.has(k)).forEach((k) => fail(where, `level "${r.level}" requires unknown test "${k}"`));
  });
  [...LEVEL_IDS, ...outcomes].filter((k) => !isText((assessment.results || {})[k])).forEach((k) => fail(where, `missing result text for "${k}"`));
  if (!isText(assessment.final)) fail(where, `"final" must be text`);
  delete assessment.$comment;
})();

if (errors.length) {
  console.error(`Found ${errors.length} problem${errors.length > 1 ? "s" : ""}:\n  ${errors.join("\n  ")}`);
  process.exit(1);
}

/* Which mornings use each activity, so the library can link to the plan. */
const used = {};
PLAN.days.forEach((d) => Object.keys(slotType).forEach((s) => (used[d[s]] = used[d[s]] || []).push(d.date)));
Object.values(activities).forEach((a) => { a.dates = used[a.id] || []; });

/* ---- Outputs ---- */
const outputs = {};

const library = {
  levels: levelsFile.levels, rules: levelsFile.rules, assessment,
  focus: tags.focus, types: tags.types, sources, activities,
  dailyFive: (({ $comment, ...rest }) => rest)(dailyFive),
  gyan: Object.fromEntries(Object.entries(gyan).map(([id, g]) => [id, { title: g.title, kind: g.kind, ask: g.ask, points: g.points, action: g.action }])),
  brainGames,
  morning: { start: morning.start, break: morning.break },
};
outputs["assets/activities.js"] =
  "/* Generated by scripts/build.js from the files in activities/. Do not edit by hand. */\n" +
  `const LIBRARY = ${JSON.stringify(library, null, 1)};\n` +
  'if (typeof module !== "undefined") module.exports = { LIBRARY };\n';

/* One calendar file per batch. */
const icsEsc = (s) => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
const fold = (line) => {
  const out = [];
  let cur = "";
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch) > 73) { out.push(cur); cur = " " + ch; } else cur += ch;
  }
  out.push(cur);
  return out.join("\r\n");
};
const hhmm = (start, offset) => {
  const [h, m] = start.split(":").map(Number);
  const t = h * 60 + m + offset;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}${String(t % 60).padStart(2, "0")}`;
};
const clock = (start, offset) => { const t = hhmm(start, offset); return `${+t.slice(0, 2)}:${t.slice(2)}`; };
const levelNames = Object.fromEntries(levelsFile.levels.map((l) => [l.id, l.name]));

PLAN.batches.forEach((batch) => {
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", `PRODID:-//Raunak Club//${batch.name}//EN`, "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    `X-WR-CALNAME:Raunak Club, ${batch.name}`, "X-WR-TIMEZONE:Asia/Kolkata",
    "BEGIN:VTIMEZONE", "TZID:Asia/Kolkata", "BEGIN:STANDARD", "DTSTART:19700101T000000",
    "TZOFFSETFROM:+0530", "TZOFFSETTO:+0530", "TZNAME:IST", "END:STANDARD", "END:VTIMEZONE",
  ];
  PLAN.days.forEach((day) => {
    const g = activities[day.game];
    const w = activities[day.warm];
    const c = activities[day.cool];
    const date = day.date.replace(/-/g, "");
    const at = (i) => clock(batch.start, PLAN.slots[i]);
    const text = [
      day.phase === "trial" ? "Free trial week" : `January, week ${day.w}: ${PLAN.weeks[day.w].name}`,
      "",
      `${at(0)}  Namaste and team draw (${g.contest.teams} teams)`,
      `Today trains: ${PLAN.themes[day.theme].name}. Everyday win: ${day.win}.`,
      "",
      `${at(1)}  Warm-up game: ${w.name}${day.game === "know-your-numbers" ? "" : `, then the Daily Five (${dailyFive.stages[PLAN.weeks[day.w].stage].name.toLowerCase()})`}`,
      `${at(2)}  Team contest: ${g.name}`,
      `   How you win: ${g.contest.play}`,
      ...LEVEL_IDS.map((lv) => `   ${levelNames[lv]}: ${g.levels[lv].title}. ${g.levels[lv].dose}${g.levels[lv].score ? " " + g.levels[lv].score : ""}`),
      `${at(3)}  Gupshup and rest`,
      `${at(4)}  Breathe and stretch: ${c.name}`,
      `${at(5)}  Gyan: ${gyan[day.gyan].title}. Then: ${day.brain}`,
      "",
      "Bring: walking shoes, a 500 ml water bottle, a small towel, your own medicines.",
    ].join("\n");
    lines.push(
      "BEGIN:VEVENT",
      `UID:raunaq-${day.date}-${batch.id}@raunaq-club`,
      "DTSTAMP:20261129T000000Z",
      `DTSTART;TZID=Asia/Kolkata:${date}T${hhmm(batch.start, 0)}00`,
      `DTEND;TZID=Asia/Kolkata:${date}T${hhmm(batch.start, PLAN.minutes)}00`,
      `SUMMARY:${icsEsc(`Raunak Club: ${g.name}${day.label ? ` (${day.label})` : ""}`)}`,
      `LOCATION:${icsEsc("Society clubhouse")}`,
      `DESCRIPTION:${icsEsc(text)}`,
      "END:VEVENT",
    );
  });
  lines.push("END:VCALENDAR");
  outputs[`raunak-club-${batch.id}-batch.ics`] = lines.map(fold).join("\r\n") + "\r\n";
});

/* ---- Playbook: printable leader day sheets and the physiotherapist's sign-off pack ---- */
const LVN = levelNames;
const fmtDate = (isoDate) => {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
};
const mdEsc = (t) => String(t).replace(/\|/g, "\\|");
const SLOT_NAMES = ["Namaste and team draw", "Warm-up game and Daily Five", "Team contest", "Gupshup and rest", "Breathe and stretch", "Gyan and brain game"];
const offset = (m) => `+${m} min`;

function levelBlock(a, opts = {}) {
  return LEVEL_IDS.map((lv) => {
    const v = a.levels[lv];
    const lines = [`**${LVN[lv]}: ${v.title}.** ${v.dose}${v.score ? ` *Score:* ${v.score}` : ""}`];
    v.steps.forEach((st, i) => lines.push(`   ${i + 1}. ${st}`));
    if (opts.harder && v.harder) lines.push(`   *Harder (week 4, for anyone who finished the full dose easily last time):* ${v.harder}`);
    lines.push(`   [Every step as a moving picture (GIF)](../assets/gif/steps/${a.id}-${lv}.gif)`);
    return `- ${lines.join("\n")}`;
  }).join("\n");
}

function daySheet(day) {
  const g = activities[day.game], w = activities[day.warm], c = activities[day.cool];
  const wk = PLAN.weeks[day.w];
  const st = dailyFive.stages[wk.stage];
  const checkDay = day.game === "know-your-numbers";
  const g2 = gyan[day.gyan];
  const kit = [...new Set([...w.kit, ...g.kit, ...c.kit, ...(checkDay ? [] : ["A sturdy chair per member in a row, with space to side-step (Daily Five)"])])];
  const out = [];
  out.push(`## ${fmtDate(day.date)}${day.label ? `: ${day.label}` : ""}`, "");
  out.push(`*${day.phase === "trial" ? "Free trial week" : `January week ${day.w}: ${wk.name}`}.* Trains: **${PLAN.themes[day.theme].name}**. Everyday win to say aloud: **${day.win}.**`, "");
  out.push("**Kit to set out before members arrive**", "", ...kit.map((k) => `- [ ] ${k}`), "");
  out.push("| When | Part | What happens |", "| --- | --- | --- |");
  const rows = [
    `${mdEsc(day.open)}. Ribbons drawn level by level into ${g.contest.teams} teams; each team names a captain and an umpire.`,
    `${mdEsc(w.name)} (about 10 min), then ${checkDay ? "no Daily Five today: the checks are the workout." : `the Daily Five, ${mdEsc(st.name.toLowerCase())} stage (5 min).`}`,
    `${mdEsc(g.name)}. ${mdEsc(g.contest.play)}`,
    "Scores on the board, water, gupshup. Assistants note anyone who looked tired or unwell.",
    `${mdEsc(c.name)}.`,
    `Gyan: ${mdEsc(g2.title)}. Then: ${mdEsc(day.brain)}. Umpires award fair-play stars.`,
  ];
  rows.forEach((r, i) => out.push(`| ${offset(PLAN.slots[i])} | ${SLOT_NAMES[i]} | ${r} |`));
  out.push("");
  out.push(`### Warm-up: ${w.name}`, "", `**Say it with energy:** “${w.hook}” Music: ${w.energy.music}.`, "", levelBlock(w), "");
  if (!checkDay) {
    out.push(`### Daily Five: ${st.name}`, "", st.plain, "");
    LEVEL_IDS.forEach((lv) => out.push(`- **${LVN[lv]}:** ${st.dose[lv]}`));
    out.push("", `Moves: ${dailyFive.moves.map((m) => m.name).join(", ")}.${day.date >= "2027-01-04" && new Date(day.date + "T00:00:00Z").getUTCDay() === 1 ? " **Monday: write each member's first-round sit-to-stand count on their card.**" : ""}`, "");
  }
  out.push(`### Team contest: ${g.name}`, "", `**Say it with energy:** “${g.hook}”`, "", `${g.summary} ${g.contest.teams} teams.`, "", `- **Set-up:** ${g.setup}`, `- **Music:** ${g.energy.music}. **Call:** ${g.energy.call}${g.energy.twist ? `. **Twist:** ${g.energy.twist}` : ""}`, `- **How a team wins:** ${g.contest.play}`, `- **Umpires:** ${g.contest.fair}`, "", levelBlock(g, { harder: wk.stage === "push" }), "");
  out.push(`**Say aloud:** ${g.cues.map((x) => `“${x}”`).join(" ")}`, "", `**Safety:** ${g.safety}`, "");
  out.push(`### Breathe and stretch: ${c.name}`, "", `“${c.hook}” Music: ${c.energy.music}.`, "", levelBlock(c), "", `**Safety:** ${c.safety}`, "");
  out.push(`### Gyan: ${g2.title}`, "", `**Open with a show of hands:** ${g2.ask.q} *(Answer: ${g2.ask.a})*`, "", ...g2.points.map((x) => `- ${x}`), "", `**Today’s one action:** ${g2.action}`, "");
  const bg = brainGames[brainFor(day.brain)];
  out.push(`### Brain game: ${day.brain}`, "", ...bg.how.map((x, i) => `${i + 1}. ${x}`), "", `**Win:** ${bg.win}`, ...(bg.examples.length ? ["", `**Ready examples:** ${bg.examples.join(" · ")}`] : []), "", "Keep it light: nobody is put on the spot, and anyone may pass.", "");
  out.push("**After the session:** attendance, stars and team scores on the chart; incident and wellbeing notes in the log; kit packed and counted.", "", "---", "");
  return out.join("\n");
}

const sheetHead = (title, intro) => [
  "<!-- Generated by scripts/build.js from assets/plan.js and activities/. Do not edit by hand. -->",
  `# ${title}`, "", intro, "",
  "Print one morning per page. Timings are minutes after the batch start (see assets/plan.js for batch times). Read the session runbook (playbook/02-session-runbook.md) first.", "", "",
].join("\n");
outputs["playbook/day-sheets-trial-week.md"] = sheetHead("Leader day sheets: free trial week, 25 to 31 December 2026",
  "Everything the leader and the two assistants need for each trial morning: kit, timings, every level of every activity, safety notes, the gyan talk and the brain game.") +
  PLAN.days.filter((d) => d.phase === "trial").map(daySheet).join("\n");
outputs["playbook/day-sheets-january-2027.md"] = sheetHead("Leader day sheets: January 2027",
  "Everything the leader and the two assistants need for each January morning. Sundays are rest days.") +
  PLAN.days.filter((d) => d.phase === "jan").map(daySheet).join("\n");

/* The physiotherapist's sign-off pack. */
(() => {
  const box = "☐ OK  ☐ Change  ☐ Remove";
  const o = [];
  o.push("<!-- Generated by scripts/build.js. Do not edit by hand; change the source files and rebuild. -->",
    "# Physiotherapist review and sign-off pack", "",
    "An interim safety review of everything here was done on 5 December 2026 (see `playbook/05-safety-review.md`), and the changes it called for are already in. When a registered physiotherapist visits (from 15 December), they go through this pack: mark each row OK, Change (write the change in the notes) or Remove, and sign section 7. The team updates the source files, rebuilds and re-prints until every row is OK.", "",
    "**Aim:** countersigned before the trial week starts on 25 December 2026. Review the items marked **in plan** first.", "",
    "## 1. Who may join, and the three levels", "",
    "Source: `activities/assessment.json` and `activities/levels.json`. The fitness check is a self-assessment at home; the physiotherapist confirms each member's level in person.", "",
    "| Screening question | If yes | Review | Notes |", "| --- | --- | --- | --- |");
  assessment.screening.questions.forEach((q) => o.push(`| ${mdEsc(q.q)} | ${q.ifYes === "notEligible" ? "Cannot join" : "Physio first"} | ${box} | |`));
  o.push("", "| Test | Answers (points) | Review | Notes |", "| --- | --- | --- | --- |");
  assessment.tests.questions.forEach((q) => o.push(`| ${mdEsc(q.q)} | ${q.options.map((x) => `${mdEsc(x.label)} (${x.points}${x.result ? ", cannot join" : ""})`).join("; ")} | ${box} | |`));
  o.push("", "| Level | Rule | Review | Notes |", "| --- | --- | --- | --- |");
  assessment.levels.forEach((r) => o.push(`| ${LVN[r.level]} | ${r.minScore}+ points${r.require ? `, and at least ${Object.entries(r.require).map(([k, v]) => `${v} on ${k}`).join(", ")}` : ""} | ${box} | |`));
  levelsFile.levels.forEach((l) => o.push(`| ${l.name} (who) | ${mdEsc(l.who)} Effort: ${mdEsc(l.effort)} | ${box} | |`));
  levelsFile.rules.forEach((r) => o.push(`| Level rule | ${mdEsc(r)} | ${box} | |`));
  o.push("", "## 2. The four checks (baseline, 4 weeks, 12 weeks)", "",
    "Protocol in `playbook/03-numbers-protocol.md`. Confirm the protocol, who may skip which check, and the stop rules.", "",
    `| Item | Review | Notes |`, "| --- | --- | --- |",
    `| Know your numbers: four-station protocol | ${box} | |`,
    `| Exclusions (grip with uncontrolled BP or hand injury; walking check only for members who walk indoors on their own) | ${box} | |`,
    `| Check dates: 28 Dec (taster), 2 Jan (baseline), 28 Jan (4 weeks), week of 22 Mar (12 weeks) | ${box} | |`, "");
  o.push("## 3. The Daily Five (every morning)", "", dailyFive.summary, "", "| Move | Active | Steady | Gentle | Review | Notes |", "| --- | --- | --- | --- | --- | --- |");
  dailyFive.moves.forEach((m) => o.push(`| ${m.name} | ${mdEsc(m.levels.active)} | ${mdEsc(m.levels.steady)} | ${mdEsc(m.levels.gentle)} | ${box} | |`));
  o.push("", "| Stage (weeks) | Active | Steady | Gentle | Review | Notes |", "| --- | --- | --- | --- | --- | --- |");
  Object.entries(dailyFive.stages).forEach(([id, stg]) => {
    const wks = Object.entries(PLAN.weeks).filter(([, wk]) => wk.stage === id).map(([w]) => (w === "t" ? "trial" : `wk ${w}`)).join(", ") || "spare";
    o.push(`| ${stg.name} (${wks}) | ${mdEsc(stg.dose.active)} | ${mdEsc(stg.dose.steady)} | ${mdEsc(stg.dose.gentle)} | ${box} | |`);
  });
  o.push("", `Safety: ${dailyFive.safety}  ${box}`, "");
  const scheduled = new Set(PLAN.days.flatMap((d) => [d.warm, d.game, d.cool]));
  o.push("## 4. Every activity, every level", "",
    "Activities used in the trial week or January are marked **in plan**; review those first. Full steps are in the leader day sheets and on activities.html.", "");
  Object.keys(tags.types).forEach((type) => {
    o.push(`### ${tags.types[type].plural}`, "");
    Object.values(activities).filter((a) => a.type === type).sort((x, y) => x.name.localeCompare(y.name)).forEach((a) => {
      o.push(`#### ${a.name}${scheduled.has(a.id) ? " (in plan)" : ""}`, "", `${a.summary} Focus: ${a.focus.join(", ")}. Kit: ${a.kit.join("; ") || "none"}.`, "",
        "| Level | Version and dose | Review | Notes |", "| --- | --- | --- | --- |");
      LEVEL_IDS.forEach((lv) => { const v = a.levels[lv]; o.push(`| ${LVN[lv]} | ${mdEsc(v.title)}. ${mdEsc(v.steps.join(" "))} *${mdEsc(v.dose)}*${v.harder ? ` Harder: ${mdEsc(v.harder)}` : ""} | ${box} | |`); });
      o.push(`| Safety note | ${mdEsc(a.safety)} | ${box} | |`, "");
    });
  });
  o.push("## 5. Health gyan talks", "", "Only topics marked for physio review are listed. Check every point is accurate, safe and makes no promise of a medical outcome.", "");
  Object.entries(gyan).filter(([, x]) => x.review === "physio").forEach(([id, x]) => {
    const on = PLAN.days.find((d) => d.gyan === id);
    o.push(`#### ${x.title}${on ? ` (${on.date})` : ""}`, "", ...x.points.map((pt) => `- ${pt}`), `- Action: ${x.action}`, "", `${box}  Notes:`, "");
  });
  o.push("## 6. Session safety rules", "", "From `playbook/02-session-runbook.md`, sections 4 and 7: the arrival check, stop rules, BP and diabetes guidance, cold and bad-air rules, and the emergency steps.", "", `${box}  Notes:`, "",
    "## 7. Sign-off", "",
    "I have reviewed sections 1 to 6. With the changes noted, the programme is suitable for the members whose level I have confirmed.", "",
    "| | |", "| --- | --- |", "| Name | |", "| Registration number | |", "| Signature | |", "| Date | |", "");
  outputs["playbook/physio-review.md"] = o.join("\n");
})();

const counts = Object.keys(tags.types).map((t) => `${Object.values(activities).filter((a) => a.type === t).length} ${tags.types[t].plural.toLowerCase()}`).join(", ");
if (CHECK_ONLY) {
  const stale = Object.entries(outputs).filter(([f, body]) => {
    const p = path.join(ROOT, f);
    return !fs.existsSync(p) || fs.readFileSync(p, "utf8") !== body;
  }).map(([f]) => f);
  if (stale.length) {
    console.error(`Out of date: ${stale.join(", ")}. Run: node scripts/build.js`);
    process.exit(1);
  }
  console.log(`All good: ${counts}, ${PLAN.days.length} mornings.`);
} else {
  Object.entries(outputs).forEach(([f, body]) => fs.writeFileSync(path.join(ROOT, f), body));
  console.log(`Checked ${counts} and ${PLAN.days.length} mornings. Wrote ${Object.keys(outputs).join(", ")}.`);
}
