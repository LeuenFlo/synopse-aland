const fs = require("fs");
const path = require("path");

const PRIMARY_SOURCE_MARKER_DIR = path.join(
  __dirname,
  "..",
  "data",
  "verse_markers",
  "translations",
  "elberfelder_1905",
);
const CROSS_REFERENCE_PATH = path.join(__dirname, "..", "data", "cross_references.json");
const TRANSLATION_PATH = path.join(
  __dirname,
  "..",
  "data",
  "translations",
  "german",
  "elberfelder_1905.json",
);
const TARGET_MARKER_DIR = path.join(
  __dirname,
  "..",
  "data",
  "cross_references",
);

const GOSPEL_BOOKS = {
  matthew: 40,
  mark: 41,
  luke: 42,
  john: 43,
};

const MARKER_COLORS = [
  "apricot",
  "blush",
  "fog",
  "mint",
  "lilac",
  "peach",
  "pearl",
  "sage",
  "mauve",
  "sky",
  "sand",
];

const CROSS_REFERENCE_MIN_EDGE = 6;
const MAX_LABEL_PROPAGATION_ROUNDS = 24;
const SOURCE_NAME = "cross_references_chinese_whispers_v1";
const DESCRIPTION =
  "Evangelien-Querverweise: automatisch gruppierte Marker innerhalb dieser Perikope (nur Matthaeus, Markus, Lukas, Johannes). Dieselben Vers-Zuordnungen gelten fuer alle Lesetexte. Kurzlabels vom ersten Vers der Gruppe (Elberfelder 1905).";

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function listJsonFiles(dirPath) {
  if (!fs.existsSync(dirPath)) return [];
  return fs
    .readdirSync(dirPath)
    .filter((fileName) => fileName.endsWith(".json"))
    .sort((left, right) => Number(left.replace(".json", "")) - Number(right.replace(".json", "")));
}

function loadTranslationContext() {
  const translation = readJson(TRANSLATION_PATH);
  const verseTexts = new Map();
  const versesByChapter = new Map();

  translation.forEach((row) => {
    const verseKey = `${row.book}:${row.chapter}:${row.verse}`;
    const chapterKey = `${row.book}:${row.chapter}`;
    verseTexts.set(verseKey, row.text || "");
    if (!versesByChapter.has(chapterKey)) {
      versesByChapter.set(chapterKey, []);
    }
    versesByChapter.get(chapterKey).push(row.verse);
  });

  versesByChapter.forEach((verses) => verses.sort((a, b) => a - b));

  return {
    verseTexts,
    versesByChapter,
  };
}

function parseVerseKey(verseKey) {
  const [bookId, chapter, verse] = String(verseKey).split(":").map(Number);
  return { bookId, chapter, verse };
}

function compareVerseKeys(leftKey, rightKey) {
  const left = parseVerseKey(leftKey);
  const right = parseVerseKey(rightKey);
  if (left.bookId !== right.bookId) return left.bookId - right.bookId;
  if (left.chapter !== right.chapter) return left.chapter - right.chapter;
  return left.verse - right.verse;
}

function expandChapterRange(versesByChapter, bookId, startChapter, startVerse, endChapter, endVerse) {
  const verseKeys = [];
  for (let chapter = startChapter; chapter <= endChapter; chapter += 1) {
    const chapterVerses = versesByChapter.get(`${bookId}:${chapter}`) || [];
    if (!chapterVerses.length) continue;

    const minVerse = chapter === startChapter ? startVerse : chapterVerses[0];
    const maxVerse = chapter === endChapter ? endVerse : chapterVerses[chapterVerses.length - 1];

    chapterVerses.forEach((verse) => {
      if (verse >= minVerse && verse <= maxVerse) {
        verseKeys.push(`${bookId}:${chapter}:${verse}`);
      }
    });
  }
  return verseKeys;
}

function expandPericopeRef(versesByChapter, bookId, rawRef) {
  if (!rawRef) return [];

  const verseKeys = [];
  rawRef
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .forEach((part) => {
      const [startRaw, endRaw] = part.split("-");
      const [startChapter, startVerse] = startRaw.split(".").map(Number);
      if (!endRaw) {
        verseKeys.push(`${bookId}:${startChapter}:${startVerse}`);
        return;
      }

      const endBits = endRaw.split(".").map(Number);
      const endChapter = endBits.length === 1 ? startChapter : endBits[0];
      const endVerse = endBits.length === 1 ? endBits[0] : endBits[1];
      verseKeys.push(...expandChapterRange(versesByChapter, bookId, startChapter, startVerse, endChapter, endVerse));
    });

  return verseKeys;
}

