/**
 * Baut pro Ereignis (mind. zwei Evangelien) ein Text-Dossier als Arbeitsgrundlage
 * für die «Achte auf»-Hinweise: Menge-Text Vers für Vers, mit der Marker-Gruppe
 * (gleicher Buchstabe = ähnliche Aussage) und einer Liste der Verse, die keine
 * Entsprechung in einem anderen Evangelium haben.
 *
 * Aufruf: node scripts/build_insight_dossiers.js <ausgabeordner> [aland ...]
 * Ohne Aland-Nummern werden alle Ereignisse mit mind. zwei Evangelien geschrieben.
 * Dazu pro Vers der griechische Text (OpenGNT) und pro Marker-Gruppe die Wortstämme
 * (Lemmata), die nur in einem der parallelen Evangelien vorkommen.
 *
 * Ereignisse mit identischen Stellenangaben (Dubletten bei Aland) werden
 * zusammengefasst; das Dossier nennt alle Nummern.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
global.window = {};
require(path.join(ROOT, "data", "parallels_data.js"));
require(path.join(ROOT, "js", "compare_text.js"));
const SC = window.SYNOPTIC_COMPARE;

const GOSPELS = [
  { key: "matthew", short: "Mt", book: 40 },
  { key: "mark", short: "Mk", book: 41 },
  { key: "luke", short: "Lk", book: 42 },
  { key: "john", short: "Joh", book: 43 },
];

function loadTranslation(file) {
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "translations", "german", file), "utf8"));
  return SC.initFromTranslationData(raw);
}

const menge = loadTranslation("menge.json");

const greekCache = Object.create(null);
function greekWords(book, chapter, verse) {
  const key = book + "/" + chapter;
  if (!(key in greekCache)) {
    const p = path.join(ROOT, "data", "interlinear", "opengnt-gospels", String(book), chapter + ".json");
    greekCache[key] = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")).verses : {};
  }
  return greekCache[key][chapter + ":" + verse] || [];
}

// Häufige Wörter, deren Fehlen oder Vorkommen selten etwas aussagt
const STOP_LEMMAS = new Set(["ὁ", "καί", "δέ", "αὐτός", "γάρ", "ἐν", "εἰς", "τε", "οὖν"]);

function versesFor(g, ref) {
  const ex = SC.expandRefToVerses(ref, g.book, menge.maxV);
  if (!ex.ok) return [];
  return ex.verses.map(function (cv) {
    const key = g.book + ":" + cv[0] + ":" + cv[1];
    const text = menge.idx[key];
    return {
      key: key,
      addr: cv[0] + "," + cv[1],
      text: text == null ? "[fehlt]" : String(text).trim(),
      greek: greekWords(g.book, cv[0], cv[1]),
    };
  });
}

function letterFor(i) {
  return i < 26 ? String.fromCharCode(65 + i) : "Z" + (i - 25);
}

function buildDossier(row, dupes) {
  const markers = (function () {
    const p = path.join(ROOT, "data", "cross_references", row.aland_no + ".json");
    return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : { groups: [] };
  })();
  const groupOf = Object.create(null);
  (markers.groups || []).forEach(function (grp, i) {
    grp.verses.forEach(function (v) {
      groupOf[v] = letterFor(i);
    });
  });

  const active = GOSPELS.filter(function (g) {
    return row["in_" + g.key];
  });
  const lines = [];
  lines.push("# Aland " + [row.aland_no].concat(dupes).join(", ") + ": " + row.title_de);
  lines.push(
    "Stellen: " +
      active
        .map(function (g) {
          return g.short + " " + row["ref_" + g.key];
        })
        .join(" | "),
  );
  lines.push("Hauptbericht (fett bei Aland): " + active.filter((g) => row["bold_" + g.key]).map((g) => g.short).join(", "));
  lines.push("");

  const groupsByGospel = Object.create(null);
  const lemmasByGroup = Object.create(null);
  const unmatched = [];
  active.forEach(function (g) {
    const vs = versesFor(g, row["ref_" + g.key]);
    lines.push("## " + g.short + " " + row["ref_" + g.key]);
    vs.forEach(function (v) {
      const grp = groupOf[v.key];
      if (grp) (groupsByGospel[grp] = groupsByGospel[grp] || new Set()).add(g.short);
      else unmatched.push(g.short + " " + v.addr);
      lines.push("[" + (grp || "-") + "] " + g.short + " " + v.addr + "  " + v.text);
      if (v.greek.length) lines.push("      gr: " + v.greek.map((w) => w.w).join(" "));
      if (grp) {
        const bucket = (lemmasByGroup[grp] = lemmasByGroup[grp] || Object.create(null));
        const set = (bucket[g.short] = bucket[g.short] || new Map());
        v.greek.forEach(function (w) {
          if (!STOP_LEMMAS.has(w.l) && !set.has(w.l)) set.set(w.l, w.w + " «" + (w.gl || w.g || "") + "» " + v.addr);
        });
      }
    });
    lines.push("");
  });

  lines.push("## Marker-Auswertung");
  const groups = Object.keys(groupsByGospel).sort();
  groups.forEach(function (grp) {
    const set = groupsByGospel[grp];
    lines.push("Gruppe " + grp + ": " + Array.from(set).join(", ") + (set.size === 1 ? "  (nur in einem Evangelium)" : ""));
  });
  lines.push("");
  lines.push("## Griechische Wortunterschiede innerhalb gleicher Marker-Gruppen");
  groups.forEach(function (grp) {
    const bucket = lemmasByGroup[grp] || {};
    const shorts = Object.keys(bucket);
    if (shorts.length < 2) return;
    shorts.forEach(function (short) {
      const own = bucket[short];
      const only = [];
      own.forEach(function (label, lemma) {
        const elsewhere = shorts.some((o) => o !== short && bucket[o].has(lemma));
        if (!elsewhere) only.push(label);
      });
      if (only.length) lines.push("Gruppe " + grp + ", nur " + short + ": " + only.join("; "));
    });
  });
  lines.push("Ohne Marker (keine erkannte Entsprechung): " + (unmatched.length ? unmatched.join("; ") : "keine"));
  return lines.join("\n") + "\n";
}

function main() {
  const outDir = process.argv[2];
  if (!outDir) {
    console.error("Aufruf: node scripts/build_insight_dossiers.js <ausgabeordner> [aland ...]");
    process.exit(1);
  }
  const only = new Set(process.argv.slice(3).map(Number));
  fs.mkdirSync(outDir, { recursive: true });

  const bySignature = new Map();
  window.PARALLELS_DATA.forEach(function (row) {
    const active = GOSPELS.filter((g) => row["in_" + g.key]);
    if (active.length < 2) return;
    const sig = GOSPELS.map((g) => (row["in_" + g.key] ? row["ref_" + g.key] : "")).join("|");
    if (!bySignature.has(sig)) bySignature.set(sig, []);
    bySignature.get(sig).push(row);
  });

  const index = [];
  bySignature.forEach(function (rows) {
    const first = rows[0];
    const dupes = rows.slice(1).map((r) => r.aland_no);
    if (only.size && !rows.some((r) => only.has(r.aland_no))) return;
    fs.writeFileSync(path.join(outDir, first.aland_no + ".txt"), buildDossier(first, dupes));
    index.push([first.aland_no].concat(dupes).join(","));
  });
  fs.writeFileSync(path.join(outDir, "_index.txt"), index.join("\n") + "\n");
  console.log(index.length + " Dossiers in " + outDir);
}

main();
