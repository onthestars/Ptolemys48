/* ============================
   game/js/game-config.js
   ゲーム全体の基本設定を管理する。
   ============================ */

(() => {
  "use strict";

  window.GameConfig = {

    // 初期残機
    INITIAL_LIVES: 3,

    // ROUNDの進行順
    // 配列の順番を変更するだけでROUNDの順序を変更できる
    ROUND_ORDER: [
      "round-3",
      "round-2",
      "round-4",
      "round-5",
      "round-1",
      "round-6"
    ],

    // 1フレームあたりの最大時間差（秒）
    MAX_DELTA_TIME: 0.05

  };

})();