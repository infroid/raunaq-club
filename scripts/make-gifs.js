/* Raunak Club — turn the moving pictures in assets/figures.js into GIFs for WhatsApp and print-outs.

     node scripts/make-gifs.js            everything
     node scripts/make-gifs.js singles    only the one-move GIFs (assets/gif/<picture>.gif)
     node scripts/make-gifs.js steps      only the step-by-step GIFs (assets/gif/steps/*.gif)
     node scripts/make-gifs.js steps chair-rise   only the step-by-step GIFs whose name starts with "chair-rise"

   A step-by-step GIF plays every step of one activity level in order: the moving picture, then
   "Step 2 of 4" and the step in words, so a new leader can run it without anyone explaining.
   Made for: every level of every activity, the Daily Five per level, each brain game, and the
   team draw and score break (activities/morning.json).

   Needs Playwright (with Chromium) and Python 3 with Pillow. */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const { chromium } = require("playwright");
const { FIG } = require("../assets/figures.js");

const ROOT = path.join(__dirname, "..");
const A = path.join(ROOT, "activities");
const OUT = path.join(ROOT, "assets", "gif");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "raunak-gif-"));
const [what = "all", only = ""] = process.argv.slice(2);
const readJSON = (f) => JSON.parse(fs.readFileSync(path.join(A, f), "utf8"));
const LV = { active: "Active", steady: "Steady", gentle: "Gentle" };
const LVC = { active: "#2e7d4f", steady: "#f2a900", gentle: "#1f6f8b" };
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const FPS = 6;

/* ---- What to make ---- */
const activities = [];
for (const type of ["warmups", "contests", "cooldowns"]) {
  for (const f of fs.readdirSync(path.join(A, type)).filter((x) => x.endsWith(".json")).sort()) {
    activities.push({ id: f.replace(/\.json$/, ""), ...JSON.parse(fs.readFileSync(path.join(A, type, f), "utf8")) });
  }
}
const five = readJSON("daily-five.json");
const brain = readJSON("brain-games.json").games;
const morning = readJSON("morning.json");

const boards = [];
for (const a of activities) {
  for (const lv of Object.keys(LV)) {
    const v = a.levels[lv];
    boards.push({ file: `${a.id}-${lv}`, title: a.name, sub: v.title, lv, steps: v.steps, show: v.show });
  }
}
for (const lv of Object.keys(LV)) {
  boards.push({ file: `daily-five-${lv}`, title: "Daily Five", sub: "Five moves, every morning", lv,
    steps: five.moves.map((m) => `${m.name}. ${m.levels[lv]}`), show: five.moves.map((m) => m.show[lv]) });
}
for (const [name, g] of Object.entries(brain)) boards.push({ file: `brain-${slug(name)}`, title: name, sub: "Brain game", steps: g.how, show: g.show });
for (const k of ["start", "break"]) {
  const m = morning[k];
  boards.push({ file: `morning-${k}`, title: m.name, sub: "Every morning", steps: m.how.map((t) => t.replace("{teams}", "2 to 4")), show: m.show });
}
const singles = [...new Set([
  ...activities.flatMap((a) => Object.values(a.levels).map((v) => v.art)),
  ...five.moves.map((m) => m.art),
].filter(Boolean))];

/* ---- Drawing ---- */
const fontDir = path.join(ROOT, "marketing", "pamphlet", "fonts");
// Fonts go in as data so the page needs no file or network access.
const face = (fam, file, w) => fs.existsSync(path.join(fontDir, file)) ? `@font-face{font-family:"${fam}";src:url(data:font/ttf;base64,${fs.readFileSync(path.join(fontDir, file)).toString("base64")});font-weight:${w}}` : "";
const CSS = `<style>${face("Lexend", "Lexend-400.ttf", 400)}${face("Lexend", "Lexend-600.ttf", 600)}${face("Bricolage", "Bricolage-800.ttf", 800)}
  body{margin:0;--ink:#102a2b;--rani:#b8245e;font-family:Lexend,sans-serif;color:#102a2b}
  #f{width:360px;background:#fffaf0}
  .hd{background:#102a2b;color:#fff;padding:9px 14px 8px}
  .hd b{display:block;font-family:Bricolage,sans-serif;font-weight:800;font-size:19px;line-height:1.15}
  .hd span{font-size:13px;color:#ffd36b}
  .lv{display:inline-block;border-radius:9px;padding:0 7px;margin-right:6px;color:#fff;font-weight:600}
  .pic{background:#dcebdd;line-height:0}
  .pic svg{width:360px;height:auto}
  .tx{padding:9px 14px;height:104px;font-size:15px;line-height:1.35;overflow:hidden}
  .tx.small{font-size:13.5px}
  .n{display:inline-block;background:#b8245e;color:#fff;border-radius:10px;padding:0 9px;font-weight:600;margin-right:4px}
  .dots{display:flex;gap:5px;padding:0 14px 10px}
  .dots i{flex:1;height:5px;border-radius:3px;background:#cfd8d6}
  .dots i.on{background:#b8245e}</style>`;

