/* ============================
   game/js/game-entry.js
   ホーム画面からゲームコーナーへ移動する。
   ============================ */

const showGameBtn = document.getElementById("showGameBtn");

if (showGameBtn) {
  showGameBtn.addEventListener("click", () => {
    window.location.href = "game/index.html";
  });
}