/**
 * Karten «Zum Ausprobieren»: geführte Einstiege im Leerzustand der Suche.
 * Texte: js/i18n/de.js und en.js unter home.discover; andere Sprachen fallen auf Englisch zurück.
 */
(function () {
  // aland: Ereignisnummer, die beim Klick geöffnet wird; gospels: beteiligte Evangelien;
  // focus: Verse («Kapitel,Vers») je Spalte, die im Vergleichsfenster hervorgehoben werden;
  // quotes: optionale Zitatzeilen auf der Karte (Text unter cards.<id>.quotes.<erstes Kürzel>).
  // Je sechs Karten bilden einen Satz; «Andere Beispiele zeigen» wechselt zum nächsten.
  var CARDS = [
    {
      id: "lastWords", aland: 347, gospels: ["mt", "mk", "lk", "jn"],
      focus: { mt: ["27,46"], mk: ["15,34"], lk: ["23,46"], jn: ["19,30"] },
      quotes: [["mt", "mk"], ["lk"], ["jn"]],
    },
    {
      id: "emptyTomb", aland: 352, gospels: ["mt", "mk", "lk", "jn"],
      focus: { mt: ["28,2", "28,5"], mk: ["16,5"], lk: ["24,4"], jn: ["20,12"] },
    },
    {
      id: "lordsPrayer", aland: 185, gospels: ["mt", "lk"],
      focus: { mt: ["6,10", "6,13"], lk: ["11,2", "11,4"] },
    },
    {
      id: "temple", aland: 25, gospels: ["mt", "mk", "lk", "jn"],
      focus: { mt: ["21,12"], mk: ["11,15"], lk: ["19,45"], jn: ["2,14", "2,15"] },
    },
    {
      id: "rooster", aland: 333, gospels: ["mt", "mk", "lk", "jn"],
      focus: { mt: ["26,74"], mk: ["14,72"], lk: ["22,60"], jn: ["18,27"] },
    },
    {
      id: "parables", aland: 123, gospels: ["mt", "mk", "lk"],
      focus: { mt: ["13,13"], mk: ["4,12"], lk: ["8,10"] },
    },
    {
      id: "blind", aland: 264, gospels: ["mt", "mk", "lk"],
      focus: { mt: ["20,29", "20,30"], mk: ["10,46"], lk: ["18,35"] },
    },
    {
      id: "genealogy", aland: 6, gospels: ["mt", "lk"],
      focus: { mt: ["1,16"], lk: ["3,23", "3,24"] },
    },
    {
      id: "richMan", aland: 254, gospels: ["mt", "mk", "lk"],
      focus: { mt: ["19,17"], mk: ["10,18"], lk: ["18,19"] },
    },
    {
      id: "baptism", aland: 18, gospels: ["mt", "mk", "lk", "jn"],
      focus: { mt: ["3,17"], mk: ["1,11"], lk: ["3,22"], jn: ["1,34"] },
    },
    {
      id: "beatitudes", aland: 51, same: [78], gospels: ["mt", "lk"],
      focus: { mt: ["5,3", "5,6"], lk: ["6,20", "6,21"] },
    },
    {
      id: "centurion", aland: 85, gospels: ["mt", "lk", "jn"],
      focus: { mt: ["8,5"], lk: ["7,3", "7,6"] },
    },
  ];
  // Startseite: zuerst sechs Karten, «Weitere Beispiele zeigen» hängt jeweils sechs an
  /* Vielfaches von 4: das Raster hat 4, 2 oder 1 Spalte, so bleibt keine Reihe halb leer */
  var PAGE_SIZE = 8;
  var shownCount = PAGE_SIZE;

  var GOSPEL_SHORT = { mt: "Mt", mk: "Mk", lk: "Lk", jn: "Joh" };

  function readPath(obj, key) {
    return key.split(".").reduce(function (acc, part) {
      return acc && acc[part] != null ? acc[part] : null;
    }, obj);
  }

  function t(key, fallback) {
    var locales = window.SYNOPSE_I18N_LOCALES || {};
    var i18n = window.SYNOPSE_I18N;
    var lang = i18n && typeof i18n.getLang === "function" ? i18n.getLang() : "de";
    var value = readPath(locales[lang], key);
    if (value == null && lang !== "de") value = readPath(locales.en, key);
    if (value == null) value = readPath(locales.de, key);
    return value == null || value === "" ? fallback || "" : value;
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function chipHtml(g) {
    return '<span class="home-discover__chip home-discover__chip--' + g + '">' + GOSPEL_SHORT[g] + "</span>";
  }

  function renderQuotesHtml(card, base) {
    var rows = card.quotes
      .map(function (group) {
        var quote = t(base + "quotes." + group[0]);
        if (!quote) return "";
        return (
          '<span class="home-discover__quote">' +
          '<span class="home-discover__quote-who">' +
          group
            .map(function (g) {
              return '<span class="home-discover__who home-discover__who--' + g + '">' + GOSPEL_SHORT[g] + "</span>";
            })
            .join("") +
          "</span>" +
          '<span class="home-discover__quote-text">«' + escapeHtml(quote) + "»</span>" +
          "</span>"
        );
      })
      .join("");
    return rows ? '<span class="home-discover__quotes">' + rows + "</span>" : "";
  }

  function gospelsOfAland(alandNo) {
    var rows = window.PARALLELS_DATA || [];
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].aland_no === +alandNo) {
        var row = rows[i];
        return ["mt", "mk", "lk", "jn"].filter(function (g, idx) {
          return row["in_" + ["matthew", "mark", "luke", "john"][idx]];
        });
      }
    }
    return [];
  }

  /** Alle Karten in Anzeigereihenfolge: zuerst die ausgewählten, dann die aus insights.json (nur Deutsch). */
  function cardPool() {
    var pool = CARDS.map(function (card) {
      var base = "home.discover.cards." + card.id + ".";
      return {
        aland: card.aland,
        gospels: card.gospels,
        title: t(base + "title"),
        text: t(base + "text"),
        quotes: card.quotes ? renderQuotesHtml(card, base) : "",
      };
    }).filter(function (c) {
      return c.title;
    });
    /* Schaufenster gesetzt: nur diese Ereignisse, in seiner Reihenfolge */
    var showcase = window.SYNOPSE_SHOWCASE && window.SYNOPSE_SHOWCASE.alands;
    if (showcase && showcase.length) {
      var byAland = Object.create(null);
      pool.forEach(function (c) {
        byAland[c.aland] = c;
      });
      var ordered = [];
      showcase.forEach(function (aland) {
        if (byAland[aland]) {
          ordered.push(byAland[aland]);
          return;
        }
        var item = insights && currentLang() === "de" ? insights[String(aland)] : null;
        if (item && item.card && item.card.title) {
          ordered.push({ aland: aland, gospels: gospelsOfAland(aland), title: item.card.title, text: item.card.text || "", quotes: "" });
        }
      });
      return ordered;
    }
    if (insights && currentLang() === "de") {
      var seen = Object.create(null);
      CARDS.forEach(function (c) {
        seen[c.aland] = true;
      });
      Object.keys(insightsOrder).forEach(function (i) {
        var aland = insightsOrder[i];
        var item = insights[aland];
        if (seen[aland] || !item || !item.card || !item.card.title) return;
        seen[aland] = true;
        pool.push({ aland: +aland, gospels: gospelsOfAland(aland), title: item.card.title, text: item.card.text || "", quotes: "" });
      });
    }
    return pool;
  }

  function cardHtml(card, cta) {
    var body = card.quotes || '<span class="home-discover__text">' + escapeHtml(card.text) + "</span>";
    var chips = card.quotes
      ? ""
      : '<span class="home-discover__chips" aria-hidden="true">' + card.gospels.map(chipHtml).join("") + "</span>";
    return (
      '<li class="home-discover__item">' +
      '<a class="home-discover__card" href="/?p=' + card.aland + '" data-discover-aland="' + card.aland + '">' +
      chips +
      '<span class="home-discover__title">' + escapeHtml(card.title) + "</span>" +
      body +
      '<span class="home-discover__cta">' + escapeHtml(cta) + ' <span aria-hidden="true">→</span></span>' +
      "</a></li>"
    );
  }

  function renderCardsHtml() {
    var cta = t("home.discover.cta", "Vergleichen");
    var pool = cardPool();
    if (pool.length > 4) pool = pool.slice(0, pool.length - (pool.length % 4));
    var items = pool.slice(0, shownCount).map(function (card) {
      return cardHtml(card, cta);
    }).join("");
    var more =
      pool.length > shownCount
        ? '<p class="home-discover__more"><button type="button" class="home-discover__more-btn" data-discover-more>' +
          '<span class="home-discover__more-icon" aria-hidden="true">+</span>' +
          escapeHtml(t("home.discover.more", "Weitere Beispiele zeigen")) +
          "</button></p>"
        : "";
    return '<div data-discover-root><ol class="home-discover__grid">' + items + "</ol>" + more + "</div>";
  }

  function cardForAland(alandNo) {
    for (var i = 0; i < CARDS.length; i++) {
      if (CARDS[i].aland === +alandNo || (CARDS[i].same || []).indexOf(+alandNo) !== -1) return CARDS[i];
    }
    return null;
  }

  // Beobachtungen aus data/insights.json (bisher nur Deutsch), nach Aland-Nummer
  var insights = null;
  var insightsOrder = [];
  var insightsReady = fetch("/data/insights.json")
    .then(function (res) {
      return res.ok ? res.json() : {};
    })
    .catch(function () {
      return {};
    })
    .then(function (json) {
      var map = Object.create(null);
      Object.keys(json || {}).forEach(function (key) {
        if (key.charAt(0) === "_") return;
        var item = json[key];
        map[key] = item;
        insightsOrder.push(key);
        (item.same || []).forEach(function (n) {
          map[String(n)] = item;
        });
      });
      insights = map;
      // Startseite schon gezeigt? Dann den Knopf «Weitere» nachreichen.
      var root = document.querySelector("[data-discover-root]");
      if (root) root.outerHTML = renderCardsHtml();
      var dailyHint = document.querySelector("[data-daily-hint]");
      if (dailyHint) dailyHint.innerHTML = dailyHintHtml(dailyHint.getAttribute("data-daily-hint"));
    });

  function currentLang() {
    var i18n = window.SYNOPSE_I18N;
    return i18n && typeof i18n.getLang === "function" ? i18n.getLang() : "de";
  }

  /** { hint, focus } für ein Ereignis: zuerst die Karten, dann insights.json (nur Deutsch). */
  function observationFor(alandNo) {
    var card = cardForAland(alandNo);
    if (card) {
      var cardHint = t("home.discover.cards." + card.id + ".hint");
      if (cardHint) return { hint: cardHint, focus: card.focus };
    }
    if (insights && currentLang() === "de") {
      var item = insights[String(alandNo)];
      if (item && item.hint) return { hint: item.hint, focus: item.focus };
    }
    return null;
  }

  /** Spannender Fakt zum Ereignis aus insights.json (nur Deutsch), sonst "". */
  function factFor(alandNo) {
    if (!insights || currentLang() !== "de") return "";
    var item = insights[String(alandNo)];
    return (item && item.fact) || "";
  }

  /** Zeigt im Vergleichsfenster den Hinweis «Achte auf …», wenn es zum Ereignis eine Beobachtung gibt. */
  function syncHint(el, alandNo) {
    if (!el) return;
    el.dataset.aland = String(alandNo);
    var obs = observationFor(alandNo);
    if (!obs) {
      el.hidden = true;
      el.textContent = "";
      if (!insights) {
        insightsReady.then(function () {
          if (el.dataset.aland === String(alandNo)) syncHint(el, alandNo);
        });
      }
      return;
    }
    var fact = factFor(alandNo);
    el.innerHTML =
      '<span class="compare-modal-hint__obs"><strong class="compare-modal-hint__label">' +
      escapeHtml(t("home.discover.hintLabel", "Achte auf")) + "</strong> " +
      escapeHtml(obs.hint) + "</span>" +
      (fact
        ? '<span class="compare-modal-hint__fact"><strong class="compare-modal-hint__fact-label">' +
          escapeHtml(t("home.discover.factLabel", "Wusstest du?")) + "</strong> " + escapeHtml(fact) + "</span>"
        : "");
    el.hidden = false;
  }

  /** Hebt in einem gefüllten Vergleichsraster die Verse der Beobachtung hervor. */
  function markFocus(grid, alandNo) {
    if (!grid) return;
    var obs = observationFor(alandNo);
    if (!obs && !insights) {
      insightsReady.then(function () {
        if (grid.dataset.filled === "1") markFocus(grid, alandNo);
      });
      return;
    }
    if (!obs || !obs.focus) return;
    Object.keys(obs.focus).forEach(function (cls) {
      var wanted = obs.focus[cls];
      /* lose Spalten oder zugeordnete Abschnitte (js/synopse.parallel.js) */
      grid.querySelectorAll(
        window.SYNOPSE_PARALLEL ? window.SYNOPSE_PARALLEL.linesSelector(cls) : ".text-col." + cls + " .verse-line",
      ).forEach(function (line) {
        var addrEl = line.querySelector(".verse-addr");
        var addr = addrEl ? (addrEl.textContent || "").replace(/\s+/g, "") : "";
        if (wanted.indexOf(addr) !== -1) line.classList.add("verse-line--focus");
      });
    });
  }

  document.addEventListener("click", function (e) {
    var btn = e.target.closest && e.target.closest("[data-discover-more]");
    if (!btn) return;
    var root = btn.closest("[data-discover-root]");
    if (!root) return;
    var firstNew = shownCount;
    shownCount += PAGE_SIZE;
    root.outerHTML = renderCardsHtml();
    var next = document.querySelectorAll("[data-discover-root] .home-discover__card")[firstNew];
    if (next) next.focus({ preventScroll: true });
  });

  /* ---------- Synopse des Tages: data/daily_synopsis.js, ein Ereignis pro Kalendertag ---------- */

  var GOSPEL_KEYS = [
    { cls: "mt", inKey: "in_matthew", refKey: "ref_matthew" },
    { cls: "mk", inKey: "in_mark", refKey: "ref_mark" },
    { cls: "lk", inKey: "in_luke", refKey: "ref_luke" },
    { cls: "jn", inKey: "in_john", refKey: "ref_john" },
  ];

  function rowOfAland(alandNo) {
    var rows = window.PARALLELS_DATA || [];
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].aland_no === +alandNo) return rows[i];
    }
    return null;
  }

  /** Ereignis für ein Datum (Ortszeit): Tag im Jahr als Stelle in der Liste, jedes Jahr dieselbe Folge. */
  function dailyRow(date) {
    /* Schaufenster (data/daily_synopsis.js): ab dem Startdatum jeden Tag das nächste, dann von vorn */
    var showcase = window.SYNOPSE_SHOWCASE;
    if (showcase && showcase.start && showcase.alands && showcase.alands.length) {
      var p = String(showcase.start).split("-");
      var dayIndex = Math.round(
        (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(+p[0], +p[1] - 1, +p[2])) / 86400000,
      );
      var n = showcase.alands.length;
      return rowOfAland(showcase.alands[((dayIndex % n) + n) % n]);
    }
    var list = window.SYNOPSE_DAILY || [];
    if (!list.length) return null;
    var dayOfYear = Math.round(
      (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 1)) / 86400000,
    );
    return rowOfAland(list[dayOfYear % list.length]);
  }

  function formatRef(ref) {
    return String(ref || "")
      .trim()
      .split(/\s+/)
      .map(function (part) {
        return part.replace(/\./g, ",").replace(/-/g, "–");
      })
      .join("; ");
  }

  function dailyHintHtml(alandNo) {
    var obs = observationFor(alandNo);
    if (!obs) return "";
    return (
      '<span class="daily__hint"><strong>' +
      escapeHtml(t("home.discover.hintLabel", "Achte auf")) +
      "</strong> " +
      escapeHtml(obs.hint) +
      "</span>"
    );
  }

  function renderDailyHtml() {
    var today = new Date();
    var row = dailyRow(today);
    if (!row) return "";
    var i18n = window.SYNOPSE_I18N;
    var title = i18n && typeof i18n.getRowTitle === "function" ? i18n.getRowTitle(row) : row.title_de || row.title;
    var dateLabel = "";
    try {
      dateLabel = today.toLocaleDateString(currentLang() === "la" ? "de" : currentLang(), {
        weekday: "long",
        day: "numeric",
        month: "long",
      });
    } catch (e) {
      /* ignore */
    }
    var refs = GOSPEL_KEYS.filter(function (g) {
      return row[g.inKey];
    })
      .map(function (g) {
        return (
          '<span class="daily__ref daily__ref--' + g.cls + '"><span class="daily__dot" aria-hidden="true"></span>' +
          GOSPEL_SHORT[g.cls] + " " + escapeHtml(formatRef(row[g.refKey])) + "</span>"
        );
      })
      .join("");
    return (
      '<section class="daily" aria-labelledby="daily-label">' +
      '<a class="daily__card" href="/?p=' + row.aland_no + '" data-discover-aland="' + row.aland_no + '">' +
      '<span class="daily__eyebrow"><span id="daily-label">' + escapeHtml(t("shell.daily", "Synopse des Tages")) + "</span>" +
      (dateLabel ? '<span class="daily__date">' + escapeHtml(dateLabel) + "</span>" : "") +
      "</span>" +
      '<span class="daily__title">' + escapeHtml(title) + "</span>" +
      '<span class="daily__refs">' + refs + "</span>" +
      '<span data-daily-hint="' + row.aland_no + '">' + dailyHintHtml(row.aland_no) + "</span>" +
      '<span class="daily__cta">' + escapeHtml(t("home.discover.cta", "Vergleichen")) + ' <span aria-hidden="true">→</span></span>' +
      "</a></section>"
    );
  }

  /** Abschnitt mit Überschrift; bookmarksHtml (optional) wird als «Deine Merkliste» davor gesetzt. */
  function renderStartHtml(bookmarksHtml) {
    var welcome = document.getElementById("entry-welcome");
    if (welcome) welcome.textContent = t("shell.welcome", "Willkommen");
    var out = renderDailyHtml();
    if (bookmarksHtml) {
      out +=
        '<section class="entry-block" aria-labelledby="entry-bookmarks-title">' +
        '<h2 class="entry-block__title" id="entry-bookmarks-title">' + escapeHtml(t("js.yourBookmarks", "Deine Merkliste")) + "</h2>" +
        bookmarksHtml +
        "</section>";
    }
    out +=
      '<section class="entry-block" aria-labelledby="entry-try-title">' +
      /* Überschrift nur sichtbar, wenn darüber etwas steht (Synopse des Tages, Merkliste) */
      '<h2 class="entry-block__title' + (out ? "" : " entry-block__title--hidden") + '" id="entry-try-title">' +
      escapeHtml(t("home.discover.heading", "Zum Ausprobieren")) + "</h2>" +
      renderCardsHtml() +
      "</section>";
    return out;
  }

  window.SYNOPSE_DISCOVER = {
    renderStartHtml: renderStartHtml,
    syncHint: syncHint,
    markFocus: markFocus,
  };
})();
