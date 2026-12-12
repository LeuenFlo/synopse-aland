const fs = require("fs");
const path = require("path");

const SOURCE_PATH = path.join(__dirname, "..", "data", "interlinear", "OpenGNT_version3_3.csv");
const TARGET_DIR = path.join(__dirname, "..", "data", "interlinear", "opengnt-gospels");
const BOOK_DESCRIPTION =
  "Kompaktes Interlinear-Artefakt fuer Matthaeus, Markus, Lukas und Johannes. Pro Vers werden die OpenGNT-Worttokens mit Lemma, Morphologie, Strong, Transliteration und knappen Glossen bereitgestellt.";

const BOOKS = {
  40: "Matthew",
  41: "Mark",
  42: "Luke",
  43: "John",
};

function parseBracketGroup(raw) {
  const value = String(raw || "").trim();
  if (!value.startsWith("〔") || !value.endsWith("〕")) return [];
  return value.slice(1, -1).split("｜");
}

function cleanPmMarkup(raw) {
  return String(raw || "")
    .replace(/<\/?pm>/g, "")
    .replace(/¶/g, "")
    .replace(/¬/g, "")
    .replace(/\[\[/g, "[")
    .replace(/\]\]/g, "]")
    .trim();
}

function addOptionalField(target, key, value) {
  if (value == null) return;
  const cleaned = String(value).trim();
  if (!cleaned || cleaned === "-") return;
  target[key] = cleaned;
}

function createBookEntry(bookKey, header, generatedAt) {
  return {
    index: {
      metadata: {
        source_file: "data/interlinear/OpenGNT_version3_3.csv",
        source_header: header,
        generated_at: generatedAt,
        book: Number(bookKey),
        name: BOOKS[bookKey],
        description: BOOK_DESCRIPTION,
      },
      chapters: Object.create(null),
      summary: {
        token_count: 0,
        verse_count: 0,
        chapter_count: 0,
      },
    },
    chapters: Object.create(null),
  };
}

function createChapterEntry(bookKey, chapter, generatedAt) {
  return {
    metadata: {
      generated_at: generatedAt,
      book: Number(bookKey),
      chapter: Number(chapter),
      name: BOOKS[bookKey],
    },
    verses: Object.create(null),
    summary: {
      token_count: 0,
      verse_count: 0,
      max_verse: 0,
    },
  };
}

function sortNumericObject(source) {
  const sorted = Object.create(null);
  Object.keys(source)
    .sort(function (a, b) {
      return Number(a) - Number(b);
    })
    .forEach(function (key) {
      sorted[key] = source[key];
    });
  return sorted;
}

function build() {
  const raw = fs.readFileSync(SOURCE_PATH, "utf8").replace(/^\uFEFF/, "");
  const lines = raw.split(/\r?\n/).filter(Boolean);
  const header = lines.shift() || "";
  const generatedAt = new Date().toISOString();

  const byBook = Object.keys(BOOKS).reduce((acc, key) => {
    acc[key] = createBookEntry(key, header, generatedAt);
    return acc;
  }, Object.create(null));

  lines.forEach((line, index) => {
    const parts = line.split("\t");
    if (parts.length !== 13) {
      throw new Error(`Unexpected column count at line ${index + 2}: ${parts.length}`);
    }

    const clauseId = parts[3];
    const otQuotation = parts[4];
    const reference = parseBracketGroup(parts[6]);
    const ognt = parseBracketGroup(parts[7]);
    const dictionaries = parseBracketGroup(parts[8]);
    const transliteration = parseBracketGroup(parts[9]);
    const glosses = parseBracketGroup(parts[10]);
    const punctuation = parseBracketGroup(parts[11]);

    if (reference.length !== 3) return;

    const book = reference[0];
    if (!Object.prototype.hasOwnProperty.call(BOOKS, book)) return;

    const chapter = Number(reference[1]);
    const verse = Number(reference[2]);
    if (!Number.isFinite(chapter) || !Number.isFinite(verse)) return;

    const bookEntry = byBook[book];
    const chapterKey = String(chapter);
    const verseKey = `${chapter}:${verse}`;
    if (!bookEntry.chapters[chapterKey]) {
      bookEntry.chapters[chapterKey] = createChapterEntry(book, chapter, generatedAt);
      bookEntry.index.chapters[chapterKey] = {
        token_count: 0,
        verse_count: 0,
        max_verse: 0,
      };
      bookEntry.index.summary.chapter_count += 1;
    }

    const chapterEntry = bookEntry.chapters[chapterKey];
    const chapterIndexEntry = bookEntry.index.chapters[chapterKey];
    if (!chapterEntry.verses[verseKey]) {
      chapterEntry.verses[verseKey] = [];
      chapterEntry.summary.verse_count += 1;
      chapterIndexEntry.verse_count += 1;
      bookEntry.index.summary.verse_count += 1;
    }

    const token = {
      w: ognt[2] || ognt[1] || ognt[0] || "",
      l: ognt[3] || "",
      m: ognt[4] || "",
      s: ognt[5] || "",
    };

    addOptionalField(token, "t", transliteration[1] || transliteration[0] || "");
    addOptionalField(token, "g", glosses[1] || glosses[0] || "");
    addOptionalField(token, "gl", glosses[0] || "");
    addOptionalField(token, "lt", glosses[2] || "");
    addOptionalField(token, "st", glosses[3] || "");
    addOptionalField(token, "cl", clauseId);
    addOptionalField(token, "ot", otQuotation);
    addOptionalField(token, "p", cleanPmMarkup(punctuation[0] || ""));
    addOptionalField(token, "q", cleanPmMarkup(punctuation[1] || ""));
    addOptionalField(token, "bd", dictionaries[0] || "");
    addOptionalField(token, "ln", dictionaries[4] || "");

    chapterEntry.verses[verseKey].push(token);
    chapterEntry.summary.token_count += 1;
    chapterEntry.summary.max_verse = Math.max(chapterEntry.summary.max_verse, verse);
    chapterIndexEntry.token_count += 1;
    chapterIndexEntry.max_verse = Math.max(chapterIndexEntry.max_verse, verse);
    bookEntry.index.summary.token_count += 1;
  });

  fs.rmSync(TARGET_DIR, { recursive: true, force: true });
  fs.mkdirSync(TARGET_DIR, { recursive: true });

  Object.keys(byBook).forEach((book) => {
    const bookEntry = byBook[book];
    const bookDir = path.join(TARGET_DIR, String(book));
    const sortedChapters = sortNumericObject(bookEntry.index.chapters);

    bookEntry.index.chapters = sortedChapters;
    fs.mkdirSync(bookDir, { recursive: true });
    fs.writeFileSync(path.join(bookDir, "index.json"), JSON.stringify(bookEntry.index) + "\n", "utf8");

    Object.keys(sortNumericObject(bookEntry.chapters)).forEach((chapterKey) => {
      const chapterEntry = bookEntry.chapters[chapterKey];
      fs.writeFileSync(path.join(bookDir, `${chapterKey}.json`), JSON.stringify(chapterEntry) + "\n", "utf8");
    });
  });
}

build();
