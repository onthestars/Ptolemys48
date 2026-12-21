/* ============================
   game/js/game-config.js
   ゲーム全体の基本設定を管理する。
   ============================ */

(() => {
  "use strict";

  window.GameConfig = {

    // 初期残機
    INITIAL_LIVES: 3,

    // 1フレームあたりの最大時間差（秒）
    MAX_DELTA_TIME: 0.05

  };

})();