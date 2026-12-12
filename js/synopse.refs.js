/**
 * Erkennt Bibelstellen in freier Schreibweise ("lk8,10", "Joh 3,16", "Mt 13,13-15",
 * "Luke 8:10") und bringt sie in die Form, die die Suche versteht ("Lukas 8,10").
 * Wird von Startseite, Ereignisliste und 404-Kurzlinks gemeinsam genutzt.
 */
(function () {
  var BOOKS = {
    matthew: { de: "Matthäus", maxChapter: 28, aliases: ["mt", "mat", "matt", "mth", "matthaus", "matthaeus", "matthew", "matthieu", "matteo", "mateo"] },
    mark: { de: "Markus", maxChapter: 16, aliases: ["mk", "mr", "mrk", "mar", "mark", "markus", "marc", "marco", "marcos"] },
    luke: { de: "Lukas", maxChapter: 24, aliases: ["lk", "lc", "luk", "luke", "lukas", "luc", "luca", "lucas"] },
    john: { de: "Johannes", maxChapter: 21, aliases: ["jn", "joh", "jh", "john", "johannes", "jean", "giovanni", "juan"] },
  };

  function normalizeToken(value) {
    return String(value || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/ß/g, "ss")
      .replace(/[^a-z]/g, "");
  }

  function findBookId(token) {
    var norm = normalizeToken(token);
    if (!norm) return "";
    var ids = Object.keys(BOOKS);
    for (var i = 0; i < ids.length; i++) {
      if (BOOKS[ids[i]].aliases.indexOf(norm) !== -1) return ids[i];
    }
    return "";
  }

  /** @returns {{book: string, chapter: number, verse: number}|null} */
  function parse(raw) {
    var text = String(raw || "")
      .replace(/ /g, " ")
      .trim();
    var match = text.match(/^([^\d\s][^\d]*?)\.?\s*(\d{1,2})(?:\s*[:.,]\s*(\d{1,3})(?:\s*[-–]\s*\d{1,3})?)?\s*$/);
    if (!match) return null;
    var bookId = findBookId(match[1]);
    if (!bookId) return null;
    var chapter = parseInt(match[2], 10);
    var verse = match[3] ? parseInt(match[3], 10) : 0;
    if (chapter < 1 || chapter > BOOKS[bookId].maxChapter) return null;
    return { book: bookId, chapter: chapter, verse: verse };
  }

  function bookLabel(bookId) {
    try {
      var i18n = window.SYNOPSE_I18N;
      var books = i18n && typeof i18n.getVerseSearchBooks === "function" ? i18n.getVerseSearchBooks() : null;
      if (books && books[bookId] && books[bookId].label) return books[bookId].label;
    } catch (e) {
      /* ignore */
    }
    return BOOKS[bookId] ? BOOKS[bookId].de : bookId;
  }

  /** Gibt die Stelle in Suchform zurück ("Lukas 8,10") oder den Text unverändert. */
  function normalizeQuery(raw) {
    var ref = parse(raw);
    if (!ref) return String(raw == null ? "" : raw).trim();
    return bookLabel(ref.book) + " " + ref.chapter + (ref.verse ? "," + ref.verse : "");
  }

  /** URL der Ereignisliste für eine Eingabe; springt bei Versangaben direkt zum Vers. */
  function buildListUrl(raw) {
    var ref = parse(raw);
    var query = normalizeQuery(raw);
    var url = "/";
    if (query) url += "?q=" + encodeURIComponent(query);
    if (ref && ref.verse) url += "#context-verse";
    return url;
  }

  window.SYNOPSE_REFS = {
    parse: parse,
    normalizeQuery: normalizeQuery,
    buildListUrl: buildListUrl,
  };
})();
