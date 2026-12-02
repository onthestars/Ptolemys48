/* ============================
   js/constellation-card-animation.js

   星座カードの切り替えアニメーションを管理する。

   適用するアニメーションの種類を一時保持し、
   星座カードの画像にアニメーション用CSSクラスを適用する。

   ============================ */

window.animationClass = null;

function animationControlsInit() {

  window.applyViewerAnimation = function (viewer) {
    if (!window.animationClass) return;

    viewer.classList.remove("slide-out-left", "fade-in");
    void viewer.offsetWidth;
    viewer.classList.add(window.animationClass);

    window.animationClass = null;
  };
}