function buildPericopeVerseSet(versesByChapter, refs) {
  const verseSet = new Set();
  Object.entries(GOSPEL_BOOKS).forEach(([name, bookId]) => {
    expandPericopeRef(versesByChapter, bookId, refs[name] || "").forEach((verseKey) => verseSet.add(verseKey));
  });
  return verseSet;
}

function addUndirectedWeight(adjacency, leftKey, rightKey, weight) {
  if (leftKey === rightKey || weight <= 0) return;
  const leftTargets = adjacency.get(leftKey);
  const rightTargets = adjacency.get(rightKey);
  leftTargets.set(rightKey, (leftTargets.get(rightKey) || 0) + weight);
  rightTargets.set(leftKey, (rightTargets.get(leftKey) || 0) + weight);
}

function buildWeightedGraph(crossReferences, versesByChapter, verseSet) {
  const verseKeys = [...verseSet].sort(compareVerseKeys);
  const adjacency = new Map(verseKeys.map((verseKey) => [verseKey, new Map()]));

  verseKeys.forEach((sourceKey) => {
    const sourceRaw = crossReferences.by_from_verse_key[sourceKey];
    if (!sourceRaw) return;

    const sourceEntry = crossReferences.by_from_verse[sourceRaw];
    if (!sourceEntry || !Array.isArray(sourceEntry.references)) return;

    sourceEntry.references.forEach((reference) => {
      if (!reference || typeof reference.votes !== "number" || reference.votes <= 0) return;

      const targetVerseKeys = expandChapterRange(
        versesByChapter,
        reference.to.start.book_id,
        reference.to.start.chapter,
        reference.to.start.verse,
        reference.to.end.chapter,
        reference.to.end.verse,
      );

      if (!targetVerseKeys.length) return;
      const sharedWeight = reference.votes / targetVerseKeys.length;

      targetVerseKeys.forEach((targetKey) => {
        if (verseSet.has(targetKey)) {
          addUndirectedWeight(adjacency, sourceKey, targetKey, sharedWeight);
        }
      });
    });
  });

  return {
    verseKeys,
    adjacency,
  };
}

function weightedDegree(adjacency, verseKey, minEdgeWeight) {
  let degree = 0;
  adjacency.get(verseKey).forEach((weight) => {
    if (weight >= minEdgeWeight) {
      degree += weight;
    }
  });
  return degree;
}

function chooseBestLabel(scores, fallbackLabel) {
  let bestLabel = fallbackLabel;
  let bestScore = -1;

  [...scores.entries()]
    .sort((left, right) => compareVerseKeys(left[0], right[0]))
    .forEach(([label, score]) => {
      if (score > bestScore || (score === bestScore && compareVerseKeys(label, bestLabel) < 0)) {
        bestLabel = label;
        bestScore = score;
      }
    });

  return bestLabel;
}

function clusterVerseKeys(verseKeys, adjacency, minEdgeWeight) {
  const labels = new Map(verseKeys.map((verseKey) => [verseKey, verseKey]));
  const processingOrder = verseKeys
    .slice()
    .sort((leftKey, rightKey) => {
      const leftDegree = weightedDegree(adjacency, leftKey, minEdgeWeight);
      const rightDegree = weightedDegree(adjacency, rightKey, minEdgeWeight);
      if (leftDegree !== rightDegree) return rightDegree - leftDegree;
      return compareVerseKeys(leftKey, rightKey);
    });

  for (let round = 0; round < MAX_LABEL_PROPAGATION_ROUNDS; round += 1) {
    let changed = 0;

    processingOrder.forEach((verseKey) => {
      const scores = new Map();
      adjacency.get(verseKey).forEach((weight, neighborKey) => {
        if (weight < minEdgeWeight) return;
        const label = labels.get(neighborKey);
        scores.set(label, (scores.get(label) || 0) + weight);
      });

      if (!scores.size) return;
      const currentLabel = labels.get(verseKey);
      const nextLabel = chooseBestLabel(scores, currentLabel);
      if (nextLabel !== currentLabel) {
        labels.set(verseKey, nextLabel);
        changed += 1;
      }
    });

    if (!changed) break;
  }

  const groups = Object.create(null);
  verseKeys.forEach((verseKey) => {
    if (weightedDegree(adjacency, verseKey, minEdgeWeight) <= 0) return;
    const label = labels.get(verseKey);
    if (!groups[label]) {
      groups[label] = [];
    }
    groups[label].push(verseKey);
  });

  return Object.values(groups)
    .map((group) => group.sort(compareVerseKeys))
    .filter((group) => group.length >= 2)
    .filter((group) => new Set(group.map((verseKey) => parseVerseKey(verseKey).bookId)).size >= 2)
    .sort((leftGroup, rightGroup) => compareVerseKeys(leftGroup[0], rightGroup[0]));
}

