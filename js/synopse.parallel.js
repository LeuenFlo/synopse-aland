/**
 * Darstellung der Synopse:
 *   - "flow":  Evangelien als Spalten mit durchlaufendem Text, ohne Zuordnung (Desktop)
 *   - "table": Evangelien als Spalten, jeder Abschnitt eine gemeinsame Zeile
 *   - "rows":  je Abschnitt die Evangelien untereinander, Kürzel links (Handy)
 * Dazu (rows): fast wortgleiche Zeilen einklappen und einzelne Evangelien ausblenden.
 * Die Verse zur Beobachtung «Achte auf» markiert js/synopse.discover.js (markFocus).
 *
 * Arbeitet auf dem von js/synopse.js gefüllten Raster (.text-col mit .verse-line) und
 * verschiebt dessen Vers-Elemente; Marker und Hervorhebungen daran bleiben erhalten.
 * Die Zuordnung selbst rechnet js/synopse.align.js.
 */
(function () {
  var SAME_THRESHOLD = 0.8;

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function lineAddr(line) {
    var addrEl = line ? line.querySelector(".verse-addr") : null;
    return addrEl ? (addrEl.textContent || "").replace(/\s+/g, "") : "";
  }

  function lineText(line) {
    var clone = line.cloneNode(true);
    var addrEl = clone.querySelector(".verse-addr");
    if (addrEl) addrEl.remove();
    return clone.textContent || "";
  }

  /** "4,8–9" oder kapitelübergreifend "4,41–5,1" */
  function rangeLabel(lines) {
    var first = lineAddr(lines[0]);
    var last = lineAddr(lines[lines.length - 1]);
    if (!first || first === last) return first;
    var a = first.split(",");
    var b = last.split(",");
    return a[0] === b[0] ? first + "–" + (b[1] || "") : first + "–" + last;
  }

  function collectColumns(grid, columns) {
    return columns.map(function (meta) {
      var colEl = grid.querySelector('.text-col[data-gospel="' + meta.id + '"]');
      var lines = colEl ? Array.prototype.slice.call(colEl.querySelectorAll(".verse-line")) : [];
      return { meta: meta, colEl: colEl, lines: lines };
    });
  }

  function leadFirst(columns, preferredLeadId) {
    var withText = columns.filter(function (c) {
      return c.lines.length;
    });
    if (withText.length < 2) return null;
    var lead =
      withText.filter(function (c) {
        return c.meta.id === preferredLeadId;
      })[0] || withText[0];
    return [lead].concat(
      columns.filter(function (c) {
        return c !== lead;
      }),
    );
  }

  function stemsOfLines(aligner, lines) {
    return aligner.wordStems(lines.map(lineText).join(" "));
  }

  /** Abschnitte als Listen von {column, lines}; Spalten ohne Verse im Abschnitt fehlen. */
  function segmentParts(aligner, ordered, result) {
    return result.segments.map(function (segment) {
      return ordered
        .filter(function (c) {
          return segment[c.meta.id] && segment[c.meta.id].length;
        })
        .map(function (c) {
          var lines = segment[c.meta.id].map(function (i) {
            return c.lines[i];
          });
          return { column: c, lines: lines, stems: stemsOfLines(aligner, lines) };
        });
    });
  }

  /* ---------- Aufbau ---------- */

  /** Chips zum Ein- und Ausblenden einzelner Evangelien (nur Zeilen-Darstellung). */
  function buildControls(ordered, mode, label) {
    if (mode !== "rows") return null;
    var bar = el("div", "par-controls");
    var chips = el("div", "par-chips");
    chips.setAttribute("role", "group");
    chips.setAttribute("aria-label", label("shell.showGospels", "Evangelien ein- und ausblenden"));
    ordered.forEach(function (c) {
      if (!c.lines.length) return;
      var chip = el("button", "par-chip " + c.meta.cls);
      chip.type = "button";
      chip.setAttribute("data-par-toggle", c.meta.id);
      chip.setAttribute("aria-pressed", "true");
      chip.setAttribute("aria-label", c.meta.label);
      chip.appendChild(el("span", "par-dot"));
      chip.appendChild(document.createTextNode(c.meta.short));
      chips.appendChild(chip);
    });
    bar.appendChild(chips);
    return bar;
  }

  function buildFoot(ordered) {
    var foot = el("p", "par-foot");
    ordered.forEach(function (c) {
      var link = c.colEl ? c.colEl.querySelector(".text-col-context-link") : null;
      if (!link) return;
      link.textContent = c.meta.label + " · " + link.textContent;
      foot.appendChild(link);
    });
    return foot.childNodes.length ? foot : null;
  }

  function buildRowLine(c, lines, sameAsLabel) {
    var row = el("div", "par-line " + c.meta.cls);
    row.setAttribute("data-par-gospel", c.meta.id);
    row.appendChild(el("span", "par-line__ref", c.meta.short + (lines.length ? " " + rangeLabel(lines) : "")));
    var body = el("div", "par-line__body");
    var text = el("div", "par-line__text");
    lines.forEach(function (line, index) {
      if (index) text.appendChild(document.createTextNode(" "));
      text.appendChild(line);
    });
    if (sameAsLabel) {
      var same = el("button", "par-line__same", sameAsLabel);
      same.type = "button";
      same.setAttribute("data-par-expand", "");
      same.setAttribute("aria-expanded", "false");
      text.hidden = true;
      body.appendChild(same);
    }
    body.appendChild(text);
    row.appendChild(body);
    return row;
  }

  function buildRows(aligner, ordered, result, label) {
    var lead = ordered[0];
    var wrap = el("div", "par par--rows");
    var segments = segmentParts(aligner, ordered, result);
    segments.forEach(function (parts) {
      if (!parts.length) return;
      var section = el("section", "par-seg");
      parts.forEach(function (part, index) {
        var almostSame =
          parts[0].column === lead && index > 0 && aligner.overlap(parts[0].stems, part.stems) >= SAME_THRESHOLD;
        section.appendChild(
          buildRowLine(
            part.column,
            part.lines,
            almostSame
              ? label("shell.almostSame", "fast wortgleich mit {gospel}", { gospel: lead.meta.label })
              : "",
          ),
        );
      });
      wrap.appendChild(section);
    });
    /* ohne Übereinstimmung mit dem Leittext (oder ohne Verse): als Ganzes ans Ende */
    ordered.forEach(function (c) {
      var unaligned = result.unaligned.indexOf(c.meta.id) !== -1;
      if (!unaligned && c.lines.length) return;
      var section = el("section", "par-seg par-seg--solo");
      var row = buildRowLine(c, unaligned ? c.lines : []);
      if (!unaligned) {
        var bodyEl = c.colEl ? c.colEl.querySelector(".text-col-body") : null;
        var text = row.querySelector(".par-line__text");
        if (bodyEl) {
          while (bodyEl.firstChild) text.appendChild(bodyEl.firstChild);
        }
      }
      section.appendChild(row);
      wrap.appendChild(section);
    });
    return wrap;
  }

  function buildTable(ordered, result) {
    var wrap = el("div", "par par--table");
    wrap.style.setProperty("--par-cols", String(ordered.length));
    var head = el("div", "par-row par-row--head");
    ordered.forEach(function (c) {
      var cell = el("h4", "par-head " + c.meta.cls);
      cell.appendChild(el("span", "par-dot"));
      cell.appendChild(document.createTextNode(c.meta.label + " "));
      cell.appendChild(el("span", "par-head__ref", rangeLabel(c.lines)));
      head.appendChild(cell);
    });
    wrap.appendChild(head);
    result.segments.forEach(function (segment) {
      var row = el("div", "par-row");
      ordered.forEach(function (c) {
        var indexes = segment[c.meta.id] || [];
        var cell = el("div", "par-cell " + c.meta.cls);
        cell.setAttribute("data-par-gospel", c.meta.id);
        if (!indexes.length) {
          cell.classList.add("par-cell--empty");
          cell.textContent = "–";
        } else {
          indexes.forEach(function (i) {
            cell.appendChild(c.lines[i]);
          });
        }
        row.appendChild(cell);
      });
      wrap.appendChild(row);
    });
    return wrap;
  }

  /** Fliesstext: jedes Evangelium als eine Spalte, Verse laufen ohne Zuordnung durch. */
  function buildFlow(ordered) {
    var withText = ordered.filter(function (c) {
      return c.lines.length;
    });
    var wrap = el("div", "par par--table par--flow");
    wrap.style.setProperty("--par-cols", String(withText.length));
    var head = el("div", "par-row par-row--head");
    var row = el("div", "par-row par-row--flow");
    withText.forEach(function (c) {
      var cell = el("h4", "par-head " + c.meta.cls);
      cell.appendChild(el("span", "par-dot"));
      cell.appendChild(document.createTextNode(c.meta.label + " "));
      cell.appendChild(el("span", "par-head__ref", rangeLabel(c.lines)));
      head.appendChild(cell);
      var body = el("div", "par-cell " + c.meta.cls);
      body.setAttribute("data-par-gospel", c.meta.id);
      c.lines.forEach(function (line, index) {
        if (index) body.appendChild(document.createTextNode(" "));
        body.appendChild(line);
      });
      /* «Weiter zum Kontext» direkt unter dem Text, zum Weiterlesen in diesem Evangelium */
      var link = c.colEl ? c.colEl.querySelector(".text-col-context-link") : null;
      if (link) {
        var more = el("p", "par-cell__more");
        more.appendChild(link);
        body.appendChild(more);
      }
      row.appendChild(body);
    });
    wrap.appendChild(head);
    wrap.appendChild(row);
    return wrap;
  }

  /**
   * Baut ein gefülltes Raster um.
   * @param {Element} grid
   * @param {{id: string, cls: string, label: string, short: string}[]} columns  vorhandene Evangelien
   * @param {{mode: "rows"|"table"|"flow", preferredLeadId?: string, label?: Function}} options
   * @returns {boolean} false, wenn das Raster unverändert bleibt (Spalten wie bisher)
   */
  function layout(grid, columns, options) {
    var aligner = window.SYNOPSE_ALIGN;
    if (!grid || !aligner) return false;
    var label =
      options.label ||
      function (_, fallback) {
        return fallback;
      };
    var ordered = leadFirst(collectColumns(grid, columns), options.preferredLeadId);
    if (!ordered) return false;
    if (options.mode === "flow") {
      /* Reihenfolge wie im Raster (Mt, Mk, Lk, Joh), nicht Leittext zuerst */
      ordered = collectColumns(grid, columns);
      return finishLayout(grid, ordered, buildFlow(ordered), null);
    }
    var result = aligner.buildSegments(
      ordered.map(function (c) {
        return { id: c.meta.id, verses: c.lines.map(lineText) };
      }),
    );
    var everyColumnAligned =
      !result.unaligned.length &&
      ordered.every(function (c) {
        return c.lines.length;
      });
    /* Eine Tabelle braucht für jede Spalte eine Zuordnung; sonst bleiben die losen Spalten. */
    if (options.mode === "table" && !everyColumnAligned) return false;

    var body =
      options.mode === "table" ? buildTable(ordered, result) : buildRows(aligner, ordered, result, label);
    return finishLayout(grid, ordered, body, buildControls(ordered, options.mode, label));
  }

  function finishLayout(grid, ordered, body, controls) {
    var foot = buildFoot(ordered);
    ordered.forEach(function (c) {
      if (c.colEl) c.colEl.remove();
    });
    if (controls) grid.appendChild(controls);
    grid.appendChild(body);
    if (foot) grid.appendChild(foot);
    grid.style.gridTemplateColumns = "";
    grid.classList.remove("has-pair-picker", "compare-grid--two");
    grid.classList.add("compare-grid--parallel");
    return true;
  }

  /** Vers-Selektor für andere Module (Hervorhebungen), unabhängig von der Darstellung. */
  function linesSelector(cls) {
    return ".text-col." + cls + " .verse-line, .par-line." + cls + " .verse-line, .par-cell." + cls + " .verse-line";
  }

  document.addEventListener("click", function (e) {
    var chip = e.target.closest("[data-par-toggle]");
    if (chip) {
      var wrap = chip.closest(".compare-grid--parallel");
      var chips = chip.parentNode.querySelectorAll("[data-par-toggle]");
      var pressed = chip.getAttribute("aria-pressed") === "true";
      var visibleCount = Array.prototype.filter.call(chips, function (btn) {
        return btn.getAttribute("aria-pressed") === "true";
      }).length;
      /* mindestens ein Evangelium bleibt sichtbar */
      if (pressed && visibleCount <= 1) return;
      chip.setAttribute("aria-pressed", pressed ? "false" : "true");
      if (wrap) {
        wrap.querySelectorAll('[data-par-gospel="' + chip.getAttribute("data-par-toggle") + '"]').forEach(function (row) {
          row.hidden = pressed;
        });
      }
      return;
    }
    var expand = e.target.closest("[data-par-expand]");
    if (expand) {
      var text = expand.parentNode.querySelector(".par-line__text");
      var open = expand.getAttribute("aria-expanded") === "true";
      expand.setAttribute("aria-expanded", open ? "false" : "true");
      if (text) text.hidden = open;
    }
  });

  window.SYNOPSE_PARALLEL = { layout: layout, linesSelector: linesSelector };
})();
