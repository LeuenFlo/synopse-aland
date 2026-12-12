const fs = require("fs");
const path = require("path");

const SOURCE_PATH = path.join(__dirname, "..", "data", "cross_references.txt");
const TARGET_PATH = path.join(__dirname, "..", "data", "cross_references.json");
const GOSPEL_BOOK_IDS = new Set([40, 41, 42, 43]);

const BOOK_IDS = {
  Gen: 1,
  Exod: 2,
  Lev: 3,
  Num: 4,
  Deut: 5,
  Josh: 6,
  Judg: 7,
  Ruth: 8,
  "1Sam": 9,
  "2Sam": 10,
  "1Kgs": 11,
  "2Kgs": 12,
  "1Chr": 13,
  "2Chr": 14,
  Ezra: 15,
  Neh: 16,
  Esth: 17,
  Job: 18,
  Ps: 19,
  Prov: 20,
  Eccl: 21,
  Song: 22,
  Isa: 23,
  Jer: 24,
  Lam: 25,
  Ezek: 26,
  Dan: 27,
  Hos: 28,
  Joel: 29,
  Amos: 30,
  Obad: 31,
  Jonah: 32,
  Mic: 33,
  Nah: 34,
  Hab: 35,
  Zeph: 36,
  Hag: 37,
  Zech: 38,
  Mal: 39,
  Matt: 40,
  Mark: 41,
  Luke: 42,
  John: 43,
  Acts: 44,
  Rom: 45,
  "1Cor": 46,
  "2Cor": 47,
  Gal: 48,
  Eph: 49,
  Phil: 50,
  Col: 51,
  "1Thess": 52,
  "2Thess": 53,
  "1Tim": 54,
  "2Tim": 55,
  Titus: 56,
  Phlm: 57,
  Heb: 58,
  Jas: 59,
  "1Pet": 60,
  "2Pet": 61,
  "1John": 62,
  "2John": 63,
  "3John": 64,
  Jude: 65,
  Rev: 66,
};

function parsePoint(raw) {
  const match = /^([1-3]?[A-Za-z]+)\.(\d+)\.(\d+)$/.exec(raw);
  if (!match) {
    throw new Error(`Unsupported verse reference: ${raw}`);
  }
  const abbr = match[1];
  const bookId = BOOK_IDS[abbr];
  if (!bookId) {
    throw new Error(`Unknown book abbreviation: ${abbr}`);
  }
  return {
    raw,
    book_abbr: abbr,
    book_id: bookId,
    testament: bookId <= 39 ? "OT" : "NT",
    chapter: Number(match[2]),
    verse: Number(match[3]),
    verse_key: `${bookId}:${Number(match[2])}:${Number(match[3])}`,
  };
}

function parseRange(raw) {
  const parts = raw.split("-");
  if (parts.length === 1) {
    const point = parsePoint(parts[0]);
    return {
      raw,
      is_range: false,
      start: point,
      end: point,
      verse_count: 1,
    };
  }
  if (parts.length === 2) {
    const start = parsePoint(parts[0]);
    const end = parsePoint(parts[1]);
    if (start.book_id !== end.book_id) {
      throw new Error(`Only same-book ranges are supported: ${raw}`);
    }
    return {
      raw,
      is_range: true,
      start,
      end,
      verse_count: start.chapter === end.chapter ? end.verse - start.verse + 1 : null,
    };
  }
  throw new Error(`Unsupported range format: ${raw}`);
}

function build() {
  const lines = fs.readFileSync(SOURCE_PATH, "utf8").trim().split(/\r?\n/);
  const header = lines.shift() || "";
  const groups = Object.create(null);
  const byFromVerseKey = Object.create(null);
  let minVotes = Infinity;
  let maxVotes = -Infinity;
  let negativeVotes = 0;
  let zeroVotes = 0;
  let positiveVotes = 0;
  let sameChapterRanges = 0;
  let crossChapterRanges = 0;

  lines.forEach((line, index) => {
    const parts = line.split("\t");
    if (parts.length < 3) {
      throw new Error(`Invalid line ${index + 2}: ${line}`);
    }
    const [fromRaw, toRaw, votesRaw] = parts;
    const votes = Number(votesRaw);
    if (!Number.isFinite(votes)) {
      throw new Error(`Invalid vote value at line ${index + 2}: ${votesRaw}`);
    }

    const from = parsePoint(fromRaw);
    const to = parseRange(toRaw);
    if (!GOSPEL_BOOK_IDS.has(to.start.book_id) || !GOSPEL_BOOK_IDS.has(to.end.book_id)) {
      return;
    }
    const entry = {
      to,
      votes,
    };

    if (!groups[from.raw]) {
      groups[from.raw] = {
        from,
        references: [],
      };
      byFromVerseKey[from.verse_key] = from.raw;
    }
    groups[from.raw].references.push(entry);

    minVotes = Math.min(minVotes, votes);
    maxVotes = Math.max(maxVotes, votes);
    if (votes < 0) negativeVotes += 1;
    else if (votes === 0) zeroVotes += 1;
    else positiveVotes += 1;

    if (to.is_range) {
      if (to.start.chapter === to.end.chapter) sameChapterRanges += 1;
      else crossChapterRanges += 1;
    }
  });

  Object.keys(groups).forEach((key) => {
    groups[key].references.sort((a, b) => {
      if (b.votes !== a.votes) return b.votes - a.votes;
      return a.to.raw.localeCompare(b.to.raw);
    });
  });

  const totalEntries = Object.values(groups).reduce((sum, item) => sum + item.references.length, 0);

  const output = {
    metadata: {
      source_file: "data/cross_references.txt",
      generated_from: header,
      generated_at: new Date().toISOString(),
      description:
        "Strukturierte Querverweise innerhalb der vier Evangelien. Ausgangsverse und Zielstellen liegen nur in Matthaeus, Markus, Lukas und Johannes; Zielstellen koennen einzelne Verse oder Versbereiche sein.",
    },
    summary: {
      total_entries: totalEntries,
      total_from_verses: Object.keys(groups).length,
      from_books: ["Matt", "Mark", "Luke", "John"],
      to_books: ["Matt", "Mark", "Luke", "John"],
      vote_range: {
        min: minVotes,
        max: maxVotes,
      },
      range_stats: {
        same_chapter_ranges: sameChapterRanges,
        cross_chapter_ranges: crossChapterRanges,
      },
      negative_votes: negativeVotes,
      zero_votes: zeroVotes,
      positive_votes: positiveVotes,
    },
    by_from_verse_key: byFromVerseKey,
    by_from_verse: groups,
  };

  fs.writeFileSync(TARGET_PATH, JSON.stringify(output, null, 2) + "\n", "utf8");
  console.log(`Wrote ${TARGET_PATH}`);
  console.log(`Entries: ${totalEntries}`);
  console.log(`From verses: ${Object.keys(groups).length}`);
}

build();
