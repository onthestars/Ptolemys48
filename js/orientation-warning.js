/* ============================
   js/orientation-warning.js
   スマートフォンの横画面警告を管理する。

   端末と画面の向きを判定し、
   横画面警告とコピーライトの表示を切り替える。
   ============================ */

// スマホ横画面警告表示

function isSmartphone() {
  return /iPhone|Android.+Mobile/.test(navigator.userAgent);
}

function updateOrientationWarning() {
  const warn = document.getElementById("rotate-warning");
  const copyright = document.getElementById("copyright");

  if (!warn || !copyright) {
    return;
  }

  // PC・タブレットは常に表示
  if (!isSmartphone()) {
    warn.style.display = "none";
    copyright.style.display = "";
    return;
  }

  // プラネタリウムの疑似全画面表示中は警告を抑制
  const panel = document.getElementById("independent-chart-panel");

  if (panel?.classList.contains("mobile-pseudo-fullscreen")) {
    warn.style.display = "none";
    copyright.style.display = "none";
    return;
  }


  // スマホ横画面
  if (window.innerWidth > window.innerHeight) {
    warn.style.display = "flex";

    // 横画面スマホ → 非表示
    copyright.style.display = "none";
  } else {
    // スマホ縦画面 → 表示
    warn.style.display = "none";
    copyright.style.display = "";
  }
}

window.addEventListener("resize", updateOrientationWarning);
window.addEventListener("orientationchange", updateOrientationWarning);

// 外部から表示状態を更新できるようにする
window.updateOrientationWarning = updateOrientationWarning;

// 初期実行
updateOrientationWarning();