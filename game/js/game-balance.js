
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
    1: 2.0,
    2: 1.5,
    3: 1.2,
    4: 1.0,
    5: 0.8,
    6: 0.5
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
    UMi: 3,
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
  // バーサイズの自動計算設定
  // ============================

  const MIN_BAR_SIZE = 1.0;
  const MAX_BAR_SIZE = 7.0;

  // angularSize の基準値
  const MIN_ANGULAR_SIZE = 4.2998;
  const MAX_ANGULAR_SIZE = 95.4524;


  // ============================
  // 星座ごとの個別バーサイズ設定
  // ============================

  // null の星座は自動計算を使用する。
  // 数値を設定すると、そのサイズを優先する。

  const BAR_SIZE_OVERRIDES = {

    // 設定例：
    // CMi: 2.0,
    // Hya: 6.5,

  };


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

    if (!constellation || !constellation.id) {
      return null;
    }

    const override =
      BAR_SIZE_OVERRIDES[constellation.id];

    // 個別設定がある場合はそちらを優先
    if (Number.isFinite(override)) {
      return Math.max(
        MIN_BAR_SIZE,
        Math.min(MAX_BAR_SIZE, override)
      );
    }

    // angularSize が取得できない場合
    if (!Number.isFinite(constellation.angularSize)) {
      return null;
    }

    // 自動計算
    const ratio = Math.max(
      0,
      Math.min(
        1,
        (
          constellation.angularSize -
          MIN_ANGULAR_SIZE
        ) /
        (
          MAX_ANGULAR_SIZE -
          MIN_ANGULAR_SIZE
        )
      )
    );

    const size =
      MIN_BAR_SIZE +
      (MAX_BAR_SIZE - MIN_BAR_SIZE) * ratio;

    return Math.round(size * 10000) / 10000;
  }


  // ============================
  // 外部公開
  // ============================

  window.GameBalance = {

    getLevel,
    getScoreMultiplier,
    getBarSize

  };

})();