async function grab(page, html, dir, startIndex, seconds) {
  await page.setContent(`<html><head>${CSS}</head><body><div id="f">${html}</div></body></html>`);
  await page.evaluate(() => document.fonts.ready);
  const n = Math.max(2, Math.round(seconds * FPS));
  const el = await page.$("#f");
  for (let i = 0; i < n; i++) {
    await page.evaluate((t) => { const s = document.querySelector("svg"); if (s) { s.pauseAnimations(); s.setCurrentTime(t); } }, i / FPS);
    await el.screenshot({ path: path.join(dir, `${String(startIndex + i).padStart(4, "0")}.png`) });
  }
  return n;
}
const durOf = (svg) => Math.max(...[...svg.matchAll(/dur="([\d.]+)s"/g)].map((m) => parseFloat(m[1])), 1);

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 380, height: 700 } });
  const jobs = [];

  if (what === "all" || what === "singles") {
    for (const key of singles) {
      const svg = FIG(key);
      const dur = durOf(svg);
      const dir = path.join(TMP, "single", key);
      fs.mkdirSync(dir, { recursive: true });
      const n = Math.min(40, Math.max(16, Math.round(dur * 10)));
      await page.setContent(`<html><body style="margin:0;background:#dcebdd;--ink:#102a2b;--rani:#b8245e"><div id="f" style="width:400px;line-height:0">${svg}</div></body></html>`);
      for (let i = 0; i < n; i++) {
        await page.evaluate((t) => { const s = document.querySelector("svg"); s.pauseAnimations(); s.setCurrentTime(t); }, (dur * i) / n);
        await (await page.$("#f")).screenshot({ path: path.join(dir, `${String(i).padStart(4, "0")}.png`) });
      }
      jobs.push({ dir, out: path.join(OUT, `${key}.gif`), ms: Math.round((dur / n) * 1000) });
    }
  }

  if (what === "all" || what === "steps") {
    for (const b of boards.filter((x) => x.file.startsWith(only))) {
      const dir = path.join(TMP, "steps", b.file);
      fs.mkdirSync(dir, { recursive: true });
      let k = 0;
      for (let i = 0; i < b.steps.length; i++) {
        const svg = FIG(b.show[i]);
        // Long enough to see the move at least once and read the words: 3.5 to 6 seconds a step.
        const secs = Math.min(6, Math.max(3.5, durOf(svg), b.steps[i].length / 22));
        const head = `<div class="hd"><b>${esc(b.title)}</b><span>${b.lv ? `<i class="lv" style="background:${LVC[b.lv]}">${LV[b.lv]}</i>` : ""}${esc(b.sub)}</span></div>`;
        const dots = `<div class="dots">${b.steps.map((_, j) => `<i class="${j <= i ? "on" : ""}"></i>`).join("")}</div>`;
        const tx = `<div class="tx${b.steps[i].length > 150 ? " small" : ""}"><span class="n">Step ${i + 1} of ${b.steps.length}</span> ${esc(b.steps[i])}</div>`;
        k += await grab(page, `${head}<div class="pic">${svg}</div>${tx}${dots}`, dir, k, secs);
      }
      jobs.push({ dir, out: path.join(OUT, "steps", `${b.file}.gif`), ms: Math.round(1000 / FPS) });
    }
  }
  await browser.close();

  fs.mkdirSync(path.join(OUT, "steps"), { recursive: true });
  const list = path.join(TMP, "jobs.json");
  fs.writeFileSync(list, JSON.stringify(jobs));
  // One shared palette per GIF keeps text crisp and lets unchanged pixels compress away.
  execFileSync("python3", ["-I", "-c", `
import glob, json, os, sys
from PIL import Image
for job in json.load(open(sys.argv[1])):
    files = sorted(glob.glob(os.path.join(job["dir"], "*.png")))
    frames = [Image.open(f).convert("RGB") for f in files]
    w, h = frames[0].size
    sample = Image.new("RGB", (w, h * min(4, len(frames))))
    for i, f in enumerate(frames[:: max(1, len(frames) // 4)][:4]):
        sample.paste(f, (0, h * i))
    pal = sample.quantize(colors=32, method=Image.Quantize.MEDIANCUT)
    out = [f.quantize(palette=pal, dither=Image.Dither.NONE) for f in frames]
    out[0].save(job["out"], save_all=True, append_images=out[1:], duration=job["ms"], loop=0, optimize=True, disposal=1)
`, list], { stdio: "inherit" });
  fs.rmSync(TMP, { recursive: true, force: true });
  console.log(`Wrote ${jobs.length} GIFs to assets/gif/.`);
})();
