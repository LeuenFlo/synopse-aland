/**
 * App-Rahmen der Suchseite: Hauptmenü (oben am Desktop, unten am Handy),
 * Kreuz im Suchfeld, Kapitelpfeile und Wischen zwischen Kapiteln.
 *
 * Kennt keine Synopse-Daten: Was ein Menüpunkt oder ein Kapitelwechsel bewirkt,
 * entscheidet js/synopse.js über die Callbacks.
 */
(function () {
  var NAV_LABELS = {
    discover: { key: "shell.discover", fallback: "Entdecken" },
    read: { key: "shell.read", fallback: "Lesen" },
    search: { key: "shell.search", fallback: "Suche" },
    bookmarks: { key: "shell.bookmarks", fallback: "Merkliste" },
    settings: { key: "shell.settings", fallback: "Einstellungen" },
  };
  var SWIPE_MIN_DISTANCE = 70;
  var SWIPE_EDGE_GUARD = 24;

  function createShell(options) {
    var searchInput = options.searchInput;
    var navEl = document.getElementById("app-nav");
    var clearBtn = document.getElementById("q-clear");
    var label =
      options.label ||
      function (_, fallback) {
        return fallback;
      };

    function sync() {
      var view = options.getView();
      var previous = document.body.getAttribute("data-view");
      /* Startseite <-> Suche: das Suchfeld gleitet an seinen neuen Platz statt zu springen */
      var glide =
        searchInput &&
        previous !== view &&
        (previous === "discover" || previous === "search") &&
        (view === "discover" || view === "search") &&
        typeof searchInput.animate === "function" &&
        !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      var topBefore = glide ? searchInput.getBoundingClientRect().top : 0;
      document.body.setAttribute("data-view", view);
      if (glide) {
        var shift = topBefore - searchInput.getBoundingClientRect().top;
        var mover = searchInput.closest(".liste-page__search") || searchInput;
        if (Math.abs(shift) > 4) {
          mover.animate([{ transform: "translateY(" + shift + "px)" }, { transform: "none" }], {
            duration: 320,
            easing: "cubic-bezier(0.2, 0.7, 0.2, 1)",
          });
        }
      }
      if (navEl) {
        navEl.querySelectorAll("[data-nav]").forEach(function (btn) {
          if (btn.getAttribute("data-nav") === view) btn.setAttribute("aria-current", "page");
          else btn.removeAttribute("aria-current");
        });
      }
      if (clearBtn && searchInput) clearBtn.hidden = !searchInput.value;
    }

    if (navEl) {
      navEl.setAttribute("aria-label", label("shell.menu", "Hauptmenü"));
      Object.keys(NAV_LABELS).forEach(function (id) {
        var el = document.getElementById("app-nav-label-" + id);
        if (el) el.textContent = label(NAV_LABELS[id].key, NAV_LABELS[id].fallback);
      });
      navEl.addEventListener("click", function (e) {
        var btn = e.target.closest("[data-nav]");
        if (btn) options.onNavigate(btn.getAttribute("data-nav"));
      });
    }

    if (clearBtn && searchInput) {
      var clearLabel = label("shell.clearSearch", "Eingabe löschen");
      clearBtn.setAttribute("aria-label", clearLabel);
      clearBtn.title = clearLabel;
      clearBtn.addEventListener("click", function () {
        options.onClearSearch();
      });
      searchInput.addEventListener("input", function () {
        clearBtn.hidden = !searchInput.value;
      });
    }

    document.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-goto-chapter]");
      if (!btn) return;
      var parts = String(btn.getAttribute("data-goto-chapter") || "").split(":");
      var chapter = parseInt(parts[1], 10);
      if (!parts[0] || !chapter) return;
      var isPrev = /--prev/.test(btn.className);
      options.onGotoChapter(parts[0], chapter, isPrev ? "prev" : "next");
    });

    /* Wischen: nach links = nächstes Kapitel, nach rechts = vorheriges */
    var swipeArea = options.swipeArea;
    if (swipeArea) {
      var start = null;
      swipeArea.addEventListener(
        "touchstart",
        function (e) {
          start = null;
          if (e.touches.length !== 1 || !options.canStepChapter()) return;
          var touch = e.touches[0];
          /* Rand frei lassen: dort liegt die Zurück-Geste des Browsers */
          if (touch.clientX < SWIPE_EDGE_GUARD || touch.clientX > window.innerWidth - SWIPE_EDGE_GUARD) return;
          start = { x: touch.clientX, y: touch.clientY };
        },
        { passive: true },
      );
      swipeArea.addEventListener(
        "touchend",
        function (e) {
          if (!start || !e.changedTouches.length) return;
          var touch = e.changedTouches[0];
          var dx = touch.clientX - start.x;
          var dy = touch.clientY - start.y;
          start = null;
          if (Math.abs(dx) < SWIPE_MIN_DISTANCE || Math.abs(dx) < 2 * Math.abs(dy)) return;
          var selection = window.getSelection ? String(window.getSelection()) : "";
          if (selection) return;
          options.onStepChapter(dx < 0 ? 1 : -1);
        },
        { passive: true },
      );
      swipeArea.addEventListener("touchcancel", function () {
        start = null;
      });
    }

    if (window.matchMedia && options.onLayoutChange) {
      var phoneQuery = window.matchMedia("(max-width: 720px)");
      if (phoneQuery.addEventListener) phoneQuery.addEventListener("change", options.onLayoutChange);
      else if (phoneQuery.addListener) phoneQuery.addListener(options.onLayoutChange);
    }

    sync();
    return { sync: sync };
  }

  window.SYNOPSE_SHELL = { createShell: createShell };
})();
