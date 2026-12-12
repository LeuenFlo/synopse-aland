/**
 * Prüft data/insights.json (oder eine andere Datei mit --file):
 * - Liegen die focus-Verse im Stellenbereich des Ereignisses?
 * - Steht jedes griechische Wort aus dem Hinweis im griechischen Text (OpenGNT) des Ereignisses?
 * - Sind Pflichtfelder vorhanden?
 * Mit --show werden Hinweis und focus-Verse in allen deutschen Übersetzungen ausgegeben,
 * damit man den Text gegenlesen kann.
 *
 * Aufruf: node scripts/check_insights.js [--file pfad.json] [--show] [aland ...]
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
global.window = {};
require(path.join(ROOT, "data", "parallels_data.js"));
require(path.join(ROOT, "js", "compare_text.js"));
const SC = window.SYNOPTIC_COMPARE;

const COLS = {
  mt: { key: "matthew", book: 40 },
  mk: { key: "mark", book: 41 },
  lk: { key: "luke", book: 42 },
  jn: { key: "john", book: 43 },
};
const TRANSLATIONS = ["menge", "elberfelder_1905", "luther_1912", "zurcher_1931"];

const args = process.argv.slice(2);
const show = args.includes("--show");
const fileIdx = args.indexOf("--file");
const file = fileIdx !== -1 ? path.resolve(args[fileIdx + 1]) : path.join(ROOT, "data", "insights.json");
const only = new Set(args.filter((a, i) => /^\d+$/.test(a) && args[i - 1] !== "--file"));

const caches = {};
TRANSLATIONS.forEach(function (id) {
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "translations", "german", id + ".json"), "utf8"));
  caches[id] = SC.initFromTranslationData(raw);
});

const greekCache = Object.create(null);
function greekVerse(book, addr) {
  const chapter = addr.split(",")[0];
  const key = book + "/" + chapter;
  if (!(key in greekCache)) {
    const p = path.join(ROOT, "data", "interlinear", "opengnt-gospels", String(book), chapter + ".json");
    greekCache[key] = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")).verses : {};
  }
  return greekCache[key][addr.replace(",", ":")] || [];
}

/** Griechisch ohne Akzente, Kleinschreibung, Schluss-Sigma vereinheitlicht */
function norm(word) {
  return word
    .normalize("NFD")
    .replace(/[̀-ͯ᾽᾿’ʼ']/g, "")
    .toLowerCase()
    .replace(/ς/g, "σ");
}

const GREEK_WORD = /[Ͱ-Ͽἀ-῿]+(?:[᾽’'][Ͱ-Ͽἀ-῿]*)?/g;

function rangeOf(row, cls) {
  const col = COLS[cls];
  if (!row["in_" + col.key]) return [];
  return (SC.expandRefToVerses(row["ref_" + col.key], col.book, caches.menge.maxV).verses || []).map((cv) => cv[0] + "," + cv[1]);
}

const insights = JSON.parse(fs.readFileSync(file, "utf8"));
let problems = 0;
let checked = 0;
function problem(aland, msg) {
  problems++;
  console.log("!!! " + aland + ": " + msg);
}

Object.keys(insights).forEach(function (aland) {
  if (aland.charAt(0) === "_") return;
  if (only.size && !only.has(aland)) return;
  checked++;
  const item = insights[aland];
  const row = window.PARALLELS_DATA.find((r) => r.aland_no === +aland);
  if (!row) return problem(aland, "unbekannte Aland-Nummer");
  if (!item.hint || typeof item.hint !== "string") return problem(aland, "hint fehlt");
  if (!item.focus || !Object.keys(item.focus).length) problem(aland, "focus fehlt");

  // focus-Verse im Stellenbereich?
  const greekNorms = new Set();
  Object.keys(COLS).forEach(function (cls) {
    rangeOf(row, cls).forEach(function (addr) {
      greekVerse(COLS[cls].book, addr).forEach((w) => greekNorms.add(norm(w.w)));
    });
  });
  Object.keys(item.focus || {}).forEach(function (cls) {
    if (!COLS[cls]) return problem(aland, "unbekanntes Evangelium «" + cls + "»");
    const inRange = new Set(rangeOf(row, cls));
    (item.focus[cls] || []).forEach(function (addr) {
      if (!inRange.has(addr)) problem(aland, cls + " " + addr + " liegt nicht im Stellenbereich");
    });
  });

  // griechische Wörter im Hinweis vorhanden?
  const texts = [item.hint, item.card && item.card.title, item.card && item.card.text].filter(Boolean).join(" ");
  (texts.match(GREEK_WORD) || []).forEach(function (word) {
    if (!greekNorms.has(norm(word))) problem(aland, "griechisches Wort «" + word + "» steht nicht im Text des Ereignisses");
  });

  if (show) {
    console.log("\n=== " + aland + " " + row.title_de);
    console.log("Achte auf " + item.hint);
    if (item.card) console.log("Karte: " + item.card.title + " – " + item.card.text);
    Object.keys(item.focus || {}).forEach(function (cls) {
      (item.focus[cls] || []).forEach(function (addr) {
        console.log("  " + cls + " " + addr);
        TRANSLATIONS.forEach(function (id) {
          const text = caches[id].idx[COLS[cls].book + ":" + addr.replace(",", ":")];
          console.log("     " + id.padEnd(17) + (text == null ? "—" : String(text).trim()));
        });
        console.log("     " + "griechisch".padEnd(17) + greekVerse(COLS[cls].book, addr).map((w) => w.w).join(" "));
      });
    });
  }
});
console.log("\n" + checked + " Einträge geprüft, " + (problems ? problems + " Problem(e)" : "keine Probleme") + ".");
process.exitCode = problems ? 1 : 0;
