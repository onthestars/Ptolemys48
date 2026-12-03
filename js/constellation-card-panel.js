/* ============================
   js/constellation-card-panel.js
   星座カードパネルの表示状態を制御する。

   パネルを閉じる・再表示する操作、
   Escapeキーによる閉じる処理、
   再表示ボタンの状態更新を担当する。
   ============================ */

function initConstellationCardPanel() {
    const panel = document.querySelector(".constellation-card-panel");

    const closeButton = document.getElementById("cardPanelCloseBtn");

    const showButton = document.getElementById("showCardBtn");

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

    // 閉じるボタン（星座カードパネル）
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

    // 再表示ボタン
    if (showButton && panel && !showButton.dataset.initialized) {
        showButton.addEventListener("click", function () {
            panel.style.display = "flex";

            window.bringPanelToFront(panel);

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

// 星座カードパネルの初期化
initConstellationCardPanel();