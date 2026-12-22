/* ============================
   game/js/game-star-catalog.js
   恒星カタログの読み込み・管理を行う。
   ============================ */

(() => {
  "use strict";

  // 恒星カタログのJSONファイル
  const DATA_URL = "../star-chart/data/stars-hyg-v42.json";

  // HIP番号などのIDから恒星データを取得できるようにする
  let starCatalog = null;

  // 読み込み状態
  let loadingPromise = null;

  // 恒星カタログを読み込む
  function load() {

    // 二重読み込みを防止
    if (loadingPromise) {
      return loadingPromise;
    }

    loadingPromise = fetch(DATA_URL)
      .then(response => {

        if (!response.ok) {
          throw new Error(
            `恒星カタログの読み込みに失敗しました: ${response.status}`
          );
        }

        return response.json();
      })
      .then(data => {

        if (!Array.isArray(data)) {
          throw new Error("恒星カタログのデータ形式が不正です。");
        }

        // IDをキーにして検索できるMapを作成
        starCatalog = new Map();

        for (const star of data) {

          if (
            star &&
            typeof star.id === "string"
          ) {
            starCatalog.set(star.id, star);
          }
        }

        console.log(
          `恒星カタログを読み込みました: ${starCatalog.size}件`
        );

        return starCatalog;
      })
      .catch(error => {

        console.error(
          "恒星カタログの読み込みエラー:",
          error
        );

        loadingPromise = null;

        return null;
      });

    return loadingPromise;
  }

  // 恒星IDからデータを取得
  function getById(id) {

    if (!starCatalog) {
      return null;
    }

    return starCatalog.get(id) || null;
  }

  // 読み込み済みか確認
  function isLoaded() {
    return starCatalog !== null;
  }

  // ゲーム本体から利用できるように公開
  window.GameStarCatalog = {
    load,
    getById,
    isLoaded
  };

  // ファイル読み込み時にカタログの読み込みを開始
  load();

})();
