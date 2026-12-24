/* ============================
   js/setting-panel.js
   アプリの設定と設定パネルを管理する。

   プラネタリウムの地面表示設定、
   星空ガイドの月相・日付操作位置設定、
   設定値の保存・復元、設定パネルの開閉を担当する。
   ============================ */

// 設定パネル

const GROUND_RENDERING_KEY = "planetariumGroundRendering";

const GRID_LINE_BRIGHTNESS_KEY = "planetariumGridLineBrightness";

const MOON_CONTROL_POSITION_KEY = "starGuideMoonControlPosition";

const MOON_CONTROL_DRAG_POSITION_KEY = "starGuideMoonControlDragPosition";

// =================================
// プラネタリウムの地面表示設定
// =================================

// 地面表示の設定を取得（初期値はON）
function getGroundRenderingEnabled() {
  return localStorage.getItem(GROUND_RENDERING_KEY) !== "false";
}

// 他のJSファイルから設定を取得できるようにする
window.getGroundRenderingEnabled = getGroundRenderingEnabled;

// 設定欄を初期化
function initGroundRenderingSetting() {
  const toggle = document.getElementById("ground-rendering-toggle");

  if (!toggle) return;

  // 保存済みの設定をチェックボックスに反映
  toggle.checked = getGroundRenderingEnabled();

  // イベントの重複登録を防止
  if (toggle.dataset.initialized) return;

  toggle.addEventListener("change", function () {
    const enabled = toggle.checked;

    // 設定を保存
    localStorage.setItem(GROUND_RENDERING_KEY, String(enabled));

    // プラネタリウムへ変更を通知
    window.dispatchEvent(
      new CustomEvent("ground-rendering-changed", {
        detail: { enabled: enabled },
      }),
    );
  });

  toggle.dataset.initialized = "true";
}

// 初期化
initGroundRenderingSetting();

// =================================
// プラネタリウムの黄道線表示設定
// =================================

const ECLIPTIC_LINE_VISIBILITY_KEY =
  "planetariumEclipticLineVisibility";

// 黄道線の表示設定を取得（初期値はON）
function getEclipticLineVisibility() {
  return (
    localStorage.getItem(ECLIPTIC_LINE_VISIBILITY_KEY) !==
    "false"
  );
}

// 他のJSファイルから設定を取得できるようにする
window.getEclipticLineVisibility =
  getEclipticLineVisibility;

// 設定欄を初期化
function initEclipticLineVisibilitySetting() {
  const toggle = document.getElementById(
    "ecliptic-line-toggle"
  );

  if (!toggle) return;

  // 保存済みの設定をチェックボックスに反映
  toggle.checked = getEclipticLineVisibility();

  // イベントの重複登録を防止
  if (toggle.dataset.initialized) return;

  toggle.addEventListener("change", function () {
    const enabled = toggle.checked;

    // 設定を保存
    localStorage.setItem(
      ECLIPTIC_LINE_VISIBILITY_KEY,
      String(enabled)
    );

    // プラネタリウムへ変更を通知
    window.dispatchEvent(
      new CustomEvent("ecliptic-line-visibility-changed", {
        detail: { enabled: enabled },
      })
    );
  });

  toggle.dataset.initialized = "true";
}

// 初期化
initEclipticLineVisibilitySetting();

// =================================
// プラネタリウムの高度線の明るさ設定
// =================================

// 明るさを取得（初期値は普通）
function getGridLineBrightness() {
  const savedBrightness = localStorage.getItem(
    GRID_LINE_BRIGHTNESS_KEY
  );

  if (
    savedBrightness === "off" ||
    savedBrightness === "dim" ||
    savedBrightness === "normal" ||
    savedBrightness === "bright"
  ) {
    return savedBrightness;
  }

  return "normal";
}

// 他のJSファイルから設定を取得できるようにする
window.getGridLineBrightness = getGridLineBrightness;

