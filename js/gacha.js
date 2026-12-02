/* =========================================================
 * gacha.js ― ガチャ抽選ロジック
 * レアリティを重み付き抽選 → そのレアリティのキャラから均等抽選
 * ========================================================= */
(function () {
  const G = window.APP_DATA.gacha;

  /** 抽選対象のキャラ一覧を作る（workId 未指定なら全作品） */
  function buildPool(workId) {
    const works = workId
      ? window.APP_DATA.works.filter((w) => w.id === workId)
      : window.APP_DATA.works;
    const pool = [];
    works.forEach((w) => w.characters.forEach((c) => pool.push({ work: w, char: c })));
    return pool;
  }

  /** 重み付き抽選 */
  function weightedPick(items, weightFn) {
    const total = items.reduce((s, it) => s + weightFn(it), 0);
    let r = Math.random() * total;
    for (const it of items) {
      r -= weightFn(it);
      if (r < 0) return it;
    }
    return items[items.length - 1];
  }

  const rarityRank = (id) => G.rarities.findIndex((r) => r.id === id); // 0 が最高

  /** 1枚抽選。minRarity を指定するとそれ以上から抽選 */
  function drawOne(pool, minRarity) {
    let rarities = G.rarities.filter((r) => pool.some((p) => p.char.rarity === r.id));
    if (minRarity) {
      const limit = rarityRank(minRarity);
      const filtered = rarities.filter((r) => rarityRank(r.id) <= limit);
      if (filtered.length) rarities = filtered;
    }
    const rarity = weightedPick(rarities, (r) => r.weight);
    const candidates = pool.filter((p) => p.char.rarity === rarity.id);
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  /**
   * ガチャを引く
   * @param {number} count 回数
   * @param {string|null} workId 対象作品（null で全作品）
   * @returns {Array<{work, char, isNew}>} 結果 or null（チケット不足）
   */
  function pull(count, workId) {
    const cost = count >= G.multiCount ? G.costMulti : G.costSingle * count;
    if (!window.Store.useTickets(cost)) return null;

    const pool = buildPool(workId);
    const results = [];
    for (let i = 0; i < count; i++) results.push(drawOne(pool));

    // 10連保証
    if (count >= G.multiCount && G.multiGuarantee) {
      const limit = rarityRank(G.multiGuarantee);
      const hasGuarantee = results.some((r) => rarityRank(r.char.rarity) <= limit);
      if (!hasGuarantee) results[results.length - 1] = drawOne(pool, G.multiGuarantee);
    }

    return results.map((r) => ({
      ...r,
      isNew: window.Store.addCharacter(r.work.id, r.char.id),
    }));
  }

  window.Gacha = {
    pull,
    buildPool,
    rarityOf: (id) => G.rarities.find((r) => r.id === id) || G.rarities[G.rarities.length - 1],
    /** 排出率表示用（％） */
    rates() {
      const total = G.rarities.reduce((s, r) => s + r.weight, 0);
      return G.rarities.map((r) => ({ ...r, rate: ((r.weight / total) * 100).toFixed(1) }));
    },
  };
})();
