/* =========================================================
 * app.js ― 画面遷移（ハッシュルーティング）と各画面の描画
 *
 *  #/                 トップ（タイトル＋「ガチャを引く」「作品／相関図 一覧」＋あそびかた）
 *  #/gacha/{作品ID}    ガチャ（筐体カルーセル。左右スワイプで作品を切り替え）
 *  #/works            作品／相関図 一覧（縦リスト）
 *  #/work/{作品ID}     相関図（＝図鑑）
 *  #/profile          プロフィール（ヘッダー中央の人型アイコンから）
 *  #/oshi             推しファイル（キャラ詳細のハートで登録したキャラの一覧）
 *
 *  管理者用デバッグ版：debug.html を開く（= index.html?debug=1）
 *  相関図の配置調整  ：index.html?edit=1
 * ========================================================= */
(function () {
  const D = window.APP_DATA;
  const { el, charImage, toast, openModal, closeModal, rarityBadge, safeImage } = window.UI;
  const params = new URLSearchParams(location.search);
  const DEBUG = params.has("debug");
  const EDIT = params.has("edit");
  const debugState = { toggleOwned: false }; // 相関図タップで所持を切り替えるか

  const $view = () => document.getElementById("view");
  const findWork = (id) => D.works.find((w) => w.id === id);
  const pad = (n) => String(n).padStart(2, "0");

  /* =========================================================
   * ヘッダー・チケット表示
   * ========================================================= */
  function renderHeader() {
    const header = document.getElementById("app-header");
    header.innerHTML = "";
    // ヘッダー左上：header_logo.webp が無ければ文字（主題＋副題）で表示
    //   トップのタイトルと同じ部品（logoText）を小さく表示するので、主題と副題のバランスが揃います
    const titleFallback = logoText("span", "app-title");
    header.append(
      el("a", { href: "#/", class: "brand" }, [safeImage(D.app.logo, { class: "app-logo", alt: `${D.app.title} ${D.app.subtitle}` }, titleFallback)]),
      // ヘッダー中央：プロフィールボタン（〇の中にバストアップの人型）。
      //  お知らせボタンより一回り大きく、下にはみ出す分はヘッダーの背景を〇に沿って膨らませる（.profile-slot::before）
      el("div", { class: "profile-slot" }, [
        el("a", { href: "#/profile", class: "profile-btn", "aria-label": "プロフィール", html: PROFILE_SVG }),
      ]),
      el("div", { class: "header-right" }, [
        // お知らせボタン（〇の中にメールマーク）。未読があると右上に赤い●
        el("button", { class: "news-btn", type: "button", "aria-label": "お知らせ", onclick: showNewsOverlay }, [
          el("span", { class: "news-icon", html: MAIL_SVG }),
          el("span", { class: "news-dot js-news-dot" }),
        ]),
        el("div", { class: "ticket-pill", title: "ガチャチケット" }, [
          el("span", { class: "ticket-icon", html: TICKET_SVG }),
          staticDigits(el("span", { class: "ticket-count js-ticket-count", "data-v": String(window.Store.getTickets()) }), String(window.Store.getTickets())),
        ]),
      ]),
    );
    updateNewsDot();
  }

  /* =========================================================
   * お知らせ（オーバーレイ）
   * ========================================================= */
  function updateNewsDot() {
    document.querySelectorAll(".js-news-dot").forEach((d) => d.classList.toggle("show", window.Store.hasUnreadNews()));
  }

  /** お知らせ1件。コンプリート報酬（受取前）はテキスト下に「チケットを受け取る」ボタンを中央寄せで表示 */
  function newsItem(n) {
    const item = el("article", { class: "news-item" + (n.reward ? " is-reward" : "") + (n.important ? " is-important" : "") }, [
      el("div", { class: "news-head" }, [
        el("time", { class: "news-date" }, n.date),        // 左上：更新日（yyyy/mm/dd）
        n.important ? el("span", { class: "news-badge" }, "重要") : null,
      ]),
      el("p", { class: "news-message" }, n.message),     // 縦：中心 ／ 横：左寄せ
    ]);
    if (n.reward && !n.claimed) {
      item.appendChild(el("div", { class: "news-actions" }, [
        el("button", {
          class: "news-claim", type: "button",
          onclick: () => {
            const got = window.Store.claimReward(n.workId);
            if (!got) return;
            updateTickets();
            toast(`チケットを${got}枚受け取りました！`, 1600);
            // メッセージ１ → メッセージ２ に差し替え（ボタンはなくなる）
            const next = window.Store.allNews().find((x) => x.reward && x.workId === n.workId);
            const repl = newsItem(next);
            repl.classList.add("is-updated");
            item.replaceWith(repl);
            updateNewsDot();
          },
        }, [el("span", { class: "news-claim-icon", html: TICKET_SVG }), D.completeReward.button]),
      ]));
    }
    return item;
  }

  /** お知らせのオーバーレイ。important を渡すと「重要なお知らせ」としてその分だけ表示 */
  function showNewsOverlay(important) {
    const onlyImportant = Array.isArray(important);
    const news = onlyImportant ? important : window.Store.allNews();
    const close = () => {
      overlay.classList.remove("show");
      setTimeout(() => overlay.remove(), 250);
    };
    const items = news.length ? news.map(newsItem) : [el("p", { class: "news-empty" }, "お知らせはありません。")];
    const overlay = el("div", { class: "howto-overlay news-overlay", onclick: (e) => e.target === overlay && close() }, [
      el("div", { class: "howto-card news-card" }, [
        el("button", { class: "howto-close", "aria-label": "閉じる", onclick: close }, "✖"),
        el("h2", { class: "news-title" }, onlyImportant ? "重要なお知らせ" : "お知らせ"),      // 上部に固定
        el("div", { class: "news-list" }, items),         // ここだけスクロール
      ]),
    ]);
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add("show"));
    // 開いた時点で既読にし、赤い●を消す（重要なお知らせの自動表示では、表示した分だけ既読）
    if (onlyImportant) window.Store.markRead(news.map((n) => n.id));
    else window.Store.markNewsRead();
    updateNewsDot();
    if (!onlyImportant) refreshRemoteNews();   // 開いたついでに最新を確認（変わっていれば次回から反映）
  }

  /* =========================================================
   * 運営からのお知らせ（news.json）
   *  news.json を書き換えてサーバーに上げるだけで、アプリ本体を更新しなくても全員に届きます。
   *  アプリは「起動したとき」「ホーム画面から戻ってきたとき」「15分ごと」「お知らせを開いたとき」に最新を取りに行きます。
   *  取得した内容は端末に保存し、通信できないときはそれを表示します。
   *  書き方は news.json の先頭のコメント欄（_説明）と README を参照。
   * ========================================================= */
  const NEWS_URL = "news.json";
  const NEWS_INTERVAL = 15 * 60 * 1000;
  let newsFetching = false;
  function refreshRemoteNews() {
    if (newsFetching || !window.fetch || location.protocol === "file:") return;
    newsFetching = true;
    fetch(`${NEWS_URL}?t=${Date.now()}`, { cache: "no-store" })
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then((text) => {
        // 手で書いたときに付けがちな「最後の要素のあとのカンマ」は許す
        const data = JSON.parse(text.replace(/,(\s*[\]}])/g, "$1"));
        const list = Array.isArray(data) ? data : (data && data.news) || [];
        window.Store.setRemoteNews(list.filter((n) => n && n.id && n.date && n.message));
        updateNewsDot();
        maybeShowImportant();
      })
      .catch((e) => console.warn("お知らせ（news.json）を読み込めませんでした", e))
      .then(() => { newsFetching = false; });
  }

  /** 画面が落ち着いている（演出中・暗転中・他のウィンドウ表示中・入力中でない）か */
  function isIdle() {
    if (curtainEl && curtainEl.classList.contains("on")) return false;
    if (document.querySelector(".howto-overlay, .gacha-overlay, .modal-overlay, .gacha.is-busy")) return false;
    const a = document.activeElement;
    if (a && (a.tagName === "TEXTAREA" || a.tagName === "INPUT")) return false;
    return true;
  }

  /** 未読の「重要なお知らせ」があれば自動で表示（落ち着いているときだけ。だめなら次の画面切替で再挑戦） */
  function maybeShowImportant() {
    const list = window.Store.unreadImportant();
    if (!list.length || !isIdle()) return;
    showNewsOverlay(list);
  }

  /* =========================================================
   * アプリの自動更新（ホーム画面に追加したアプリ向け）
   *  新しい版を公開するときは、index.html の APP_VERSION と version.json の version を同じ新しい値にする。
   *  アプリは「起動したとき」「ホーム画面から戻ってきたとき」「15分ごと」に version.json を確認し、
   *  今の版と違えば、落ち着いているタイミングで読み込み直します（演出中・入力中などは次の画面切替の暗転中に）。
   *  プレイデータは端末（localStorage）に保存されているので、そのまま引き継がれます。
   * ========================================================= */
  const VERSION_URL = "version.json";
  let pendingVersion = null;
  function checkForUpdate() {
    if (!window.APP_VERSION || !window.fetch || location.protocol === "file:" || PREVIEW_FRAME) return;
    fetch(`${VERSION_URL}?t=${Date.now()}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((v) => {
        const ver = v && v.version ? String(v.version) : null;
        if (!ver || ver === window.APP_VERSION) return;
        let tried = null;
        try { tried = sessionStorage.getItem("bv-update-tried"); } catch (e) {}
        if (tried === ver) return;            // 読み込み直しても古いまま（キャッシュ）の場合、繰り返さない
        pendingVersion = ver;
        if (isIdle()) applyUpdate();
      })
      .catch(() => {});
  }
  /** 新しい版を読み込む（URL に版を付けて、古いファイルが使われないようにする。画面の位置はそのまま） */
  function applyUpdate() {
    if (!pendingVersion) return false;
    try { sessionStorage.setItem("bv-update-tried", pendingVersion); } catch (e) {}
    const q = new URLSearchParams(location.search);
    q.set("v", pendingVersion);
    if (curtainEl) curtainEl.classList.add("on", "is-loading");
    location.replace(`${location.pathname}?${q.toString()}${location.hash}`);
    return true;
  }
  /** 更新して開き直した直後に、ひとこと知らせる */
  function noticeUpdated() {
    let tried = null;
    try { tried = sessionStorage.getItem("bv-update-tried"); } catch (e) {}
    if (tried && tried === window.APP_VERSION) {
      try { sessionStorage.removeItem("bv-update-tried"); } catch (e) {}
      setTimeout(() => toast("最新版に更新しました", 2000), 600);
    }
  }
  const PREVIEW_FRAME = window.parent !== window;   // スマホプレビュー（debug.html）の中では自動更新しない

  function startBackgroundChecks() {
    noticeUpdated();
    refreshRemoteNews();
    checkForUpdate();
    setInterval(() => { refreshRemoteNews(); checkForUpdate(); }, NEWS_INTERVAL);
    // ホーム画面のアプリは閉じても裏で残っていることが多いので、戻ってきたときにも確認
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") { refreshRemoteNews(); checkForUpdate(); }
    });
  }

  /* ---------- アイコン（SVG） ----------
   *  端末によって絵文字の見た目が変わらないよう、SVGで統一しています。
   *  色は CSS の color（currentColor）で変わります。差し替える場合はここを編集。 */

  /** メールマーク（ヘッダーのお知らせボタン） */
  const MAIL_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="6" width="17" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4.5 7.5l7.5 5.6 7.5-5.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /** プロフィール（〇の中にバストアップの人型。肩は〇の縁で切れる） */
  const PROFILE_SVG =
    '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="18.5" r="8" fill="currentColor"/>' +
    '<path d="M7 50c0-11 7.6-18.5 17-18.5S41 39 41 50z" fill="currentColor"/></svg>';

  /** ハート（推しボタン）。登録中は塗りつぶし */
  const HEART_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3s-7.6-4.6-9.2-9.4C1.7 7.6 3.9 4.4 7.2 4.4c2 0 3.5 1.1 4.8 2.8 1.3-1.7 2.8-2.8 4.8-2.8 3.3 0 5.5 3.2 4.4 6.5-1.6 4.8-9.2 9.4-9.2 9.4z" ' +
    'stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';

  /** チケットマーク（斜めのチケット）。ヘッダー・ガチャボタン・トップの残量表示で共通 */
  const TICKET_SVG =
    '<svg class="ico-ticket" viewBox="0 0 24 24" aria-hidden="true"><g transform="rotate(-35 12 12)">' +
    '<path fill="currentColor" fill-rule="evenodd" d="M3 6.5h18a1 1 0 0 1 1 1V10a2 2 0 0 0 0 4v2.5a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V14a2 2 0 0 0 0-4V7.5a1 1 0 0 1 1-1z' +
    'M16.7 8.8a.7.7 0 1 0-1.4 0a.7.7 0 1 0 1.4 0zM16.7 12a.7.7 0 1 0-1.4 0a.7.7 0 1 0 1.4 0zM16.7 15.2a.7.7 0 1 0-1.4 0a.7.7 0 1 0 1.4 0z"/>' +
    '</g></svg>';

  /** 挿入演出用のチケット（横向き・金色）。手前から奥へ、横向きのまま挿入口に入る */
  const INSERT_TICKET_SVG =
    '<svg viewBox="0 0 28 16" aria-hidden="true"><defs><linearGradient id="insTk" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0" stop-color="#fff6c8"/><stop offset=".5" stop-color="#f2c94c"/><stop offset="1" stop-color="#c9971a"/></linearGradient></defs>' +
    '<path fill="url(#insTk)" stroke="#8a6410" stroke-width=".8" d="M2 1h24a1 1 0 0 1 1 1v3.8a2.2 2.2 0 0 0 0 4.4V14a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1v-3.8a2.2 2.2 0 0 0 0-4.4V2a1 1 0 0 1 1-1z"/>' +
    '<path d="M19 3.5v9" stroke="#8a6410" stroke-width=".7" stroke-dasharray="1.2 1.2"/>' +
    '<circle cx="9.5" cy="8" r="2.4" fill="none" stroke="#8a6410" stroke-width=".7"/></svg>';

  /** ガチャのカプセル（トップ「ガチャを引く」ボタン） */
  const CAPSULE_SVG =
    '<svg viewBox="0 0 48 48" aria-hidden="true">' +
    '<path d="M6 24a18 18 0 0 1 36 0z" fill="#fff"/>' +
    '<path d="M6 24a18 18 0 0 0 36 0z" fill="#fff" opacity=".55"/>' +
    '<rect x="5.5" y="22.6" width="37" height="2.8" rx="1.4" fill="#fff" opacity=".9"/>' +
    '<ellipse cx="16" cy="15" rx="4.5" ry="2.6" transform="rotate(-30 16 15)" fill="#e0607e" opacity=".35"/>' +
    '</svg>';

  /** 見開きの本（トップ「作品／相関図 一覧」ボタン） */
  const BOOK_SVG =
    '<svg viewBox="0 0 48 48" aria-hidden="true">' +
    '<path d="M24 13c-5.5-4-13-4.5-20-2.5v26c7-2 14.5-1.5 20 2.5z" fill="#fff"/>' +
    '<path d="M24 13c5.5-4 13-4.5 20-2.5v26c-7-2-14.5-1.5-20 2.5z" fill="#fff" opacity=".85"/>' +
    '<path d="M24 13v26" stroke="#3d5a80" stroke-opacity=".35" stroke-width="1.2"/>' +
    '<path d="M8 17c4-1 8.5-.8 12 .8M8 22c4-1 8.5-.8 12 .8M8 27c4-1 8.5-.8 12 .8M28 17.8c3.5-1.6 8-1.8 12-.8M28 22.8c3.5-1.6 8-1.8 12-.8M28 27.8c3.5-1.6 8-1.8 12-.8" ' +
    'fill="none" stroke="#3d5a80" stroke-opacity=".3" stroke-width="1.2" stroke-linecap="round"/>' +
    '</svg>';

  /**
   * チケット残量表示（トップのガチャボタン内）
   *  - チケットマーク10個を横並び。グレーがベースで、保有枚数分だけ左から白で表示
   *  - 10枚を超える分は「+20」のように小さく表示
   *  - 回復中は残り時間とゲージを表示
   */
  function recoveryGauge() {
    const max = D.gacha.recovery.max;
    return el("div", { class: "recovery-gauge js-recovery" }, [
      el("div", { class: "ticket-icons", "aria-label": "所持チケット" }, [
        ...Array.from({ length: max }, () => el("span", { class: "tkt", html: TICKET_SVG })),
        el("span", { class: "ticket-over js-ticket-over" }, ""),
      ]),
      el("div", { class: "rg-time js-recovery-time" }, ""),
      el("div", { class: "rg-track" }, [el("div", { class: "rg-fill js-recovery-fill" })]),
    ]);
  }

  /**
   * 数字を回転させて切り替える（ドラムが回るような表示）
   *  増えたとき：新しい数字が下から上へ ／ 減ったとき：上から下へ
   *  変わった桁だけが回り、右の桁から少しずつ遅れて動く。速さは ROLL で調整
   */
  /** 回転していないときの表示（回転中と同じ枠で1桁ずつ並べ、切替の前後で位置がずれないように） */
  function staticDigits(node, str) {
    node.textContent = "";
    [...str].forEach((c) => node.appendChild(el("span", { class: "roll-digit" }, c)));
    return node;
  }
  const ROLL = { duration: 520, stagger: 60, easing: "cubic-bezier(.25, 1.35, .45, 1)" };
  function rollNumber(node, value) {
    const prev = node.dataset.v;
    const next = String(value);
    if (prev === next) return;
    node.dataset.v = next;
    if (prev === undefined || matchMedia("(prefers-reduced-motion: reduce)").matches) { staticDigits(node, next); return; }
    const up = Number(next) > Number(prev);
    const len = Math.max(prev.length, next.length);
    const a = prev.padStart(len, " "), b = next.padStart(len, " ");
    node.textContent = "";
    for (let i = 0; i < len; i++) {
      const cell = el("span", { class: "roll-digit" });
      if (a[i] === b[i]) { cell.textContent = b[i] === " " ? "\u2007" : b[i]; node.appendChild(cell); continue; }
      const blank = (c) => (c === " " ? "\u2007" : c);   // 桁が増減するときの空白（数字と同じ幅）
      const strip = el("span", { class: "roll-strip" }, up
        ? [el("span", {}, blank(a[i])), el("span", {}, blank(b[i]))]     // 上へ回る
        : [el("span", {}, blank(b[i])), el("span", {}, blank(a[i]))]);   // 下へ回る
      cell.appendChild(strip);
      node.appendChild(cell);
      strip.animate(
        up ? [{ transform: "translateY(0)" }, { transform: "translateY(-50%)" }]
           : [{ transform: "translateY(-50%)" }, { transform: "translateY(0)" }],
        { duration: ROLL.duration, delay: (len - 1 - i) * ROLL.stagger, easing: ROLL.easing, fill: "both" },
      );
    }
    // 回り終わったら普通の文字に戻す（途中で次の変化が来たら、その回転を優先）
    clearTimeout(node._rollTimer);
    node._rollTimer = setTimeout(() => { if (node.dataset.v === next) staticDigits(node, next); },
      ROLL.duration + (len - 1) * ROLL.stagger + 50);
  }

  /** チケット数・回復ゲージを画面上のすべての箇所で更新（1秒ごと） */
  function updateTickets() {
    const st = window.Store.recoveryStatus();
    const t = window.Store.getTickets();
    document.querySelectorAll(".js-ticket-count").forEach((n) => rollNumber(n, t));
    updateNewsDot();   // コンプリート報酬が届いたら赤い●を付ける
    document.querySelectorAll(".js-recovery").forEach((g) => {
      g.classList.toggle("is-full", !st.active);
      g.querySelectorAll(".tkt").forEach((ic, i) => ic.classList.toggle("on", i < t));
    });
    document.querySelectorAll(".js-ticket-over").forEach((n) => (n.textContent = t > st.max ? `+${t - st.max}` : ""));
    document.querySelectorAll(".js-recovery-fill").forEach((f) => (f.style.width = `${Math.round(st.ratio * 100)}%`));
    document.querySelectorAll(".js-recovery-time").forEach((n) => {
      if (!st.active) { n.textContent = ""; return; }   // 上限（10枚）以上は回復しないので非表示
      const s = Math.ceil(st.remainMs / 1000);
      n.textContent = `あと ${pad(Math.floor(s / 60))}:${pad(s % 60)} で +1`;
    });
    postDebugStatus();   // デバッグ（プレビュー）の左側パネルに状態を送る
  }

  /* =========================================================
   * あそびかた（初回のみオーバーレイ、トップではアコーディオン）
   * ========================================================= */
  function howtoContent() {
    const H = D.howto;
    return el("div", { class: "howto-body" }, [
      el("ol", {}, H.steps.map((s) => el("li", {}, s))),
      H.note ? el("p", { class: "howto-note" }, H.note) : null,
    ]);
  }

  /**
   * 共通ダイアログ（画面中央・古い地図風のカード）
   *  title … 見出し ／ body … 本文（要素 or 文字列の配列） ／ buttons … [{ label, primary, onclick }]
   *  ✖ ボタン・背景タップ・各ボタンで閉じる。閉じた後に onClose を実行
   */
  function showDialog({ title, body = [], buttons = [], className = "", onClose } = {}) {
    const close = () => {
      overlay.classList.remove("show");
      setTimeout(() => overlay.remove(), 250);
      if (onClose) onClose();
    };
    const overlay = el("div", { class: "howto-overlay", onclick: (e) => e.target === overlay && close() }, [
      el("div", { class: `howto-card dialog-card ${className}`, role: "dialog", "aria-modal": "true" }, [
        el("button", { class: "howto-close", "aria-label": "閉じる", onclick: close }, "✖"),
        title ? el("h2", {}, title) : null,
        el("div", { class: "dialog-body" }, body),
        buttons.length ? el("div", { class: "dialog-buttons" }, buttons.map((b) =>
          el("button", { class: `btn ${b.primary ? "btn-primary" : ""}`, onclick: () => { close(); if (b.onclick) b.onclick(); } }, b.label))) : null,
      ]),
    ]);
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add("show"));
    return close;
  }

  /** チケット不足のお知らせ（モーダル） */
  function showTicketShortage(cost) {
    const have = window.Store.getTickets();
    const st = window.Store.recoveryStatus();
    const s = Math.ceil(st.remainMs / 1000);
    showDialog({
      title: "チケットが足りません",
      className: "ticket-dialog",
      body: [
        el("p", { class: "dialog-ticket" }, [
          el("span", { class: "ticket-icon", html: TICKET_SVG }),
          ` 所持 ${have}枚 ／ 必要 ${cost}枚`,
        ]),
        el("p", {}, "ガチャチケットは1時間に1枚、最大10枚まで自動で回復します。"),
        st.active ? el("p", { class: "dialog-sub" }, `次の回復まで あと ${pad(Math.floor(s / 60))}:${pad(s % 60)}`) : null,
      ],
      buttons: [{ label: "閉じる", primary: true }],
    });
  }

  function showHowtoOverlay() {
    const close = () => {
      window.Store.markHowtoSeen();
      overlay.classList.remove("show");
      setTimeout(() => overlay.remove(), 250);
      setTimeout(maybeShowImportant, 450);   // 重要なお知らせがあれば、あそびかたを閉じたあとに表示
    };
    const overlay = el("div", { class: "howto-overlay" }, [
      el("div", { class: "howto-card" }, [
        el("button", { class: "howto-close", "aria-label": "閉じる", onclick: close }, "✖"),
        el("h2", {}, D.howto.title),
        howtoContent(),
      ]),
    ]);
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add("show"));
  }

  /* =========================================================
   * トップ
   * ========================================================= */
  /**
   * タイトル文字（画像が無い場合の表示）。トップとヘッダーで共通
   *  - 主題：金のグラデーション＋白系の光沢の縁取り（data-text の重ね文字で表現）＋やや縦長
   *  - 副題：改行して主題より狭く
   */
  /**
   * 主題「BALLET VENDOR」を1文字ずつの部品に分けて作る
   *  - data.js の app.titleLetters で文字ごとの大きさ・上下位置・傾きを調整
   *  - capsule: true の文字はガシャポンのカプセル型（SVG）で表示
   *  - 光沢の線（左→右に走る白い光）が文字列全体でつながって見えるよう、各文字の位置を記録
   */
  let capsuleSeq = 0;   // SVG のグラデーションID をロゴごとに分けるための番号
  function logoMain(text = D.app.title, adjust = D.app.titleLetters || {}) {
    const main = el("span", { class: "logo-main", role: "img", "aria-label": text }, [...text].map((ch, i) => {
      if (ch === " ") return el("span", { class: "logo-sp" }, " ");
      const a = adjust[i] || {};
      const st = {};
      if (a.s) st["--s"] = a.s;
      if (a.y) st["--y"] = a.y + "em";
      if (a.r) st["--r"] = a.r + "deg";
      if (a.sx) st["--sx"] = a.sx;
      if (a.sy) st["--sy"] = a.sy;
      if (a.oy != null) st["transform-origin"] = `50% ${a.oy}%`;
      if (a.capsule) return capsuleLetter(st);
      return el("span", { class: `logo-ch ${a.cls || ""}`.trim(), "data-kern": a.kern, "data-text": ch, style: st, "aria-hidden": "true" }, ch);
    }));
    const measure = () => {
      if (!main.isConnected) return;
      main.style.setProperty("--w", main.offsetWidth + "px");
      main.querySelectorAll(".logo-ch").forEach((c) => c.style.setProperty("--x", c.offsetLeft + "px"));
    };
    if (window.ResizeObserver) new ResizeObserver(measure).observe(main);
    if (document.fonts) document.fonts.ready.then(measure);
    return main;
  }

  /** カプセル型の文字：上半分＝金、下半分＝銀白、中央に継ぎ目。後光と光沢の線つき */
  function capsuleLetter(st) {
    const id = `cap${++capsuleSeq}`;
    return el("span", { class: "logo-ch logo-capsule", style: st, "aria-hidden": "true", html:
      '<span class="cap-halo"></span>' +                                                  // 後光（柔らかい輝き）
      '<span class="cap-shine"></span>' +                                                 // 光沢の線
      '<svg viewBox="0 0 100 100">' +
      '<defs>' +
      `<linearGradient id="${id}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff8d6"/><stop offset=".45" stop-color="#fadc6e"/><stop offset="1" stop-color="#ecb914"/></linearGradient>` +
      `<linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#e6e9f2"/><stop offset="1" stop-color="#b8bfd0"/></linearGradient>` +
      `<linearGradient id="${id}r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#d9dde8"/><stop offset="1" stop-color="#f5f7fc"/></linearGradient>` +
      '</defs>' +
      `<circle cx="50" cy="50" r="45" fill="url(#${id}r)"/>` +                            // 縁取り（銀）
      `<path d="M10 50a40 40 0 0 1 80 0z" fill="url(#${id}t)"/>` +                         // 上半分（金）
      `<path d="M10 50a40 40 0 0 0 80 0z" fill="url(#${id}b)"/>` +                         // 下半分（銀白）
      '<circle cx="50" cy="50" r="40" fill="none" stroke="rgba(70,40,5,.55)" stroke-width="2"/>' +   // 縁の内側の影
      '<rect x="8" y="46.5" width="84" height="7" rx="3.5" fill="#c99a1e"/>' +             // 継ぎ目
      '<rect x="8" y="46.5" width="84" height="2.6" rx="1.3" fill="#fff3b0" opacity=".9"/>' +
      '<ellipse cx="34" cy="28" rx="11" ry="6.5" transform="rotate(-30 34 28)" fill="#fff" opacity=".75"/>' +   // ハイライト
      '</svg>' });
  }

  function logoText(tag, cls) {
    return el(tag, { class: `logo-text ${cls}` }, [
      logoMain(),
      el("span", { class: "logo-sub", "data-text": D.app.subtitle }, D.app.subtitle),   // data-text は縁取り用
    ]);
  }

  /**
   * 作品画像の上に重ねる英題（ガチャ筐体の前面・作品一覧の作品画像）
   *  タイトル「BALLET VENDOR」と同じ文字のデザイン（金色＋白系の縁取り＋光沢の線＋影）
   *  画像を入れても常に画像の上に表示。文字の大きさは枠の幅に合わせて自動調整
   */
  /* 英題の書体の調整（data.js の各作品の titleStyle）
   *  大文字＝タイトルと同じ書体（Cinzel Decorative）／小文字＝Cormorant Garamond
   *  narrow の小文字 … 少し細い太さ（600）にして横幅を NARROW 倍に詰める
   *  playfair の小文字 … Playfair Display に。上下の長さが Cormorant Garamond と同じになるよう文字ごとに縮小（PF_FIT） */
  const NARROW = 0.88;
  const PF_FIT = { k: 0.92, t: 0.69, p: 0.93, y: 0.96, default: 0.82 };
  // x の高さ（小文字の上のライン）：Playfair Display は Cormorant Garamond より高いので、
  //  ディセンダーのある小文字（p・y など）は下へずらして他の小文字と上のラインをそろえる
  const PF_XH = 0.54, CG_XH = 0.40, X_LETTERS = "acegmnopqrsuvwxyz";
  function coverLetterAdjust(text, style = {}) {
    const adj = {};
    [...text].forEach((ch, i) => {
      const lower = ch !== ch.toUpperCase();
      const a = { cls: lower ? "is-lower" : "" };
      const pf = lower && (style.playfair || "").includes(ch);
      if (pf) { a.cls += " is-pf"; a.s = PF_FIT[ch] || PF_FIT.default; }
      else if (lower && (style.narrow || "").includes(ch)) { a.cls += " is-narrow"; a.sx = NARROW; }
      Object.assign(a, (style.letters || {})[ch] || {}, (style.letters || {})[`#${i}`] || {});   // 文字ごとの細かい調整（data.js の letters）
      const pair = i > 0 ? text[i - 1] + ch : "";
      if (style.kern && style.kern[pair]) a.kern = style.kern[pair];   // 前の文字との間隔（data.js の kern）
      if (pf && X_LETTERS.includes(ch) && a.y == null) a.y = +(PF_XH - CG_XH / a.s).toFixed(3);   // 上のラインをそろえる
      adj[i] = a;
    });
    return adj;
  }

  /** 作品画像の内側の額縁（見た目は style.css の .cover-frame） */
  function coverFrame() { return el("i", { class: "cover-frame", "aria-hidden": "true" }); }

  function coverTitle(work) {
    const text = work.titleEn || work.title;
    const logo = el("span", { class: "logo-text cover-logo" }, [logoMain(text, coverLetterAdjust(text, work.titleStyle))]);
    const wrap = el("div", { class: "cover-title", "aria-hidden": "true" }, [logo]);
    // 枠の幅の88%に収まる大きさにする（文字数・フォントの違いに関係なく収まる）
    const fit = () => {
      if (!wrap.isConnected || !wrap.clientWidth) return;
      logo.style.setProperty("--logo", "20px");
      // 横幅を詰めた文字：縮めた分だけ左右の間隔も詰める（em 指定なので文字の大きさが変わっても同じ比率）
      //  前の文字との間隔（kern）は左側の余白に足す
      logo.querySelectorAll(".logo-ch").forEach((c) => {
        const sx = parseFloat(c.style.getPropertyValue("--sx")) || 1;
        const kern = parseFloat(c.dataset.kern) || 0;
        if (sx === 1 && !kern) return;
        c.style.marginLeft = c.style.marginRight = "";
        const fs = parseFloat(getComputedStyle(c).fontSize);
        const comp = -(1 - sx) * c.offsetWidth / 2 / fs;
        c.style.marginLeft = `${(comp + kern).toFixed(3)}em`;
        c.style.marginRight = `${comp.toFixed(3)}em`;
      });
      const w = logo.scrollWidth;
      if (!w) return;
      const size = Math.min(20 * (wrap.clientWidth * 0.82) / w, wrap.clientHeight * 0.5);   // 額縁の内側に収まる幅（枠の82%）
      logo.style.setProperty("--logo", `${size.toFixed(2)}px`);
    };
    if (window.ResizeObserver) new ResizeObserver(fit).observe(wrap);
    if (document.fonts) document.fonts.ready.then(fit);
    return wrap;
  }

  /**
   * トップ背景：画像要素を1つだけ作って使い回す
   *  → 毎回新しく読み込み・デコードしないので、他の画面から戻った時に背景がワンテンポ遅れて出るのを防ぎます
   */
  let topBgEl = null, topBgFailed = false;
  function topBackground() {
    if (topBgFailed) return el("span");                 // 画像が無い場合は CSS のグラデーション背景のみ
    if (!topBgEl) {
      topBgEl = el("img", { src: D.app.backgroundImage, class: "top-bg", alt: "", decoding: "sync" });
      topBgEl.addEventListener("error", () => { topBgFailed = true; topBgEl.remove(); });
    }
    return topBgEl;
  }
  /** 起動時に背景を先読み・デコードしておく */
  function preloadTopBackground() {
    const img = topBackground();
    if (img.decode) img.decode().catch(() => {});
  }

  function viewHome() {
    // タイトル：文字で表示（主題を大きく、副題は改行して小さく）
    const titleFallback = logoText("h1", "title-text");

    return el("section", { class: "page home" }, [
      // トップ全体：背景（top_bg.webp）＋下1/3の影 の上に
      //   タイトル → キャッチコピー → 2つのボタン（横幅1/3・縦並び）を縦に配置
      el("div", { class: "title-area" }, [
        starfield("top", 70),                         // 光の粒（星空）。紫のベース背景の上に散りばめる
        topBackground(),                              // 一度読み込んだ画像を使い回す（戻った時のラグ対策）
        el("div", { class: "top-shade" }),           // 下側ほど濃くなる黒い影
        el("div", { class: "top-title" }, [
          titleFallback,                                  // タイトルは文字で表現（ロゴ画像の差し込みは廃止）
        ]),
        // キャッチコピー（data-text は水面の映り込み用。CSS で同じ文字を上下反転して表示）
        el("p", { class: "top-tagline", "data-text": D.app.tagline }, D.app.tagline),
        el("nav", { class: "top-menu" }, [
          topButton({
            href: `#/gacha/${D.works[0].id}`, cls: "top-btn-gacha", icon: CAPSULE_SVG,
            label: "ガチャを引く", image: D.app.topButtons.gacha, extra: recoveryGauge(),
          }),
          topButton({
            href: "#/works", cls: "top-btn-works", icon: BOOK_SVG,
            label: ["作品／相関図", el("br"), "一覧"], image: D.app.topButtons.works,
          }),
          // 「あそびかた」：白文字（下線付き）。タップで初回と同じオーバーレイを表示
          el("button", { class: "howto-link", type: "button", onclick: showHowtoOverlay }, D.howto.title),
        ]),
      ]),
    ]);
  }

  /**
   * トップのボタン
   * image が読み込めたら画像ボタンに切り替え（文字は非表示・ゲージ等の extra は画像の上に重ねて表示）
   */
  function topButton({ href, cls, icon, label, sub, image, extra }) {
    const labelPart = el("span", { class: "top-btn-label" }, [
      el("span", { class: "top-btn-icon", html: icon }),   // SVG（文字列）をそのまま挿入
      el("span", { class: "top-btn-texts" }, [el("strong", {}, label), sub ? el("small", {}, sub) : null]),
    ]);
    const btn = el("a", { href, class: `top-btn ${cls}` }, [labelPart, extra || null]);
    if (image) {
      const probe = new Image();
      probe.onload = () => {
        btn.classList.add("has-image");
        btn.prepend(el("img", { src: image, alt: btn.textContent, class: "top-btn-img" }));
      };
      probe.src = image;
    }
    return btn;
  }

  /* =========================================================
   * 作品／相関図 一覧
   * ========================================================= */
  function viewWorks() {
    return el("section", { class: "page works" }, [
      el("a", { href: "#/", class: "back-link" }, "← トップ"),
      el("h1", { class: "page-title" }, "作品／相関図 一覧"),
      el("p", { class: "hint" }, "作品をタップすると相関図が開きます。"),
      el("div", { class: "work-list" }, D.works.map(workCard)),
    ]);
  }

  function workCard(w) {
    const p = window.Store.progress(w);
    const coverFallback = el("div", { class: "cover-placeholder", style: { background: w.themeColor } });   // 画像が無いときの背景（文字は coverTitle）
    return el("a", { href: `#/work/${w.id}`, class: "work-card", style: { "--theme": w.themeColor } }, [
      // 作品ヘッダー：作品イラスト（cover）。ガチャ筐体の前面と同じ画像
      el("div", { class: "work-cover" }, [safeImage(w.cover, { alt: w.title }, coverFallback), coverFrame(), coverTitle(w)]),   // 額縁・英題は画像の上に重ねる
      el("div", { class: "work-info" }, [
        el("h3", {}, w.title),
        el("p", { class: "muted" }, w.titleEn),
        progressBar(p),
      ]),
    ]);
  }

  function progressBar(p) {
    return el("div", { class: "progress" }, [
      el("div", { class: "progress-track" }, [
        el("div", { class: "progress-fill", style: { width: `${p.rate}%` } }, [
          el("span", { class: "progress-knob", "aria-hidden": "true" }),   // 進捗の右端の◎（操作はできない表示のみ）
        ]),
      ]),
      el("span", { class: "progress-text" }, `${p.got}/${p.total}`),
    ]);
  }

  /* =========================================================
   * 相関図（＝図鑑）
   * ========================================================= */
  function viewWork(id) {
    const w = findWork(id);
    if (!w) return viewNotFound();
    const p = window.Store.progress(w);

    const onSelect = (c, owned) => {
      if (DEBUG && debugState.toggleOwned) {
        window.Store.setOwned(w.id, c.id, !owned);
        rerenderKeepScroll();
        return;
      }
      showCharacter(w, c, owned);
    };

    return el("section", { class: "page work", style: { "--theme": w.themeColor } }, [
      el("a", { href: "#/works", class: "back-link" }, "← 作品／相関図 一覧"),
      el("header", { class: "work-header" }, [
        el("h1", {}, w.title),
        el("p", { class: "muted" }, `${w.titleEn} ／ 作曲：${w.composer} ／ 初演：${w.premiere}`),
        progressBar(p),
      ]),
      el("details", { class: "synopsis" }, [
        el("summary", {}, "あらすじを読む"),
        el("p", {}, w.synopsis),
      ]),
      el("p", { class: "hint" }, "キャラをタップで詳細。2人そろうと関係が解放されます。"),
      chartWrap(w, onSelect),
      window.Chart.legend(w),
      el("div", { class: "cta-row" }, [
        el("a", { href: `#/gacha/${w.id}`, class: "btn btn-primary" }, `「${w.title}」ガチャを引く`),
      ]),
    ]);
  }

  /** 相関図のカード。横に広い作品（data.js の chartWidth）は横スクロールでき、最初は中央を表示 */
  function chartWrap(w, onSelect) {
    const wide = (w.chartWidth || 1) > 1;
    const scroller = el("div", { class: "chart-scroll" }, [window.Chart.render(w, { onSelect, editMode: EDIT })]);
    const wrap = el("div", { class: `chart-wrap ${wide ? "is-wide" : ""}` }, [
      scroller,
      wide ? el("p", { class: "chart-scroll-hint" }, "← 左右にスクロールできます →") : null,
    ]);
    if (wide) {
      const center = () => { scroller.scrollLeft = (scroller.scrollWidth - scroller.clientWidth) / 2; };
      requestAnimationFrame(() => requestAnimationFrame(center));
    }
    return wrap;
  }

  /* ---------- キャラ詳細モーダル ----------
   *  古い紙風のデザインは適用せず、白いシート（.modal.char-modal）で表示
   *  画像の右側（下寄せ・左右中央）に推しボタン（ハート）。タップで推しファイルに登録／解除 */
  let oshiRefresh = null;   // 推しファイル画面を開いているときの一覧の再描画

  function oshiButton(work, c) {
    const btn = el("button", {
      class: `oshi-btn ${window.Store.isOshi(work.id, c.id) ? "is-on" : ""}`, type: "button",
      "aria-label": "推しファイルに登録", "aria-pressed": String(window.Store.isOshi(work.id, c.id)), html: HEART_SVG,
      onclick: () => {
        const on = window.Store.toggleOshi(work.id, c.id);
        btn.classList.toggle("is-on", on);
        btn.setAttribute("aria-pressed", String(on));
        btn.classList.remove("pop"); void btn.offsetWidth; btn.classList.add("pop");
        toast(on ? "推しファイルに登録されました" : "推しファイルから外しました", 1600);
        if (oshiRefresh) oshiRefresh();
      },
    });
    return btn;
  }

  /**
   * キャラ詳細の下部の自由記入メモ（キャラごとに保存。入力するたびに自動で保存）
   *  文字数の上限は MEMO_MAX
   */
  const MEMO_MAX = 500;
  function memoBox(work, c) {
    const status = el("span", { class: "memo-status", "aria-live": "polite" }, "");
    const count = el("span", { class: "memo-count" }, "");
    const area = el("textarea", {
      class: "memo-input", rows: "4", maxlength: String(MEMO_MAX),
      placeholder: "気づいたこと・好きな場面・観たい公演など、自由にメモできます",
      "aria-label": `${c.name}のメモ`,
    });
    area.value = window.Store.getMemo(work.id, c.id);
    const updateCount = () => { count.textContent = `${area.value.length}/${MEMO_MAX}`; };
    let timer = null;
    area.addEventListener("input", () => {
      updateCount();
      status.textContent = "";
      clearTimeout(timer);
      timer = setTimeout(() => { window.Store.setMemo(work.id, c.id, area.value); status.textContent = "保存しました"; }, 500);
    });
    area.addEventListener("blur", () => { clearTimeout(timer); window.Store.setMemo(work.id, c.id, area.value); });
    updateCount();
    return el("div", { class: "memo-box" }, [
      el("div", { class: "memo-head" }, [el("h3", {}, "メモ"), status]),
      area,
      el("div", { class: "memo-foot" }, [el("span", { class: "muted small" }, "この端末に自動で保存されます"), count]),
    ]);
  }

  function showCharacter(work, c, owned) {
    if (!owned) {
      openModal(el("div", { class: "char-detail locked" }, [
        charImage(c, { owned: false, className: "detail-img" }),
        el("h2", {}, "？？？"),
        el("p", { class: "muted" }, `ヒント：${c.role}`),
        el("p", {}, "ガチャで入手すると詳細が解放されます。"),
        el("a", { href: `#/gacha/${work.id}`, class: "btn btn-primary", onclick: closeModal }, "ガチャへ"),
      ]), { className: "char-modal" });
      return;
    }
    window.Store.clearNewFlag(work.id, c.id);

    const types = D.relationTypes;
    const rels = work.relations.filter((r) => r.from === c.id || r.to === c.id).map((r) => {
      const otherId = r.from === c.id ? r.to : r.from;
      const other = work.characters.find((x) => x.id === otherId);
      const known = window.Store.isOwned(work.id, otherId);
      const t = types[r.type] || {};
      return el("li", {}, [
        el("span", { class: "rel-chip", style: { background: t.color } }, t.label || r.type),
        el("strong", {}, known ? other.name : "？？？"),
        el("span", { class: "muted" }, known ? `― ${r.label}` : "― 未解放"),
      ]);
    });

    const count = window.Store.countOf(work.id, c.id);
    openModal(el("div", { class: "char-detail" }, [
      // 右上：所持数のリボン（右の辺がカードの右端にそろった台形）
      el("div", { class: "count-ribbon", "aria-label": `所持数 ${count}枚` }, [el("small", {}, "×"), el("strong", {}, String(count))]),
      el("div", { class: "detail-visual" }, [
        // 所持枚数が goldFrameCount 以上なら詳細画像も金枠
        charImage(c, {
          owned: true,
          className: `detail-img ${window.Store.countOf(work.id, c.id) >= D.app.goldFrameCount ? "is-gold" : ""}`,
        }),
        oshiButton(work, c),   // 画像の右下（画像の手前）
      ]),
      el("div", { class: "detail-body" }, [
        el("div", { class: "detail-head" }, [rarityBadge(c.rarity), el("span", { class: "muted" }, work.title)]),
        el("h2", {}, c.name),
        el("p", { class: "muted" }, `${c.nameEn} ／ ${c.role}`),
        el("p", {}, c.description),
        c.point ? el("div", { class: "watch-point" }, [el("strong", {}, "鑑賞ポイント"), el("p", {}, c.point)]) : null,
        rels.length ? el("div", { class: "detail-rels" }, [el("h3", {}, "関係"), el("ul", {}, rels)]) : null,
        memoBox(work, c),
      ]),
    ]), { className: "char-modal" });
    const badge = document.querySelector(`.chart-node[data-char="${c.id}"] .new-badge`);
    if (badge) badge.remove();
  }

  /* =========================================================
   * プロフィール（ヘッダー中央のアイコンから）
   *  ニックネーム ／ 全体コンプリート率 ／ 推しファイル ／ コンプリートした作品一覧 ／ 設定（あそびかた・お知らせ）
   * ========================================================= */
  function viewProfile() {
    const S = window.Store;
    const all = S.overallProgress();
    const oshi = sortOshi(S.oshiList(), "new");
    const done = S.completedWorks();

    const section = (title, body, extra = null) => el("section", { class: "profile-card" }, [
      // 見出しは中央。件数などは右端（左は中央にそろえるための空き）
      el("div", { class: "profile-card-head" }, [el("span"), el("h2", {}, title), extra || el("span")]),
      body,
    ]);

    return el("section", { class: "page profile" }, [
      el("a", { href: "#/", class: "back-link" }, "← トップ"),
      el("h1", { class: "page-title profile-title" }, "My Profile"),

      section("全体コンプリート率", el("div", { class: "overall" }, [
        el("p", { class: "overall-rate" }, [el("strong", {}, String(all.rate)), "%"]),
        progressBar(all),
        el("p", { class: "muted small" }, `全${D.works.length}作品・${all.total}キャラ中 ${all.got}キャラ入手`),
      ])),

      section("推しファイル", el("div", {}, [
        oshi.length
          ? el("div", { class: "oshi-preview" }, oshi.slice(0, 5).map((o) => oshiIcon(o, { small: true })))
          : el("p", { class: "muted small" }, "キャラ詳細のハートをタップすると、ここに登録されます。"),
        el("a", { href: "#/oshi", class: "btn btn-primary profile-link-btn" }, "推しファイルを見る"),
      ]), el("span", { class: "profile-count" }, `${oshi.length}人`)),

      section("コンプリートした作品", done.length
        ? el("ul", { class: "done-list" }, done.map((w) => el("li", {}, [
            el("a", { href: `#/work/${w.id}`, style: { "--theme": w.themeColor } }, [
              el("span", { class: "done-mark", "aria-hidden": "true" }, "★"),
              el("span", { class: "done-title" }, w.title),
              el("span", { class: "muted small" }, w.titleEn),
            ]),
          ])))
        : el("p", { class: "muted small" }, "まだコンプリートした作品はありません。相関図のキャラを全員集めるとここに並びます。"),
        el("span", { class: "profile-count" }, `${done.length}／${D.works.length}`)),

      section("設定", el("div", { class: "settings-list" }, [
        el("button", { type: "button", onclick: showHowtoOverlay }, "あそびかたを見る"),
        el("button", { type: "button", onclick: showNewsOverlay }, "お知らせを見る"),
      ])),
    ]);
  }

  /* =========================================================
   * 推しファイル（キャラ詳細のハートで登録したキャラの一覧）
   *  上部中央にタイトル、右端に「並び順」（プルダウン）。アイコンは横5×縦4マス
   *  （登録が20人を超えたら行が増える）。アイコンの表示は相関図と同じ
   * ========================================================= */
  const OSHI_SORTS = [
    { id: "new", label: "登録が新しい順" },
    { id: "old", label: "登録が古い順" },
    { id: "work", label: "作品順" },
    { id: "rarity", label: "レアリティ順" },
  ];
  const OSHI_GRID = { cols: 5, rows: 4 };   // 表示するマス目（収録キャラが増えたらここを調整）

  function sortOshi(list, how) {
    const wi = (o) => D.works.indexOf(o.work);
    const ci = (o) => o.work.characters.indexOf(o.char);
    const ri = (o) => D.gacha.rarities.findIndex((r) => r.id === o.char.rarity);
    const by = {
      new: (a, b) => b.at - a.at,
      old: (a, b) => a.at - b.at,
      work: (a, b) => wi(a) - wi(b) || ci(a) - ci(b),
      rarity: (a, b) => ri(a) - ri(b) || wi(a) - wi(b) || ci(a) - ci(b),
    };
    return [...list].sort(by[how] || by.new);
  }

  /** 推しファイルのアイコン1つ（相関図のノードと同じ表示：丸いキャラ画像＋名前、10枚以上で金枠） */
  function oshiIcon(o, { small = false } = {}) {
    const isGold = window.Store.countOf(o.work.id, o.char.id) >= D.app.goldFrameCount;
    return el("button", {
      type: "button",
      class: `oshi-cell ${isGold ? "is-gold" : ""} ${small ? "is-small" : ""}`,
      onclick: () => showCharacter(o.work, o.char, true),
    }, [
      charImage(o.char, { owned: true, useIcon: true, className: "node-img" }),
      small ? null : el("span", { class: "node-name" }, o.char.name),
    ]);
  }

  function viewOshi() {
    const S = window.Store;
    const grid = el("div", { class: "oshi-grid", style: { "--cols": OSHI_GRID.cols } });
    const renderGrid = () => {
      const list = sortOshi(S.oshiList(), S.getOshiSort());
      const cells = Math.max(OSHI_GRID.cols * OSHI_GRID.rows, Math.ceil(list.length / OSHI_GRID.cols) * OSHI_GRID.cols);
      grid.replaceChildren(...Array.from({ length: cells }, (_, i) =>
        list[i] ? oshiIcon(list[i]) : el("div", { class: "oshi-cell is-empty", "aria-hidden": "true" }, [el("i", { class: "node-img" })])));
      count.textContent = `${list.length}人登録中`;
      empty.hidden = list.length > 0;
    };
    const count = el("p", { class: "oshi-count" });
    const empty = el("p", { class: "hint oshi-empty" }, "キャラ詳細のハートをタップすると、ここに登録されます。");

    // 並び順（プルダウン）
    const label = () => (OSHI_SORTS.find((x) => x.id === S.getOshiSort()) || OSHI_SORTS[0]).label;
    const menu = el("div", { class: "sort-menu", role: "menu" });
    const sortBtn = el("button", { class: "sort-btn", type: "button", "aria-haspopup": "menu", "aria-expanded": "false" }, ["並び順", el("span", { class: "sort-caret", "aria-hidden": "true" }, "▾")]);
    const closeMenu = () => { menu.classList.remove("open"); sortBtn.setAttribute("aria-expanded", "false"); };
    const fillMenu = () => menu.replaceChildren(...OSHI_SORTS.map((o) => el("button", {
      type: "button", role: "menuitemradio", "aria-checked": String(o.id === S.getOshiSort()),
      class: o.id === S.getOshiSort() ? "is-current" : "",
      onclick: () => { S.setOshiSort(o.id); fillMenu(); closeMenu(); renderGrid(); toast(`${o.label}に並べ替えました`, 1200); },
    }, o.label)));
    sortBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = !menu.classList.contains("open");
      fillMenu();
      menu.classList.toggle("open", open);
      sortBtn.setAttribute("aria-expanded", String(open));
    });
    const page = el("section", { class: "page oshi", onclick: (e) => { if (!e.target.closest(".sort-wrap")) closeMenu(); } }, [
      el("a", { href: "#/profile", class: "back-link" }, "← プロフィール"),
      el("div", { class: "oshi-head" }, [
        el("span"),                                              // 左（タイトルを中央にするための空き）
        el("h1", { class: "page-title" }, "推しファイル"),       // 上部中央
        el("div", { class: "sort-wrap" }, [sortBtn, menu]),      // 右端
      ]),
      count,
      grid,
      empty,
    ]);
    renderGrid();
    oshiRefresh = renderGrid;   // 詳細のハートで外したら一覧に反映
    return page;
  }

  /* =========================================================
   * ガチャ（筐体カルーセル）
   * ========================================================= */
  function viewGacha(workId) {
    const G = D.gacha;
    let index = Math.max(0, D.works.findIndex((w) => w.id === workId));
    let busy = false;

    // 作品ごとの筐体スライド（すべて同じ位置に重ね、JSで円状に配置する）
    const slides = D.works.map((w, i) => {
      const machine = buildMachine(w);
      const slide = el("div", { class: "gacha-slide", style: { "--theme": w.themeColor }, "data-work": w.id }, [
        el("div", { class: "slide-title" }, [el("span", {}, w.title)]),  // 筐体の上に作品名（選択中のみ表示）
        machine.root,
      ]);
      // 左右（非選択）の筐体をタップしたらその作品へ回転
      slide.addEventListener("click", (e) => {
        if (busy || dragMoved || i === index) return;
        e.preventDefault();
        goTo(nearestStep(i));
      });
      // 切替中に毎コマ書き換える部品（タイトルと暗くする影）を先に集めておく
      return { work: w, slide, machine, title: slide.querySelector(".slide-title"),
        shades: Array.prototype.slice.call(machine.root.querySelectorAll(".m-shade")), side: -1 };
    });
    const N = slides.length;

    const track = el("div", { class: "machine-carousel" }, slides.map((s) => s.slide));
    const dots = el("div", { class: "carousel-dots" }, slides.map((s, i) =>
      el("button", { class: "dot", "aria-label": s.work.title, onclick: () => goTo(nearestStep(i)) })));
    const prev = el("button", { class: "carousel-arrow prev", "aria-label": "前の作品", html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>', onclick: () => goTo(pos - 1) });
    const next = el("button", { class: "carousel-arrow next", "aria-label": "次の作品", html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>', onclick: () => goTo(pos + 1) });

    const page = el("section", { class: "page gacha" });

    /* ---------- 円状カルーセル（ループ） ----------
     *  pos   … 回転位置（小数あり）。整数のとき、その番号の作品が正面
     *  index … 正面の作品番号（0〜N-1）
     *  各筐体の「正面からのずれ」o を -N/2〜N/2 に丸め（ループ）、o に応じて
     *  左右へのずらし・縮小・薄さ・重なり順を決める（奥へ回り込むように見える）
     *  見た目の数値は CAROUSEL で調整できます */
    const CAROUSEL = {
      sideX: 42,        // 隣の筐体の横位置（％。大きいほど外側）
      sideScale: 0.62,  // 隣の筐体の大きさ（1＝正面と同じ。0.62≒二回り小さい）
      sideY: -3,        // 隣の筐体の上下位置（％。マイナスで少し上＝奥にある感じ）
      duration: 450,    // 回転アニメーションの時間（ミリ秒）
    };
    let pos = index;
    let anim = null;
    const mod = (n) => ((n % N) + N) % N;
    const wrapOffset = (o) => { o = ((o % N) + N) % N; return o > N / 2 ? o - N : o; };
    /** 作品 i へ最短方向で回るための目標位置 */
    const nearestStep = (i) => pos + wrapOffset(i - pos);

    function layout() {
      slides.forEach((s, i) => {
        const o = N > 1 ? wrapOffset(i - pos) : 0;
        const a = Math.abs(o), sign = Math.sign(o);
        let x, sc, y, op;
        if (a <= 1) {             // 正面 → 隣
          x = o * CAROUSEL.sideX;
          sc = 1 - (1 - CAROUSEL.sideScale) * a;
          y = CAROUSEL.sideY * a;
          op = 1;
        } else {                  // 隣 → さらに奥（中央の裏側へ回り込む）
          const t = Math.min(a - 1, 1);
          x = sign * CAROUSEL.sideX * (1 - t);
          sc = CAROUSEL.sideScale * (1 - 0.3 * t);
          y = CAROUSEL.sideY * (1 + t);
          op = 1 - t;
        }
        // 作品数が少ないとき、ループの継ぎ目（真裏）で見えないようにフェード
        if (N > 1) op *= Math.max(0, Math.min(1, (N / 2 - a) / 0.5));
        s.slide.style.transform = `translate(${x}%, ${y}%) scale(${sc})`;
        s.slide.style.opacity = op;
        s.slide.style.zIndex = String(100 - Math.round(a * 10));
        // 正面からのずれ（0＝正面, 1＝隣）に合わせて、タイトルを消し・影を濃くする
        //  ※ 以前は --side を筐体全体に書き込んでいたため、毎コマ筐体の全部品の計算し直しが起きていた。
        //    いまは変わる部品（タイトル1つと影数個）の透明度だけを直接書き換える
        const side = Math.round(Math.min(a, 1) * 1000) / 1000;
        if (side !== s.side) {
          s.side = side;
          s.title.style.opacity = Math.max(0, 1 - side * 2.5);
          const sh = String(side * 0.4);
          for (let k = 0; k < s.shades.length; k++) s.shades[k].style.opacity = sh;
        }
        const center = a < 0.5;
        if (center !== s.slide.classList.contains("is-center")) s.slide.classList.toggle("is-center", center);
      });
    }

    function goTo(target) {
      if (busy || N < 2) return;
      cancelAnimationFrame(anim);
      const from = pos, t0 = performance.now();
      const ease = (t) => 1 - Math.pow(1 - t, 3);
      const step = (now) => {
        const t = Math.min(1, (now - t0) / CAROUSEL.duration);
        pos = from + (target - from) * ease(t);
        layout();
        if (t < 1) anim = requestAnimationFrame(step);
        else { pos = target; layout(); setIndex(mod(Math.round(target))); }
      };
      anim = requestAnimationFrame(step);
    }

    function setIndex(i) {
      index = i;
      const w = slides[i].work;
      // ※ 作品の色（--theme）は各筐体に個別に設定済み。画面全体には書き込まない（全体の計算し直しで一瞬止まるため）
      dots.querySelectorAll(".dot").forEach((d, k) => d.classList.toggle("active", k === i));
      // URL だけ更新（画面は再描画しない）
      history.replaceState(null, "", `${location.pathname}${location.search}#/gacha/${w.id}`);
    }

    // スワイプ（ドラッグ）で回転。指に合わせて回り、離すと近い作品で止まる。ループするので端はありません
    let dragStartX = 0, dragStartPos = 0, dragging = false, dragMoved = false;
    track.addEventListener("pointerdown", (e) => {
      if (busy || N < 2) return;
      dragging = true; dragMoved = false;
      dragStartX = e.clientX; dragStartPos = pos;
      cancelAnimationFrame(anim);
    });
    track.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - dragStartX;
      if (!dragMoved && Math.abs(dx) > 6) {
        dragMoved = true;
        track.setPointerCapture(e.pointerId);   // 指が筐体の外に出ても追従
      }
      if (!dragMoved) return;
      const unit = track.clientWidth * (CAROUSEL.sideX / 100) * 1.4;   // 1作品分の移動量
      pos = dragStartPos - dx / unit;
      layout();
    });
    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      if (!dragMoved) return;
      const dx = e.clientX - dragStartX;
      let target = Math.round(pos);
      // 少しのスワイプでも1作品は動くように
      if (target === dragStartPos && Math.abs(dx) > 30) target = dragStartPos + (dx < 0 ? 1 : -1);
      goTo(target);
      setTimeout(() => { dragMoved = false; }, 0);
    };
    track.addEventListener("pointerup", endDrag);
    track.addEventListener("pointercancel", endDrag);

    const doPull = async (count) => {
      if (busy) return;
      const { work, machine } = slides[index];
      const cost = count >= G.multiCount ? G.costMulti : G.costSingle * count;
      window.Store.holdRewards();   // コンプリート報酬は結果画面を閉じてから届ける
      const results = window.Gacha.pull(count, work.id);
      if (!results) return showTicketShortage(cost);   // チケット不足はモーダルで表示
      busy = true;
      page.classList.add("is-busy");     // 演出中はスワイプ・ボタンを無効化
      updateTickets();
      await animateMachine(machine, results);
      if (results.length > 1) await revealCards(results, machine.capsule.getBoundingClientRect());   // 10回：1枚ずつスワイプでめくってから一覧へ
      showResults(results);
      resetMachine(machine);
      page.classList.remove("is-busy");
      busy = false;
    };

    const buttons = el("div", { class: "pull-buttons" }, [
      el("button", { class: "btn btn-single btn-lg", onclick: () => doPull(1) },
        ["1回引く", el("small", { class: "cost" }, [el("span", { class: "ticket-icon", html: TICKET_SVG }), `×${G.costSingle}`])]),
      el("button", { class: "btn btn-accent btn-lg", onclick: () => doPull(G.multiCount) },
        [
          `${G.multiCount}回引く`,
          G.multiGuarantee ? el("span", { class: "guarantee" }, `[${G.multiGuarantee}以上1枚確定！]`) : null,
          el("small", { class: "cost" }, [el("span", { class: "ticket-icon", html: TICKET_SVG }), `×${G.costMulti}`]),
        ]),
    ]);

    page.append(
      el("a", { href: "#/", class: "back-link" }, "← トップ"),
      el("p", { class: "hint center gacha-hint" }, "← スワイプで作品を切り替え →"),
      el("div", { class: "carousel-wrap" }, [track, prev, next]),
      dots,
      buttons,
      // 排出率：文字情報のみのカード（筐体とほぼ同じ横幅・中央寄せ）
      el("div", { class: "rates-card" }, [
        el("p", { class: "rates-title" }, "排出率"),
        el("p", { class: "rates-main" }, window.Gacha.rates().map((r) => `${r.label} ${r.rate}%`).join(" ／ ")),
        el("p", { class: "rates-note" }, "同レアリティ内のキャラは均等に排出"),
        el("p", { class: "rates-note" }, `「${G.multiCount}回引く」で${G.multiGuarantee}以上1枚確定`),
      ]),
      el("div", { class: "gacha-spacer bottom" }),  // 下の余白
    );

    /** 暗転中の下準備：各筐体を一度ずつ正面（等倍）で描いておき、切替の初回に描く負担をなくす */
    page.warmUp = async () => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
      for (let i = 0; i < N; i++) { pos = i; layout(); await frame(); await frame(); }
      pos = index; layout(); await frame();
    };

    layout();
    setIndex(index);
    return page;
  }

  /* ---------- ガチャ筐体（パーツ：本体・作品イラスト・取っ手・カプセル） ---------- */
  /**
   * 左右（非選択）の筐体を暗くするための薄い影（パーツごとに、その形に沿って重ねる）
   *  濃さ（透明度）は viewGacha の layout() で直接変える
   *  画像のパーツは、画像の形（透明部分）に合わせて影をくり抜く（mask）
   */
  function shade(cls = "") { return el("i", { class: `m-shade ${cls}`.trim(), "aria-hidden": "true" }); }
  /** 画像が読み込めたら、影をその画像の形にする */
  function shadeForImage(img, sh, src) {
    img.addEventListener("load", () => { sh.style.setProperty("--mask", `url("${src}")`); sh.classList.add("is-mask"); sh.hidden = false; });
    sh.hidden = true;   // 画像が無いとき（仮パーツ表示）は使わない
    return sh;
  }

  function buildMachine(work) {
    const M = D.gacha.machine;
    const R = M.illustRect;

    // 本体：画像が無ければCSSで描いた仮の筐体（--theme の色で着色）
    // 中のカプセル配置（クリアカバー内の％。イラストの上下の隙間から見える）
    const balls = [
      // 下段（イラストの下から見える）
      [1, 0], [17, 1], [33, 0], [49, 1], [65, 0], [81, 1],
      [9, 16], [25, 17], [41, 16], [57, 17], [73, 16],
      // 上段（イラストの上から見える）
      [5, 72], [21, 74], [37, 71], [53, 73], [69, 72], [84, 70],
    ];
    const bodyFallback = el("div", { class: "m-body-css" }, [
      el("div", { class: "m-lid" }, [shade()]),                               // 蓋
      el("div", { class: "m-dome" }, [...balls.map(([x, y], i) =>             // クリアカバー（長方形）
        el("span", { class: "m-ball", style: { "--i": i, left: `${x}%`, bottom: `${y}%` } })), shade()]),
      el("div", { class: "m-base" }, [el("div", { class: "m-outlet" }), shade()]),
    ]);
    const bodySrc = work.machineBody || M.body;

    // 作品イラスト：クリアカバー前面の下2/3（上の隙間からカプセルが見える）
    const illustFallback = el("div", { class: "m-illust-fallback" });   // 画像が無いときの背景（文字は coverTitle）
    const illust = el("div", {
      class: "m-illust",
      style: { left: `${R.x}%`, top: `${R.y}%`, width: `${R.w}%`, height: `${R.h}%` },
    }, [safeImage(work.machineIllust || work.cover, { alt: work.title, draggable: "false" }, illustFallback), coverFrame(), coverTitle(work), el("i", { class: "m-glass" }), shade()]);   // 額縁・英題は画像の上、ガラスの映り込みの下

    const bodyImg = safeImage(bodySrc, { alt: "ガチャ筐体", draggable: "false" }, bodyFallback);
    const body = el("div", { class: "m-body" }, [
      bodyImg,
      shadeForImage(bodyImg, shade(), bodySrc),   // 筐体画像を使うとき：画像の形に沿った影
      illust,
    ]);

    // 取っ手
    const handleFallback = el("div", { class: "m-handle-css" }, [el("span")]);
    const handle = el("div", {
      class: "m-handle",
      style: { left: `${M.handlePos.x}%`, top: `${M.handlePos.y}%`, width: `${M.handlePos.size}%` },
    }, (() => {
      const img = safeImage(M.handle, { alt: "取っ手", draggable: "false" }, handleFallback);
      const sh = shade("is-round");   // 仮パーツ（丸）のときは丸い影、画像のときは画像の形の影
      img.addEventListener("load", () => { sh.style.setProperty("--mask", `url("${M.handle}")`); sh.classList.add("is-mask"); });
      return [img, sh];
    })());

    // カプセル（中身はガチャ実行時に差し込む）
    const capsule = el("div", {
      class: "m-capsule",
      style: { left: `${M.outletPos.x}%`, top: `${M.outletPos.y}%`, width: `${M.outletPos.size}%` },
    });

    // チケット挿入口（縦長・取っ手の左側）
    const SP = M.slotPos;
    const slot = M.showSlot === false ? null : el("div", {
      class: "m-slot",
      style: { left: `${SP.x}%`, top: `${SP.y}%`, width: `${SP.w}%`, height: `${SP.h}%` },
    }, [el("i", { class: "m-slot-inner" }, [el("i", { class: "m-slot-hole" })]), shade()]);   // 外枠 → 内枠 → 穴 の三重で立体的に

    const flash = el("div", { class: "m-flash" });
    const hint = el("p", { class: "tap-hint" }, "");
    const stage = el("div", { class: "machine-stage" }, [body, slot, handle, capsule, flash]);
    const root = el("div", { class: "machine-wrap" }, [stage, hint]);
    return { root, stage, body, handle, capsule, flash, hint, slot };
  }

  function capsuleElement(rarityId) {
    const M = D.gacha.machine;
    const color = window.Gacha.rarityOf(rarityId).color;
    const fallback = el("div", { class: "capsule-css", style: { "--cap": color } }, [
      el("div", { class: "capsule-top" }), el("div", { class: "capsule-bottom" }),
    ]);
    const src = M.capsules && M.capsules[rarityId];
    return el("div", { class: "capsule-inner", style: { "--glow": color } }, [
      src ? safeImage(src, { alt: "カプセル", draggable: "false" }, fallback) : fallback,
    ]);
  }

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  /**
   * 演出：①取っ手が回る＋筐体が揺れる → ②カプセルが落ちてくる → ③光って開く
   * 演出中に筐体をタップするとスキップ
   */
  async function animateMachine(m, results) {
    const T = D.gacha.machine.timing;
    const order = (id) => D.gacha.rarities.findIndex((r) => r.id === id);
    const best = results.reduce((a, b) => (order(b.char.rarity) < order(a.char.rarity) ? b : a));

    let skipped = false;
    const onSkip = () => { skipped = true; };
    m.stage.addEventListener("click", onSkip);
    const step = async (ms) => { const end = Date.now() + ms; while (!skipped && Date.now() < end) await wait(50); };

    m.hint.textContent = "タップでスキップ";
    m.capsule.innerHTML = "";
    m.capsule.appendChild(capsuleElement(best.char.rarity));

    // ⓪ チケットを挿入口へ入れる（1回引く＝1枚、10回引く＝10枚を素早く連続で）
    const insertMs = insertTickets(m, results.length);
    await step(insertMs);
    if (skipped) m.stage.querySelectorAll(".m-ticket-lane").forEach((t) => t.remove());

    m.stage.style.setProperty("--turn-dur", `${T.handle}ms`);    // 取っ手・カプセル・本体の動きを同じ長さで同期
    shuffleBalls(m.stage);                                       // カプセルの跳ね方を毎回ランダムに
    m.stage.classList.add("is-turning");                       // ① 取っ手を回す（半回転×2）
    await step(T.handle);

    m.stage.classList.remove("is-turning");                    // ② カプセルが出てくる
    m.stage.classList.add("is-dropping");
    await step(T.drop);

    m.stage.classList.add("is-glow", `glow-${best.char.rarity}`); // ③ 光る → 開く
    await step(T.beforeOpen);
    m.stage.classList.add("is-opening");
    await step(500);

    m.stage.removeEventListener("click", onSkip);
  }

  /**
   * 筐体内のカプセルの跳ね方を、引くたびにランダムに決める（取っ手の半回転×2 に合わせて2回跳ねる）
   *  x … 左右の動き（％）、y … 跳ねる高さ（％。マイナスで上）、r … 回転（度）、lag … 反応の遅れ
   */
  function shuffleBalls(stage) {
    const rnd = (a, b) => a + Math.random() * (b - a);
    const sign = () => (Math.random() < 0.5 ? -1 : 1);
    stage.querySelectorAll(".m-ball").forEach((b) => {
      b.style.setProperty("--x1", `${(sign() * rnd(4, 16)).toFixed(1)}%`);
      b.style.setProperty("--y1", `${(-rnd(16, 45)).toFixed(1)}%`);      // 1回目の半回転：やや控えめ
      b.style.setProperty("--r1", `${(sign() * rnd(10, 35)).toFixed(0)}deg`);
      b.style.setProperty("--x2", `${(sign() * rnd(6, 20)).toFixed(1)}%`);
      b.style.setProperty("--y2", `${(-rnd(25, 60)).toFixed(1)}%`);      // 2回目の半回転：大きく
      b.style.setProperty("--r2", `${(sign() * rnd(15, 45)).toFixed(0)}deg`);
      b.style.setProperty("--lag", `${rnd(0, 70).toFixed(0)}ms`);
    });
  }

  /**
   * チケット挿入の演出：横向きのチケットが左の手前に現れ、右の挿入口へ向かって
   * 奥（Z軸方向）に進みながら縮小し、横向きのまま真っ直ぐ差し込まれる
   *  ・perspective＋translate3d で手前→奥の立体的な移動、rotateY で先端を奥に向ける
   *  ・挿入口に入った部分は、右端が挿入口の位置にある「見える範囲（.m-ticket-lane）」の外に出るので
   *    自然に見えなくなる（＝挿入口に吸い込まれて見える）。動かすのは transform だけなので、
   *    10枚が同時に動いて端末の処理が重くなっても、挿入口からはみ出すことはない
   *  1回：チケットの右端が挿入口に入るまでスッとスムーズに近づき、
   *       そこから機械がカチッとつかんで、一定の速さで巻き取るように吸い込む
   *  10回：1枚目は挿入口まで同じ動き → そこから2枚目以降が連続で勢いよく入っていく
   *  時間は data.js の gacha.machine.insert。かかる時間（ミリ秒）を返す
   */
  function insertTickets(m, count) {
    const M = D.gacha.machine, I = M.insert, SP = M.slotPos;
    if (!m.slot) return 0;
    const P = "translate(-50%, -50%) perspective(420px)";
    // x,z … 挿入口から見た位置 ／ r … 奥への向き ／ tx … チケット自身の向きに沿ったずれ（-50%＝右端が挿入口）
    const T = (x, z, r, tx) => `${P} translate3d(${x}%, 0, ${z}px) rotateY(${r}deg) translateX(${tx}%)`;
    const ANG = 72;
    const START = { transform: T(-95, 170, 36, -50), opacity: 0 };            // 左・手前に現れる
    const NEAR = (o, e) => ({ transform: T(-70, 120, 48, -50), opacity: 1, offset: o, easing: e });
    const AT = (o, e) => ({ transform: T(0, 0, ANG, -50), opacity: 1, offset: o, easing: e });   // 右端が挿入口に
    const GRAB = (o, e) => ({ transform: T(0, 0, ANG, -43), opacity: 1, offset: o, easing: e }); // 機械がつかむ
    const IN = { transform: T(0, 0, ANG, 50), opacity: 1 };                 // 全部吸い込まれた（見える範囲の外へ）

    // 見える範囲：筐体の左外側から挿入口の中心まで（右端＝挿入口）。上下は筐体の外まで余裕をとる
    //  （左 -200%〜挿入口、上 -50%〜下 150% の範囲。チケットの位置・幅はこの範囲に対する % に換算）
    m.stage.querySelectorAll(".m-ticket-lane").forEach((n) => n.remove());
    const lane = el("div", { class: "m-ticket-lane", style: { left: "-200%", width: `${200 + SP.x}%`, top: "-50%", height: "200%" } });
    m.stage.appendChild(lane);
    const tLeft = "100%", tTop = `${((SP.y + 50) / 200) * 100}%`, tWidth = `${(30 / (200 + SP.x)) * 100}%`;   // 30% … 筐体の幅に対するチケットの幅

    const shoot = (frames, duration, delay) => {
      const t = el("div", { class: "m-ticket", style: { left: tLeft, top: tTop, width: tWidth }, html: INSERT_TICKET_SVG });
      lane.appendChild(t);
      const a = t.animate(frames, { duration, delay, easing: "linear", fill: "both" });
      a.onfinish = () => { t.remove(); if (!lane.children.length) lane.remove(); };
      return delay + duration;
    };

    // 1枚目（1回・10回共通）：挿入口までスッと近づく
    const first = count > 1 ? I.multiFirstIn : I.windIn;
    const total1 = I.approach + I.grab + first;
    const oA = I.approach / total1, oG = (I.approach + I.grab) / total1;
    let end = shoot([
      { ...START, easing: "cubic-bezier(.35, .2, .6, 1)" },
      NEAR(oA * .25, "cubic-bezier(.2, .45, .35, 1)"),
      AT(oA, "cubic-bezier(.2, .8, .3, 1)"),
      GRAB(oG, count > 1 ? "cubic-bezier(.5, 0, .9, .5)" : "cubic-bezier(.3, 0, .7, 1)"),   // 10回は勢いよく／1回は一定の速さで巻き取る
      IN,
    ], total1, 0);

    // 10回：2枚目以降が連続で勢いよく
    for (let i = 1; i < count; i++) {
      end = Math.max(end, shoot([
        { ...START, easing: "cubic-bezier(.3, .4, .5, 1)" },
        NEAR(.2, "cubic-bezier(.25, .5, .4, 1)"),
        AT(.6, "cubic-bezier(.55, 0, .9, .5)"),
        IN,
      ], I.multiEach, I.approach + I.grab + (i - 1) * I.multiInterval));
    }
    return end + 120;   // 最後の1枚が入ってから少しだけ間をおく
  }

  function resetMachine(m) {
    m.stage.className = "machine-stage";
    m.capsule.innerHTML = "";
    m.hint.textContent = "";
  }

  /** 結果表示 */
  /**
   * 「10回引く」のカード開封演出：重なったカードを1枚ずつ左右にスワイプして確認 → 最後の1枚で一覧（showResults）へ
   *  ・スワイプ（ドラッグ）：一定以上動かすか勢いよく払うと、その方向へ飛んでいく。少しだけなら元に戻る
   *  ・タップ／← → キー：右へ飛ばして次へ
   *  ・右上の「スキップ」：残りを飛ばして一覧へ
   *  ・初めて手に入れたキャラ：カードの外の輝きが強く、右上に「New!!」
   *  ・SSR：常にいちばん豪華（金の縁取り・光の筋・きらめき・カードの上を走る光。New なら輝きも重なる）
   *  ・カプセルが開いた白い光から、カードの束がカプセルの位置から飛び出して画面中央に収まる（fromRect）
   *  ・カードの左右に「〈」「〉」の矢印（SVG）。タップでもその方向へめくれる
   *  見た目は style.css の .reveal-*。めくる順は引いた順（10枚目＝SR以上確定の枠）
   */
  const CHEVRON_SVG = (dir) =>
    `<svg viewBox="0 0 24 48" aria-hidden="true"><path d="${dir < 0 ? "M18 4 L6 24 L18 44" : "M6 4 L18 24 L6 44"}" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  function revealCards(results, fromRect) {
    return new Promise((resolve) => {
      const total = results.length;
      let i = 0, busyFly = true;   // 登場の演出が終わるまではめくれない
      const counter = el("span", { class: "reveal-count" }, "");
      const deck = el("div", { class: "reveal-deck" });
      const hint = el("p", { class: "reveal-hint" }, "左右にスワイプしてめくる");
      const rays = el("div", { class: "reveal-rays", "aria-hidden": "true" });                 // SSR の後光（カードの後ろの光彩）
      const sparkles = el("div", { class: "reveal-sparkles", "aria-hidden": "true" },          // SSR のきらめき
        Array.from({ length: 14 }, (_, k) => el("i", { style: {
          left: `${50 + Math.cos(k * 2.4) * (38 + (k % 3) * 9)}%`, top: `${50 + Math.sin(k * 2.4) * (44 + (k % 4) * 7)}%`,
          "--d": `${(k % 7) * .18}s`, "--s": `${.6 + (k % 3) * .35}`,
        } })));
      const arrowL = el("button", { class: "reveal-arrow left", type: "button", "aria-label": "左へめくる", html: CHEVRON_SVG(-1), onclick: () => next(-1) });
      const arrowR = el("button", { class: "reveal-arrow right", type: "button", "aria-label": "右へめくる", html: CHEVRON_SVG(1), onclick: () => next(1) });
      const flash = el("div", { class: "reveal-flash", "aria-hidden": "true" });               // カプセルの光からのつなぎ
      const finish = () => { cleanup(); overlay.remove(); resolve(); };
      const stageWrap = el("div", { class: "reveal-stage" }, [rays, deck, sparkles, arrowL, arrowR]);
      const overlay = el("div", { class: "gacha-overlay reveal-overlay" }, [
        starfield("result", 80),
        el("div", { class: "reveal-top" }, [counter, el("button", { class: "reveal-skip", type: "button", onclick: finish }, "スキップ ≫")]),
        stageWrap,
        hint,
        flash,
      ]);
      // カードを下（最後）から順に積む → いちばん上が1枚目
      const cards = results.map((r) => {
        const rar = window.Gacha.rarityOf(r.char.rarity);
        return el("div", { class: `reveal-card rarity-${rar.id} ${r.isNew ? "is-new" : ""}`, style: { "--rcolor": rar.color } }, [
          r.isNew ? el("span", { class: "reveal-newmark" }, "New!!") : null,
          charImage(r.char, { owned: true, className: "result-img" }),
          rarityBadge(rar.id),
          el("strong", {}, r.char.name),
          rar.id === "SSR" ? el("i", { class: "reveal-sheen", "aria-hidden": "true" }) : null,   // カードの上を走る光
        ]);
      });
      cards.slice().reverse().forEach((c) => deck.appendChild(c));
      const layout = () => {
        counter.textContent = `${Math.min(i + 1, total)} / ${total}`;
        cards.forEach((c, k) => {
          const d = k - i;                     // 0＝いちばん上
          if (d < 0) return;
          c.style.zIndex = String(100 - d);
          const top = d === 0;
          if (top && !c.classList.contains("is-top")) { c.classList.remove("pop"); void c.offsetWidth; c.classList.add("pop"); }
          c.classList.toggle("is-top", top);
          if (top) { c.style.transform = ""; c.style.opacity = "1"; }
          else { c.style.transform = `translateY(${Math.min(d, 3) * 10}px) scale(${1 - Math.min(d, 3) * .04})`; c.style.opacity = d > 3 ? "0" : "1"; }
        });
        // いちばん上のカードに合わせて、後ろの光（SSR）を切り替え
        const topCard = cards[i];
        const ssr = !!topCard && topCard.classList.contains("rarity-SSR");
        stageWrap.classList.toggle("is-ssr", ssr);
        stageWrap.classList.toggle("is-new", !!topCard && topCard.classList.contains("is-new"));
        if (ssr) { stageWrap.classList.remove("burst"); void stageWrap.offsetWidth; stageWrap.classList.add("burst"); }
      };
      const next = (dir) => {
        if (busyFly || i >= total) return;
        busyFly = true;
        const c = cards[i];
        c.classList.add("is-flying");
        c.style.transform = `translate(${dir * 130}vw, -6vh) rotate(${dir * 28}deg)`;
        c.style.opacity = "0";
        i++;
        hint.classList.add("is-hidden");
        setTimeout(() => { c.remove(); busyFly = false; if (i >= total) finish(); else layout(); }, 320);
      };
      // スワイプ
      let sx = 0, sy = 0, st = 0, drag = null, moved = false;
      deck.addEventListener("pointerdown", (e) => {
        const c = e.target.closest(".reveal-card.is-top");
        if (!c || busyFly) return;
        drag = c; moved = false; sx = e.clientX; sy = e.clientY; st = performance.now();
        c.setPointerCapture(e.pointerId); c.classList.add("is-drag");
      });
      deck.addEventListener("pointermove", (e) => {
        if (!drag) return;
        const dx = e.clientX - sx, dy = e.clientY - sy;
        if (Math.abs(dx) > 5) moved = true;
        drag.style.transform = `translate(${dx}px, ${dy * .3}px) rotate(${dx / 14}deg)`;
      });
      const end = (e) => {
        if (!drag) return;
        const c = drag; drag = null; c.classList.remove("is-drag");
        const dx = e.clientX - sx, v = Math.abs(dx) / Math.max(1, performance.now() - st);
        if (!moved) return next(1);                                    // タップ
        if (Math.abs(dx) > 80 || v > .5) return next(Math.sign(dx) || 1);
        c.style.transform = "";                                         // 元に戻す
      };
      deck.addEventListener("pointerup", end);
      deck.addEventListener("pointercancel", end);
      const onKey = (e) => { if (e.key === "ArrowRight") next(1); else if (e.key === "ArrowLeft") next(-1); };
      document.addEventListener("keydown", onKey);
      const cleanup = () => document.removeEventListener("keydown", onKey);
      document.body.appendChild(overlay);
      layout();
      // 登場：白い光がひいていく中、カードの束がカプセルの位置から飛び出して中央に収まる
      const d = deck.getBoundingClientRect();
      const fx = fromRect ? fromRect.left + fromRect.width / 2 - (d.left + d.width / 2) : 0;
      const fy = fromRect ? fromRect.top + fromRect.height / 2 - (d.top + d.height / 2) : 120;
      deck.animate([
        { transform: `translate(${fx}px, ${fy}px) scale(.12) rotate(-8deg)`, opacity: 0 },
        { transform: `translate(${fx * .2}px, ${fy * .2 - 30}px) scale(.9) rotate(2deg)`, opacity: 1, offset: .55 },
        { transform: "translate(0, 0) scale(1.04) rotate(0)", offset: .8 },
        { transform: "none", opacity: 1 },
      ], { duration: 900, easing: "cubic-bezier(.2,.8,.25,1)", fill: "backwards" });
      flash.animate([{ opacity: .9 }, { opacity: 0 }], { duration: 700, easing: "ease-out", fill: "forwards" });
      setTimeout(() => { busyFly = false; stageWrap.classList.add("is-ready"); }, 850);
    });
  }

  function showResults(results) {
    const overlay = el("div", { class: "gacha-overlay" }, [starfield("result", 80)]);   // 背景：ガチャ画面と同じ星の粒
    const workId = results[0].work.id;
    // 結果画面を閉じたら、保留していたコンプリート報酬をお知らせに届ける（赤い●もここで付く）
    const release = () => { window.Store.releaseRewards(); updateNewsDot(); };
    overlay.append(
      // 「GET!」：作品画像の英題と同じデザイン（金色＋白系の縁取り＋影。光沢の線は無し）
      el("h2", { class: "result-title logo-text", "aria-label": "GET!" }, [logoMain("GET!", {})]),
      el("div", { class: `result-grid ${results.length === 1 ? "single" : ""}` }, results.map(resultCard)),
      el("div", { class: "cta-row" }, [
        el("button", { class: "btn", onclick: () => { release(); overlay.remove(); } }, "閉じる"),
        el("a", { class: "btn btn-primary", href: `#/work/${workId}`, onclick: release }, "相関図を見る"),   // 暗転してから結果画面を閉じて相関図へ
      ]),
    );
    document.body.appendChild(overlay);
  }

  function resultCard(r, i) {
    const rar = window.Gacha.rarityOf(r.char.rarity);
    return el("div", {
      class: `result-card rarity-${rar.id}`,
      style: { animationDelay: `${i * 0.12}s`, "--rcolor": rar.color },
    }, [
      r.isNew ? el("span", { class: "new-badge" }, "NEW") : null,
      charImage(r.char, { owned: true, className: "result-img" }),
      rarityBadge(rar.id),
      el("strong", {}, r.char.name),
    ]);
  }

  function viewNotFound() {
    return el("section", { class: "page" }, [el("p", {}, "ページが見つかりません。"), el("a", { href: "#/", class: "btn" }, "トップへ")]);
  }

  /* =========================================================
   * ルーター
   * ========================================================= */
  /** 現在の画面の種類（home / gacha / works / work） */
  const pageOf = (hash) => {
    const p = (hash || "#/").replace(/^#/, "").split("/")[1];
    return ["gacha", "works", "work", "profile", "oshi"].includes(p) ? p : "home";
  };
  let currentPage = null;

  /* ---------- 画面切替の暗転 → 明転 ----------
   *  画面の種類が変わる切替（トップ／ガチャ／作品一覧／各相関図 の間の移動）はすべて、ゆっくり暗転してから明転します。
   *  例：トップ↔ガチャ、トップ↔作品一覧、作品一覧↔各相関図、各相関図→ガチャ、ガチャ結果「相関図を見る」→各相関図
   *  速さは CURTAIN の数値（ミリ秒）と style.css の .page-curtain で調整できます */
  const CURTAIN = { fadeOut: 450, hold: 120, fadeIn: 600 };   // 暗くなる時間 ／ 真っ暗の時間 ／ 明るくなる時間
  let curtainEl = null, curtainToken = 0;
  const needsCurtain = (from, to) => !!from && from !== to;

  /** 暗転幕を先に作っておく（その場で作るとフェードせずに一瞬で暗くなるため） */
  function createCurtain() {
    if (curtainEl) return;
    curtainEl = el("div", { class: "page-curtain", "aria-hidden": "true" });
    document.body.appendChild(curtainEl);
    void curtainEl.offsetWidth;   // 初期状態（透明）を確定させる
  }

  async function onHashChange() {
    const to = pageOf(location.hash);
    if (!needsCurtain(currentPage, to)) { router(); return; }
    const token = ++curtainToken;
    createCurtain();
    curtainEl.style.setProperty("--curtain-out", `${CURTAIN.fadeOut}ms`);
    curtainEl.style.setProperty("--curtain-in", `${CURTAIN.fadeIn}ms`);
    const loading = to === "gacha" ? preloadGacha() : null;   // ガチャ画面へ：暗転と同時に画像の読み込みを始める
    curtainEl.classList.add("on");                  // ① 暗転
    await wait(CURTAIN.fadeOut + CURTAIN.hold);
    if (token !== curtainToken) return;             // 連打されたら最後の切替だけ反映
    if (pendingVersion && applyUpdate()) return;    // 新しい版があれば、暗転したまま読み込み直す（行き先の画面で開く）
    if (loading) {
      await waitLoading(loading);                    // 読み込みが終わるまで暗転のまま（長いときはぐるぐる表示）
      if (token !== curtainToken) return;
    }
    router();                                       // ② 真っ暗な間に画面を差し替え
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    if (token !== curtainToken) return;
    await warmUpView();                             // ガチャ画面：見えない間に各筐体を一度描いておく
    if (token !== curtainToken) return;
    curtainEl.classList.remove("is-loading");
    curtainEl.classList.remove("on");               // ③ 明転
  }

  /* =========================================================
   * ガチャ画面の事前読み込み
   *  筐体の切替がカクつかないよう、ガチャ画面を表示する前に
   *  全作品の作品画像・筐体のパーツ・カプセル画像を読み込み、表示の準備（デコード）まで済ませる。
   *  ・トップなどを表示して手が空いたら裏で読み込み開始（多くの場合、ガチャ画面を開くころには完了）
   *  ・終わっていなければ、暗転したまま待つ（0.3秒以上かかるときは、ぐるぐるマークを表示）
   *  ・一度読み込んだ画像は保持しておき、2回目以降は待ち時間なし
   * ========================================================= */
  const GACHA_PRELOAD_TIMEOUT = 10000;   // これ以上かかる場合は待たずに表示（通信が遅いとき用・ミリ秒）
  let gachaPreload = null;
  const keptImages = [];                  // 読み込んだ画像を保持（捨てられて再読み込みになるのを防ぐ）
  function gachaImageUrls() {
    const M = D.gacha.machine;
    const urls = [M.body, M.handle];
    D.works.forEach((w) => urls.push(w.machineIllust || w.cover, w.machineBody));
    Object.keys(M.capsules || {}).forEach((k) => urls.push(M.capsules[k]));
    return urls.filter((u, i) => u && urls.indexOf(u) === i);
  }
  function loadImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      keptImages.push(img);
      const done = () => resolve();
      img.onload = () => { if (img.decode) img.decode().then(done, done); else done(); };
      img.onerror = done;                 // 画像が無い（仮パーツ表示）場合もそのまま進む
      img.src = src;
    });
  }
  function preloadGacha() {
    if (!gachaPreload) gachaPreload = Promise.all(gachaImageUrls().map(loadImage));
    return gachaPreload;
  }
  /** 読み込み完了まで待つ。0.3秒を超えたら暗転幕にぐるぐるマークを出す */
  function waitLoading(promise) {
    let finished = false;
    const timer = setTimeout(() => { if (!finished && curtainEl) curtainEl.classList.add("is-loading"); }, 300);
    return Promise.race([promise, wait(GACHA_PRELOAD_TIMEOUT)]).then(() => { finished = true; clearTimeout(timer); });
  }
  function warmUpView() {
    const v = $view().firstElementChild;
    return v && v.warmUp ? v.warmUp() : Promise.resolve();
  }
  /** 最初に開いた画面がガチャ画面のとき（URLを直接開いた・再読み込み）：暗転した状態から始めて同じ準備をする */
  async function openGachaFirst() {
    createCurtain();
    curtainEl.style.transition = "none";
    curtainEl.classList.add("on");
    void curtainEl.offsetWidth;
    curtainEl.style.transition = "";
    curtainEl.style.setProperty("--curtain-in", `${CURTAIN.fadeIn}ms`);
    await waitLoading(preloadGacha());
    router();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await warmUpView();
    curtainEl.classList.remove("is-loading");
    curtainEl.classList.remove("on");
  }

  /* =========================================================
   * 星空のような光の粒（パーティクル）
   *  count … 粒の数。大きさ・明るさ・またたきの速さはランダム（一度作ったら使い回し、毎回同じ配置）
   * ========================================================= */
  const starfieldCache = {};
  function starfield(key, count = 70) {
    if (starfieldCache[key]) return starfieldCache[key];
    const rnd = (a, b) => a + Math.random() * (b - a);
    const field = el("div", { class: "starfield", "aria-hidden": "true" }, Array.from({ length: count }, () => {
      const big = Math.random() < 0.12;                       // 1割ほどは大きめで光のにじみ付き
      const size = big ? rnd(2.4, 3.6) : rnd(0.8, 2);
      return el("span", {
        class: `star ${big ? "big" : ""} ${Math.random() < 0.25 ? "warm" : ""}`,
        style: {
          left: `${rnd(0, 100)}%`, top: `${rnd(0, 100)}%`,
          width: `${size}px`, height: `${size}px`,
          "--op": rnd(0.35, 0.95).toFixed(2),
          "--tw": `${rnd(2.2, 5.5).toFixed(2)}s`,             // またたきの周期
          "--dl": `${(-rnd(0, 5)).toFixed(2)}s`,               // 開始をずらす
        },
      });
    }));
    starfieldCache[key] = field;
    return field;
  }

  /**
   * ガチャ・作品一覧・各相関図ページ共通の背景（画面に固定）
   *  ベースのグラデーション＋光の粒＋下に行くほど濃くなる影。背景にだけかかり、カードやボタンには影響しません
   *  ・ガチャ／作品一覧：トップと同じ紫系
   *  ・各相関図：作品ごとの色（themeColor）をベースにしたグラデーション
   */
  let pageBgEl = null;
  function updatePageBackground(page, arg) {
    if (!pageBgEl) {
      pageBgEl = el("div", { class: "page-bg", "aria-hidden": "true" }, [
        el("div", { class: "page-bg-base" }),
        starfield("pages", 80),
        el("div", { class: "page-bg-shade" }),
      ]);
      document.querySelector(".app-shell").prepend(pageBgEl);
    }
    pageBgEl.dataset.page = page;                            // home では非表示（トップは専用の背景）
    const w = page === "work" ? findWork(arg) : null;
    if (w) pageBgEl.style.setProperty("--theme", w.themeColor);
    else pageBgEl.style.removeProperty("--theme");
  }

  function router() {
    closeModal();
    window.Store.releaseRewards();   // 結果画面のまま別の画面へ移った場合も、保留していた報酬を届ける
    oshiRefresh = null;
    document.querySelectorAll(".gacha-overlay").forEach((o) => o.remove());
    currentPage = pageOf(location.hash);
    const pfBtn = document.querySelector(".profile-btn");   // ※ ?. は古い iOS（12）で動かないため使わない
    if (pfBtn) pfBtn.classList.toggle("is-current", currentPage === "profile" || currentPage === "oshi");
    const [, page, arg] = (location.hash || "#/").replace(/^#/, "").split("/");
    let view;
    switch (page) {
      case "works": view = viewWorks(); break;
      case "work":  view = viewWork(arg); break;
      case "gacha": view = viewGacha(arg); break;
      case "profile": view = viewProfile(); break;
      case "oshi":  view = viewOshi(); break;
      default:      view = viewHome();
    }
    updatePageBackground(currentPage, arg);
    const root = $view();
    root.classList.toggle("is-fullpage", page === "gacha" || !page || !["works", "work", "profile", "oshi"].includes(page));   // :has() の代わり（iOS 12 用）
    root.innerHTML = "";
    root.appendChild(view);
    updateTickets();
    window.scrollTo(0, 0);
    setTimeout(maybeShowImportant, 700);   // 表示できなかった重要なお知らせがあれば、画面が落ち着いてから表示
    // スマホプレビュー（debug.html）の中では、今の画面を親に知らせる（再読み込みで同じ画面に戻るため）
    if (params.has("preview") && window.parent !== window) window.parent.postMessage({ previewHash: location.hash }, "*");
  }

  function rerenderKeepScroll() {
    const y = window.scrollY;
    router();
    window.scrollTo(0, y);
  }

  /* =========================================================
   * 管理者用デバッグ（debug.html のスマホプレビュー専用）
   *  操作パネルは debug.html の左側（スマホの外）にあり、ボタンを押すと postMessage で
   *  { debugAction: 名前, args: [...] } がここに届く → 下の DEBUG_ACTIONS を実行
   *  アプリからは1秒ごとに状態（チケット数・回復・表示中の作品）を debug.html へ送る
   *  ※ index.html?debug=1 を直接開いた場合は debug.html（プレビュー）へ移動
   * ========================================================= */
  const PREVIEW = params.has("preview") && window.parent !== window;
  function debugWorkId() {
    const [, page, arg] = location.hash.replace(/^#/, "").split("/");
    return (page === "work" || page === "gacha") && arg ? arg : null;
  }
  function postDebugStatus() {
    if (!DEBUG || !PREVIEW) return;
    const st = window.Store.recoveryStatus();
    const w = findWork(debugWorkId());
    window.parent.postMessage({ debugStatus: {
      tickets: window.Store.getTickets(),
      recovery: st.active ? `次の回復まで ${Math.ceil(st.remainMs / 60000)}分` : "回復停止中（上限）",
      target: w ? `「${w.title}」` : "全作品",
      toggleOwned: debugState.toggleOwned,
    } }, "*");
  }
  function renderDebug() {
    if (!DEBUG) return false;
    if (!PREVIEW) { location.replace(`debug.html${location.hash}`); return true; }   // デバッグはプレビュー画面でのみ
    const S = window.Store;
    // 戻り値：{ msg: トーストの文言, rerender: 画面を描き直すか }
    const DEBUG_ACTIONS = {
      addTickets: (n) => { S.addTickets(n); return { rerender: true }; },
      setTickets: (n) => { S.setTickets(n); return { rerender: true }; },
      advanceTime: (min) => { S.advanceTime(min * 60 * 1000); return { rerender: true, msg: `${min >= 60 ? `${min / 60}時間` : `${min}分`}進めました` }; },
      ownAll: () => { S.setAllOwned(true, debugWorkId()); return { rerender: true }; },
      lockAll: () => { S.setAllOwned(false, debugWorkId()); return { rerender: true }; },
      setAllCount: (n) => { S.setAllCount(n, debugWorkId()); return { rerender: true }; },
      toggleOwned: (on) => {
        debugState.toggleOwned = !!on;
        document.body.classList.toggle("debug-toggle-on", !!on);
        return { msg: on ? "相関図のキャラをタップで所持/未所持を切り替えます" : "切替モードを終了しました" };
      },
      howto: () => { S.resetHowto(); showHowtoOverlay(); return {}; },
      newsUnread: () => { S.resetNews(); updateNewsDot(); return { msg: "お知らせを未読に戻しました" }; },
      rewardsReset: () => { S.resetRewards(); updateNewsDot(); return { msg: "コンプ報酬を未受取に戻しました" }; },
      oshiClear: () => { S.state.oshi = {}; S.setOshiSort(S.getOshiSort()); return { rerender: true, msg: "推しファイルを空にしました" }; },
      resetAll: () => { S.reset(); location.hash = "#/"; rerenderKeepScroll(); updateNewsDot(); showHowtoOverlay(); return {}; },
    };
    window.addEventListener("message", (e) => {
      const d = e.data;
      if (e.source !== window.parent || !d || !d.debugAction || !DEBUG_ACTIONS[d.debugAction]) return;
      const r = DEBUG_ACTIONS[d.debugAction](...(d.args || [])) || {};
      if (r.rerender) rerenderKeepScroll();
      updateTickets(); updateNewsDot();
      if (r.msg) toast(r.msg, 1400);
      postDebugStatus();
    });
    postDebugStatus();
    return false;
  }

  /* =========================================================
   * 起動
   * ========================================================= */
  /** 縦スクロールの間だけ右端に細いバーを表示（ブラウザ標準のスクロールバーは CSS で非表示） */
  function scrollIndicator() {
    const bar = el("div", { class: "scroll-indicator", "aria-hidden": "true" });
    document.body.appendChild(bar);
    let timer = null;
    const update = () => {
      const doc = document.documentElement, vh = window.innerHeight, sh = doc.scrollHeight;
      if (sh <= vh + 1) { bar.classList.remove("show"); return; }
      const h = Math.max(32, (vh / sh) * vh);
      const top = (window.scrollY / (sh - vh)) * (vh - h);
      bar.style.height = `${h}px`;
      bar.style.transform = `translateY(${top}px)`;
      bar.classList.add("show");
      clearTimeout(timer);
      timer = setTimeout(() => bar.classList.remove("show"), 800);   // 止まって0.8秒で消える
    };
    window.addEventListener("scroll", update, { passive: true });
  }

  /**
   * 開き方の判定：ホーム画面に追加して開いた（アドレスバーが無い）ときは html に .is-standalone を付ける
   *  → style.css で、アドレスバー分の下の余白を通常の大きさに戻す
   *  （iPhone の Safari は navigator.standalone、それ以外は display-mode: standalone で判定。
   *   debug.html のスマホプレビューで「ホーム画面に追加」を選んだときは ?standalone=1 で同じ表示）
   */
  function detectStandalone() {
    const mq = window.matchMedia ? window.matchMedia("(display-mode: standalone)") : null;
    const set = () => document.documentElement.classList.toggle("is-standalone",
      window.navigator.standalone === true || !!(mq && mq.matches) || params.has("standalone"));
    set();
    if (mq && mq.addListener) mq.addListener(set);
  }

  function init() {
    detectStandalone();
    document.title = `${D.app.title} ${D.app.subtitle}`;
    window.Store.load();
    if (renderDebug()) return;   // ?debug=1 を直接開いた場合はプレビュー画面へ移動
    renderHeader();
    scrollIndicator();
    preloadTopBackground();
    createCurtain();
    window.addEventListener("hashchange", onHashChange);
    if (pageOf(location.hash) === "gacha") openGachaFirst();
    else {
      router();
      // ガチャ画面の画像は、最初の画面を表示し終えて手が空いたら裏で読み込んでおく
      setTimeout(preloadGacha, 1200);
    }
    // 初回アクセス時のみ「あそびかた」をオーバーレイ表示
    if (!window.Store.hasSeenHowto()) showHowtoOverlay();
    startBackgroundChecks();   // 運営のお知らせ（news.json）と新しい版（version.json）の確認
    // チケット自動回復とゲージ表示を1秒ごとに更新
    setInterval(updateTickets, 1000);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
