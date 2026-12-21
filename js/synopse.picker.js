/**
 * Buch- und Kapitelwahl der Leseansicht: ein Fenster mit den vier Evangelien als Liste;
 * das gewählte Buch klappt zu einem Raster seiner Kapitel auf (am Handy als Blatt von unten).
 * Nutzt <dialog> (Fokusfalle und Escape vom Browser).
 */
(function () {
  var CHEVRON =
    '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  var CLOSE =
    '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /**
   * @param {{
   *   getBooks: function(): {id: string, cls: string, label: string, maxChapter: number}[],
   *   getCurrent: function(): {book: string, chapter: number} | null,
   *   onPick: function(bookId: string, chapter: number),
   *   label: function(key: string, fallback: string): string
   * }} options
   */
  function createPicker(options) {
    var dialog = null;
    var openBookId = "";

    function render() {
      var current = options.getCurrent() || {};
      var books = options.getBooks();
      dialog.querySelector(".book-picker__title").textContent = options.label("shell.chooseChapter", "Kapitel wählen");
      dialog
        .querySelector(".book-picker__close")
        .setAttribute("aria-label", options.label("js.close", "Schliessen"));
      dialog.querySelector(".book-picker__books").innerHTML = books
        .map(function (book) {
          var open = book.id === openBookId;
          var chapters = "";
          for (var n = 1; n <= book.maxChapter; n += 1) {
            var isCurrent = book.id === current.book && n === current.chapter;
            chapters +=
              '<button type="button" class="book-picker__chapter' +
              (isCurrent ? " is-current" : "") +
              '" data-pick-book="' +
              book.id +
              '" data-pick-chapter="' +
              n +
              '"' +
              (isCurrent ? ' aria-current="true"' : "") +
              ' aria-label="' +
              escapeHtml(book.label + " " + n) +
              '">' +
              n +
              "</button>";
          }
          return (
            '<section class="book-picker__book ' +
            book.cls +
            (open ? " is-open" : "") +
            '">' +
            '<h3 class="book-picker__book-head"><button type="button" class="book-picker__book-btn" data-pick-toggle="' +
            book.id +
            '" aria-expanded="' +
            (open ? "true" : "false") +
            '">' +
            '<span class="book-picker__dot" aria-hidden="true"></span>' +
            '<span class="book-picker__book-name">' +
            escapeHtml(book.label) +
            "</span>" +
            CHEVRON +
            "</button></h3>" +
            '<div class="book-picker__chapters"' +
            (open ? "" : " hidden") +
            ">" +
            chapters +
            "</div>" +
            "</section>"
          );
        })
        .join("");
    }

    function close() {
      if (dialog && dialog.open) dialog.close();
    }

    function build() {
      dialog = document.createElement("dialog");
      dialog.className = "book-picker";
      dialog.setAttribute("aria-labelledby", "book-picker-title");
      dialog.innerHTML =
        '<div class="book-picker__panel">' +
        '<header class="book-picker__head">' +
        '<h2 class="book-picker__title" id="book-picker-title"></h2>' +
        '<button type="button" class="book-picker__close">' +
        CLOSE +
        "</button>" +
        "</header>" +
        '<div class="book-picker__books"></div>' +
        "</div>";
      document.body.appendChild(dialog);
      dialog.addEventListener("click", function (e) {
        /* Klick neben das Fenster (auf den Hintergrund) schliesst */
        if (e.target === dialog || e.target.closest(".book-picker__close")) {
          close();
          return;
        }
        var toggle = e.target.closest("[data-pick-toggle]");
        if (toggle) {
          var id = toggle.getAttribute("data-pick-toggle");
          openBookId = openBookId === id ? "" : id;
          render();
          var again = dialog.querySelector('[data-pick-toggle="' + id + '"]');
          if (again) {
            again.focus();
            if (openBookId) again.closest(".book-picker__book").scrollIntoView({ block: "nearest" });
          }
          return;
        }
        var chapter = e.target.closest("[data-pick-chapter]");
        if (chapter) {
          close();
          options.onPick(chapter.getAttribute("data-pick-book"), parseInt(chapter.getAttribute("data-pick-chapter"), 10));
        }
      });
    }

    function open() {
      if (!dialog) build();
      var current = options.getCurrent();
      openBookId = current ? current.book : "";
      render();
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
      var target = dialog.querySelector(".book-picker__chapter.is-current") || dialog.querySelector("[data-pick-toggle]");
      if (target) {
        target.focus();
        target.scrollIntoView({ block: "center" });
      }
    }

    return { open: open, close: close };
  }

  window.SYNOPSE_PICKER = { createPicker: createPicker };
})();
