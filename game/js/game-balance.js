
/* ============================
   game/js/game-balance.js
   星座バーサイズ・得点レベル・倍率の管理
   constellation-bar-settings.json を共通設定として使用
============================ */

(() => {
  "use strict";

  // ============================
  // 設定JSON
  // ============================

  const SETTINGS_DATA_URL =
    "data/constellation-bar-settings.json";

  // ゲーム内での最大バー幅
  const MAX_BAR_WIDTH_PX = 520;

  // 読み込んだ設定データ
  let settingsData = null;

  // ============================
  // JSON読み込み・検証
  // ============================

  async function loadSettings() {
    const response = await fetch(SETTINGS_DATA_URL);

    if (!response.ok) {
      throw new Error(
        `星座バー設定JSONを読み込めませんでした: ${response.status}`
      );
    }

    const data = await response.json();

    if (
      !data ||
      typeof data !== "object" ||
      Array.isArray(data)
    ) {
      throw new Error("星座バー設定JSONの形式が不正です。");
    }

    // 基本項目
    if (
      data.version !== 1 ||
      data.referenceConstellation !== "Ori" ||
      data.referenceSizePercent !== 100
    ) {
      throw new Error("星座バー設定JSONの基本設定が不正です。");
    }

    // サイズ範囲
    if (
      !data.sizeRange ||
      data.sizeRange.min !== 5 ||
      data.sizeRange.max !== 320
    ) {
      throw new Error("星座バーのサイズ範囲が不正です。");
    }

    // サイズデータ
    if (
      !data.sizes ||
      typeof data.sizes !== "object" ||
      Array.isArray(data.sizes)
    ) {
      throw new Error("星座バーのサイズデータがありません。");
    }

    const sizeIds = Object.keys(data.sizes);

    if (sizeIds.length !== 48) {
      throw new Error(
        `サイズ設定の星座数が不正です: ${sizeIds.length}星座`
      );
    }

    for (const id of sizeIds) {
      const size = data.sizes[id];

      if (
        !Number.isFinite(size) ||
        size < data.sizeRange.min ||
        size > data.sizeRange.max
      ) {
        throw new Error(
          `${id} のバーサイズ設定が不正です。`
        );
      }
    }

    // 基準となるオリオン座
    if (data.sizes.Ori !== data.referenceSizePercent) {
      throw new Error(
        "オリオン座の基準サイズが100%ではありません。"
      );
    }

    // 得点レベルデータ
    if (
      !data.levels ||
      typeof data.levels !== "object" ||
      Array.isArray(data.levels)
    ) {
      throw new Error("得点レベルデータがありません。");
    }

    const levelIds = Object.keys(data.levels);

    if (levelIds.length !== 48) {
      throw new Error(
        `得点レベル設定の星座数が不正です: ${levelIds.length}星座`
      );
    }

    for (const id of sizeIds) {
      if (
        !Object.prototype.hasOwnProperty.call(
          data.levels,
          id
        )
      ) {
        throw new Error(
          `${id} の得点レベル設定がありません。`
        );
      }

      const level = data.levels[id];

      if (
        level !== null &&
        level !== 1 &&
        level !== 2 &&
        level !== 3 &&
        level !== 4 &&
        level !== 5
      ) {
        throw new Error(
          `${id} の得点レベルが不正です。`
        );
      }
    }

    // 得点倍率データ
    const expectedMultipliers = {
      1: 4.0,
      2: 2.0,
      3: 1.0,
      4: 0.75,
      5: 0.5
    };

    if (
      !data.levelMultipliers ||
      typeof data.levelMultipliers !== "object" ||
      Array.isArray(data.levelMultipliers)
    ) {
      throw new Error("得点倍率データがありません。");
    }

    for (let level = 1; level <= 5; level++) {
      if (
        data.levelMultipliers[level] !==
        expectedMultipliers[level]
      ) {
        throw new Error(
          `LV${level} の得点倍率が不正です。`
        );
      }
    }

    // 全項目の検証が終わったら採用
    settingsData = data;

    console.log(
      "星座バー設定JSON読み込み完了:",
      sizeIds.length,
      "星座"
    );
  }

  // ============================
  // 初期化完了待ち
  // ============================

  const ready = loadSettings();

  // ============================
  // 得点レベル取得
  // ============================

  function getLevel(id) {
    if (!settingsData || !id) {
      return null;
    }

    const level = settingsData.levels[id];

    if (
      level === 1 ||
      level === 2 ||
      level === 3 ||
      level === 4 ||
      level === 5
    ) {
      return level;
    }

    return null;
  }

  // ============================
  // 得点倍率取得
  // ============================

  function getScoreMultiplier(id) {
    if (!settingsData) {
      return null;
    }

    const level = getLevel(id);

    if (level === null) {
      return null;
    }

    return settingsData.levelMultipliers[level];
  }

  // ============================
  // 星座バーサイズ取得
  // ============================

  function getBarSize(constellation) {
    if (!settingsData || !constellation) {
      return null;
    }

    const id = constellation.id;

    const size = settingsData.sizes[id];

    if (!Number.isFinite(size)) {
      console.error(
        `星座バーサイズが見つかりません: ${id}`
      );

      return null;
    }

    // 48星座の中で最大のサイズを取得
    const maxSize = Math.max(
      ...Object.values(settingsData.sizes)
    );

    // 最大サイズを520pxとして換算
    const gameWidth =
      size / maxSize * MAX_BAR_WIDTH_PX;

    // ゲームのマス数に変換
    return gameWidth / GameMap.CELL_WIDTH;
  }

  // ============================
  // 公開
  // ============================

  window.GameBalance = {
    ready,
    getLevel,
    getScoreMultiplier,
    getBarSize
  };

})();
