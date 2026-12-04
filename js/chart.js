/* =========================================================
 * chart.js ― 相関図の描画
 *
 *  レイヤー構成（下から）:
 *   1. 背景画像  work.chartBg （自作の相関図画像をそのまま置いてもOK）
 *   2. 関係線    SVG（work.drawLines = false で非表示）
 *   3. 関係ラベル HTML
 *   4. キャラノード（未入手はシルエット＋「？」）
 *
 *  ノード位置は data.js の pos {x, y}（％）で指定。
 *  chartWidth（例 1.3）を指定すると、相関図をカードの1.3倍の横幅にして横スクロールで見られるようにします
 *  （キャラの丸の大きさは変わらず、キャラ同士の距離だけが広がる）
 *  関係ラベルは「2人の丸の縁と縁の間の中央」に置くので、大きさの違う丸の間でも丸に重なりにくい
 *  （rel.labelAt：0〜1 で線上の位置を変更（0.5＝中央）、rel.labelShift：{x, y}（％）で微調整）
 * ========================================================= */
(function () {
  const { el, charImage } = window.UI;
  const SVG_NS = "http://www.w3.org/2000/svg";

  /**
   * @param {object} work
   * @param {object} opt { onSelect(char), editMode:boolean }
   * @returns {HTMLElement}
   */
  function render(work, opt = {}) {
    const types = window.APP_DATA.relationTypes;
    const owned = (cid) => window.Store.isOwned(work.id, cid);

    // 横幅の倍率と縦横比（例 "3 / 4" × 1.3 → 横に1.3倍。高さは変わらない）
    const cw = work.chartWidth || 1;
    const [aw, ah] = String(work.chartAspect || "4 / 3").split("/").map(Number);
    const ratio = (aw / ah) * cw;   // 横 ÷ 縦
    const stage = el("div", {
      class: "chart-stage",
      "data-aspect": String(ratio),   // aspect-ratio に対応していない古い Safari 用（compat.js）
      style: { aspectRatio: `${ratio}`, width: `${cw * 100}%`, "--theme": work.themeColor || "#3d5a80", "--cw": cw },
    });
    // キャラの丸の半径（横幅に対する％）。style.css の --node-size（main 23%・sub 14%）と同じ値
    const radiusOf = (c) => ((c.importance === "sub" ? 14 : 23) / cw) / 2;
    /** 2人の丸の縁と縁を結んだ線上の位置（t＝0.5 で中央）。座標は％ */
    function labelPoint(a, b, t = 0.5) {
      const ax = a.pos.x, ay = a.pos.y / ratio, bx = b.pos.x, by = b.pos.y / ratio;   // 縦も横と同じ単位に
      const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
      const ra = radiusOf(a), rb = radiusOf(b);
      const sx = ax + (dx / len) * ra, sy = ay + (dy / len) * ra;          // a の縁
      const ex = bx - (dx / len) * rb, ey = by - (dy / len) * rb;          // b の縁
      const px = sx + (ex - sx) * t, py = sy + (ey - sy) * t;
      return { x: px, y: py * ratio };
    }

    // 1. 背景
    if (work.chartBg) {
      stage.appendChild(window.UI.safeImage(work.chartBg, { class: "chart-bg", alt: "", draggable: "false" }));
    }

    // 2. 関係線
    if (work.drawLines !== false) {
      const svg = document.createElementNS(SVG_NS, "svg");
      svg.setAttribute("class", "chart-lines");
      svg.setAttribute("viewBox", "0 0 100 100");
      svg.setAttribute("preserveAspectRatio", "none");

      work.relations.forEach((rel) => {
        const a = work.characters.find((c) => c.id === rel.from);
        const b = work.characters.find((c) => c.id === rel.to);
        if (!a || !b) return console.warn("relations に存在しないキャラIDがあります", rel);

        const known = owned(a.id) && owned(b.id);
        const t = types[rel.type] || { color: "#888", dash: "" };

        const line = document.createElementNS(SVG_NS, "line");
        line.setAttribute("x1", a.pos.x); line.setAttribute("y1", a.pos.y);
        line.setAttribute("x2", b.pos.x); line.setAttribute("y2", b.pos.y);
        line.setAttribute("stroke", known ? t.color : "#b9b4c9");
        line.setAttribute("stroke-width", known ? 3 : 2);
        line.setAttribute("stroke-dasharray", known ? t.dash : "4 6");
        line.setAttribute("vector-effect", "non-scaling-stroke");
        line.setAttribute("class", known ? "rel-line known" : "rel-line");
        svg.appendChild(line);

        // 3. ラベル（線の中点）
        const lp = labelPoint(a, b, rel.labelAt != null ? rel.labelAt : 0.5);
        const shift = rel.labelShift || { x: 0, y: 0 };
        const label = el("div", {
          class: `rel-label ${known ? "known" : ""}`,
          style: {
            left: `${lp.x + shift.x}%`,
            top: `${lp.y + shift.y}%`,
            borderColor: known ? t.color : "#b9b4c9",
          },
          title: known ? `${t.label}：${rel.label}` : "両方のキャラを集めると解放",
        }, known ? rel.label : "？？？");
        stage.appendChild(label);
      });
      stage.insertBefore(svg, stage.querySelector(".rel-label"));
    }

    // 4. キャラノード
    work.characters.forEach((c) => {
      const isOwned = owned(c.id);
      // 所持枚数が goldFrameCount（既定10枚）以上で金枠。それ未満は枠無し
      const isGold = window.Store.countOf(work.id, c.id) >= (window.APP_DATA.app.goldFrameCount || 10);
      const node = el("button", {
        // importance: "main"＝主人公・キーパーソン（大） / "sub"＝脇役（小）
        class: `chart-node ${isOwned ? "owned" : "locked"} ${isGold ? "is-gold" : ""} rarity-${c.rarity} imp-${c.importance || "main"}`,
        style: { left: `${c.pos.x}%`, top: `${c.pos.y}%` },
        "data-char": c.id,
        onclick: () => !opt.editMode && opt.onSelect && opt.onSelect(c, isOwned),
      }, [
        charImage(c, { owned: isOwned, useIcon: true, className: "node-img" }),
        el("span", { class: "node-name" }, isOwned ? c.name : "？？？"),
        window.Store.isNewFlag(work.id, c.id) ? el("span", { class: "new-badge" }, "NEW") : null,
      ]);
      stage.appendChild(node);
    });

    if (opt.editMode) enableEditMode(stage, work);
    return stage;
  }

  /**
   * 配置調整モード（開発用）
   * URL に ?edit=1 を付けるとノードをドラッグで動かせ、
   * 新しい座標をコンソール＆画面に出力 → data.js にコピペできる。
   */
  function enableEditMode(stage, work) {
    stage.classList.add("edit-mode");
    const out = el("pre", { class: "edit-output" }, "ノードをドラッグして位置を調整 → ここに出る pos を data.js にコピー");
    let dragging = null;

    stage.addEventListener("pointerdown", (e) => {
      const node = e.target.closest(".chart-node");
      if (!node) return;
      e.preventDefault();
      dragging = node;
      node.setPointerCapture(e.pointerId);
    });
    stage.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const r = stage.getBoundingClientRect();
      const x = Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100));
      const y = Math.max(0, Math.min(100, ((e.clientY - r.top) / r.height) * 100));
      dragging.style.left = `${x}%`;
      dragging.style.top = `${y}%`;
      const c = work.characters.find((ch) => ch.id === dragging.dataset.char);
      c.pos = { x: Math.round(x), y: Math.round(y) };
    });
    stage.addEventListener("pointerup", () => {
      if (!dragging) return;
      dragging = null;
      const text = work.characters.map((c) => `${c.id}: pos: { x: ${c.pos.x}, y: ${c.pos.y} },`).join("\n");
      out.textContent = text;
      console.log(text);
    });
    setTimeout(() => stage.after(out), 0);
  }

  /** 凡例 */
  function legend(work) {
    const types = window.APP_DATA.relationTypes;
    const used = [...new Set(work.relations.map((r) => r.type))];
    return el("div", { class: "chart-legend" }, used.map((k) => {
      const t = types[k];
      if (!t) return null;
      return el("span", { class: "legend-item" }, [
        el("i", { style: { background: t.color } }), t.label,
      ]);
    }));
  }

  window.Chart = { render, legend };
})();