// 設定欄を初期化
function initGridLineBrightnessSetting() {
  const container = document.getElementById(
    "grid-line-brightness-setting"
  );

  if (!container) return;

  const radios = container.querySelectorAll(
    'input[name="grid-line-brightness"]'
  );

  if (!radios.length) return;

  // 保存済みの設定を復元
  const brightness = getGridLineBrightness();

  radios.forEach(function (radio) {
    radio.checked = radio.value === brightness;
  });

  // イベントの重複登録を防止
  if (container.dataset.initialized) return;

  container.addEventListener("change", function (event) {
    const radio = event.target;

    if (
      !radio.matches('input[name="grid-line-brightness"]') ||
      !radio.checked
    ) {
      return;
    }

    // 設定を保存
    localStorage.setItem(
      GRID_LINE_BRIGHTNESS_KEY,
      radio.value
    );

    // プラネタリウムへ変更を通知
    window.dispatchEvent(
      new CustomEvent("grid-line-brightness-changed", {
        detail: {
          brightness: radio.value,
        },
      })
    );
  });

  container.dataset.initialized = "true";
}

// 初期化
initGridLineBrightnessSetting();


// =================================
// 星空ガイドの月相・日付操作位置設定
// =================================

// 操作位置を取得（初期値は左側）
function getMoonControlPosition() {
  const savedPosition = localStorage.getItem(
    MOON_CONTROL_POSITION_KEY
  );

  if (savedPosition === "right") return "right";
  if (savedPosition === "free") return "free";

  return "left";
}

// 操作位置を反映
function applyMoonControlPosition(position) {
  const panel = document.getElementById("star-guide-panel");

  if (!panel) return;

  // ドラッグで指定した位置を解除
  const group = panel.querySelector(".moon-control-group");

  if (group) {
    group.style.left = "";
    group.style.right = "";
  }

  panel.classList.toggle(
    "moon-controls-left",
    position === "left"
  );

  panel.classList.toggle(
    "moon-controls-right",
    position === "right"
  );
}

// 設定欄を初期化
function initMoonControlPositionSetting() {
  const radios = document.querySelectorAll(
    'input[name="moon-control-position"]'
  );

  if (!radios.length) return;

  // 保存値を復元（未設定・不正値なら左側）
  const position = getMoonControlPosition();

  radios.forEach(function (radio) {
    radio.checked = radio.value === position;
  });

  // 初期位置を反映
  applyMoonControlPosition(position);

  // イベントの重複登録を防止
  const container = document.getElementById(
    "star-guide-control-setting"
  );

  if (!container || container.dataset.initialized) return;

  container.addEventListener("change", function (event) {
    const radio = event.target;

    if (
      !radio.matches('input[name="moon-control-position"]') ||
      !radio.checked
    ) {
      return;
    }

    // 設定を保存
    localStorage.setItem(
      MOON_CONTROL_POSITION_KEY,
      radio.value
    );

    // ドラッグ位置をリセット
    localStorage.removeItem(
      "starGuideMoonControlDragPosition"
    );

    // 即時反映
    applyMoonControlPosition(radio.value);
  });

  container.dataset.initialized = "true";
}

// 初期化
initMoonControlPositionSetting();

// =================================
// 設定パネルの開閉
// =================================

