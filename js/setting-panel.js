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
  if (panel && !panel.dataset.escapeInitialized) {
    document.addEventListener("keydown", function (event) {
      if (
        event.key === "Escape" &&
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

// 星座評価リセットボタン
const resetConstellationRatingsButton = document.getElementById(
  "reset-constellation-ratings"
);

if (
  resetConstellationRatingsButton &&
  !resetConstellationRatingsButton.dataset.initialized
) {
  resetConstellationRatingsButton.addEventListener("click", function () {
    // 保存済みの星座評価をリセット
    localStorage.removeItem("constellationRatings");

    // 開いている星図へリセットを通知
    window.dispatchEvent(
      new CustomEvent("constellation-ratings-reset")
    );
  });

  resetConstellationRatingsButton.dataset.initialized = "true";
}