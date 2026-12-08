/* =========================================================
 * storage.js ― セーブデータ管理（localStorage）
 *  - 所持キャラ / NEWバッジ / チケット / 自動回復 / あそびかた既読
 *
 *  ■ チケット自動回復の仕様
 *   - 初回アクセス時に initialTickets（30枚）を付与
 *   - 所持数が recovery.max（10枚）未満になった時点で回復カウント開始
 *   - intervalMs（1時間）ごとに1枚回復
 *   - 10枚に達したら回復ストップ（ガチャで減ったら再開）
 *   - アプリを閉じている間の経過時間も、次に開いた時にまとめて反映
 *
 * ※ 将来サーバー保存に切り替える場合は load/save だけ差し替えればOK
 * ========================================================= */
(function () {
  const KEY = window.APP_DATA.app.storageKey;
  const G = window.APP_DATA.gacha;
  const REC = G.recovery;

  const defaultState = () => ({
    tickets: G.initialTickets,
    recoverAnchor: null,  // 回復カウントの起点（ミリ秒）。null＝カウント停止中
    owned: {},            // { "作品ID:キャラID": 所持数 }
    newFlags: {},         // { "作品ID:キャラID": true }  NEWバッジ用
    seenHowto: false,     // あそびかたオーバーレイを閉じたか
    seenNews: [],         // 既読にしたお知らせの id 一覧
    remoteNews: [],       // 運営のお知らせ（news.json）の最後に取得した内容。通信できないときはこれを表示
    rewards: {},          // コンプリート報酬 { 作品ID: { date:"yyyy/mm/dd", claimed:bool } }
    registeredAt: null,   // はじめてアプリを開いた日（yyyy/mm/dd）。この日以降のお知らせだけ表示
    oshi: {},             // 推しファイル { "作品ID:キャラID": 登録した時刻（ミリ秒） }
    oshiSort: "new",      // 推しファイルの並び順（new / old / work / rarity）
    memos: {},            // キャラ詳細の自由記入メモ { "作品ID:キャラID": "本文" }
    totalPulls: 0,
  });

  let state = defaultState();
  const now = () => Date.now();

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        state = Object.assign(defaultState(), saved);
        // 開始日の記録より前から遊んでいる人は、これまでどおりお知らせを全件表示
        if (!state.registeredAt) { state.registeredAt = saved.seenHowto ? "0000/00/00" : today(); save(); }
      }
      else { state.registeredAt = today(); save(); } // 初回アクセス：開始日を記録し、初期チケット付与状態を保存
    } catch (e) {
      console.warn("セーブデータを読み込めませんでした", e);
    }
    tick();
    checkRewards();
    return state;
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { console.warn("セーブデータを保存できませんでした", e); }
  }

  /** 自動回復の計算（定期的に呼ぶ）。回復した枚数を返す */
  function tick() {
    let recovered = 0;
    if (state.tickets >= REC.max) {
      if (state.recoverAnchor !== null) { state.recoverAnchor = null; save(); }
      return 0;
    }
    if (state.recoverAnchor === null) {
      state.recoverAnchor = now();
      save();
      return 0;
    }
    const elapsed = now() - state.recoverAnchor;
    const n = Math.floor(elapsed / REC.intervalMs);
    if (n > 0) {
      recovered = Math.min(n, REC.max - state.tickets);
      state.tickets += recovered;
      state.recoverAnchor += n * REC.intervalMs;
      if (state.tickets >= REC.max) state.recoverAnchor = null;
      save();
    }
    return recovered;
  }

  const keyOf = (workId, charId) => `${workId}:${charId}`;
  const today = () => {
    const d = new Date(), z = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}/${z(d.getMonth() + 1)}/${z(d.getDate())}`;
  };

  /** 相関図をコンプリートした作品に報酬メッセージを届ける（1作品につき1回だけ）。届いた件数を返す */
  let rewardHold = false;   // ガチャの結果を表示している間は、コンプリート報酬を届けない
  function checkRewards() {
    if (rewardHold) return 0;
    let added = 0;
    window.APP_DATA.works.forEach((w) => {
      if (state.rewards[w.id]) return;
      if (w.characters.length && w.characters.every((c) => (state.owned[keyOf(w.id, c.id)] || 0) > 0)) {
        state.rewards[w.id] = { date: today(), claimed: false };
        added++;
      }
    });
    if (added) save();
    return added;
  }

  window.Store = {
    load,
    tick,
    get state() { return state; },

    /* ---------- チケット ---------- */
    getTickets: () => state.tickets,
    addTickets(n) { state.tickets = Math.max(0, state.tickets + n); save(); tick(); },
    setTickets(n) { state.tickets = Math.max(0, n); save(); tick(); },
    useTickets(n) {
      if (state.tickets < n) return false;
      state.tickets -= n; save(); tick();
      return true;
    },
    /**
     * 回復状況
     * @returns {{active:boolean, remainMs:number, ratio:number, max:number}}
     *  active=false … 上限に達していて回復停止中
     *  ratio … 次の1枚までの進捗（0〜1）
     */
    recoveryStatus() {
      tick();
      if (state.recoverAnchor === null) return { active: false, remainMs: 0, ratio: 1, max: REC.max };
      const elapsed = now() - state.recoverAnchor;
      return {
        active: true,
        remainMs: Math.max(0, REC.intervalMs - elapsed),
        ratio: Math.min(1, elapsed / REC.intervalMs),
        max: REC.max,
      };
    },

    /* ---------- 所持キャラ ---------- */
    isOwned: (w, c) => (state.owned[keyOf(w, c)] || 0) > 0,
    countOf: (w, c) => state.owned[keyOf(w, c)] || 0,
    addCharacter(w, c) {
      const k = keyOf(w, c);
      const isNew = !state.owned[k];
      state.owned[k] = (state.owned[k] || 0) + 1;
      if (isNew) state.newFlags[k] = true;
      state.totalPulls++;
      save();
      checkRewards();
      return isNew;
    },
    setOwned(w, c, on) {
      const k = keyOf(w, c);
      if (on) state.owned[k] = Math.max(1, state.owned[k] || 0);
      else { delete state.owned[k]; delete state.newFlags[k]; }
      save();
      checkRewards();
    },
    /** 所持枚数を直接指定（デバッグ用。0 で未所持） */
    setCount(w, c, n) {
      const k = keyOf(w, c);
      if (n > 0) state.owned[k] = n;
      else { delete state.owned[k]; delete state.newFlags[k]; }
      save();
      checkRewards();
    },
    isNewFlag: (w, c) => !!state.newFlags[keyOf(w, c)],
    clearNewFlag(w, c) { delete state.newFlags[keyOf(w, c)]; save(); },

    /* 全作品を合わせた収集率（プロフィールの「全体コンプリート率」） */
    overallProgress() {
      let got = 0, total = 0;
      window.APP_DATA.works.forEach((w) => { const p = this.progress(w); got += p.got; total += p.total; });
      return { got, total, rate: total ? Math.round((got / total) * 100) : 0 };
    },
    /** 相関図をコンプリートした作品の一覧 */
    completedWorks() {
      return window.APP_DATA.works.filter((w) => { const p = this.progress(w); return p.total && p.got === p.total; });
    },

    /* ---------- 推しファイル ---------- */
    isOshi: (w, c) => !!state.oshi[keyOf(w, c)],
    /** 推しファイルへの登録／解除を切り替え。登録後の状態（true＝登録中）を返す */
    toggleOshi(w, c) {
      const k = keyOf(w, c);
      if (state.oshi[k]) delete state.oshi[k];
      else state.oshi[k] = now();
      save();
      return !!state.oshi[k];
    },
    /** 登録中のキャラ [{ work, char, at }]（データから消えたキャラは除く） */
    oshiList() {
      const out = [];
      Object.entries(state.oshi).forEach(([k, at]) => {
        const [wid, cid] = k.split(":");
        const work = window.APP_DATA.works.find((x) => x.id === wid);
        const char = work && work.characters.find((x) => x.id === cid);
        if (char) out.push({ work, char, at });
      });
      return out;
    },
    /* ---------- キャラのメモ ---------- */
    getMemo: (w, c) => state.memos[keyOf(w, c)] || "",
    setMemo(w, c, text) {
      const k = keyOf(w, c), v = String(text || "");
      if (v.trim()) state.memos[k] = v; else delete state.memos[k];
      save();
    },
    getOshiSort: () => state.oshiSort || "new",
    setOshiSort(v) { state.oshiSort = v; save(); },

    /* 作品ごとの収集率 */
    progress(work) {
      const total = work.characters.length;
      const got = work.characters.filter((c) => this.isOwned(work.id, c.id)).length;
      return { got, total, rate: total ? Math.round((got / total) * 100) : 0 };
    },

    /* ---------- あそびかた ---------- */
    hasSeenHowto: () => state.seenHowto,
    markHowtoSeen() { state.seenHowto = true; save(); },

    /* ---------- お知らせ ---------- */
    /** 運営のお知らせ（news.json）を受け取って保存 */
    setRemoteNews(list) { state.remoteNews = list; save(); },
    /** 表示するお知らせ一覧（コンプリート報酬＋運営のお知らせ（news.json と data.js の news）を日付の新しい順に）
     *  ・date が今日より先のものはまだ表示しない（予約投稿）
     *  ・はじめてアプリを開いた日より前のものは表示しない。ただし all: true のものは全員に表示 */
    allNews() {
      const R = window.APP_DATA.completeReward;
      const rewards = Object.entries(state.rewards).map(([workId, r]) => {
        const w = window.APP_DATA.works.find((x) => x.id === workId);
        return {
          id: `reward-${workId}${r.claimed ? "-claimed" : ""}`, reward: true, workId, claimed: r.claimed, date: r.date,
          message: r.claimed ? R.after : R.before.replace("{work}", w ? w.title : workId),
        };
      });
      const since = state.registeredAt || "9999/99/99";   // 開始日の記録前は何も表示しない
      const now = today();
      const ops = [];
      [].concat(state.remoteNews || [], window.APP_DATA.news || []).forEach((n) => {   // 同じ id は news.json を優先
        if (n && n.id && n.date && n.message && !ops.some((x) => x.id === n.id)) ops.push(n);
      });
      const visible = ops.filter((n) => n.date <= now && (n.all || n.date >= since));
      return [...rewards.filter((n) => n.date >= since), ...visible].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    },
    /** まだ読んでいない「重要なお知らせ」（important: true） */
    unreadImportant() { return this.allNews().filter((n) => n.important && !state.seenNews.includes(n.id)); },
    /** 指定したお知らせだけ既読にする */
    markRead(ids) { ids.forEach((id) => { if (!state.seenNews.includes(id)) state.seenNews.push(id); }); save(); },
    hasUnreadNews() { return this.allNews().some((n) => !state.seenNews.includes(n.id)); },
    markNewsRead() { state.seenNews = this.allNews().map((n) => n.id); save(); },
    /** コンプリート報酬を受け取る。受け取った枚数を返す（受取済みなら 0） */
    claimReward(workId) {
      const r = state.rewards[workId];
      if (!r || r.claimed) return 0;
      const n = window.APP_DATA.completeReward.tickets;
      r.claimed = true; r.date = today();
      state.tickets += n;
      state.seenNews.push(`reward-${workId}-claimed`);   // 受取後のメッセージは既読扱い
      save(); tick();
      return n;
    },
    /** ガチャを引く直前に呼ぶ：結果画面を閉じるまでコンプリート報酬を保留 */
    holdRewards() { rewardHold = true; },
    /** 結果画面を閉じたとき（「閉じる」「相関図を見る」）に呼ぶ：保留していた報酬をお知らせに届ける。届いた件数を返す */
    releaseRewards() { rewardHold = false; return checkRewards(); },
    resetRewards() { state.rewards = {}; save(); checkRewards(); },
    resetNews() { state.seenNews = []; save(); },

    /* ---------- デバッグ用 ---------- */
    reset() { state = defaultState(); save(); tick(); },
    setAllOwned(on, workId = null) {
      window.APP_DATA.works
        .filter((w) => !workId || w.id === workId)
        .forEach((w) => w.characters.forEach((c) => this.setOwned(w.id, c.id, on)));
    },
    setAllCount(n, workId = null) {
      window.APP_DATA.works
        .filter((w) => !workId || w.id === workId)
        .forEach((w) => w.characters.forEach((c) => this.setCount(w.id, c.id, n)));
    },
    /** 時間を進める（回復の確認用） */
    advanceTime(ms) {
      if (state.recoverAnchor === null) return 0;
      state.recoverAnchor -= ms;
      save();
      return tick();
    },
    resetHowto() { state.seenHowto = false; save(); },
  };
})();
