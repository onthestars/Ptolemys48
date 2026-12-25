
/* ============================
   game/js/game-balance.js
   星座レベル・得点倍率・バーサイズ管理
============================ */

(() => {

  "use strict";

  // ============================
  // 星座レベル別の得点倍率
  // ============================

  const LEVEL_MULTIPLIERS = {
    1: 3.00,
    2: 2.00,
    3: 1.00,
    4: 0.50,
    5: 0.25
  };


  // ============================
  // 星座ごとのレベル設定
  // ============================

  const CONSTELLATION_LEVELS = {

    // LV1
    CMi: 1,
    Equ: 1,
    Del: 1,
    Sge: 1,
    Tri: 1,
    CrB: 1,
    CrA: 1,
    Lyr: 1,

    // LV2
    Crv: 2,
    Cas: 2,
    Ara: 2,
    Crt: 2,
    Lep: 2,
    Ari: 2,
    PsA: 2,
    Aur: 2,

    // LV3
    Lib: 3,
    CMa: 3,
    Cnc: 3,
    Cep: 3,
    Cap: 3,
    Lup: 3,
    Gem: 3,

    // LV4
    Aql: 4,
    Per: 4,
    Sgr: 4,
    Sco: 4,
    Ori: 4,
    And: 4,
    Leo: 4,
    Cyg: 4,

    // LV5
    UMi: 5,
    Cen: 5,
    Her: 5,
    Tau: 5,
    Boo: 5,
    Peg: 5,
    Aqr: 5,
    Psc: 5,
    Oph: 5,

    // LV6
    Cet: 6,
    Dra: 6,
    UMa: 6,
    Vir: 6,
    Arg: 6,
    Ser: 6,
    Eri: 6,
    Hya: 6
  };


  // ============================
  // バーサイズ設定
  // ============================

  const BAR_SIZE_DATA_URL =
    "data/constellation-bar-sizes.json";

  // 最大サイズの星座が収まる幅
  const MAX_BAR_WIDTH_PX = 520;

  let barSizeData = null;


  // ============================
  // JSON読み込み
  // ============================

  const ready = fetch(BAR_SIZE_DATA_URL)
    .then(response => {

      if (!response.ok) {
        throw new Error(
          `星座バーサイズJSONの読み込みに失敗: ${response.status}`
        );
      }

      return response.json();
    })
    .then(data => {

      if (
        !data ||
        !data.sizes ||
        !Number.isFinite(data.referenceSizePercent) ||
        !Number.isFinite(data.sizes[data.referenceConstellation])
      ) {
        throw new Error("星座バーサイズJSONの設定が不正です。");
      }

      const values = Object.values(data.sizes);

      if (
        values.length !== 48 ||
        !values.every(value =>
          Number.isFinite(value) && value > 0
        )
      ) {
        throw new Error("星座バーサイズは48星座分の正しい数値が必要です。");
      }

      barSizeData = data;

      console.log("星座バーサイズ設定の読み込み完了");
    })
    .catch(error => {

      console.error("星座バーサイズ設定エラー:", error);

      throw error;
    });


  // ============================
  // 星座レベルを取得
  // ============================

  function getLevel(constellationId) {

    return CONSTELLATION_LEVELS[constellationId] ?? null;
  }


  // ============================
  // 得点倍率を取得
  // ============================

  function getScoreMultiplier(constellationId) {

    const level = getLevel(constellationId);

    if (level === null) {
      return null;
    }

    return LEVEL_MULTIPLIERS[level] ?? null;
  }


  // ============================
  // 星座バーサイズを取得
  // ============================

  function getBarSize(constellation) {

    if (
      !barSizeData ||
      !constellation ||
      !constellation.id
    ) {
      return null;
    }

    const percent =
      barSizeData.sizes[constellation.id];

    if (!Number.isFinite(percent)) {
      return null;
    }

    const maxPercent = Math.max(
      ...Object.values(barSizeData.sizes)
    );

    const cellWidth = GameMap.CELL_WIDTH;

    if (!Number.isFinite(cellWidth) || cellWidth <= 0) {
      return null;
    }

    // JSONの最大サイズを520pxに換算
    const widthPx =
      percent / maxPercent * MAX_BAR_WIDTH_PX;

    // game-main.js がマス単位で扱うため、
    // ピクセル幅をマス単位に変換して返す
    return widthPx / cellWidth;
  }


  // ============================
  // 外部公開
  // ============================

  window.GameBalance = {

    ready,
    getLevel,
    getScoreMultiplier,
    getBarSize

  };

})();
