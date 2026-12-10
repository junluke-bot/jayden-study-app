// Iowa Assessments vocabulary quiz app logic.
// Depends on window.WORD_SETS defined in words.js.

(function () {
  "use strict";

  var STORAGE_KEY = "iowaVocabProgress";
  var STREAK_TO_CLEAR = 2;

  var HISTORY_DISPLAY_LIMIT = 20;
  var MATH2_SESSION_LENGTH = 8;

  var homeScreen = document.getElementById("home-screen");
  var quizScreen = document.getElementById("quiz-screen");
  var endScreen = document.getElementById("end-screen");
  var historyScreen = document.getElementById("history-screen");

  var quizState = null;
  var activeHomeTab = "words";
  var quizTimerInterval = null;
  var TIMED_MODES = [
    "math",
    "mathReview",
    "math2",
    "math2Review",
    "math2Adaptive",
    "reading",
    "readingReview"
  ];
  var DAILY_WORDS_LENGTH = 20;

  // ---------- Persistence ----------

  function loadProgress() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw)
        return {
          missedWords: {},
          missedMath: {},
          missedMath2: {},
          missedReading: {},
          missedSocial: {},
          missedScience: {},
          missedDol: {},
          missedSpelling: {},
          missedWordStudy: {},
          history: []
        };
      var parsed = JSON.parse(raw);
      return {
        missedWords: parsed.missedWords || {},
        missedMath: parsed.missedMath || {},
        missedMath2: parsed.missedMath2 || {},
        missedReading: parsed.missedReading || {},
        missedSocial: parsed.missedSocial || {},
        missedScience: parsed.missedScience || {},
        missedDol: parsed.missedDol || {},
        missedSpelling: parsed.missedSpelling || {},
        missedWordStudy: parsed.missedWordStudy || {},
        history: parsed.history || []
      };
    } catch (e) {
      return {
        missedWords: {},
        missedMath: {},
        missedMath2: {},
        missedReading: {},
        missedSocial: {},
        missedScience: {},
        missedDol: {},
        missedSpelling: {},
        missedWordStudy: {},
        history: []
      };
    }
  }

  function saveProgress(progress) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  }

  // ---------- Helpers ----------

  function shuffle(array) {
    var copy = array.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function highlightWord(phrase, word) {
    var pattern = new RegExp("(" + word + ")", "i");
    return phrase.replace(pattern, "<mark>$1</mark>");
  }

  // ---------- Question diagrams (original SVG art, not scans) ----------

  var SVG_NS = "http://www.w3.org/2000/svg";

  function svgEl(tag, attrs) {
    var el = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs || {}).forEach(function (key) {
      el.setAttribute(key, attrs[key]);
    });
    return el;
  }

  function buildCoordGridDiagram(spec) {
    var min = spec.range[0];
    var max = spec.range[1];
    var n = max - min;
    var pad = 26;
    var cell = 32;
    var size = pad * 2 + cell * n;

    function px(x) {
      return pad + (x - min) * cell;
    }
    function py(y) {
      return pad + (max - y) * cell;
    }

    var svg = svgEl("svg", { viewBox: "0 0 " + size + " " + size, class: "diagram-svg" });

    for (var i = 0; i <= n; i++) {
      var gv = min + i;
      var isAxis = gv === 0;
      svg.appendChild(
        svgEl("line", {
          x1: px(gv), y1: py(min), x2: px(gv), y2: py(max),
          stroke: isAxis ? "var(--text)" : "var(--border)",
          "stroke-width": isAxis ? 2 : 1
        })
      );
      svg.appendChild(
        svgEl("line", {
          x1: px(min), y1: py(gv), x2: px(max), y2: py(gv),
          stroke: isAxis ? "var(--text)" : "var(--border)",
          "stroke-width": isAxis ? 2 : 1
        })
      );
    }

    for (var xi = min; xi <= max; xi++) {
      var xLabel = svgEl("text", {
        x: px(xi), y: py(min) + 16, "text-anchor": "middle",
        "font-size": 11, fill: "var(--muted)"
      });
      xLabel.textContent = String(xi);
      svg.appendChild(xLabel);
    }
    for (var yi = min; yi <= max; yi++) {
      var yLabel = svgEl("text", {
        x: px(min) - 10, y: py(yi) + 4, "text-anchor": "end",
        "font-size": 11, fill: "var(--muted)"
      });
      yLabel.textContent = String(yi);
      svg.appendChild(yLabel);
    }

    if (spec.polygon) {
      var polyPts = spec.polygon
        .map(function (pt) {
          return px(pt[0]) + "," + py(pt[1]);
        })
        .join(" ");
      svg.appendChild(
        svgEl("polygon", {
          points: polyPts, fill: "var(--accent)", "fill-opacity": 0.18,
          stroke: "var(--accent-dark)", "stroke-width": 2.5
        })
      );
    }

    (spec.points || []).forEach(function (p) {
      var cx = px(p.x);
      var cy = py(p.y);
      svg.appendChild(svgEl("circle", { cx: cx, cy: cy, r: 5, fill: "var(--accent-dark)" }));
      if (p.label) {
        var labelEl = svgEl("text", {
          x: cx + 9, y: cy - 9, "font-size": 16, "font-weight": 700,
          fill: "var(--accent-dark)"
        });
        labelEl.textContent = p.label;
        svg.appendChild(labelEl);
      }
    });

    return svg;
  }

  function buildLinePlotDiagram(spec) {
    var labels = spec.labels;
    var counts = spec.counts;
    var maxCount = Math.max.apply(null, counts);
    var colWidth = 56;
    var markSize = 16;
    var pad = 20;
    var width = pad * 2 + colWidth * labels.length;
    var topPad = spec.note ? 34 : 12;
    var height = topPad + markSize * maxCount + 40;

    var svg = svgEl("svg", { viewBox: "0 0 " + width + " " + height, class: "diagram-svg" });

    if (spec.note) {
      var noteEl = svgEl("text", {
        x: width / 2, y: 16, "text-anchor": "middle", "font-size": 11.5, fill: "var(--muted)"
      });
      noteEl.textContent = spec.note;
      svg.appendChild(noteEl);
    }

    var baseline = height - 24;
    svg.appendChild(
      svgEl("line", {
        x1: pad, y1: baseline, x2: width - pad, y2: baseline,
        stroke: "var(--text)", "stroke-width": 2
      })
    );

    labels.forEach(function (label, i) {
      var cx = pad + colWidth * i + colWidth / 2;
      var tickLabel = svgEl("text", {
        x: cx, y: baseline + 20, "text-anchor": "middle", "font-size": 13, fill: "var(--text)"
      });
      tickLabel.textContent = String(label);
      svg.appendChild(tickLabel);

      for (var k = 0; k < counts[i]; k++) {
        var cy = baseline - 12 - k * markSize;
        var half = 6;
        svg.appendChild(
          svgEl("line", {
            x1: cx - half, y1: cy - half, x2: cx + half, y2: cy + half,
            stroke: "var(--accent-dark)", "stroke-width": 2.5, "stroke-linecap": "round"
          })
        );
        svg.appendChild(
          svgEl("line", {
            x1: cx - half, y1: cy + half, x2: cx + half, y2: cy - half,
            stroke: "var(--accent-dark)", "stroke-width": 2.5, "stroke-linecap": "round"
          })
        );
      }
    });

    return svg;
  }

  function buildCubeBlockDiagram(spec) {
    var w = spec.width;
    var h = spec.height;
    var d = spec.depth;
    var s = 34;
    var isoX = 22;
    var isoY = 16;
    var pad = 18;

    var totalW = w * s + d * isoX + pad * 2;
    var totalH = h * s + d * isoY + pad * 2;

    var originX = pad + d * isoX;
    var originY = totalH - pad;

    function front(cx, cy) {
      return [originX + cx * s, originY - cy * s];
    }
    function back(pt, cz) {
      return [pt[0] + cz * isoX, pt[1] - cz * isoY];
    }
    function pts(list) {
      return list.map(function (p) { return p[0] + "," + p[1]; }).join(" ");
    }

    var svg = svgEl("svg", { viewBox: "0 0 " + totalW + " " + totalH, class: "diagram-svg" });

    var fbl = front(0, 0), fbr = front(w, 0), ftr = front(w, h), ftl = front(0, h);

    // Top face (lightest — catches the most light)
    svg.appendChild(
      svgEl("polygon", {
        points: pts([ftl, ftr, back(ftr, d), back(ftl, d)]),
        fill: "var(--accent)", "fill-opacity": 0.18, stroke: "var(--accent-dark)", "stroke-width": 2.2
      })
    );
    // Right face (darkest — in shadow)
    svg.appendChild(
      svgEl("polygon", {
        points: pts([fbr, ftr, back(ftr, d), back(fbr, d)]),
        fill: "var(--accent)", "fill-opacity": 0.85, stroke: "var(--accent-dark)", "stroke-width": 2.2
      })
    );
    // Front face (medium)
    svg.appendChild(
      svgEl("polygon", {
        points: pts([fbl, fbr, ftr, ftl]),
        fill: "var(--accent)", "fill-opacity": 0.5, stroke: "var(--accent-dark)", "stroke-width": 2.2
      })
    );

    var gridColor = "var(--accent-dark)";

    for (var cx = 1; cx < w; cx++) {
      var a = front(cx, 0), b = front(cx, h);
      svg.appendChild(svgEl("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: gridColor, "stroke-width": 1.3, "stroke-opacity": 0.8 }));
      var ta = front(cx, h), tb = back(ta, d);
      svg.appendChild(svgEl("line", { x1: ta[0], y1: ta[1], x2: tb[0], y2: tb[1], stroke: gridColor, "stroke-width": 1.3, "stroke-opacity": 0.8 }));
    }
    for (var cy = 1; cy < h; cy++) {
      var c = front(0, cy), e = front(w, cy);
      svg.appendChild(svgEl("line", { x1: c[0], y1: c[1], x2: e[0], y2: e[1], stroke: gridColor, "stroke-width": 1.3, "stroke-opacity": 0.8 }));
      var ra = front(w, cy), rb = back(ra, d);
      svg.appendChild(svgEl("line", { x1: ra[0], y1: ra[1], x2: rb[0], y2: rb[1], stroke: gridColor, "stroke-width": 1.3, "stroke-opacity": 0.8 }));
    }
    for (var cz = 1; cz < d; cz++) {
      var tl = back(front(0, h), cz), tr = back(front(w, h), cz);
      svg.appendChild(svgEl("line", { x1: tl[0], y1: tl[1], x2: tr[0], y2: tr[1], stroke: gridColor, "stroke-width": 1.3, "stroke-opacity": 0.8 }));
      var rt = back(front(w, h), cz), rbm = back(front(w, 0), cz);
      svg.appendChild(svgEl("line", { x1: rt[0], y1: rt[1], x2: rbm[0], y2: rbm[1], stroke: gridColor, "stroke-width": 1.3, "stroke-opacity": 0.8 }));
    }

    return svg;
  }

  function buildCompositeBlocksDiagram(spec) {
    var s = 30;
    var isoX = 20;
    var isoY = 14;
    var pad = 18;

    var blocks = spec.blocks;
    var maxX = 0, maxY = 0, maxD = 0;
    blocks.forEach(function (b) {
      maxX = Math.max(maxX, b.x + b.w);
      maxY = Math.max(maxY, b.y + b.h);
      maxD = Math.max(maxD, b.z + b.d);
    });

    var totalW = maxX * s + maxD * isoX + pad * 2;
    var totalH = maxY * s + maxD * isoY + pad * 2;

    var originX = pad + maxD * isoX;
    var originY = totalH - pad;

    function proj(cx, cy, cz) {
      return [originX + cx * s + cz * isoX, originY - cy * s - cz * isoY];
    }
    function pts(list) {
      return list.map(function (p) { return p[0] + "," + p[1]; }).join(" ");
    }

    var svg = svgEl("svg", { viewBox: "0 0 " + totalW + " " + totalH, class: "diagram-svg" });

    var ordered = blocks.slice().sort(function (a, b) {
      return (a.z - b.z) || (a.y - b.y);
    });

    ordered.forEach(function (b) {
      var x0 = b.x, x1 = b.x + b.w, y0 = b.y, y1 = b.y + b.h, z0 = b.z, z1 = b.z + b.d;

      var fbl = proj(x0, y0, z0), fbr = proj(x1, y0, z0), ftr = proj(x1, y1, z0), ftl = proj(x0, y1, z0);
      var bbr = proj(x1, y0, z1), btr = proj(x1, y1, z1), btl = proj(x0, y1, z1);

      svg.appendChild(
        svgEl("polygon", {
          points: pts([ftl, ftr, btr, btl]),
          fill: "var(--accent)", "fill-opacity": 0.18, stroke: "var(--accent-dark)", "stroke-width": 2.2
        })
      );
      svg.appendChild(
        svgEl("polygon", {
          points: pts([fbr, ftr, btr, bbr]),
          fill: "var(--accent)", "fill-opacity": 0.85, stroke: "var(--accent-dark)", "stroke-width": 2.2
        })
      );
      svg.appendChild(
        svgEl("polygon", {
          points: pts([fbl, fbr, ftr, ftl]),
          fill: "var(--accent)", "fill-opacity": 0.5, stroke: "var(--accent-dark)", "stroke-width": 2.2
        })
      );

      var gridColor = "var(--accent-dark)";
      var cx, cy, cz, a, c, ta, tb, e, f, ra, rb, g, h2, rt, rbm;

      for (cx = x0 + 1; cx < x1; cx++) {
        a = proj(cx, y0, z0); c = proj(cx, y1, z0);
        svg.appendChild(svgEl("line", { x1: a[0], y1: a[1], x2: c[0], y2: c[1], stroke: gridColor, "stroke-width": 1.3, "stroke-opacity": 0.8 }));
        ta = proj(cx, y1, z0); tb = proj(cx, y1, z1);
        svg.appendChild(svgEl("line", { x1: ta[0], y1: ta[1], x2: tb[0], y2: tb[1], stroke: gridColor, "stroke-width": 1.3, "stroke-opacity": 0.8 }));
      }
      for (cy = y0 + 1; cy < y1; cy++) {
        e = proj(x0, cy, z0); f = proj(x1, cy, z0);
        svg.appendChild(svgEl("line", { x1: e[0], y1: e[1], x2: f[0], y2: f[1], stroke: gridColor, "stroke-width": 1.3, "stroke-opacity": 0.8 }));
        ra = proj(x1, cy, z0); rb = proj(x1, cy, z1);
        svg.appendChild(svgEl("line", { x1: ra[0], y1: ra[1], x2: rb[0], y2: rb[1], stroke: gridColor, "stroke-width": 1.3, "stroke-opacity": 0.8 }));
      }
      for (cz = z0 + 1; cz < z1; cz++) {
        g = proj(x0, y1, cz); h2 = proj(x1, y1, cz);
        svg.appendChild(svgEl("line", { x1: g[0], y1: g[1], x2: h2[0], y2: h2[1], stroke: gridColor, "stroke-width": 1.3, "stroke-opacity": 0.8 }));
        rt = proj(x1, y1, cz); rbm = proj(x1, y0, cz);
        svg.appendChild(svgEl("line", { x1: rt[0], y1: rt[1], x2: rbm[0], y2: rbm[1], stroke: gridColor, "stroke-width": 1.3, "stroke-opacity": 0.8 }));
      }
    });

    return svg;
  }

  function buildRhombusDiagram() {
    var svg = svgEl("svg", { viewBox: "0 0 200 140", class: "diagram-svg" });
    svg.appendChild(
      svgEl("polygon", {
        points: "40,115 120,95 143,16 63,36",
        fill: "var(--accent)", "fill-opacity": 0.18, stroke: "var(--accent-dark)", "stroke-width": 2.5
      })
    );
    return svg;
  }

  // Generic polygon shape, built from raw points with optional tick marks
  // (equal-side markers), right-angle corner markers, and side/vertex
  // labels - used for the shape-classification questions (kites,
  // trapezoids, parallelograms, triangles, pentagons, etc.).
  function appendPolygonShape(parent, spec) {
    var pts = spec.points;
    var ptsStr = pts.map(function (p) { return p[0] + "," + p[1]; }).join(" ");
    parent.appendChild(
      svgEl("polygon", {
        points: ptsStr,
        fill: "var(--accent)",
        "fill-opacity": spec.fillOpacity != null ? spec.fillOpacity : 0.18,
        stroke: "var(--accent-dark)",
        "stroke-width": 2.2
      })
    );

    (spec.ticks || []).forEach(function (count, i) {
      if (!count) return;
      var a = pts[i], b = pts[(i + 1) % pts.length];
      var dx = b[0] - a[0], dy = b[1] - a[1];
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      var ux = dx / len, uy = dy / len;
      var nx = -uy, ny = ux;
      var mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      var spacing = 5;
      for (var k = 0; k < count; k++) {
        var offset = (k - (count - 1) / 2) * spacing;
        var cx = mx + ux * offset, cy = my + uy * offset;
        var half = 6;
        parent.appendChild(
          svgEl("line", {
            x1: cx - nx * half, y1: cy - ny * half,
            x2: cx + nx * half, y2: cy + ny * half,
            stroke: "var(--accent-dark)", "stroke-width": 2
          })
        );
      }
    });

    (spec.rightAngles || []).forEach(function (i) {
      var n = pts.length;
      var prev = pts[(i - 1 + n) % n], cur = pts[i], next = pts[(i + 1) % n];
      var v1x = prev[0] - cur[0], v1y = prev[1] - cur[1];
      var v2x = next[0] - cur[0], v2y = next[1] - cur[1];
      var l1 = Math.sqrt(v1x * v1x + v1y * v1y) || 1;
      var l2 = Math.sqrt(v2x * v2x + v2y * v2y) || 1;
      var ux1 = (v1x / l1) * 10, uy1 = (v1y / l1) * 10;
      var ux2 = (v2x / l2) * 10, uy2 = (v2y / l2) * 10;
      var p1 = [cur[0] + ux1, cur[1] + uy1];
      var p2 = [cur[0] + ux1 + ux2, cur[1] + uy1 + uy2];
      var p3 = [cur[0] + ux2, cur[1] + uy2];
      parent.appendChild(
        svgEl("polyline", {
          points: p1[0] + "," + p1[1] + " " + p2[0] + "," + p2[1] + " " + p3[0] + "," + p3[1],
          fill: "none", stroke: "var(--accent-dark)", "stroke-width": 2
        })
      );
    });

    (spec.sideLabels || []).forEach(function (sl) {
      var a = pts[sl.side], b = pts[(sl.side + 1) % pts.length];
      var dx = b[0] - a[0], dy = b[1] - a[1];
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      var nx = -dy / len, ny = dx / len;
      var mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      var pushOut = sl.offset != null ? sl.offset : 16;
      var lx = mx + nx * pushOut, ly = my + ny * pushOut;
      var t = svgEl("text", {
        x: lx, y: ly, "text-anchor": "middle", "font-size": 12, fill: "var(--text)"
      });
      t.textContent = sl.text;
      parent.appendChild(t);
    });

    (spec.vertexLabels || []).forEach(function (vl) {
      var p = pts[vl.index];
      var t = svgEl("text", {
        x: p[0] + (vl.dx || 0), y: p[1] + (vl.dy || 0), "text-anchor": "middle",
        "font-size": 13, "font-weight": 700, fill: "var(--accent-dark)"
      });
      t.textContent = vl.text;
      parent.appendChild(t);
    });
  }

  function buildPolygonDiagram(spec) {
    var vb = spec.viewBox || [200, 160];
    var svg = svgEl("svg", { viewBox: "0 0 " + vb[0] + " " + vb[1], class: "diagram-svg" });
    appendPolygonShape(svg, spec);
    return svg;
  }

  function buildMultiPolygonDiagram(spec) {
    var gap = 20;
    var labelH = 20;
    var totalW = spec.items.reduce(function (sum, it) { return sum + it.viewBox[0] + gap; }, 0) - gap;
    var maxH = Math.max.apply(null, spec.items.map(function (it) { return it.viewBox[1]; })) + labelH;
    var svg = svgEl("svg", { viewBox: "0 0 " + totalW + " " + maxH, class: "diagram-svg" });
    var xOffset = 0;
    spec.items.forEach(function (it) {
      var g = svgEl("g", { transform: "translate(" + xOffset + ",0)" });
      (it.shapes || [it]).forEach(function (shape) {
        appendPolygonShape(g, shape);
      });
      if (it.label) {
        var t = svgEl("text", {
          x: it.viewBox[0] / 2, y: maxH - 4, "text-anchor": "middle",
          "font-size": 13, "font-weight": 700, fill: "var(--accent-dark)"
        });
        t.textContent = it.label;
        g.appendChild(t);
      }
      svg.appendChild(g);
      xOffset += it.viewBox[0] + gap;
    });
    return svg;
  }

  function buildDiagram(diagram) {
    if (diagram.type === "coordGrid") return buildCoordGridDiagram(diagram);
    if (diagram.type === "linePlot") return buildLinePlotDiagram(diagram);
    if (diagram.type === "cubeBlock") return buildCubeBlockDiagram(diagram);
    if (diagram.type === "compositeBlocks") return buildCompositeBlocksDiagram(diagram);
    if (diagram.type === "rhombus") return buildRhombusDiagram();
    if (diagram.type === "polygon") return buildPolygonDiagram(diagram);
    if (diagram.type === "multiPolygon") return buildMultiPolygonDiagram(diagram);
    return null;
  }

  function clearChildren(el) {
    while (el.firstChild) el.removeChild(el.firstChild);
  }

  // ---------- Quiz timer (Math and Math 2 tabs) ----------

  function isTimedMode(mode) {
    return TIMED_MODES.indexOf(mode) !== -1;
  }

  function formatElapsed(totalSeconds) {
    var m = Math.floor(totalSeconds / 60);
    var s = totalSeconds % 60;
    return m + ":" + (s < 10 ? "0" + s : s);
  }

  function updateTimerDisplay() {
    if (!quizState || !quizState.startTime) return;
    var el = document.getElementById("quiz-timer");
    if (!el) return;
    var elapsed = Math.floor((Date.now() - quizState.startTime) / 1000);
    el.textContent = "⏱ " + formatElapsed(elapsed);
  }

  function startQuizTimer() {
    stopQuizTimer();
    quizTimerInterval = setInterval(updateTimerDisplay, 1000);
  }

  function stopQuizTimer() {
    if (quizTimerInterval) {
      clearInterval(quizTimerInterval);
      quizTimerInterval = null;
    }
  }

  function showScreen(screen) {
    [homeScreen, quizScreen, endScreen, historyScreen].forEach(function (s) {
      s.classList.toggle("hidden", s !== screen);
    });
    window.scrollTo(0, 0);
  }

  function isMathEntry(entry) {
    return entry.mode === "math" || entry.mode === "mathReview";
  }

  function isMath2Entry(entry) {
    return (
      entry.mode === "math2" || entry.mode === "math2Review" || entry.mode === "math2Adaptive"
    );
  }

  function isReadingEntry(entry) {
    return entry.mode === "reading" || entry.mode === "readingReview";
  }

  function isSocialEntry(entry) {
    return entry.mode === "social" || entry.mode === "socialReview";
  }

  function isScienceEntry(entry) {
    return entry.mode === "science" || entry.mode === "scienceReview";
  }

  function isDolEntry(entry) {
    return entry.mode === "dol" || entry.mode === "dolReview";
  }

  function isSpellingEntry(entry) {
    return entry.mode === "spelling" || entry.mode === "spellingReview";
  }

  function isWordStudyEntry(entry) {
    return entry.mode === "wordStudy" || entry.mode === "wordStudyReview";
  }

  function historyForTab(history, tab) {
    return history.filter(function (entry) {
      if (tab === "math") return isMathEntry(entry);
      if (tab === "math2") return isMath2Entry(entry);
      if (tab === "reading") return isReadingEntry(entry);
      if (tab === "social") return isSocialEntry(entry);
      if (tab === "science") return isScienceEntry(entry);
      if (tab === "dol") return isDolEntry(entry);
      if (tab === "spelling") return isSpellingEntry(entry);
      if (tab === "wordStudy") return isWordStudyEntry(entry);
      return (
        !isMathEntry(entry) &&
        !isMath2Entry(entry) &&
        !isReadingEntry(entry) &&
        !isSocialEntry(entry) &&
        !isScienceEntry(entry) &&
        !isDolEntry(entry) &&
        !isSpellingEntry(entry) &&
        !isWordStudyEntry(entry)
      );
    });
  }

  function setNameForEntry(entry) {
    if (entry.mode === "dailyWords") return "Daily Words Practice";
    if (entry.mode === "mathReview") return "Review Missed Math";
    if (entry.mode === "math2") {
      if (!entry.setId) return "Daily Math 2 Practice";
      var math2Set = (window.MATH2_SETS || []).filter(function (s) {
        return s.id === entry.setId;
      })[0];
      return math2Set ? math2Set.name : "Math 2";
    }
    if (entry.mode === "math2Review") return "Review Missed Math 2";
    if (entry.mode === "math2Adaptive") return "Adaptive Math Challenge";
    if (entry.mode === "review") return "Review Missed Words";
    if (entry.mode === "readingReview") return "Review Missed Reading";
    if (entry.mode === "socialReview") return "Review Missed Social Studies";
    if (entry.mode === "scienceReview") return "Review Missed Science";
    if (entry.mode === "dolReview") return "Review Missed DOL";
    if (entry.mode === "spellingReview") return "Review Missed Spelling";
    if (entry.mode === "wordStudyReview") return "Review Missed Word Study";
    if (entry.mode === "reading") {
      var passage = window.READING_PASSAGES.filter(function (p) {
        return p.id === entry.setId;
      })[0];
      return passage ? passage.title : "Reading Passage";
    }
    if (entry.mode === "math") {
      var mathSet = window.MATH_SETS.filter(function (s) {
        return s.id === entry.setId;
      })[0];
      return mathSet ? mathSet.name : "Math";
    }
    if (entry.mode === "social") {
      var socialSet = window.SOCIAL_STUDIES_SETS.filter(function (s) {
        return s.id === entry.setId;
      })[0];
      return socialSet ? socialSet.name : "Social Studies";
    }
    if (entry.mode === "science") {
      var scienceSet = window.SCIENCE_SETS.filter(function (s) {
        return s.id === entry.setId;
      })[0];
      return scienceSet ? scienceSet.name : "Science";
    }
    if (entry.mode === "dol") {
      var dolSet = window.DOL_SETS.filter(function (s) {
        return s.id === entry.setId;
      })[0];
      return dolSet ? dolSet.name : "DOL";
    }
    if (entry.mode === "spelling") {
      var spellingSet = window.SPELLING_SETS.filter(function (s) {
        return s.id === entry.setId;
      })[0];
      return spellingSet ? spellingSet.name : "Spelling";
    }
    if (entry.mode === "wordStudy") {
      var wordStudySet = window.WORD_STUDY_SETS.filter(function (s) {
        return s.id === entry.setId;
      })[0];
      return wordStudySet ? wordStudySet.name : "Word Study";
    }
    var set = window.WORD_SETS.filter(function (s) {
      return s.id === entry.setId;
    })[0];
    return set ? set.name : "Word Set";
  }

  function formatHistoryDate(isoString) {
    var d = new Date(isoString);
    return d.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric"
    }) + " · " + d.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit"
    });
  }

  // ---------- Home screen ----------

  function renderMissedInventory(missedMap, kind) {
    var keys = Object.keys(missedMap);
    if (keys.length === 0) return null;

    var list = document.createElement("ul");
    list.className = "missed-list";

    keys.forEach(function (key) {
      var item = missedMap[key].data;
      var li = document.createElement("li");
      if (kind === "word") {
        li.innerHTML =
          '<span class="missed-word">' +
          item.word +
          '</span><span class="missed-meaning">' +
          item.meaning +
          "</span>";
      } else {
        li.innerHTML =
          '<span class="missed-word missed-prompt">' +
          item.prompt +
          '</span><span class="missed-meaning">Answer: ' +
          (item.choices
            ? item.choices[item.answerIndex]
            : item.word != null
            ? item.word
            : item.sampleAnswer) +
          "</span>";
      }
      list.appendChild(li);
    });

    return list;
  }

  function appendMissedInventory(labelText, missedMap, kind) {
    var list = renderMissedInventory(missedMap, kind);
    if (!list) return;

    var label = document.createElement("div");
    label.className = "section-label";
    label.textContent = labelText;
    homeScreen.appendChild(label);
    homeScreen.appendChild(list);
  }

  function renderHome() {
    var progress = loadProgress();
    var missedList = Object.keys(progress.missedWords);
    var missedMathList = Object.keys(progress.missedMath);
    var missedMath2List = Object.keys(progress.missedMath2);
    var missedReadingList = Object.keys(progress.missedReading);
    var missedSocialList = Object.keys(progress.missedSocial);
    var missedScienceList = Object.keys(progress.missedScience);
    var missedDolList = Object.keys(progress.missedDol);
    var missedSpellingList = Object.keys(progress.missedSpelling);
    var missedWordStudyList = Object.keys(progress.missedWordStudy);

    clearChildren(homeScreen);

    var tabBar = document.createElement("div");
    tabBar.className = "tab-bar";

    [
      { id: "words", label: "Words" },
      { id: "math", label: "Math" },
      { id: "math2", label: "Math 2" },
      { id: "reading", label: "Reading" },
      { id: "social", label: "Social" },
      { id: "science", label: "Science" },
      { id: "dol", label: "DOL" },
      { id: "spelling", label: "Spelling" },
      { id: "wordStudy", label: "Word Study" }
    ].forEach(function (tab) {
      var tabBtn = document.createElement("button");
      tabBtn.className = "tab-btn" + (activeHomeTab === tab.id ? " active" : "");
      tabBtn.textContent = tab.label;
      tabBtn.addEventListener("click", function () {
        activeHomeTab = tab.id;
        renderHome();
      });
      tabBar.appendChild(tabBtn);
    });

    homeScreen.appendChild(tabBar);

    if (activeHomeTab === "words") {
      var setsLabel = document.createElement("div");
      setsLabel.className = "section-label";
      setsLabel.textContent = "Word Sets";
      homeScreen.appendChild(setsLabel);

      var setList = document.createElement("div");
      setList.className = "set-list";

      window.WORD_SETS.forEach(function (set) {
        var btn = document.createElement("button");
        btn.className = "set-card";
        btn.innerHTML =
          '<span><span class="set-name">' +
          set.name +
          '</span><span class="set-meta">' +
          set.words.length +
          " questions</span></span>";
        btn.addEventListener("click", function () {
          startQuiz(set, "normal");
        });
        setList.appendChild(btn);
      });

      if (
        window.MISSED_WORDS_SET &&
        window.MISSED_WORDS_SET.words &&
        window.MISSED_WORDS_SET.words.length > 0
      ) {
        var missedSetBtn = document.createElement("button");
        missedSetBtn.className = "set-card";
        missedSetBtn.innerHTML =
          '<span><span class="set-name">' +
          window.MISSED_WORDS_SET.name +
          '</span><span class="set-meta">' +
          window.MISSED_WORDS_SET.words.length +
          (window.MISSED_WORDS_SET.words.length === 1
            ? " question"
            : " questions") +
          "</span></span>";
        missedSetBtn.addEventListener("click", function () {
          startQuiz(window.MISSED_WORDS_SET, "normal");
        });
        setList.appendChild(missedSetBtn);
      }

      homeScreen.appendChild(setList);

      var reviewLabel = document.createElement("div");
      reviewLabel.className = "section-label";
      reviewLabel.textContent = "Practice";
      homeScreen.appendChild(reviewLabel);

      var reviewWrap = document.createElement("div");
      reviewWrap.className = "home-actions";

      var dailyWordsBtn = document.createElement("button");
      dailyWordsBtn.className = "set-card";
      dailyWordsBtn.innerHTML =
        '<span><span class="set-name">Daily Words Practice</span>' +
        '<span class="set-meta">' +
        DAILY_WORDS_LENGTH +
        " fresh questions</span></span>";
      dailyWordsBtn.addEventListener("click", function () {
        startDailyWordsPractice(progress);
      });
      reviewWrap.appendChild(dailyWordsBtn);

      if (missedList.length === 0) {
        var note = document.createElement("div");
        note.className = "empty-note";
        note.textContent =
          "No missed words yet. Great job! Words you miss in a quiz will show up here to review.";
        reviewWrap.appendChild(note);
      } else {
        var reviewBtn = document.createElement("button");
        reviewBtn.className = "set-card review-card";
        reviewBtn.innerHTML =
          '<span><span class="set-name">Review Missed Words</span>' +
          '<span class="set-meta">' +
          missedList.length +
          (missedList.length === 1 ? " word" : " words") +
          "</span></span>";
        reviewBtn.addEventListener("click", function () {
          startReviewQuiz(progress);
        });
        reviewWrap.appendChild(reviewBtn);

        var exportBtn = document.createElement("button");
        exportBtn.className = "set-card review-card";
        exportBtn.innerHTML =
          '<span><span class="set-name">Export Missed Words</span>' +
          '<span class="set-meta">Save as missingwords.js</span></span>';
        exportBtn.addEventListener("click", function () {
          exportMissedWords(progress);
        });
        reviewWrap.appendChild(exportBtn);
      }

      homeScreen.appendChild(reviewWrap);
      appendMissedInventory("Missed Words Inventory", progress.missedWords, "word");
    } else if (activeHomeTab === "math") {
      var mathLabel = document.createElement("div");
      mathLabel.className = "section-label";
      mathLabel.textContent = "Math Sets";
      homeScreen.appendChild(mathLabel);

      var mathList = document.createElement("div");
      mathList.className = "set-list";

      window.MATH_SETS.forEach(function (set) {
        var btn = document.createElement("button");
        btn.className = "set-card";
        btn.innerHTML =
          '<span><span class="set-name">' +
          set.name +
          '</span><span class="set-meta">' +
          set.questions.length +
          " questions</span></span>";
        btn.addEventListener("click", function () {
          startMathQuiz(set);
        });
        mathList.appendChild(btn);
      });

      homeScreen.appendChild(mathList);

      var mathReviewLabel = document.createElement("div");
      mathReviewLabel.className = "section-label";
      mathReviewLabel.textContent = "Practice";
      homeScreen.appendChild(mathReviewLabel);

      var mathWrap = document.createElement("div");
      mathWrap.className = "home-actions";

      if (missedMathList.length === 0) {
        var mathNote = document.createElement("div");
        mathNote.className = "empty-note";
        mathNote.textContent =
          "No missed problems yet. Problems you miss will show up here to review.";
        mathWrap.appendChild(mathNote);
      } else {
        var mathReviewBtn = document.createElement("button");
        mathReviewBtn.className = "set-card review-card";
        mathReviewBtn.innerHTML =
          '<span><span class="set-name">Review Missed Math</span>' +
          '<span class="set-meta">' +
          missedMathList.length +
          (missedMathList.length === 1 ? " problem" : " problems") +
          "</span></span>";
        mathReviewBtn.addEventListener("click", function () {
          startMathReview(progress);
        });
        mathWrap.appendChild(mathReviewBtn);
      }

      homeScreen.appendChild(mathWrap);
      appendMissedInventory("Missed Math Inventory", progress.missedMath, "prompt");
    } else if (activeHomeTab === "math2") {
      var math2SetsLabel = document.createElement("div");
      math2SetsLabel.className = "section-label";
      math2SetsLabel.textContent = "Math 2 Sets";
      homeScreen.appendChild(math2SetsLabel);

      var math2SetList = document.createElement("div");
      math2SetList.className = "set-list";

      (window.MATH2_SETS || []).forEach(function (set) {
        var setBtn = document.createElement("button");
        setBtn.className = "set-card";
        setBtn.innerHTML =
          '<span><span class="set-name">' +
          set.name +
          '</span><span class="set-meta">' +
          set.questions.length +
          " questions</span></span>";
        setBtn.addEventListener("click", function () {
          startMath2Set(set);
        });
        math2SetList.appendChild(setBtn);
      });

      homeScreen.appendChild(math2SetList);

      var math2Label = document.createElement("div");
      math2Label.className = "section-label";
      math2Label.textContent = "Daily Practice";
      homeScreen.appendChild(math2Label);

      var math2Wrap = document.createElement("div");
      math2Wrap.className = "home-actions";

      var math2Btn = document.createElement("button");
      math2Btn.className = "set-card";
      math2Btn.innerHTML =
        '<span><span class="set-name">Daily Math 2 Practice</span>' +
        '<span class="set-meta">' +
        MATH2_SESSION_LENGTH +
        " unit conversion questions</span></span>";
      math2Btn.addEventListener("click", function () {
        startMath2Practice();
      });
      math2Wrap.appendChild(math2Btn);

      var adaptiveBtn = document.createElement("button");
      adaptiveBtn.className = "set-card";
      adaptiveBtn.innerHTML =
        '<span><span class="set-name">Adaptive Math Challenge</span>' +
        '<span class="set-meta">' +
        ADAPTIVE_TOTAL_QUESTIONS +
        " questions · computation, geometry, measurement & more · gets harder or easier as you go</span></span>";
      adaptiveBtn.addEventListener("click", function () {
        startAdaptiveMath2Challenge();
      });
      math2Wrap.appendChild(adaptiveBtn);

      if (missedMath2List.length > 0) {
        var math2ReviewBtn = document.createElement("button");
        math2ReviewBtn.className = "set-card review-card";
        math2ReviewBtn.innerHTML =
          '<span><span class="set-name">Review Missed Math 2</span>' +
          '<span class="set-meta">' +
          missedMath2List.length +
          (missedMath2List.length === 1 ? " problem" : " problems") +
          "</span></span>";
        math2ReviewBtn.addEventListener("click", function () {
          startMath2Review(progress);
        });
        math2Wrap.appendChild(math2ReviewBtn);
      }

      homeScreen.appendChild(math2Wrap);
      appendMissedInventory("Missed Math 2 Inventory", progress.missedMath2, "prompt");
    } else if (activeHomeTab === "reading") {
      var readingLabel = document.createElement("div");
      readingLabel.className = "section-label";
      readingLabel.textContent = "Passages";
      homeScreen.appendChild(readingLabel);

      var readingList = document.createElement("div");
      readingList.className = "set-list";

      window.READING_PASSAGES.forEach(function (passage) {
        var btn = document.createElement("button");
        btn.className = "set-card";
        btn.innerHTML =
          '<span><span class="set-name">' +
          passage.title +
          '</span><span class="set-meta">' +
          passage.questions.length +
          " questions</span></span>";
        btn.addEventListener("click", function () {
          startReadingQuiz(passage);
        });
        readingList.appendChild(btn);
      });

      homeScreen.appendChild(readingList);

      var readingReviewLabel = document.createElement("div");
      readingReviewLabel.className = "section-label";
      readingReviewLabel.textContent = "Practice";
      homeScreen.appendChild(readingReviewLabel);

      var readingReviewWrap = document.createElement("div");
      readingReviewWrap.className = "home-actions";

      if (missedReadingList.length === 0) {
        var readingNote = document.createElement("div");
        readingNote.className = "empty-note";
        readingNote.textContent =
          "No missed questions yet. Questions you miss will show up here to review.";
        readingReviewWrap.appendChild(readingNote);
      } else {
        var readingReviewBtn = document.createElement("button");
        readingReviewBtn.className = "set-card review-card";
        readingReviewBtn.innerHTML =
          '<span><span class="set-name">Review Missed Reading</span>' +
          '<span class="set-meta">' +
          missedReadingList.length +
          (missedReadingList.length === 1 ? " question" : " questions") +
          "</span></span>";
        readingReviewBtn.addEventListener("click", function () {
          startReadingReview(progress);
        });
        readingReviewWrap.appendChild(readingReviewBtn);
      }

      homeScreen.appendChild(readingReviewWrap);
      appendMissedInventory("Missed Reading Inventory", progress.missedReading, "prompt");
    } else if (activeHomeTab === "social") {
      var socialLabel = document.createElement("div");
      socialLabel.className = "section-label";
      socialLabel.textContent = "Social Studies Sets";
      homeScreen.appendChild(socialLabel);

      var socialList = document.createElement("div");
      socialList.className = "set-list";

      window.SOCIAL_STUDIES_SETS.forEach(function (set) {
        var btn = document.createElement("button");
        btn.className = "set-card";
        btn.innerHTML =
          '<span><span class="set-name">' +
          set.name +
          '</span><span class="set-meta">' +
          set.questions.length +
          " questions</span></span>";
        btn.addEventListener("click", function () {
          startSocialQuiz(set);
        });
        socialList.appendChild(btn);
      });

      homeScreen.appendChild(socialList);

      var socialReviewLabel = document.createElement("div");
      socialReviewLabel.className = "section-label";
      socialReviewLabel.textContent = "Practice";
      homeScreen.appendChild(socialReviewLabel);

      var socialReviewWrap = document.createElement("div");
      socialReviewWrap.className = "home-actions";

      if (missedSocialList.length === 0) {
        var socialNote = document.createElement("div");
        socialNote.className = "empty-note";
        socialNote.textContent =
          "No missed questions yet. Questions you miss will show up here to review.";
        socialReviewWrap.appendChild(socialNote);
      } else {
        var socialReviewBtn = document.createElement("button");
        socialReviewBtn.className = "set-card review-card";
        socialReviewBtn.innerHTML =
          '<span><span class="set-name">Review Missed Social Studies</span>' +
          '<span class="set-meta">' +
          missedSocialList.length +
          (missedSocialList.length === 1 ? " question" : " questions") +
          "</span></span>";
        socialReviewBtn.addEventListener("click", function () {
          startSocialReview(progress);
        });
        socialReviewWrap.appendChild(socialReviewBtn);
      }

      homeScreen.appendChild(socialReviewWrap);
      appendMissedInventory("Missed Social Studies Inventory", progress.missedSocial, "prompt");
    } else if (activeHomeTab === "science") {
      var scienceLabel = document.createElement("div");
      scienceLabel.className = "section-label";
      scienceLabel.textContent = "Science Sets";
      homeScreen.appendChild(scienceLabel);

      var scienceList = document.createElement("div");
      scienceList.className = "set-list";

      window.SCIENCE_SETS.forEach(function (set) {
        var btn = document.createElement("button");
        btn.className = "set-card";
        btn.innerHTML =
          '<span><span class="set-name">' +
          set.name +
          '</span><span class="set-meta">' +
          set.questions.length +
          " questions</span></span>";
        btn.addEventListener("click", function () {
          startScienceQuiz(set);
        });
        scienceList.appendChild(btn);
      });

      homeScreen.appendChild(scienceList);

      var scienceReviewLabel = document.createElement("div");
      scienceReviewLabel.className = "section-label";
      scienceReviewLabel.textContent = "Practice";
      homeScreen.appendChild(scienceReviewLabel);

      var scienceReviewWrap = document.createElement("div");
      scienceReviewWrap.className = "home-actions";

      if (missedScienceList.length === 0) {
        var scienceNote = document.createElement("div");
        scienceNote.className = "empty-note";
        scienceNote.textContent =
          "No missed questions yet. Questions you miss will show up here to review.";
        scienceReviewWrap.appendChild(scienceNote);
      } else {
        var scienceReviewBtn = document.createElement("button");
        scienceReviewBtn.className = "set-card review-card";
        scienceReviewBtn.innerHTML =
          '<span><span class="set-name">Review Missed Science</span>' +
          '<span class="set-meta">' +
          missedScienceList.length +
          (missedScienceList.length === 1 ? " question" : " questions") +
          "</span></span>";
        scienceReviewBtn.addEventListener("click", function () {
          startScienceReview(progress);
        });
        scienceReviewWrap.appendChild(scienceReviewBtn);
      }

      homeScreen.appendChild(scienceReviewWrap);
      appendMissedInventory("Missed Science Inventory", progress.missedScience, "prompt");
    } else if (activeHomeTab === "dol") {
      var dolLabel = document.createElement("div");
      dolLabel.className = "section-label";
      dolLabel.textContent = "DOL Sets";
      homeScreen.appendChild(dolLabel);

      var dolList = document.createElement("div");
      dolList.className = "set-list";

      window.DOL_SETS.forEach(function (set) {
        var btn = document.createElement("button");
        btn.className = "set-card";
        btn.innerHTML =
          '<span><span class="set-name">' +
          set.name +
          '</span><span class="set-meta">' +
          set.questions.length +
          " questions</span></span>";
        btn.addEventListener("click", function () {
          startDolQuiz(set);
        });
        dolList.appendChild(btn);
      });

      homeScreen.appendChild(dolList);

      var dolReviewLabel = document.createElement("div");
      dolReviewLabel.className = "section-label";
      dolReviewLabel.textContent = "Practice";
      homeScreen.appendChild(dolReviewLabel);

      var dolReviewWrap = document.createElement("div");
      dolReviewWrap.className = "home-actions";

      if (missedDolList.length === 0) {
        var dolNote = document.createElement("div");
        dolNote.className = "empty-note";
        dolNote.textContent =
          "No missed questions yet. Questions you miss will show up here to review.";
        dolReviewWrap.appendChild(dolNote);
      } else {
        var dolReviewBtn = document.createElement("button");
        dolReviewBtn.className = "set-card review-card";
        dolReviewBtn.innerHTML =
          '<span><span class="set-name">Review Missed DOL</span>' +
          '<span class="set-meta">' +
          missedDolList.length +
          (missedDolList.length === 1 ? " question" : " questions") +
          "</span></span>";
        dolReviewBtn.addEventListener("click", function () {
          startDolReview(progress);
        });
        dolReviewWrap.appendChild(dolReviewBtn);
      }

      homeScreen.appendChild(dolReviewWrap);
      appendMissedInventory("Missed DOL Inventory", progress.missedDol, "prompt");
    } else if (activeHomeTab === "spelling") {
      var spellingLabel = document.createElement("div");
      spellingLabel.className = "section-label";
      spellingLabel.textContent = "Spelling Sets";
      homeScreen.appendChild(spellingLabel);

      var spellingList = document.createElement("div");
      spellingList.className = "set-list";

      window.SPELLING_SETS.forEach(function (set) {
        var btn = document.createElement("button");
        btn.className = "set-card";
        btn.innerHTML =
          '<span><span class="set-name">' +
          set.name +
          '</span><span class="set-meta">' +
          set.questions.length +
          " questions</span></span>";
        btn.addEventListener("click", function () {
          startSpellingQuiz(set);
        });
        spellingList.appendChild(btn);
      });

      homeScreen.appendChild(spellingList);

      var spellingReviewLabel = document.createElement("div");
      spellingReviewLabel.className = "section-label";
      spellingReviewLabel.textContent = "Practice";
      homeScreen.appendChild(spellingReviewLabel);

      var spellingReviewWrap = document.createElement("div");
      spellingReviewWrap.className = "home-actions";

      if (missedSpellingList.length === 0) {
        var spellingNote = document.createElement("div");
        spellingNote.className = "empty-note";
        spellingNote.textContent =
          "No missed words yet. Words you miss will show up here to review.";
        spellingReviewWrap.appendChild(spellingNote);
      } else {
        var spellingReviewBtn = document.createElement("button");
        spellingReviewBtn.className = "set-card review-card";
        spellingReviewBtn.innerHTML =
          '<span><span class="set-name">Review Missed Spelling</span>' +
          '<span class="set-meta">' +
          missedSpellingList.length +
          (missedSpellingList.length === 1 ? " word" : " words") +
          "</span></span>";
        spellingReviewBtn.addEventListener("click", function () {
          startSpellingReview(progress);
        });
        spellingReviewWrap.appendChild(spellingReviewBtn);
      }

      homeScreen.appendChild(spellingReviewWrap);
      appendMissedInventory("Missed Spelling Inventory", progress.missedSpelling, "prompt");
    } else {
      var wordStudyLabel = document.createElement("div");
      wordStudyLabel.className = "section-label";
      wordStudyLabel.textContent = "Word Study Sets";
      homeScreen.appendChild(wordStudyLabel);

      var wordStudyList = document.createElement("div");
      wordStudyList.className = "set-list";

      window.WORD_STUDY_SETS.forEach(function (set) {
        var btn = document.createElement("button");
        btn.className = "set-card";
        btn.innerHTML =
          '<span><span class="set-name">' +
          set.name +
          '</span><span class="set-meta">' +
          set.questions.length +
          " questions</span></span>";
        btn.addEventListener("click", function () {
          startWordStudyQuiz(set);
        });
        wordStudyList.appendChild(btn);
      });

      homeScreen.appendChild(wordStudyList);

      var wordStudyReviewLabel = document.createElement("div");
      wordStudyReviewLabel.className = "section-label";
      wordStudyReviewLabel.textContent = "Practice";
      homeScreen.appendChild(wordStudyReviewLabel);

      var wordStudyReviewWrap = document.createElement("div");
      wordStudyReviewWrap.className = "home-actions";

      if (missedWordStudyList.length === 0) {
        var wordStudyNote = document.createElement("div");
        wordStudyNote.className = "empty-note";
        wordStudyNote.textContent =
          "No missed words yet. Words you miss will show up here to review.";
        wordStudyReviewWrap.appendChild(wordStudyNote);
      } else {
        var wordStudyReviewBtn = document.createElement("button");
        wordStudyReviewBtn.className = "set-card review-card";
        wordStudyReviewBtn.innerHTML =
          '<span><span class="set-name">Review Missed Word Study</span>' +
          '<span class="set-meta">' +
          missedWordStudyList.length +
          (missedWordStudyList.length === 1 ? " word" : " words") +
          "</span></span>";
        wordStudyReviewBtn.addEventListener("click", function () {
          startWordStudyReview(progress);
        });
        wordStudyReviewWrap.appendChild(wordStudyReviewBtn);
      }

      homeScreen.appendChild(wordStudyReviewWrap);
      appendMissedInventory("Missed Word Study Inventory", progress.missedWordStudy, "prompt");
    }

    var tabHistory = historyForTab(progress.history, activeHomeTab);
    var tabNoun =
      activeHomeTab === "math"
        ? "math"
        : activeHomeTab === "math2"
        ? "math 2"
        : activeHomeTab === "reading"
        ? "reading"
        : activeHomeTab === "social"
        ? "social studies"
        : activeHomeTab === "science"
        ? "science"
        : activeHomeTab === "dol"
        ? "DOL"
        : activeHomeTab === "spelling"
        ? "spelling"
        : activeHomeTab === "wordStudy"
        ? "word study"
        : "word";

    var progressLabel = document.createElement("div");
    progressLabel.className = "section-label";
    progressLabel.textContent =
      activeHomeTab === "math"
        ? "Math Progress"
        : activeHomeTab === "math2"
        ? "Math 2 Progress"
        : activeHomeTab === "reading"
        ? "Reading Progress"
        : activeHomeTab === "social"
        ? "Social Studies Progress"
        : activeHomeTab === "science"
        ? "Science Progress"
        : activeHomeTab === "dol"
        ? "DOL Progress"
        : activeHomeTab === "spelling"
        ? "Spelling Progress"
        : activeHomeTab === "wordStudy"
        ? "Word Study Progress"
        : "Word Progress";
    homeScreen.appendChild(progressLabel);

    var progressWrap = document.createElement("div");
    progressWrap.className = "home-actions";

    if (tabHistory.length === 0) {
      var historyNote = document.createElement("div");
      historyNote.className = "empty-note";
      historyNote.textContent =
        "No " + tabNoun + " quiz results yet. Finish a quiz to start building your score history.";
      progressWrap.appendChild(historyNote);
    } else {
      var historyBtn = document.createElement("button");
      historyBtn.className = "set-card";
      historyBtn.innerHTML =
        '<span><span class="set-name">Score History</span>' +
        '<span class="set-meta">' +
        tabHistory.length +
        (tabHistory.length === 1 ? " result" : " results") +
        "</span></span>";
      historyBtn.addEventListener("click", function () {
        renderHistory(tabHistory, activeHomeTab);
      });
      progressWrap.appendChild(historyBtn);
    }

    homeScreen.appendChild(progressWrap);
    showScreen(homeScreen);
  }

  // ---------- History screen ----------

  function renderHistory(tabHistory, tab) {
    clearChildren(historyScreen);

    var backBtn = document.createElement("button");
    backBtn.className = "back-btn";
    backBtn.textContent = "← Back";
    backBtn.addEventListener("click", renderHome);
    historyScreen.appendChild(backBtn);

    var label = document.createElement("div");
    label.className = "section-label";
    label.textContent =
      tab === "math"
        ? "Math Score History"
        : tab === "math2"
        ? "Math 2 Score History"
        : tab === "reading"
        ? "Reading Score History"
        : tab === "social"
        ? "Social Studies Score History"
        : tab === "science"
        ? "Science Score History"
        : tab === "dol"
        ? "DOL Score History"
        : tab === "spelling"
        ? "Spelling Score History"
        : tab === "wordStudy"
        ? "Word Study Score History"
        : "Word Score History";
    historyScreen.appendChild(label);

    var recent = tabHistory
      .slice()
      .reverse()
      .slice(0, HISTORY_DISPLAY_LIMIT);

    var list = document.createElement("ul");
    list.className = "history-list";

    recent.forEach(function (entry) {
      var pct = entry.total === 0 ? 0 : entry.score / entry.total;
      var tier = pct >= 0.8 ? "tier-high" : pct >= 0.5 ? "tier-mid" : "tier-low";

      var li = document.createElement("li");
      li.className = tier;
      li.innerHTML =
        '<span class="history-info"><span class="history-title">' +
        setNameForEntry(entry) +
        '</span><span class="history-date">' +
        formatHistoryDate(entry.date) +
        '</span></span><span class="history-score">' +
        entry.score +
        "/" +
        entry.total +
        "</span>";
      list.appendChild(li);
    });

    historyScreen.appendChild(list);
    showScreen(historyScreen);
  }

  // ---------- Quiz flow ----------

  function startQuiz(set, mode) {
    var questions = shuffle(set.words);
    quizState = {
      setId: set.id,
      mode: mode,
      questions: questions,
      index: 0,
      score: 0,
      missedThisRound: []
    };
    renderQuestion();
    showScreen(quizScreen);
  }

  function startReviewQuiz(progress) {
    var words = Object.keys(progress.missedWords).map(function (key) {
      return progress.missedWords[key].data;
    });
    quizState = {
      setId: null,
      mode: "review",
      questions: shuffle(words),
      index: 0,
      score: 0,
      missedThisRound: []
    };
    renderQuestion();
    showScreen(quizScreen);
  }

  // ---------- Daily Words Practice ----------
  // Pulls a fresh, randomized 20-word session each time it's started:
  // missed words are prioritized for reinforcement, then filled out with
  // random words from across every Word Set so the session stays varied
  // day to day rather than repeating one fixed list.

  function allWordsPool() {
    var seen = {};
    var pool = [];
    (window.WORD_SETS || []).forEach(function (set) {
      set.words.forEach(function (w) {
        var key = w.word.toLowerCase();
        if (!seen[key]) {
          seen[key] = true;
          pool.push(w);
        }
      });
    });
    return pool;
  }

  function buildDailyWordsPractice(progress) {
    var seen = {};
    var picks = [];

    shuffle(Object.keys(progress.missedWords)).forEach(function (key) {
      if (picks.length >= DAILY_WORDS_LENGTH) return;
      var w = progress.missedWords[key].data;
      var wordKey = w.word.toLowerCase();
      if (!seen[wordKey]) {
        seen[wordKey] = true;
        picks.push(w);
      }
    });

    shuffle(allWordsPool()).forEach(function (w) {
      if (picks.length >= DAILY_WORDS_LENGTH) return;
      var wordKey = w.word.toLowerCase();
      if (!seen[wordKey]) {
        seen[wordKey] = true;
        picks.push(w);
      }
    });

    return shuffle(picks);
  }

  function startDailyWordsPractice(progress) {
    quizState = {
      setId: null,
      mode: "dailyWords",
      questions: buildDailyWordsPractice(progress),
      index: 0,
      score: 0,
      missedThisRound: []
    };
    renderQuestion();
    showScreen(quizScreen);
  }

  function exportMissedWords(progress) {
    var words = Object.keys(progress.missedWords).map(function (key) {
      return progress.missedWords[key].data;
    });
    var fileText =
      "// Words Jayden has missed, captured from the Words tab.\n" +
      '// Replace missingwords.js in the project with this downloaded file to save it.\n' +
      "window.MISSED_WORDS_SET = {\n" +
      '  id: "missed-words",\n' +
      '  name: "Missed Words",\n' +
      "  words: " + JSON.stringify(words, null, 2) + "\n" +
      "};\n";
    var blob = new Blob([fileText], { type: "text/javascript" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "missingwords.js";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function mathQuestions(set) {
    var generator = MATH_SET_GENERATORS[set.id];
    var questions = generator ? generator() : set.questions;
    return questions.map(function (q) {
      return {
        type: "math",
        setId: set.id,
        topic: set.name,
        prompt: q.prompt,
        diagram: q.diagram,
        choices: q.choices,
        answerIndex: q.answerIndex
      };
    });
  }

  function startMathQuiz(set) {
    quizState = {
      setId: set.id,
      mode: "math",
      questions: mathQuestions(set),
      index: 0,
      score: 0,
      missedThisRound: [],
      startTime: Date.now()
    };
    startQuizTimer();
    renderQuestion();
    showScreen(quizScreen);
  }

  function startMathReview(progress) {
    var problems = Object.keys(progress.missedMath).map(function (key) {
      return progress.missedMath[key].data;
    });
    quizState = {
      setId: null,
      mode: "mathReview",
      questions: shuffle(problems),
      index: 0,
      score: 0,
      missedThisRound: [],
      startTime: Date.now()
    };
    startQuizTimer();
    renderQuestion();
    showScreen(quizScreen);
  }

  function math2SetQuestions(set) {
    var generator = MATH2_SET_GENERATORS[set.id];
    var questions = generator ? generator() : set.questions;
    return questions.map(function (q) {
      return {
        type: "math2",
        setId: set.id,
        topic: set.name,
        category: set.id,
        prompt: q.prompt,
        diagram: q.diagram,
        choices: q.choices,
        answerIndex: q.answerIndex
      };
    });
  }

  function startMath2Set(set) {
    quizState = {
      setId: set.id,
      mode: "math2",
      questions: math2SetQuestions(set),
      index: 0,
      score: 0,
      missedThisRound: [],
      startTime: Date.now()
    };
    startQuizTimer();
    renderQuestion();
    showScreen(quizScreen);
  }

  function buildMath2PracticeQuestions(progress) {
    var weakCategories = weakMath2Categories(progress);
    var activeCategories =
      weakCategories.length > 0 ? weakCategories : Object.keys(MATH2_GENERATORS);
    var questions = [];
    for (var i = 0; i < MATH2_SESSION_LENGTH; i++) {
      var category = activeCategories[i % activeCategories.length];
      questions.push(MATH2_GENERATORS[category]());
    }
    return shuffle(questions);
  }

  function startMath2Practice() {
    var progress = loadProgress();
    quizState = {
      setId: null,
      mode: "math2",
      questions: buildMath2PracticeQuestions(progress),
      index: 0,
      score: 0,
      missedThisRound: [],
      startTime: Date.now()
    };
    startQuizTimer();
    renderQuestion();
    showScreen(quizScreen);
  }

  // ---------- Math 2 missed-topic reinforcement ----------
  // When a Math 2 question is missed, its review session pulls in a few
  // freshly generated problems of the same computation type (not just the
  // exact missed question repeated) so Jayden gets extra reps on the type
  // of problem he struggled with.

  var MATH2_EXTRA_PER_MISS = 2;

  function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function uniquePush(list, value) {
    if (list.indexOf(value) === -1) list.push(value);
  }

  // Every procedurally-generated question (Daily Practice, Computation
  // Practice, Daily Math 2 Practice) has a chance of surfacing "None of
  // these" as one of its four choices - sometimes it's the correct answer
  // (the real answer is left off the list), sometimes it's just another
  // wrong option. The three "wrong" values a generator computes are always
  // guaranteed distinct from the correct answer, so swapping in
  // "None of these" as the correct choice is always valid.
  var NONE_OF_THESE_CHANCE = 0.2;

  function buildChoicesWithNoneOfThese(correctText, wrongTexts) {
    var useNoneOfThese = Math.random() < NONE_OF_THESE_CHANCE;
    var choices = [useNoneOfThese ? "None of these" : correctText];
    for (var i = 0; i < wrongTexts.length && choices.length < 4; i++) {
      uniquePush(choices, wrongTexts[i]);
    }
    if (!useNoneOfThese) {
      if (choices.length < 4) {
        uniquePush(choices, "None of these");
      } else if (choices.indexOf("None of these") === -1) {
        choices[choices.length - 1] = "None of these";
      }
    }
    var filler = 1;
    while (choices.length < 4) {
      uniquePush(choices, correctText + " (" + filler + ")");
      filler++;
    }
    return choices;
  }

  function makeMath2Question(prompt, category, correctText, wrongTexts) {
    return {
      type: "math2",
      topic: "Math 2",
      category: category,
      prompt: prompt,
      choices: buildChoicesWithNoneOfThese(correctText, wrongTexts),
      answerIndex: 0
    };
  }

  // Unit-conversion facts, transcribed from the "Standard/Metric Conversions"
  // reference chart (length, weight, capacity, time). Each fact is
  // 1 <big> = <factor> <small>.
  var UNIT_PLURALS = {
    inch: "inches",
    foot: "feet",
    yard: "yards",
    mile: "miles",
    ounce: "ounces",
    pound: "pounds",
    ton: "tons",
    "fluid ounce": "fluid ounces",
    cup: "cups",
    pint: "pints",
    quart: "quarts",
    gallon: "gallons",
    second: "seconds",
    minute: "minutes",
    hour: "hours",
    day: "days",
    week: "weeks",
    year: "years",
    decade: "decades",
    century: "centuries",
    millimeter: "millimeters",
    centimeter: "centimeters",
    meter: "meters",
    kilometer: "kilometers",
    milligram: "milligrams",
    gram: "grams",
    kilogram: "kilograms",
    milliliter: "milliliters",
    liter: "liters"
  };

  function pluralUnit(unit) {
    return UNIT_PLURALS[unit] || unit + "s";
  }

  function fmtNum(value) {
    return value.toLocaleString("en-US");
  }

  var MATH2_FACTS = {
    lengthStd: [
      { big: "foot", small: "inch", factor: 12 },
      { big: "yard", small: "foot", factor: 3 },
      { big: "mile", small: "foot", factor: 5280 },
      { big: "mile", small: "yard", factor: 1760 }
    ],
    weightStd: [
      { big: "pound", small: "ounce", factor: 16 },
      { big: "ton", small: "pound", factor: 2000 }
    ],
    capacityStd: [
      { big: "cup", small: "fluid ounce", factor: 8 },
      { big: "pint", small: "cup", factor: 2 },
      { big: "quart", small: "pint", factor: 2 },
      { big: "gallon", small: "quart", factor: 4 }
    ],
    timeStd: [
      { big: "minute", small: "second", factor: 60 },
      { big: "hour", small: "minute", factor: 60 },
      { big: "day", small: "hour", factor: 24 },
      { big: "week", small: "day", factor: 7 },
      { big: "year", small: "day", factor: 365 },
      { big: "year", small: "week", factor: 52 },
      { big: "decade", small: "year", factor: 10 },
      { big: "century", small: "year", factor: 100 }
    ],
    lengthMetric: [
      { big: "centimeter", small: "millimeter", factor: 10 },
      { big: "meter", small: "centimeter", factor: 100 },
      { big: "kilometer", small: "meter", factor: 1000 }
    ],
    weightMetric: [
      { big: "gram", small: "milligram", factor: 1000 },
      { big: "kilogram", small: "gram", factor: 1000 }
    ],
    capacityMetric: [{ big: "liter", small: "milliliter", factor: 1000 }]
  };
  MATH2_FACTS.mixedReview = []
    .concat(MATH2_FACTS.lengthStd)
    .concat(MATH2_FACTS.weightStd)
    .concat(MATH2_FACTS.capacityStd)
    .concat(MATH2_FACTS.timeStd)
    .concat(MATH2_FACTS.lengthMetric)
    .concat(MATH2_FACTS.weightMetric)
    .concat(MATH2_FACTS.capacityMetric);

  function conversionQuestion(fact, category) {
    var direction = Math.random() < 0.5 ? "down" : "up";
    var n = randomInt(2, 9);
    var prompt, correct, wrong;
    if (direction === "down") {
      var answer = n * fact.factor;
      prompt =
        "How many " + pluralUnit(fact.small) + " are in " + n + " " + pluralUnit(fact.big) + "?";
      correct = fmtNum(answer);
      wrong = [
        fmtNum((n + 1) * fact.factor),
        fmtNum(Math.max(n - 1, 1) * fact.factor),
        fmtNum(n * (fact.factor + 1))
      ];
    } else {
      var smallAmount = n * fact.factor;
      prompt =
        "How many " +
        pluralUnit(fact.big) +
        " are in " +
        fmtNum(smallAmount) +
        " " +
        pluralUnit(fact.small) +
        "?";
      correct = String(n);
      wrong = [String(n + 1), String(Math.max(n - 1, 1)), String(n + 2)];
    }
    return makeMath2Question(prompt, category, correct, wrong);
  }

  function makeConversionGenerator(category) {
    return function () {
      var facts = MATH2_FACTS[category];
      var fact = facts[randomInt(0, facts.length - 1)];
      return conversionQuestion(fact, category);
    };
  }

  var MATH2_GENERATORS = {
    lengthStd: makeConversionGenerator("lengthStd"),
    weightStd: makeConversionGenerator("weightStd"),
    capacityStd: makeConversionGenerator("capacityStd"),
    timeStd: makeConversionGenerator("timeStd"),
    lengthMetric: makeConversionGenerator("lengthMetric"),
    weightMetric: makeConversionGenerator("weightMetric"),
    capacityMetric: makeConversionGenerator("capacityMetric"),
    mixedReview: makeConversionGenerator("mixedReview")
  };

  // ---------- Regenerated static sets ----------
  // MATH_SET_GENERATORS / MATH2_SET_GENERATORS let a specific set (matched
  // by id) produce a fresh batch of questions each time it's started,
  // instead of always serving the same fixed list from math.js/math2.js.
  // Each generator keeps the original question's wording/structure but
  // randomizes the numbers (and, for fraction problems, picks from a
  // pool of pre-verified fraction pairs) so answers stay correct.

  function makeGenQuestion(prompt, correctText, wrongTexts) {
    return {
      prompt: prompt,
      choices: buildChoicesWithNoneOfThese(correctText, wrongTexts),
      answerIndex: 0
    };
  }

  function gcdNum(a, b) {
    return b === 0 ? a : gcdNum(b, a % b);
  }

  function lcmNum(a, b) {
    return (a * b) / gcdNum(a, b);
  }

  function fmtWeight(cents) {
    var s = (cents / 100).toFixed(2);
    s = s.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
    return s;
  }

  function fmtMoney(cents) {
    return "$" + (cents / 100).toFixed(2);
  }

  function trimDecimal(n) {
    var s = n.toFixed(2);
    s = s.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
    return s;
  }

  function formatHalfYards(v) {
    var whole = Math.floor(v);
    return v - whole === 0.5 ? whole + " 1/2" : String(whole);
  }

  var MATH_SET_GENERATORS = {
    set1: function () {
      return [
        genRiceStore(),
        genPlaygroundPerimeter(),
        genFifthGradeFraction(),
        genQuartsCups(),
        genRectangleWidth(),
        genPencilsFractions(),
        genSchoolMoney()
      ];
    }
  };

  function genRiceStore() {
    var startCents = randomInt(3000, 7000);
    var soldCents = randomInt(500, startCents - 500);
    var receivedCents = randomInt(100, 999);
    var correctCents = startCents - soldCents + receivedCents;
    var wrong = [
      fmtWeight(startCents - soldCents - receivedCents),
      fmtWeight(startCents + soldCents + receivedCents),
      fmtWeight(correctCents + 100)
    ];
    return makeGenQuestion(
      "A store had " +
        fmtWeight(startCents) +
        " pounds of rice. It sold " +
        fmtWeight(soldCents) +
        " pounds in the morning and received " +
        fmtWeight(receivedCents) +
        " more pounds in the afternoon. How many pounds of rice does the store have now?",
      fmtWeight(correctCents),
      wrong
    );
  }

  function genPlaygroundPerimeter() {
    var length = randomInt(3, 12) + (Math.random() < 0.5 ? 0.5 : 0);
    var width = randomInt(2, 8) + (Math.random() < 0.5 ? 0.5 : 0);
    var correct = 2 * (length + width);
    var area = length * width;
    var wrong = [trimDecimal(correct / 2), trimDecimal(area), trimDecimal(correct * 2)];
    return makeGenQuestion(
      "A rectangular playground is " +
        formatHalfYards(length) +
        " yards long and " +
        formatHalfYards(width) +
        " yards wide. What is its perimeter?",
      trimDecimal(correct) + " yards",
      wrong.map(function (w) {
        return w + " yards";
      })
    );
  }

  function genFifthGradeFraction() {
    var fracs = [
      { n: 1, d: 4 },
      { n: 1, d: 3 },
      { n: 3, d: 8 },
      { n: 2, d: 5 },
      { n: 5, d: 6 },
      { n: 1, d: 2 },
      { n: 3, d: 4 },
      { n: 2, d: 3 }
    ];
    var f = fracs[randomInt(0, fracs.length - 1)];
    var unit = f.d * randomInt(4, 16);
    var fractionPart = (unit / f.d) * f.n;
    var remainder = unit - fractionPart;
    var perUnit = unit / f.d;
    var wrong = [
      String(fractionPart),
      String(remainder + perUnit),
      String(Math.max(remainder - perUnit, 0))
    ];
    return makeGenQuestion(
      "There are " +
        unit +
        " students in a club. " +
        f.n +
        "/" +
        f.d +
        " of the students are in fifth grade. How many students are not in fifth grade?",
      String(remainder),
      wrong
    );
  }

  function genQuartsCups() {
    var quarts = randomInt(1, 4);
    var totalCups = quarts * 4;
    var haveCups = randomInt(1, totalCups - 1);
    var correct = totalCups - haveCups;
    var wrong = [String(haveCups), String(totalCups), String(correct + 4)];
    return makeGenQuestion(
      "A recipe calls for " +
        quarts +
        " quarts of milk. Sarah has " +
        haveCups +
        " cups of milk. How many more cups does she need?",
      correct + " cups",
      wrong.map(function (w) {
        return w + " cups";
      })
    );
  }

  function genRectangleWidth() {
    var length = randomInt(3, 12);
    var width = randomInt(2, 10);
    var perimeter = 2 * (length + width);
    var wrong = [String(perimeter / 2), String(perimeter - length), String(length)];
    return makeGenQuestion(
      "A rectangle has a perimeter of " +
        perimeter +
        " feet. Its length is " +
        length +
        " feet. What is its width?",
      width + " feet",
      wrong.map(function (w) {
        return w + " feet";
      })
    );
  }

  function genPencilsFractions() {
    var pairs = [
      { n1: 1, d1: 5, n2: 1, d2: 3 },
      { n1: 1, d1: 4, n2: 1, d2: 6 },
      { n1: 2, d1: 5, n2: 1, d2: 4 },
      { n1: 1, d1: 3, n2: 1, d2: 4 },
      { n1: 1, d1: 6, n2: 1, d2: 3 }
    ];
    var pair = pairs[randomInt(0, pairs.length - 1)];
    var lcmVal = lcmNum(pair.d1, pair.d2);
    var total = lcmVal * randomInt(1, 6);
    var red = (total / pair.d1) * pair.n1;
    var blue = (total / pair.d2) * pair.n2;
    var yellow = total - red - blue;
    var wrong = [String(red + blue), String(red), String(blue)];
    return makeGenQuestion(
      "A box contains " +
        total +
        " pencils. " +
        pair.n1 +
        "/" +
        pair.d1 +
        " are red and " +
        pair.n2 +
        "/" +
        pair.d2 +
        " are blue. The rest are yellow. How many pencils are yellow?",
      String(yellow),
      wrong
    );
  }

  function genSchoolMoney() {
    var mon = randomInt(3000, 20000);
    var tue = randomInt(3000, 20000);
    var spent = randomInt(1000, mon + tue - 500);
    var correct = mon + tue - spent;
    var wrong = [fmtMoney(mon + tue), fmtMoney(mon + tue + spent), fmtMoney(mon - spent)];
    return makeGenQuestion(
      "A school collected " +
        fmtMoney(mon) +
        " on Monday and " +
        fmtMoney(tue) +
        " on Tuesday. It spent " +
        fmtMoney(spent) +
        " on supplies. How much money remained?",
      fmtMoney(correct),
      wrong
    );
  }

  var FRACTION_ADD_POOL = [
    { left: "3/4", right: "5/8", correct: "1 3/8", wrong: ["1 1/8", "1 5/8", "1 7/8"] },
    { left: "1/2", right: "1/3", correct: "5/6", wrong: ["1/6", "2/5", "1 1/6"] },
    { left: "2/3", right: "1/4", correct: "11/12", wrong: ["3/7", "1/12", "1 1/12"] },
    { left: "5/6", right: "1/4", correct: "1 1/12", wrong: ["6/10", "11/12", "1 5/12"] },
    { left: "3/8", right: "1/2", correct: "7/8", wrong: ["4/10", "1/8", "1 1/8"] },
    { left: "1/3", right: "1/6", correct: "1/2", wrong: ["2/9", "1/6", "2/3"] }
  ];

  var FRACTION_MULT_POOL = [
    { left: "5/6", right: "3/5", correct: "1/2", wrong: ["2/3", "3/4", "5/6"] },
    { left: "2/3", right: "3/4", correct: "1/2", wrong: ["5/7", "3/8", "5/12"] },
    { left: "4/5", right: "2/3", correct: "8/15", wrong: ["6/8", "2/15", "3/15"] },
    { left: "3/4", right: "2/5", correct: "3/10", wrong: ["5/9", "1/10", "5/20"] },
    { left: "5/8", right: "4/5", correct: "1/2", wrong: ["9/13", "1/8", "4/13"] },
    { left: "2/7", right: "7/8", correct: "1/4", wrong: ["9/15", "1/8", "3/8"] }
  ];

  var FRACTION_DIV_POOL = [
    { left: "7/8", right: "1/4", correct: "3 1/2", wrong: ["2 1/2", "3", "4"] },
    { left: "5/6", right: "1/3", correct: "2 1/2", wrong: ["1 1/2", "2", "3"] },
    { left: "3/4", right: "1/8", correct: "6", wrong: ["4", "5", "8"] },
    { left: "2/3", right: "1/6", correct: "4", wrong: ["2", "3", "6"] },
    { left: "5/8", right: "1/2", correct: "1 1/4", wrong: ["5/8", "1 1/2", "2 1/2"] },
    { left: "9/10", right: "3/5", correct: "1 1/2", wrong: ["3/5", "1 1/5", "2"] }
  ];

  function pickFractionPool(pool, opSymbol) {
    var entry = pool[randomInt(0, pool.length - 1)];
    return makeGenQuestion(
      entry.left + " " + opSymbol + " " + entry.right + " = ?",
      entry.correct,
      entry.wrong
    );
  }

  function digitsOf(n) {
    return String(n)
      .split("")
      .reverse()
      .map(Number);
  }

  function needsRegrouping(a, b) {
    var da = digitsOf(a);
    var db = digitsOf(b);
    var len = Math.max(da.length, db.length);
    for (var i = 0; i < len; i++) {
      if ((da[i] || 0) < (db[i] || 0)) return true;
    }
    return false;
  }

  function genSubtraction() {
    var a, b;
    for (var attempt = 0; attempt < 50; attempt++) {
      a = randomInt(2000, 9899);
      b = randomInt(1000, a - 100);
      if (needsRegrouping(a, b)) break;
    }
    var correct = a - b;
    var wrong = [correct + 10, correct - 10, correct + 1000];
    return makeGenQuestion(
      fmtNum(a) + " − " + fmtNum(b) + " = ?",
      fmtNum(correct),
      wrong.map(fmtNum)
    );
  }

  function genMultiplication() {
    var a = randomInt(200, 899);
    var b = randomInt(12, 89);
    var correct = a * b;
    var wrong = [a * (b + 1), a * (b - 1), correct + 100];
    return makeGenQuestion(
      fmtNum(a) + " × " + b + " = ?",
      fmtNum(correct),
      wrong.map(fmtNum)
    );
  }

  function genDivision4by2() {
    var divisor = randomInt(11, 97);
    var minQuotient = Math.ceil(1000 / divisor);
    var maxQuotient = Math.floor(9999 / divisor);
    var quotient = randomInt(minQuotient, maxQuotient);
    var dividend = divisor * quotient;
    var wrong = [quotient + 10, quotient - 10, quotient + 1];
    return makeGenQuestion(
      fmtNum(dividend) + " ÷ " + divisor + " = ?",
      fmtNum(quotient),
      wrong.map(fmtNum)
    );
  }

  function genDivision4by1() {
    var divisor = randomInt(2, 9);
    var minQuotient = Math.ceil(1000 / divisor);
    var maxQuotient = Math.floor(9999 / divisor);
    var quotient = randomInt(minQuotient, maxQuotient);
    var dividend = divisor * quotient;
    var wrong = [quotient + 10, quotient - 10, quotient + 1];
    return makeGenQuestion(
      fmtNum(dividend) + " ÷ " + divisor + " = ?",
      fmtNum(quotient),
      wrong.map(fmtNum)
    );
  }

  // ---------- Adaptive Math Challenge generators, by difficulty tier ----------

  function genAddEasy() {
    var a = randomInt(20, 89);
    var b = randomInt(10, 79);
    var correct = a + b;
    var wrong = [correct + 10, correct - 10, correct + 1];
    return makeGenQuestion(a + " + " + b + " = ?", fmtNum(correct), wrong.map(fmtNum));
  }

  function genSubEasy() {
    var a = randomInt(40, 99);
    var b = randomInt(10, a - 10);
    var correct = a - b;
    var wrong = [correct + 10, correct - 10, correct + 1];
    return makeGenQuestion(a + " − " + b + " = ?", fmtNum(correct), wrong.map(fmtNum));
  }

  function genMultFacts() {
    var a = randomInt(2, 12);
    var b = randomInt(2, 12);
    var correct = a * b;
    var wrong = [correct + a, Math.max(correct - a, 1), correct + 1];
    return makeGenQuestion(a + " × " + b + " = ?", fmtNum(correct), wrong.map(fmtNum));
  }

  var UNIT_FRACTION_DENOMINATORS = [2, 3, 4, 5, 10];

  function genUnitFractionOfWhole() {
    var d = UNIT_FRACTION_DENOMINATORS[randomInt(0, UNIT_FRACTION_DENOMINATORS.length - 1)];
    var whole = d * randomInt(2, 9);
    var correct = whole / d;
    var wrong = [correct + d, Math.max(correct - 1, 1), whole];
    return makeGenQuestion(
      "What is 1/" + d + " of " + whole + "?",
      fmtNum(correct),
      wrong.map(fmtNum)
    );
  }

  function genAddMed() {
    var a = randomInt(200, 899);
    var b = randomInt(100, 799);
    var correct = a + b;
    var wrong = [correct + 10, correct - 10, correct + 100];
    return makeGenQuestion(
      fmtNum(a) + " + " + fmtNum(b) + " = ?",
      fmtNum(correct),
      wrong.map(fmtNum)
    );
  }

  function genMult2by1() {
    var a = randomInt(12, 89);
    var b = randomInt(2, 9);
    var correct = a * b;
    var wrong = [correct + b, Math.max(correct - b, 1), correct + 1];
    return makeGenQuestion(a + " × " + b + " = ?", fmtNum(correct), wrong.map(fmtNum));
  }

  function genDiv2by1() {
    var divisor = randomInt(2, 9);
    var quotient = randomInt(5, 40);
    var dividend = divisor * quotient;
    var wrong = [quotient + 1, Math.max(quotient - 1, 1), quotient + divisor];
    return makeGenQuestion(
      dividend + " ÷ " + divisor + " = ?",
      fmtNum(quotient),
      wrong.map(fmtNum)
    );
  }

  function genDecimalAddTenths() {
    var aT = randomInt(10, 89);
    var bT = randomInt(10, 89);
    var correct = aT + bT;
    var wrong = [correct + 10, correct - 10, correct + 1];
    return makeGenQuestion(
      fmtWeight(aT * 10) + " + " + fmtWeight(bT * 10) + " = ?",
      fmtWeight(correct * 10),
      wrong.map(function (w) {
        return fmtWeight(w * 10);
      })
    );
  }

  function genMultLarge() {
    var a = randomInt(200, 899);
    var b = randomInt(120, 489);
    var correct = a * b;
    var wrong = [a * (b + 1), a * (b - 1), correct + 1000];
    return makeGenQuestion(
      fmtNum(a) + " × " + fmtNum(b) + " = ?",
      fmtNum(correct),
      wrong.map(fmtNum)
    );
  }

  function genDivLarge() {
    var divisor = randomInt(11, 97);
    var minQuotient = Math.ceil(10000 / divisor);
    var maxQuotient = Math.floor(99999 / divisor);
    var quotient = randomInt(minQuotient, maxQuotient);
    var dividend = divisor * quotient;
    var wrong = [quotient + 10, quotient - 10, quotient + 1];
    return makeGenQuestion(
      fmtNum(dividend) + " ÷ " + divisor + " = ?",
      fmtNum(quotient),
      wrong.map(fmtNum)
    );
  }

  var PERCENT_FACTS = [
    { p: 10, div: 10 },
    { p: 20, div: 5 },
    { p: 25, div: 4 },
    { p: 50, div: 2 }
  ];

  function genPercentOf() {
    var fact = PERCENT_FACTS[randomInt(0, PERCENT_FACTS.length - 1)];
    var k = randomInt(2, 40);
    var base = fact.div * k;
    var wrong = [k + fact.div, Math.max(k - fact.div, 1), k + 1];
    return makeGenQuestion(
      "What is " + fact.p + "% of " + base + "?",
      fmtNum(k),
      wrong.map(fmtNum)
    );
  }

  // ---------- Geometry, measurement, and numerical-reasoning generators,
  // for the Adaptive Math Challenge (alongside the computation generators
  // above and the unit-conversion generators in MATH2_GENERATORS below). ----

  function genSquareArea() {
    var side = randomInt(3, 15);
    var correct = side * side;
    var wrong = [side * 4, correct + side, Math.max(correct - side, 1)];
    return makeGenQuestion(
      "A square has a side length of " + side + " feet. What is its area?",
      fmtNum(correct) + " square feet",
      wrong.map(function (w) {
        return fmtNum(w) + " square feet";
      })
    );
  }

  function genRectangleArea() {
    var length = randomInt(4, 20);
    var width = randomInt(3, 15);
    var correct = length * width;
    var perimeter = 2 * (length + width);
    var wrong = [perimeter, correct + length, Math.max(correct - width, 1)];
    return makeGenQuestion(
      "A rectangle is " + length + " feet long and " + width + " feet wide. What is its area?",
      fmtNum(correct) + " square feet",
      wrong.map(function (w) {
        return fmtNum(w) + " square feet";
      })
    );
  }

  var ANGLE_TYPES = [
    { label: "Acute", min: 10, max: 89 },
    { label: "Right", min: 90, max: 90 },
    { label: "Obtuse", min: 91, max: 170 }
  ];

  function genAngleType() {
    var correctType = ANGLE_TYPES[randomInt(0, ANGLE_TYPES.length - 1)];
    var degrees = randomInt(correctType.min, correctType.max);
    var wrong = ANGLE_TYPES.filter(function (t) {
      return t.label !== correctType.label;
    }).map(function (t) {
      return t.label;
    });
    wrong.push("Straight");
    return makeGenQuestion(
      "An angle measures " + degrees + " degrees. What type of angle is it?",
      correctType.label,
      wrong
    );
  }

  function genElapsedTime() {
    var startHour = randomInt(1, 9);
    var startMin = randomInt(0, 11) * 5;
    var elapsed = randomInt(2, 8) * 5;
    var startTotal = startHour * 60 + startMin;
    var endTotal = startTotal + elapsed;
    var endHour = Math.floor(endTotal / 60);
    var endMin = endTotal % 60;
    var startStr = startHour + ":" + (startMin < 10 ? "0" + startMin : startMin);
    var endStr = endHour + ":" + (endMin < 10 ? "0" + endMin : endMin);
    var wrong = [elapsed + 5, Math.max(elapsed - 5, 5), elapsed + 15];
    return makeGenQuestion(
      "Jayden started his homework at " +
        startStr +
        " and finished at " +
        endStr +
        ". How many minutes did his homework take?",
      elapsed + " minutes",
      wrong.map(function (w) {
        return w + " minutes";
      })
    );
  }

  function genUnitRate() {
    var items = randomInt(3, 9);
    var pricePer = randomInt(2, 12);
    var total = items * pricePer;
    var wrong = [total + pricePer, Math.max(total - pricePer, 1), items + pricePer];
    return makeGenQuestion(
      "Apples cost $" + pricePer + " each. How much do " + items + " apples cost?",
      "$" + total,
      wrong.map(function (w) {
        return "$" + w;
      })
    );
  }

  function genPatternNext() {
    var start = randomInt(2, 20);
    var step = randomInt(2, 9);
    var terms = [];
    for (var i = 0; i < 4; i++) {
      terms.push(fmtNum(start + step * i));
    }
    var correct = start + step * 4;
    var wrong = [correct + step, Math.max(correct - step, 1), correct + 1];
    return makeGenQuestion(
      "What is the next number in this pattern? " + terms.join(", ") + ", ___",
      fmtNum(correct),
      wrong.map(fmtNum)
    );
  }

  function genAverage() {
    var count = randomInt(3, 5);
    var nums = [];
    var sum = 0;
    for (var i = 0; i < count; i++) {
      var n = randomInt(2, 20);
      nums.push(n);
      sum += n;
    }
    var remainder = sum % count;
    if (remainder !== 0) {
      nums[0] += count - remainder;
      sum += count - remainder;
    }
    var correct = sum / count;
    var wrong = [correct + 1, Math.max(correct - 1, 1), correct + 2];
    return makeGenQuestion(
      "What is the average (mean) of these numbers: " + nums.join(", ") + "?",
      fmtNum(correct),
      wrong.map(fmtNum)
    );
  }

  function genDecimalAdd() {
    var aCents = randomInt(150, 950);
    if (aCents % 100 === 0) aCents += 3;
    var bCents = randomInt(150, 950);
    if (bCents % 100 === 0) bCents += 3;
    var correct = aCents + bCents;
    var wrong = [correct + 100, correct - 100, correct + 10];
    return makeGenQuestion(
      fmtWeight(aCents) + " + " + fmtWeight(bCents) + " = ?",
      fmtWeight(correct),
      wrong.map(fmtWeight)
    );
  }

  function genDecimalSub() {
    var aCents, bCents;
    for (var attempt = 0; attempt < 50; attempt++) {
      aCents = randomInt(500, 999);
      if (aCents % 100 === 0) aCents += 3;
      bCents = randomInt(150, aCents - 100);
      if (bCents % 100 === 0) bCents += 3;
      if (needsRegrouping(aCents, bCents)) break;
    }
    var correct = aCents - bCents;
    var wrong = [correct + 100, correct - 10, aCents + bCents];
    return makeGenQuestion(
      fmtWeight(aCents) + " − " + fmtWeight(bCents) + " = ?",
      fmtWeight(correct),
      wrong.map(fmtWeight)
    );
  }

  function genDecimalMult() {
    var aT = randomInt(15, 95);
    var bT = randomInt(12, 48);
    var correctHundredths = aT * bT;
    var wrong = [correctHundredths + 100, correctHundredths - 100, correctHundredths + 10];
    return makeGenQuestion(
      fmtWeight(aT * 10) + " × " + fmtWeight(bT * 10) + " = ?",
      fmtWeight(correctHundredths),
      wrong.map(fmtWeight)
    );
  }

  function genDecimalDiv() {
    var bT = randomInt(11, 25);
    var quotient = randomInt(2, 12);
    var dividendTenths = bT * quotient;
    var wrong = [String(quotient / 10), fmtNum(quotient * 10), fmtNum(quotient * 100)];
    return makeGenQuestion(
      fmtWeight(dividendTenths * 10) + " ÷ " + fmtWeight(bT * 10) + " = ?",
      String(quotient),
      wrong
    );
  }

  var MATH2_SET_GENERATORS = {
    computation1: function () {
      return [
        genSubtraction(),
        genMultiplication(),
        genMultiplication(),
        genDivision4by2(),
        genDivision4by1(),
        genDivision4by1(),
        pickFractionPool(FRACTION_ADD_POOL, "+"),
        pickFractionPool(FRACTION_MULT_POOL, "×"),
        genDecimalAdd(),
        genDecimalSub(),
        genDecimalMult(),
        genDecimalDiv(),
        pickFractionPool(FRACTION_DIV_POOL, "÷")
      ];
    }
  };

  // ---------- Adaptive Math Challenge ----------
  // A computer-adaptive-style quiz: starts at a middle difficulty level and
  // moves up a level after each correct answer, down a level after each
  // miss (bounded to [ADAPTIVE_MIN_LEVEL, ADAPTIVE_MAX_LEVEL]), generating
  // the next question just-in-time rather than pre-building a fixed list.

  var ADAPTIVE_MIN_LEVEL = 1;
  var ADAPTIVE_MAX_LEVEL = 5;
  var ADAPTIVE_START_LEVEL = 3;
  var ADAPTIVE_TOTAL_QUESTIONS = 15;

  var ADAPTIVE_LEVEL_POOLS = {
    1: [
      genAddEasy,
      genSubEasy,
      genMultFacts,
      genUnitFractionOfWhole,
      genPatternNext
    ],
    2: [
      genAddMed,
      genMult2by1,
      genDiv2by1,
      genDecimalAddTenths,
      genSquareArea,
      genElapsedTime,
      MATH2_GENERATORS.lengthStd,
      MATH2_GENERATORS.timeStd
    ],
    3: [
      genSubtraction,
      genMultiplication,
      genDivision4by2,
      genDecimalAdd,
      genDecimalSub,
      genRectangleArea,
      genAngleType,
      genUnitRate,
      genQuartsCups,
      MATH2_GENERATORS.weightStd,
      MATH2_GENERATORS.capacityStd,
      function () {
        return pickFractionPool(FRACTION_ADD_POOL, "+");
      }
    ],
    4: [
      genDivision4by1,
      genDecimalMult,
      genMultLarge,
      genRectangleWidth,
      genAverage,
      genSchoolMoney,
      MATH2_GENERATORS.lengthMetric,
      MATH2_GENERATORS.weightMetric,
      function () {
        return pickFractionPool(FRACTION_MULT_POOL, "×");
      }
    ],
    5: [
      genDivLarge,
      genDecimalDiv,
      genPercentOf,
      genPlaygroundPerimeter,
      genRiceStore,
      genFifthGradeFraction,
      genPencilsFractions,
      MATH2_GENERATORS.mixedReview,
      function () {
        return pickFractionPool(FRACTION_DIV_POOL, "÷");
      }
    ]
  };

  function generateAdaptiveQuestion(level) {
    var pool = ADAPTIVE_LEVEL_POOLS[level];
    var gen = pool[randomInt(0, pool.length - 1)];
    var q = gen();
    return {
      type: "math2",
      setId: "adaptiveChallenge",
      topic: "Adaptive Math Challenge",
      category: "adaptiveLevel" + level,
      prompt: q.prompt,
      choices: q.choices,
      answerIndex: q.answerIndex
    };
  }

  function adjustAdaptiveLevel(isCorrect) {
    quizState.adaptiveLevel = isCorrect
      ? Math.min(ADAPTIVE_MAX_LEVEL, quizState.adaptiveLevel + 1)
      : Math.max(ADAPTIVE_MIN_LEVEL, quizState.adaptiveLevel - 1);
    quizState.adaptivePeakLevel = Math.max(quizState.adaptivePeakLevel, quizState.adaptiveLevel);
  }

  function startAdaptiveMath2Challenge() {
    quizState = {
      setId: "adaptiveChallenge",
      mode: "math2Adaptive",
      questions: [generateAdaptiveQuestion(ADAPTIVE_START_LEVEL)],
      index: 0,
      score: 0,
      missedThisRound: [],
      startTime: Date.now(),
      adaptiveLevel: ADAPTIVE_START_LEVEL,
      adaptiveTotal: ADAPTIVE_TOTAL_QUESTIONS,
      adaptivePeakLevel: ADAPTIVE_START_LEVEL
    };
    startQuizTimer();
    renderQuestion();
    showScreen(quizScreen);
  }

  function weakMath2Categories(progress) {
    var seen = {};
    var categories = [];
    Object.keys(progress.missedMath2).forEach(function (key) {
      var cat = progress.missedMath2[key].data.category;
      if (cat && MATH2_GENERATORS[cat] && !seen[cat]) {
        seen[cat] = true;
        categories.push(cat);
      }
    });
    return categories;
  }

  function generateMath2Extras(categories, countPerCategory) {
    var extra = [];
    categories.forEach(function (category) {
      var generator = MATH2_GENERATORS[category];
      if (!generator) return;
      for (var i = 0; i < countPerCategory; i++) {
        extra.push(generator());
      }
    });
    return extra;
  }

  function startMath2Review(progress) {
    var problems = Object.keys(progress.missedMath2).map(function (key) {
      return progress.missedMath2[key].data;
    });
    var extra = generateMath2Extras(weakMath2Categories(progress), MATH2_EXTRA_PER_MISS);
    quizState = {
      setId: null,
      mode: "math2Review",
      questions: shuffle(problems.concat(extra)),
      index: 0,
      score: 0,
      missedThisRound: [],
      startTime: Date.now()
    };
    startQuizTimer();
    renderQuestion();
    showScreen(quizScreen);
  }

  function readingQuestions(passage) {
    return passage.questions.map(function (q) {
      return {
        type: "reading",
        passageId: passage.id,
        passageTitle: passage.title,
        passageText: passage.text,
        prompt: q.prompt,
        choices: q.choices,
        answerIndex: q.answerIndex,
        sampleAnswer: q.sampleAnswer
      };
    });
  }

  function startReadingQuiz(passage) {
    quizState = {
      setId: passage.id,
      mode: "reading",
      questions: shuffle(readingQuestions(passage)),
      index: 0,
      score: 0,
      missedThisRound: [],
      startTime: Date.now()
    };
    startQuizTimer();
    renderQuestion();
    showScreen(quizScreen);
  }

  function startReadingReview(progress) {
    var questions = Object.keys(progress.missedReading).map(function (key) {
      return progress.missedReading[key].data;
    });
    quizState = {
      setId: null,
      mode: "readingReview",
      questions: shuffle(questions),
      index: 0,
      score: 0,
      missedThisRound: [],
      startTime: Date.now()
    };
    startQuizTimer();
    renderQuestion();
    showScreen(quizScreen);
  }

  function socialQuestions(set) {
    return set.questions.map(function (q) {
      return {
        type: "social",
        setId: set.id,
        topic: set.name,
        prompt: q.prompt,
        choices: q.choices,
        answerIndex: q.answerIndex
      };
    });
  }

  function startSocialQuiz(set) {
    quizState = {
      setId: set.id,
      mode: "social",
      questions: shuffle(socialQuestions(set)),
      index: 0,
      score: 0,
      missedThisRound: []
    };
    renderQuestion();
    showScreen(quizScreen);
  }

  function startSocialReview(progress) {
    var questions = Object.keys(progress.missedSocial).map(function (key) {
      return progress.missedSocial[key].data;
    });
    quizState = {
      setId: null,
      mode: "socialReview",
      questions: shuffle(questions),
      index: 0,
      score: 0,
      missedThisRound: []
    };
    renderQuestion();
    showScreen(quizScreen);
  }

  function scienceQuestions(set) {
    return set.questions.map(function (q) {
      return {
        type: "science",
        setId: set.id,
        topic: set.name,
        prompt: q.prompt,
        choices: q.choices,
        answerIndex: q.answerIndex
      };
    });
  }

  function startScienceQuiz(set) {
    quizState = {
      setId: set.id,
      mode: "science",
      questions: shuffle(scienceQuestions(set)),
      index: 0,
      score: 0,
      missedThisRound: []
    };
    renderQuestion();
    showScreen(quizScreen);
  }

  function startScienceReview(progress) {
    var questions = Object.keys(progress.missedScience).map(function (key) {
      return progress.missedScience[key].data;
    });
    quizState = {
      setId: null,
      mode: "scienceReview",
      questions: shuffle(questions),
      index: 0,
      score: 0,
      missedThisRound: []
    };
    renderQuestion();
    showScreen(quizScreen);
  }

  function dolQuestions(set) {
    return set.questions.map(function (q) {
      return {
        type: "dol",
        setId: set.id,
        topic: set.name,
        prompt: q.prompt,
        choices: q.choices,
        answerIndex: q.answerIndex
      };
    });
  }

  function startDolQuiz(set) {
    quizState = {
      setId: set.id,
      mode: "dol",
      questions: shuffle(dolQuestions(set)),
      index: 0,
      score: 0,
      missedThisRound: []
    };
    renderQuestion();
    showScreen(quizScreen);
  }

  function startDolReview(progress) {
    var questions = Object.keys(progress.missedDol).map(function (key) {
      return progress.missedDol[key].data;
    });
    quizState = {
      setId: null,
      mode: "dolReview",
      questions: shuffle(questions),
      index: 0,
      score: 0,
      missedThisRound: []
    };
    renderQuestion();
    showScreen(quizScreen);
  }

  function spellingQuestions(set) {
    return set.questions.map(function (q) {
      return {
        type: "spelling",
        setId: set.id,
        topic: set.name,
        prompt: q.prompt,
        word: q.word,
        def: q.def
      };
    });
  }

  function startSpellingQuiz(set) {
    quizState = {
      setId: set.id,
      mode: "spelling",
      questions: shuffle(spellingQuestions(set)),
      index: 0,
      score: 0,
      missedThisRound: []
    };
    renderQuestion();
    showScreen(quizScreen);
  }

  function startSpellingReview(progress) {
    var questions = Object.keys(progress.missedSpelling).map(function (key) {
      return progress.missedSpelling[key].data;
    });
    quizState = {
      setId: null,
      mode: "spellingReview",
      questions: shuffle(questions),
      index: 0,
      score: 0,
      missedThisRound: []
    };
    renderQuestion();
    showScreen(quizScreen);
  }

  function wordStudyQuestions(set) {
    return set.questions.map(function (q) {
      return {
        type: "wordStudy",
        setId: set.id,
        topic: set.name,
        prompt: q.prompt,
        choices: q.choices,
        answerIndex: q.answerIndex
      };
    });
  }

  function startWordStudyQuiz(set) {
    quizState = {
      setId: set.id,
      mode: "wordStudy",
      questions: shuffle(wordStudyQuestions(set)),
      index: 0,
      score: 0,
      missedThisRound: []
    };
    renderQuestion();
    showScreen(quizScreen);
  }

  function startWordStudyReview(progress) {
    var questions = Object.keys(progress.missedWordStudy).map(function (key) {
      return progress.missedWordStudy[key].data;
    });
    quizState = {
      setId: null,
      mode: "wordStudyReview",
      questions: shuffle(questions),
      index: 0,
      score: 0,
      missedThisRound: []
    };
    renderQuestion();
    showScreen(quizScreen);
  }

  function renderQuestion() {
    stopSpellingSpeech();
    var q = quizState.questions[quizState.index];
    var isShortAnswer = q.type === "reading" && !q.choices;
    var isSpellingBee = q.type === "spelling" && !q.choices;
    var options =
      isShortAnswer || isSpellingBee
        ? []
        : shuffle(
            q.choices.map(function (text, i) {
              return { text: text, correct: i === q.answerIndex };
            })
          );

    clearChildren(quizScreen);

    var backBtn = document.createElement("button");
    backBtn.className = "back-btn";
    backBtn.textContent = "← Back";
    backBtn.addEventListener("click", function () {
      stopQuizTimer();
      stopSpellingSpeech();
      quizState = null;
      renderHome();
    });
    quizScreen.appendChild(backBtn);

    var progressTotal =
      quizState.mode === "math2Adaptive" ? quizState.adaptiveTotal : quizState.questions.length;
    var progressEl = document.createElement("div");
    progressEl.className = "quiz-progress";
    progressEl.textContent = "Question " + (quizState.index + 1) + " of " + progressTotal;
    quizScreen.appendChild(progressEl);

    if (quizState.mode === "math2Adaptive") {
      var levelEl = document.createElement("div");
      levelEl.className = "quiz-level";
      levelEl.textContent = "Level " + quizState.adaptiveLevel + " of " + ADAPTIVE_MAX_LEVEL;
      quizScreen.appendChild(levelEl);
    }

    if (isTimedMode(quizState.mode)) {
      var timerEl = document.createElement("div");
      timerEl.id = "quiz-timer";
      timerEl.className = "quiz-timer";
      timerEl.textContent =
        "⏱ " + formatElapsed(Math.floor((Date.now() - quizState.startTime) / 1000));
      quizScreen.appendChild(timerEl);
    }

    if (q.type === "reading") {
      var passageCard = document.createElement("div");
      passageCard.className = "passage-card";

      var passageTitleEl = document.createElement("div");
      passageTitleEl.className = "passage-title";
      passageTitleEl.textContent = q.passageTitle;
      passageCard.appendChild(passageTitleEl);

      q.passageText.split("\n\n").forEach(function (para) {
        var p = document.createElement("p");
        p.className = "passage-para";
        p.textContent = para;
        passageCard.appendChild(p);
      });

      quizScreen.appendChild(passageCard);

      var questionCard = document.createElement("div");
      questionCard.className = "phrase-card";
      var questionEl = document.createElement("p");
      questionEl.className = "phrase-text reading-question";
      questionEl.textContent = q.prompt;
      questionCard.appendChild(questionEl);
      quizScreen.appendChild(questionCard);
    } else {
      var card = document.createElement("div");
      card.className = "phrase-card";

      if (q.type === "math" || q.type === "social" || q.type === "math2" || q.type === "science" || q.type === "dol" || q.type === "spelling" || q.type === "wordStudy") {
        var topicEl = document.createElement("div");
        topicEl.className = "math-topic";
        topicEl.textContent = q.topic;
        card.appendChild(topicEl);
      }

      var phraseEl = document.createElement("p");
      phraseEl.className = "phrase-text";
      if (q.type === "math" || q.type === "social" || q.type === "math2" || q.type === "science" || q.type === "dol" || q.type === "spelling" || q.type === "wordStudy") {
        phraseEl.classList.add("text-prompt");
        phraseEl.textContent = q.prompt;
      } else {
        phraseEl.innerHTML = highlightWord(q.phrase, q.word);
      }
      card.appendChild(phraseEl);

      if (q.diagram) {
        var diagramWrap = document.createElement("div");
        diagramWrap.className = "diagram-wrap";
        var diagramSvg = buildDiagram(q.diagram);
        if (diagramSvg) diagramWrap.appendChild(diagramSvg);
        card.appendChild(diagramWrap);
      }

      quizScreen.appendChild(card);
    }

    if (isShortAnswer) {
      renderShortAnswer(q);
      return;
    }

    if (isSpellingBee) {
      renderSpellingBeeInput(q);
      return;
    }

    var choicesEl = document.createElement("div");
    choicesEl.className = "choices";
    var letters = ["A", "B", "C", "D"];

    options.forEach(function (opt, i) {
      var btn = document.createElement("button");
      btn.className = "choice-btn";
      btn.innerHTML =
        '<span class="choice-letter">' +
        letters[i] +
        "</span><span>" +
        opt.text +
        "</span>";
      btn.addEventListener("click", function () {
        handleAnswer(opt.correct, choicesEl, btn);
      });
      choicesEl.appendChild(btn);
    });

    quizScreen.appendChild(choicesEl);
  }

  var RACE_STEPS = [
    {
      key: "restate",
      label: "R — Restate the question",
      placeholder: "Turn the question into the start of your answer..."
    },
    {
      key: "answer",
      label: "A — Answer the question",
      placeholder: "State your answer clearly."
    },
    {
      key: "cite",
      label: "C — Cite evidence",
      placeholder: 'Quote or point to evidence from the text, e.g. "According to the article..."'
    },
    {
      key: "explain",
      label: "E — Explain",
      placeholder: "Explain how your evidence supports your answer."
    }
  ];

  function renderShortAnswer(q) {
    var wrap = document.createElement("div");
    wrap.className = "short-answer-wrap";

    var raceNote = document.createElement("div");
    raceNote.className = "race-note";
    raceNote.textContent =
      "Use the RACE strategy — fill in all four parts before checking your answer.";
    wrap.appendChild(raceNote);

    var fields = {};
    RACE_STEPS.forEach(function (step) {
      var field = document.createElement("div");
      field.className = "race-field";

      var label = document.createElement("label");
      label.className = "race-label";
      label.textContent = step.label;
      field.appendChild(label);

      var textarea = document.createElement("textarea");
      textarea.className = "short-answer-input";
      textarea.rows = 2;
      textarea.placeholder = step.placeholder;
      textarea.addEventListener("input", updateCheckBtnState);
      field.appendChild(textarea);

      fields[step.key] = textarea;
      wrap.appendChild(field);
    });

    var checkBtn = document.createElement("button");
    checkBtn.className = "next-btn";
    checkBtn.textContent = "Check My Answer";
    checkBtn.disabled = true;
    wrap.appendChild(checkBtn);

    function updateCheckBtnState() {
      var allFilled = RACE_STEPS.every(function (step) {
        return fields[step.key].value.trim().length > 0;
      });
      checkBtn.disabled = !allFilled;
    }

    quizScreen.appendChild(wrap);

    checkBtn.addEventListener("click", function () {
      RACE_STEPS.forEach(function (step) {
        fields[step.key].disabled = true;
      });
      checkBtn.remove();

      var sampleEl = document.createElement("div");
      sampleEl.className = "sample-answer-box";
      var sampleHtml = '<div class="sample-answer-label">Sample RACE answer</div>';
      RACE_STEPS.forEach(function (step) {
        sampleHtml +=
          '<p><span class="race-sample-label">' +
          step.label +
          "</span> " +
          q.sampleAnswer[step.key] +
          "</p>";
      });
      sampleEl.innerHTML = sampleHtml;
      wrap.appendChild(sampleEl);

      var selfAssessWrap = document.createElement("div");
      selfAssessWrap.className = "choices self-assess-wrap";

      var gotItBtn = document.createElement("button");
      gotItBtn.className = "choice-btn";
      gotItBtn.textContent = "I got it right";

      var reviewBtn = document.createElement("button");
      reviewBtn.className = "choice-btn";
      reviewBtn.textContent = "I need to review this";

      function finalizeShortAnswer(isCorrect, selectedBtn) {
        gotItBtn.disabled = true;
        reviewBtn.disabled = true;
        selectedBtn.classList.add(isCorrect ? "correct" : "incorrect");

        if (isCorrect) {
          quizState.score++;
        } else {
          quizState.missedThisRound.push(q);
        }
        updateReadingProgressForAnswer(q, isCorrect);

        var nextBtn = document.createElement("button");
        nextBtn.className = "next-btn";
        nextBtn.textContent =
          quizState.index + 1 < quizState.questions.length ? "Next" : "See Results";
        nextBtn.addEventListener("click", function () {
          quizState.index++;
          if (quizState.index < quizState.questions.length) {
            renderQuestion();
          } else {
            finishQuiz();
          }
        });
        quizScreen.appendChild(nextBtn);
      }

      gotItBtn.addEventListener("click", function () {
        finalizeShortAnswer(true, gotItBtn);
      });
      reviewBtn.addEventListener("click", function () {
        finalizeShortAnswer(false, reviewBtn);
      });

      selfAssessWrap.appendChild(gotItBtn);
      selfAssessWrap.appendChild(reviewBtn);
      wrap.appendChild(selfAssessWrap);
    });
  }

  function normalizeSpelling(s) {
    return s.trim().replace(/\s+/g, " ").toLowerCase();
  }

  function stopSpellingSpeech() {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  }

  function speakSpellingWord(q) {
    if (!window.speechSynthesis || typeof SpeechSynthesisUtterance === "undefined") return;
    stopSpellingSpeech();
    var utter = new SpeechSynthesisUtterance(
      q.def
        ? q.word + ". " + q.def + ". " + q.word + ", again."
        : q.word + ". " + q.word + ", again."
    );
    utter.rate = 0.85;
    window.speechSynthesis.speak(utter);
  }

  function renderSpellingBeeInput(q) {
    var wrap = document.createElement("div");
    wrap.className = "short-answer-wrap spelling-bee-wrap";

    var note = document.createElement("div");
    note.className = "race-note";
    note.textContent = "Type the word's spelling, then check your answer.";
    wrap.appendChild(note);

    if (window.speechSynthesis) {
      var hearBtn = document.createElement("button");
      hearBtn.type = "button";
      hearBtn.className = "hear-again-btn";
      hearBtn.textContent = "🔊 Hear it again";
      hearBtn.addEventListener("click", function () {
        speakSpellingWord(q);
      });
      wrap.appendChild(hearBtn);
      speakSpellingWord(q);
    }

    var input = document.createElement("input");
    input.type = "text";
    input.className = "short-answer-input spelling-input";
    input.autocomplete = "off";
    input.autocapitalize = "off";
    input.spellcheck = false;
    input.placeholder = "Type the spelling here...";
    wrap.appendChild(input);

    var checkBtn = document.createElement("button");
    checkBtn.className = "next-btn";
    checkBtn.textContent = "Check Spelling";
    checkBtn.disabled = true;
    wrap.appendChild(checkBtn);

    input.addEventListener("input", function () {
      checkBtn.disabled = input.value.trim().length === 0;
    });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !checkBtn.disabled) {
        submit();
      }
    });

    quizScreen.appendChild(wrap);
    input.focus();

    function submit() {
      input.disabled = true;
      checkBtn.remove();

      var isCorrect = normalizeSpelling(input.value) === normalizeSpelling(q.word);
      input.classList.add(isCorrect ? "correct" : "incorrect");

      var feedback = document.createElement("div");
      feedback.className = "sample-answer-box";
      feedback.innerHTML = isCorrect
        ? '<div class="sample-answer-label spelling-feedback-correct">Correct!</div><p>' +
          q.word +
          "</p>"
        : '<div class="sample-answer-label spelling-feedback-incorrect">Not quite.</div><p>The correct spelling is: <strong>' +
          q.word +
          "</strong></p>";
      wrap.appendChild(feedback);

      if (isCorrect) {
        quizState.score++;
      } else {
        quizState.missedThisRound.push(q);
      }
      updateSpellingProgressForAnswer(q, isCorrect);

      var nextBtn = document.createElement("button");
      nextBtn.className = "next-btn";
      nextBtn.textContent =
        quizState.index + 1 < quizState.questions.length ? "Next" : "See Results";
      nextBtn.addEventListener("click", function () {
        quizState.index++;
        if (quizState.index < quizState.questions.length) {
          renderQuestion();
        } else {
          finishQuiz();
        }
      });
      quizScreen.appendChild(nextBtn);
    }

    checkBtn.addEventListener("click", submit);
  }

  function handleAnswer(isCorrect, choicesEl, selectedBtn) {
    var q = quizState.questions[quizState.index];
    var correctText = q.choices[q.answerIndex];
    var buttons = choicesEl.querySelectorAll(".choice-btn");

    buttons.forEach(function (b) {
      b.disabled = true;
      var label = b.querySelector("span:last-child").textContent;
      if (label === correctText) {
        b.classList.add("correct");
      }
    });

    if (!isCorrect) {
      selectedBtn.classList.add("incorrect");
    }

    if (isCorrect) {
      quizState.score++;
    } else {
      quizState.missedThisRound.push(q);
    }
    if (quizState.mode === "math" || quizState.mode === "mathReview") {
      updateMathProgressForAnswer(q, isCorrect);
    } else if (quizState.mode === "math2" || quizState.mode === "math2Review") {
      updateMath2ProgressForAnswer(q, isCorrect);
    } else if (quizState.mode === "math2Adaptive") {
      updateMath2ProgressForAnswer(q, isCorrect);
      adjustAdaptiveLevel(isCorrect);
    } else if (quizState.mode === "reading" || quizState.mode === "readingReview") {
      updateReadingProgressForAnswer(q, isCorrect);
    } else if (quizState.mode === "social" || quizState.mode === "socialReview") {
      updateSocialProgressForAnswer(q, isCorrect);
    } else if (quizState.mode === "science" || quizState.mode === "scienceReview") {
      updateScienceProgressForAnswer(q, isCorrect);
    } else if (quizState.mode === "dol" || quizState.mode === "dolReview") {
      updateDolProgressForAnswer(q, isCorrect);
    } else if (quizState.mode === "wordStudy" || quizState.mode === "wordStudyReview") {
      updateWordStudyProgressForAnswer(q, isCorrect);
    } else {
      updateProgressForAnswer(q, isCorrect);
    }

    var isAdaptive = quizState.mode === "math2Adaptive";
    var hasMoreQuestions = isAdaptive
      ? quizState.index + 1 < quizState.adaptiveTotal
      : quizState.index + 1 < quizState.questions.length;

    var nextBtn = document.createElement("button");
    nextBtn.className = "next-btn";
    nextBtn.textContent = hasMoreQuestions ? "Next" : "See Results";
    nextBtn.addEventListener("click", function () {
      quizState.index++;
      if (isAdaptive && quizState.index < quizState.adaptiveTotal) {
        quizState.questions.push(generateAdaptiveQuestion(quizState.adaptiveLevel));
      }
      if (quizState.index < quizState.questions.length) {
        renderQuestion();
      } else {
        finishQuiz();
      }
    });
    quizScreen.appendChild(nextBtn);
  }

  function updateProgressForAnswer(word, isCorrect) {
    var progress = loadProgress();
    var key = word.word;

    if (isCorrect) {
      if (progress.missedWords[key]) {
        progress.missedWords[key].streak++;
        if (progress.missedWords[key].streak >= STREAK_TO_CLEAR) {
          delete progress.missedWords[key];
        }
      }
    } else {
      progress.missedWords[key] = { streak: 0, data: word };
    }

    saveProgress(progress);
  }

  function updateMathProgressForAnswer(problem, isCorrect) {
    var progress = loadProgress();
    var key = problem.prompt;

    if (isCorrect) {
      if (progress.missedMath[key]) {
        progress.missedMath[key].streak++;
        if (progress.missedMath[key].streak >= STREAK_TO_CLEAR) {
          delete progress.missedMath[key];
        }
      }
    } else {
      progress.missedMath[key] = { streak: 0, data: problem };
    }

    saveProgress(progress);
  }

  function updateMath2ProgressForAnswer(problem, isCorrect) {
    var progress = loadProgress();
    var key = problem.prompt;

    if (isCorrect) {
      if (progress.missedMath2[key]) {
        progress.missedMath2[key].streak++;
        if (progress.missedMath2[key].streak >= STREAK_TO_CLEAR) {
          delete progress.missedMath2[key];
        }
      }
    } else {
      progress.missedMath2[key] = { streak: 0, data: problem };
    }

    saveProgress(progress);
  }

  function updateReadingProgressForAnswer(question, isCorrect) {
    var progress = loadProgress();
    var key = question.passageId + "::" + question.prompt;

    if (isCorrect) {
      if (progress.missedReading[key]) {
        progress.missedReading[key].streak++;
        if (progress.missedReading[key].streak >= STREAK_TO_CLEAR) {
          delete progress.missedReading[key];
        }
      }
    } else {
      progress.missedReading[key] = { streak: 0, data: question };
    }

    saveProgress(progress);
  }

  function updateSocialProgressForAnswer(question, isCorrect) {
    var progress = loadProgress();
    var key = question.setId + "::" + question.prompt;

    if (isCorrect) {
      if (progress.missedSocial[key]) {
        progress.missedSocial[key].streak++;
        if (progress.missedSocial[key].streak >= STREAK_TO_CLEAR) {
          delete progress.missedSocial[key];
        }
      }
    } else {
      progress.missedSocial[key] = { streak: 0, data: question };
    }

    saveProgress(progress);
  }

  function updateScienceProgressForAnswer(question, isCorrect) {
    var progress = loadProgress();
    var key = question.setId + "::" + question.prompt;

    if (isCorrect) {
      if (progress.missedScience[key]) {
        progress.missedScience[key].streak++;
        if (progress.missedScience[key].streak >= STREAK_TO_CLEAR) {
          delete progress.missedScience[key];
        }
      }
    } else {
      progress.missedScience[key] = { streak: 0, data: question };
    }

    saveProgress(progress);
  }

  function updateDolProgressForAnswer(question, isCorrect) {
    var progress = loadProgress();
    var key = question.setId + "::" + question.prompt;

    if (isCorrect) {
      if (progress.missedDol[key]) {
        progress.missedDol[key].streak++;
        if (progress.missedDol[key].streak >= STREAK_TO_CLEAR) {
          delete progress.missedDol[key];
        }
      }
    } else {
      progress.missedDol[key] = { streak: 0, data: question };
    }

    saveProgress(progress);
  }

  function updateSpellingProgressForAnswer(question, isCorrect) {
    var progress = loadProgress();
    var key = question.setId + "::" + question.prompt;

    if (isCorrect) {
      if (progress.missedSpelling[key]) {
        progress.missedSpelling[key].streak++;
        if (progress.missedSpelling[key].streak >= STREAK_TO_CLEAR) {
          delete progress.missedSpelling[key];
        }
      }
    } else {
      progress.missedSpelling[key] = { streak: 0, data: question };
    }

    saveProgress(progress);
  }

  function updateWordStudyProgressForAnswer(question, isCorrect) {
    var progress = loadProgress();
    var key = question.setId + "::" + question.prompt;

    if (isCorrect) {
      if (progress.missedWordStudy[key]) {
        progress.missedWordStudy[key].streak++;
        if (progress.missedWordStudy[key].streak >= STREAK_TO_CLEAR) {
          delete progress.missedWordStudy[key];
        }
      }
    } else {
      progress.missedWordStudy[key] = { streak: 0, data: question };
    }

    saveProgress(progress);
  }

  function finishQuiz() {
    var elapsedSeconds = isTimedMode(quizState.mode)
      ? Math.floor((Date.now() - quizState.startTime) / 1000)
      : null;
    stopQuizTimer();
    stopSpellingSpeech();

    var progress = loadProgress();
    progress.history.push({
      setId: quizState.setId,
      mode: quizState.mode,
      score: quizState.score,
      total: quizState.questions.length,
      date: new Date().toISOString()
    });
    saveProgress(progress);
    renderEndScreen(
      quizState.score,
      quizState.questions.length,
      quizState.missedThisRound,
      quizState.mode,
      elapsedSeconds,
      quizState.adaptivePeakLevel
    );
  }

  // ---------- End screen ----------

  function encouragingMessage(score, total) {
    var pct = total === 0 ? 0 : score / total;
    if (pct === 1) return "Perfect score! Amazing work!";
    if (pct >= 0.9) return "Outstanding job!";
    if (pct >= 0.7) return "Great work — keep it up!";
    if (pct >= 0.5) return "Good effort — a little more practice will help!";
    return "Keep practicing — you'll get there!";
  }

  function renderEndScreen(score, total, missed, mode, elapsedSeconds, adaptivePeakLevel) {
    clearChildren(endScreen);

    var scoreBox = document.createElement("div");
    scoreBox.className = "end-score";
    scoreBox.innerHTML =
      '<div class="score-number">' +
      score +
      " / " +
      total +
      '</div><div class="score-message">' +
      encouragingMessage(score, total) +
      "</div>";
    if (elapsedSeconds != null) {
      scoreBox.innerHTML +=
        '<div class="score-time">Time: ' + formatElapsed(elapsedSeconds) + "</div>";
    }
    if (mode === "math2Adaptive" && adaptivePeakLevel != null) {
      scoreBox.innerHTML +=
        '<div class="score-time">Highest level reached: ' +
        adaptivePeakLevel +
        " of " +
        ADAPTIVE_MAX_LEVEL +
        "</div>";
    }
    endScreen.appendChild(scoreBox);

    var isMath =
      mode === "math" ||
      mode === "mathReview" ||
      mode === "math2" ||
      mode === "math2Review" ||
      mode === "math2Adaptive";
    var isReading = mode === "reading" || mode === "readingReview";
    var isSocial = mode === "social" || mode === "socialReview";
    var isScience = mode === "science" || mode === "scienceReview";
    var isDol = mode === "dol" || mode === "dolReview";
    var isSpelling = mode === "spelling" || mode === "spellingReview";
    var isWordStudy = mode === "wordStudy" || mode === "wordStudyReview";
    var usesPrompt = isMath || isReading || isSocial || isScience || isDol || isSpelling || isWordStudy;

    if (missed.length > 0) {
      var label = document.createElement("div");
      label.className = "section-label";
      label.textContent = isMath
        ? "Problems to Review"
        : isReading || isSocial || isScience || isDol || isSpelling || isWordStudy
        ? "Questions to Review"
        : "Words to Review";
      endScreen.appendChild(label);

      var list = document.createElement("ul");
      list.className = "missed-list";
      missed.forEach(function (item) {
        var li = document.createElement("li");
        if (usesPrompt) {
          li.innerHTML =
            '<span class="missed-word missed-prompt">' +
            item.prompt +
            '</span><span class="missed-meaning">Answer: ' +
            (item.choices
              ? item.choices[item.answerIndex]
              : item.word != null
              ? item.word
              : item.sampleAnswer) +
            "</span>";
        } else {
          li.innerHTML =
            '<span class="missed-word">' +
            item.word +
            '</span><span class="missed-meaning">' +
            item.meaning +
            "</span>";
        }
        list.appendChild(li);
      });
      endScreen.appendChild(list);
    }

    var homeBtn = document.createElement("button");
    homeBtn.className = "home-btn";
    homeBtn.textContent = "Back to Home";
    homeBtn.addEventListener("click", function () {
      quizState = null;
      renderHome();
    });
    endScreen.appendChild(homeBtn);

    showScreen(endScreen);
  }

  // ---------- Offline support ----------

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {
        // Offline caching is a nice-to-have; ignore registration failures
        // (e.g. when opened directly from the filesystem without a server).
      });
    });
  }

  // ---------- Init ----------

  renderHome();
})();