function initSettingPanel() {
  const panel = document.getElementById("setting-panel");

  const closeButton = document.getElementById("settingPanelCloseBtn");

  const showButton = document.getElementById("showSettingBtn");

  // 再表示ボタンの状態を更新
  function updateShowButtonState() {
    if (!panel || !showButton) {
      return;
    }

    const isVisible = getComputedStyle(panel).display !== "none";

    showButton.style.opacity = isVisible ? 0.4 : 1;
    showButton.style.pointerEvents = isVisible ? "none" : "auto";
    showButton.setAttribute("aria-disabled", String(isVisible));
  }

  // 設定パネルを開く（他のJSからも利用可能）
  window.openSettingPanel = function () {
    panel.style.display = "flex";

    window.bringPanelToFront(panel);

    // 共通アニメーションを再実行
    panel.classList.remove("panel-fade-in");
    void panel.offsetWidth;
    panel.classList.add("panel-fade-in");

    updateShowButtonState();
  };

  // 閉じるボタン（設定パネル）
  if (closeButton && panel && !closeButton.dataset.initialized) {
    closeButton.addEventListener("click", function () {
      panel.style.display = "none";

      updateShowButtonState();
    });

    closeButton.dataset.initialized = "true";
  }

  // Escapeキーでも閉じる
  // ただし、確認ダイアログが表示されている間は閉じない
  if (panel && !panel.dataset.escapeInitialized) {
    document.addEventListener("keydown", function (event) {

      const gameDialog = document.getElementById(
        "game-high-score-reset-dialog"
      );

      const constellationDialog = document.getElementById(
        "constellation-ratings-reset-dialog"
      );

      const dialogIsOpen =
        (gameDialog && !gameDialog.hidden) ||
        (constellationDialog && !constellationDialog.hidden);

      if (
        event.key === "Escape" &&
        !dialogIsOpen &&
        getComputedStyle(panel).display !== "none"
      ) {
        panel.style.display = "none";

        updateShowButtonState();
      }
    });

    panel.dataset.escapeInitialized = "true";
  }

  // 設定ボタン
  if (showButton && panel && !showButton.dataset.initialized) {
    showButton.addEventListener("click", function () {
      window.openSettingPanel();
    });

    showButton.dataset.initialized = "true";
  }

  // 初期状態を反映
  updateShowButtonState();
}

// 設定パネルの初期化
initSettingPanel();

// =================================
// 星座評価リセット確認ダイアログ
// =================================

const resetConstellationRatingsButton = document.getElementById(
  "reset-constellation-ratings"
);

const constellationRatingsResetDialog = document.getElementById(
  "constellation-ratings-reset-dialog"
);

const cancelConstellationRatingsResetButton = document.getElementById(
  "cancel-constellation-ratings-reset"
);

const confirmConstellationRatingsResetButton = document.getElementById(
  "confirm-constellation-ratings-reset"
);

// ダイアログを閉じる
function closeConstellationRatingsResetDialog() {

  if (!constellationRatingsResetDialog) return;

  constellationRatingsResetDialog.hidden = true;

  // 元のボタンにフォーカスを戻す
  if (resetConstellationRatingsButton) {
    resetConstellationRatingsButton.focus();
  }
}

// ダイアログを開く
if (
  resetConstellationRatingsButton &&
  constellationRatingsResetDialog &&
  !resetConstellationRatingsButton.dataset.initialized
) {

  resetConstellationRatingsButton.addEventListener("click", function () {

    // ダイアログを表示
    constellationRatingsResetDialog.hidden = false;

    // 設定パネルより前面に表示
    constellationRatingsResetDialog.style.zIndex = "20000";

    // キャンセルボタンにフォーカス
    if (cancelConstellationRatingsResetButton) {
      cancelConstellationRatingsResetButton.focus();
    }

  });

  resetConstellationRatingsButton.dataset.initialized = "true";
}

// キャンセルボタン
if (
  cancelConstellationRatingsResetButton &&
  !cancelConstellationRatingsResetButton.dataset.initialized
) {

  cancelConstellationRatingsResetButton.addEventListener("click", function () {

    closeConstellationRatingsResetDialog();

  });

  cancelConstellationRatingsResetButton.dataset.initialized = "true";
}

// リセット確定ボタン
if (
  confirmConstellationRatingsResetButton &&
  !confirmConstellationRatingsResetButton.dataset.initialized
) {

  confirmConstellationRatingsResetButton.addEventListener("click", function () {

    // ダイアログを閉じる
    closeConstellationRatingsResetDialog();

    // 保存済みの星座評価をリセット
    localStorage.removeItem("constellationRatings");

    // 開いている星図へリセットを通知
    window.dispatchEvent(
      new CustomEvent("constellation-ratings-reset")
    );

  });

  confirmConstellationRatingsResetButton.dataset.initialized = "true";
}

