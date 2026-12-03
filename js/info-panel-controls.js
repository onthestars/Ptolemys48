/* ============================
   js/info-panel-controls.js
   情報パネルの表示・非表示を管理する。

   閉じるボタン、Escapeキー、
   情報ボタンによる再表示と、
   情報ボタンの状態更新を担当する。
   ============================ */

"use strict";

// =================================
// 情報パネルの開閉
// =================================

function initInfoPanel() {
  const panel = document.getElementById("info-panel");

  const closeButton = document.getElementById("infoPanelCloseBtn");

  const showButton = document.getElementById("showInfoBtn");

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

  // 閉じるボタン（情報パネル）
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

  // 情報ボタン
  if (showButton && panel && !showButton.dataset.initialized) {
    showButton.addEventListener("click", function () {
      panel.style.display = "flex";

      window.bringPanelToFront(panel);

      // 共通アニメーションを再実行
      panel.classList.remove("panel-fade-in");
      void panel.offsetWidth;
      panel.classList.add("panel-fade-in");

      updateShowButtonState();
    });

    showButton.dataset.initialized = "true";
  }

  // 初期状態を反映
  updateShowButtonState();
}

// 情報パネルの初期化
initInfoPanel();
