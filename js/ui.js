/* =========================================================
 * ui.js ― 共通UIヘルパー
 *  - el()          : DOM生成の短縮関数
 *  - charImage()   : キャラ画像（読み込み失敗時は仮アイコンに自動差し替え）
 *  - toast()/modal : 通知・モーダル
 * ========================================================= */
(function () {
  /** DOM生成: el("div", {class:"a", onclick:fn}, [子要素 or 文字列]) */
  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => {
      if (v == null || v === false) return;
      if (k === "class") node.className = v;
      else if (k === "style" && typeof v === "object") {
        // CSS変数（--xxx）は setProperty でないと反映されない
        Object.entries(v).forEach(([sk, sv]) =>
          sk.startsWith("--") ? node.style.setProperty(sk, sv) : (node.style[sk] = sv));
      }
      else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
      else if (k === "html") node.innerHTML = v;
      else node.setAttribute(k, v);
    });
    (Array.isArray(children) ? children : [children]).forEach((c) => {
      if (c == null || c === false) return;
      node.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(c) : c);
    });
    return node;
  }

  /** 名前から安定した色を作る（仮アイコン用） */
  function colorFromText(text) {
    let h = 0;
    for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) % 360;
    return `hsl(${h}, 45%, 62%)`;
  }

  /**
   * キャラ画像を返す。画像が無ければ仮画像（レアリティ色の背景＋「New Art / Coming Soon」）を表示。
   *  （未入手のときは従来どおり「?」のシルエット）
   * @param {object} char  キャラデータ
   * @param {object} opt   { owned:boolean, useIcon:boolean, className:string }
   */
  /**
   * アイコンの拡大：iconFocus = { x, y, zoom }
   *  x・y … 立ち絵の画像全体の中で、丸いアイコンの中心にしたい位置（％。左上が 0,0／右下が 100,100）
   *  zoom … 拡大率（1＝丸いっぱいに画像を収めた状態）
   *  画像の端が丸の中に入って隙間ができないよう、位置は自動で調整
   *  （画像の上下も含めた全体から切り抜くので、丸に普段写らない上の方の顔にも合わせられる）
   */
  function applyIconFocus(img, f) {
    if (!f) return;
    const place = () => {
      const ar = img.naturalHeight / img.naturalWidth;   // 縦÷横
      if (!ar) return;
      const z = Math.max(1, f.zoom || 1);
      const w = Math.max(1, 1 / ar) * z, h = w * ar;      // 丸（1×1）に対する画像の幅・高さ
      const fit = (pos, size) => Math.min(0, Math.max(1 - size, 0.5 - pos * size));
      const left = fit((f.x != null ? f.x : 50) / 100, w), top = fit((f.y != null ? f.y : 50) / 100, h);
      Object.assign(img.style, {
        position: "absolute", maxWidth: "none", objectFit: "fill",
        width: `${w * 100}%`, height: `${h * 100}%`, left: `${left * 100}%`, top: `${top * 100}%`,
      });
    };
    if (img.complete && img.naturalWidth) place(); else img.addEventListener("load", place, { once: true });
  }

  function charImage(char, opt = {}) {
    const { owned = true, useIcon = false, className = "" } = opt;
    const wrap = el("div", { class: `char-img ${className} ${owned ? "" : "is-locked"}` });
    const src = (useIcon && char.icon) || char.image;

    const rarity = (window.APP_DATA.gacha.rarities || []).find((r) => r.id === char.rarity);
    const placeholder = () => owned
      ? el("div", {
          class: "char-placeholder is-coming",
          style: { "--ph-color": rarity ? rarity.color : "#8a8299" },   // 背景＝レアリティの色（data.js の gacha.rarities）
        }, [el("span", { class: "ph-text" }, [el("span", {}, "New Art"), el("span", {}, "Coming Soon")])])
      : el("div", { class: "char-placeholder", style: { background: "#3a3550" } }, "?");

    if (!src) { wrap.appendChild(placeholder()); return wrap; }

    const img = el("img", { src, alt: owned ? char.name : "未入手", loading: "lazy", draggable: "false" });
    // アイコン（丸い枠）に立ち絵をそのまま使うときは、data.js の iconFocus で顔のあたりを拡大
    if (useIcon && !char.icon) applyIconFocus(img, char.iconFocus);
    img.addEventListener("error", () => {
      // アイコン画像が無ければ立ち絵 → それも無ければ仮アイコン
      if (useIcon && char.icon && img.src.indexOf(char.icon) >= 0 && char.image) {
        img.src = char.image;
        applyIconFocus(img, char.iconFocus);
        return;
      }
      img.replaceWith(placeholder());
    });
    wrap.appendChild(img);
    return wrap;
  }

  /** 汎用画像（失敗時は非表示 or 代替要素） */
  function safeImage(src, attrs = {}, fallback = null) {
    const img = el("img", { src, ...attrs });
    img.addEventListener("error", () => (fallback ? img.replaceWith(fallback) : img.remove()));
    return img;
  }

  function toast(message, ms = 2200) {
    const t = el("div", { class: "toast" }, message);
    document.body.appendChild(t);
    requestAnimationFrame(() => t.classList.add("show"));
    setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 400); }, ms);
  }

  function openModal(content, { className = "" } = {}) {
    closeModal();
    // ×ボタンはシートの枠の外（右上）に置くため、シート（.modal）と×ボタンを .modal-frame でまとめる
    const overlay = el("div", { class: "modal-overlay", onclick: (e) => e.target === overlay && closeModal() }, [
      el("div", { class: `modal-frame ${className}` }, [
        el("button", { class: "modal-close", "aria-label": "閉じる", onclick: closeModal }, "×"),
        el("div", { class: `modal ${className}` }, [content]),
      ]),
    ]);
    overlay.id = "modal-root";
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add("show"));
  }

  function closeModal() {
    const m = document.getElementById("modal-root");
    if (m) m.remove();
  }

  function rarityBadge(rarityId) {
    const r = window.Gacha.rarityOf(rarityId);
    return el("span", { class: `rarity-badge rarity-${r.id}`, style: { background: r.color } }, r.label);
  }

  window.UI = { el, charImage, safeImage, toast, openModal, closeModal, rarityBadge, colorFromText };
})();