// ダイアログの外側をクリックしたら閉じる
if (
  constellationRatingsResetDialog &&
  !constellationRatingsResetDialog.dataset.initialized
) {

  constellationRatingsResetDialog.addEventListener("click", function (event) {

    if (event.target === constellationRatingsResetDialog) {
      closeConstellationRatingsResetDialog();
    }

  });

  constellationRatingsResetDialog.dataset.initialized = "true";
}

// Escapeキーで閉じる
if (!document.body.dataset.constellationRatingsDialogEscapeInitialized) {

  document.addEventListener("keydown", function (event) {

    if (
      event.key === "Escape" &&
      constellationRatingsResetDialog &&
      !constellationRatingsResetDialog.hidden
    ) {
      closeConstellationRatingsResetDialog();
    }

  });

  document.body.dataset.constellationRatingsDialogEscapeInitialized = "true";
}

// =================================
// ゲームコーナーのハイスコアリセット
// =================================

const resetGameHighScoreButton = document.getElementById(
  "reset-game-high-score"
);

const gameHighScoreResetDialog = document.getElementById(
  "game-high-score-reset-dialog"
);

const cancelGameHighScoreResetButton = document.getElementById(
  "cancel-game-high-score-reset"
);

const confirmGameHighScoreResetButton = document.getElementById(
  "confirm-game-high-score-reset"
);

// ダイアログを閉じる
function closeGameHighScoreResetDialog() {

  if (!gameHighScoreResetDialog) return;

  gameHighScoreResetDialog.hidden = true;

  // 元のボタンにフォーカスを戻す
  if (resetGameHighScoreButton) {
    resetGameHighScoreButton.focus();
  }
}

// ダイアログを開く
if (
  resetGameHighScoreButton &&
  gameHighScoreResetDialog &&
  !resetGameHighScoreButton.dataset.initialized
) {

  resetGameHighScoreButton.addEventListener("click", function () {

    // ダイアログを表示
    gameHighScoreResetDialog.hidden = false;

    // 設定パネルより前面に表示
    gameHighScoreResetDialog.style.zIndex = "20000";

    // キャンセルボタンにフォーカス
    if (cancelGameHighScoreResetButton) {
      cancelGameHighScoreResetButton.focus();
    }

  });

  resetGameHighScoreButton.dataset.initialized = "true";
}

// キャンセルボタン
if (
  cancelGameHighScoreResetButton &&
  !cancelGameHighScoreResetButton.dataset.initialized
) {

  cancelGameHighScoreResetButton.addEventListener("click", function () {

    closeGameHighScoreResetDialog();

  });

  cancelGameHighScoreResetButton.dataset.initialized = "true";
}

// リセット確定ボタン
if (
  confirmGameHighScoreResetButton &&
  !confirmGameHighScoreResetButton.dataset.initialized
) {

  confirmGameHighScoreResetButton.addEventListener("click", function () {

    // ダイアログを閉じる
    closeGameHighScoreResetDialog();

    // 保存済みハイスコアを削除
    localStorage.removeItem("ptolemys48_game_high_score");

    // 別ページで開いているゲーム画面へリセットを通知
    localStorage.setItem(
      "ptolemys48_game_high_score_reset_signal",
      Date.now().toString()
    );

  });

  confirmGameHighScoreResetButton.dataset.initialized = "true";
}

// ダイアログの外側をクリックしたら閉じる
if (
  gameHighScoreResetDialog &&
  !gameHighScoreResetDialog.dataset.initialized
) {

  gameHighScoreResetDialog.addEventListener("click", function (event) {

    if (event.target === gameHighScoreResetDialog) {
      closeGameHighScoreResetDialog();
    }

  });

  gameHighScoreResetDialog.dataset.initialized = "true";
}

// Escapeキーで閉じる
if (!document.body.dataset.gameHighScoreDialogEscapeInitialized) {

  document.addEventListener("keydown", function (event) {

    if (
      event.key === "Escape" &&
      gameHighScoreResetDialog &&
      !gameHighScoreResetDialog.hidden
    ) {
      closeGameHighScoreResetDialog();
    }

  });

  document.body.dataset.gameHighScoreDialogEscapeInitialized = "true";
}