/**
 * Ordnet die Verse paralleler Evangelientexte einander zu, damit sie auf schmalen
 * Bildschirmen abschnittsweise untereinander stehen können.
 *
 * Reine Funktionen ohne DOM: Eingabe sind Verstexte, Ausgabe sind Abschnitte.
 * Die Zuordnung ist eine Heuristik über gemeinsame Wörter (in derselben Übersetzung)
 * und bewahrt die Reihenfolge der Verse in jedem Evangelium.
 */
(function (root) {
  var MIN_SHARED_WORDS = 2;
  var MIN_SIMILARITY = 0.34;
  var STEM_LENGTH = 5;
  var MIN_WORD_LENGTH = 4;

  var NON_LETTERS = /[^a-z\u0370-\u03ff\u1f00-\u1fff]+/;

  function foldText(text) {
    return String(text || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\u00df/g, "ss");
  }

  /** Gekürzter Stamm eines einzelnen Wortes; "" für Wörter, die zu kurz zum Vergleichen sind. */
  function stemOf(word) {
    var pieces = foldText(word).split(NON_LETTERS);
    for (var i = 0; i < pieces.length; i += 1) {
      if (pieces[i].length >= MIN_WORD_LENGTH) return pieces[i].slice(0, STEM_LENGTH);
    }
    return "";
  }

  /** Wörter eines Verses als Menge gekürzter Stämme (sprachunabhängig, auch Griechisch). */
  function wordStems(text) {
    var stems = Object.create(null);
    var count = 0;
    foldText(text)
      .split(NON_LETTERS)
      .forEach(function (word) {
        if (word.length < MIN_WORD_LENGTH) return;
        var stem = word.slice(0, STEM_LENGTH);
        if (!stems[stem]) {
          stems[stem] = true;
          count += 1;
        }
      });
    return { stems: stems, count: count };
  }

  /** Anteil gemeinsamer Stämme an allen Stämmen beider Texte (0 bis 1). */
  function overlap(a, b) {
    var shared = 0;
    for (var stem in a.stems) {
      if (b.stems[stem]) shared += 1;
    }
    var total = a.count + b.count - shared;
    return total ? shared / total : 0;
  }

  function similarity(a, b) {
    if (!a.count || !b.count) return 0;
    var small = a.count <= b.count ? a : b;
    var large = small === a ? b : a;
    var shared = 0;
    for (var stem in small.stems) {
      if (large.stems[stem]) shared += 1;
    }
    if (shared < Math.min(MIN_SHARED_WORDS, small.count)) return 0;
    var score = shared / small.count;
    return score >= MIN_SIMILARITY ? score : 0;
  }

  /**
   * Reihenfolgetreue Zuordnung zweier Versfolgen (gewichtete längste gemeinsame Teilfolge).
   * Ergebnis: Liste von [leadIndex, otherIndex], aufsteigend.
   */
  /**
   * Gewicht eines Verspaars für die Zuordnung: Anzahl gemeinsamer Stämme (0, wenn die Verse
   * nicht als ähnlich gelten). Die Anzahl statt des Anteils, damit ein langer Vers bei dem
   * Vers bleibt, mit dem er am meisten teilt, und nicht bei einem kurzen, den er nur enthält.
   */
  function pairWeight(a, b) {
    if (!similarity(a, b)) return 0;
    var shared = 0;
    for (var stem in a.stems) {
      if (b.stems[stem]) shared += 1;
    }
    return shared;
  }

  function alignPair(leadStems, otherStems) {
    var n = leadStems.length;
    var m = otherStems.length;
    var score = [];
    var i, j;
    for (i = 0; i <= n; i += 1) {
      score.push(new Array(m + 1).fill(0));
    }
    for (i = 1; i <= n; i += 1) {
      for (j = 1; j <= m; j += 1) {
        var best = Math.max(score[i - 1][j], score[i][j - 1]);
        var sim = pairWeight(leadStems[i - 1], otherStems[j - 1]);
        if (sim > 0) best = Math.max(best, score[i - 1][j - 1] + sim);
        score[i][j] = best;
      }
    }
    var pairs = [];
    i = n;
    j = m;
    while (i > 0 && j > 0) {
      var s = pairWeight(leadStems[i - 1], otherStems[j - 1]);
      if (s > 0 && score[i][j] === score[i - 1][j - 1] + s) {
        pairs.push([i - 1, j - 1]);
        i -= 1;
        j -= 1;
      } else if (score[i - 1][j] >= score[i][j - 1]) {
        i -= 1;
      } else {
        j -= 1;
      }
    }
    return pairs.reverse();
  }

  /**
   * Für jeden Vers des anderen Evangeliums der Leitvers, bei dem er steht:
   * zugeordnete Verse bei ihrem Partner, die übrigen beim vorangehenden
   * (am Anfang: beim folgenden) zugeordneten Vers.
   */
  function anchorsFor(pairs, otherLength) {
    var anchors = new Array(otherLength).fill(-1);
    pairs.forEach(function (pair) {
      anchors[pair[1]] = pair[0];
    });
    var j;
    for (j = 1; j < otherLength; j += 1) {
      if (anchors[j] === -1) anchors[j] = anchors[j - 1];
    }
    for (j = otherLength - 2; j >= 0; j -= 1) {
      if (anchors[j] === -1) anchors[j] = anchors[j + 1];
    }
    return anchors;
  }

  /**
   * @param {{id: string, verses: string[]}[]} columns  Leitevangelium zuerst
   * @returns {{segments: Object<string, number[]>[], unaligned: string[]}}
   *   segments: je Abschnitt die Vers-Indizes pro Evangelium (nur Evangelien mit Versen),
   *   unaligned: Evangelien ohne jede Übereinstimmung mit dem Leittext.
   */
  function buildSegments(columns) {
    var lead = columns[0];
    var result = { segments: [], unaligned: [] };
    if (!lead || !lead.verses.length) return result;

    var leadStems = lead.verses.map(wordStems);
    var starts = Object.create(null);
    starts[0] = true;
    var aligned = [];

    columns.slice(1).forEach(function (column) {
      if (!column.verses.length) return;
      var pairs = alignPair(leadStems, column.verses.map(wordStems));
      if (!pairs.length) {
        result.unaligned.push(column.id);
        return;
      }
      var anchors = anchorsFor(pairs, column.verses.length);
      anchors.forEach(function (leadIndex) {
        starts[leadIndex] = true;
      });
      aligned.push({ id: column.id, anchors: anchors });
    });

    var segmentOfLead = [];
    var current = -1;
    lead.verses.forEach(function (_, index) {
      if (starts[index]) {
        current += 1;
        var segment = {};
        segment[lead.id] = [];
        result.segments.push(segment);
      }
      segmentOfLead.push(current);
      result.segments[current][lead.id].push(index);
    });

    aligned.forEach(function (column) {
      column.anchors.forEach(function (leadIndex, verseIndex) {
        var segment = result.segments[segmentOfLead[leadIndex]];
        (segment[column.id] = segment[column.id] || []).push(verseIndex);
      });
    });

    return result;
  }

  var api = {
    buildSegments: buildSegments,
    wordStems: wordStems,
    stemOf: stemOf,
    overlap: overlap,
    similarity: similarity,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SYNOPSE_ALIGN = api;
})(typeof window !== "undefined" ? window : globalThis);