function truncateLabel(text, maxLength) {
  const normalized = String(text || "").replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

function createGroupLabel(verseTexts, verseKeys) {
  const firstVerseKey = verseKeys[0];
  const firstText = verseTexts.get(firstVerseKey) || firstVerseKey;
  return truncateLabel(firstText, 88);
}

function buildGroupsForPericope(crossReferences, versesByChapter, verseTexts, refs) {
  const verseSet = buildPericopeVerseSet(versesByChapter, refs);
  const { verseKeys, adjacency } = buildWeightedGraph(crossReferences, versesByChapter, verseSet);
  const clusteredGroups = clusterVerseKeys(verseKeys, adjacency, CROSS_REFERENCE_MIN_EDGE);

  return clusteredGroups.map((verseGroup, index) => ({
    id: `crossref_${String(index + 1).padStart(2, "0")}`,
    label: createGroupLabel(verseTexts, verseGroup),
    marker: MARKER_COLORS[index % MARKER_COLORS.length],
    verses: verseGroup,
  }));
}

function buildOutputJson(template, groups) {
  return {
    aland_no: template.aland_no,
    title: template.title || "",
    title_de: template.title_de || "",
    description: DESCRIPTION,
    source: SOURCE_NAME,
    translation_reference: "elberfelder_1905",
    refs: {
      matthew: template.refs?.matthew || "",
      mark: template.refs?.mark || "",
      luke: template.refs?.luke || "",
      john: template.refs?.john || "",
    },
    groups,
  };
}

function buildAll() {
  const crossReferences = readJson(CROSS_REFERENCE_PATH);
  const { verseTexts, versesByChapter } = loadTranslationContext();
  const primarySourceFiles = listJsonFiles(PRIMARY_SOURCE_MARKER_DIR);
  const sourceDir = primarySourceFiles.length ? PRIMARY_SOURCE_MARKER_DIR : TARGET_MARKER_DIR;
  const sourceFiles = primarySourceFiles.length ? primarySourceFiles : listJsonFiles(TARGET_MARKER_DIR);

  if (!sourceFiles.length) {
    throw new Error("No pericope templates found for cross-reference marker build.");
  }

  fs.mkdirSync(TARGET_MARKER_DIR, { recursive: true });

  let totalGroups = 0;
  let pericopesWithGroups = 0;
  let maxGroupsInPericope = 0;

  sourceFiles.forEach((fileName) => {
    const template = readJson(path.join(sourceDir, fileName));
    const groups = buildGroupsForPericope(crossReferences, versesByChapter, verseTexts, template.refs || {});
    const outputJson = buildOutputJson(template, groups);
    fs.writeFileSync(
      path.join(TARGET_MARKER_DIR, fileName),
      `${JSON.stringify(outputJson, null, 2)}\n`,
      "utf8",
    );

    totalGroups += groups.length;
    if (groups.length) pericopesWithGroups += 1;
    if (groups.length > maxGroupsInPericope) {
      maxGroupsInPericope = groups.length;
    }
  });

  console.log(`Wrote ${sourceFiles.length} files to ${TARGET_MARKER_DIR}`);
  console.log(`Pericopes with groups: ${pericopesWithGroups}`);
  console.log(`Total groups: ${totalGroups}`);
  console.log(`Max groups in one pericope: ${maxGroupsInPericope}`);
  console.log(`Min pair weight: ${CROSS_REFERENCE_MIN_EDGE}`);
}

buildAll();
