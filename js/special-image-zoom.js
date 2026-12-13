
/* ============================
   js/special-image-zoom.js
   星座・月スペシャルビューアの画像ズームを管理する。

   ピンチによる拡大・縮小、拡大画像の移動、
   通常倍率での左右スワイプを担当する。
   ============================ */

"use strict";

// 共通画像ズーム機能
function createSpecialImageZoom(image, onSwipe) {

  const MIN_SCALE = 1;
  const MAX_SCALE = 3;
  const SWIPE_THRESHOLD = 50;

  let scale = 1;
  let translateX = 0;
  let translateY = 0;

  let startX = 0;
  let startY = 0;
  let startDistance = 0;
  let startScale = 1;

  let startTranslateX = 0;
  let startTranslateY = 0;

  let gestureMode = null;

  // 2本指の距離
  function getDistance(touches) {

    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;

    return Math.hypot(dx, dy);
  }

  // 表示更新
  function updateTransform() {

    image.style.transform =
      `translate3d(${translateX}px, ${translateY}px, 0) scale(${scale})`;
  }

  // 拡大画像の移動範囲を制限
  function limitTranslation() {

    const parent = image.parentElement;

    if (!parent) return;

    const maxX = Math.max(
      0,
      (image.offsetWidth * scale - parent.clientWidth) / 2
    );

    const maxY = Math.max(
      0,
      (image.offsetHeight * scale - parent.clientHeight) / 2
    );

    translateX = Math.max(-maxX, Math.min(maxX, translateX));
    translateY = Math.max(-maxY, Math.min(maxY, translateY));
  }

  // 1本指の操作開始位置を記録
  function setSingleTouchStart(touch) {

    startX = touch.clientX;
    startY = touch.clientY;

    startTranslateX = translateX;
    startTranslateY = translateY;
  }

  // ズームを初期状態に戻す
  function reset() {

    scale = MIN_SCALE;

    translateX = 0;
    translateY = 0;

    gestureMode = null;

    updateTransform();
  }

  // タッチ開始
  image.addEventListener("touchstart", (e) => {

    if (e.touches.length === 2) {

      // 2本指：ピンチ操作
      e.preventDefault();

      gestureMode = "pinch";

      startDistance = getDistance(e.touches);
      startScale = scale;

    } else if (e.touches.length === 1) {

      setSingleTouchStart(e.touches[0]);

      gestureMode =
        scale > MIN_SCALE ? "pan" : "swipe";

    } else {

      // 3本以上の指による操作は無視
      gestureMode = "ignore";
    }

  }, { passive: false });

  // タッチ移動
  image.addEventListener("touchmove", (e) => {

    if (gestureMode === "pinch" && e.touches.length === 2) {

      e.preventDefault();

      const currentDistance = getDistance(e.touches);

      if (startDistance === 0) return;

      scale = Math.max(
        MIN_SCALE,
        Math.min(
          MAX_SCALE,
          startScale * currentDistance / startDistance
        )
      );

      if (scale === MIN_SCALE) {

        translateX = 0;
        translateY = 0;

      }

      limitTranslation();
      updateTransform();

    } else if (gestureMode === "pan" && e.touches.length === 1) {

      e.preventDefault();

      translateX =
        startTranslateX + e.touches[0].clientX - startX;

      translateY =
        startTranslateY + e.touches[0].clientY - startY;

      limitTranslation();
      updateTransform();

    } else if (
      gestureMode === "swipe" ||
      gestureMode === "ignore"
    ) {

      e.preventDefault();
    }

  }, { passive: false });

  // タッチ終了
  image.addEventListener("touchend", (e) => {

    // 通常倍率での1本指スワイプだけ写真送りにする
    if (
      gestureMode === "swipe" &&
      e.touches.length === 0 &&
      e.changedTouches.length === 1
    ) {

      const diff =
        e.changedTouches[0].clientX - startX;

      gestureMode = null;

      if (Math.abs(diff) >= SWIPE_THRESHOLD) {

        onSwipe(diff < 0 ? "next" : "prev");
      }

      return;
    }

    // ピンチ終了後に1本の指が残った場合
    if (
      gestureMode === "pinch" &&
      e.touches.length === 1
    ) {

      setSingleTouchStart(e.touches[0]);

      // 拡大中ならドラッグを継続
      // 1倍なら写真送りには移行せず操作を終了
      gestureMode =
        scale > MIN_SCALE ? "pan" : "ignore";

      return;
    }

    // すべての指が離れた場合
    if (e.touches.length === 0) {

      gestureMode = null;
    }

  });

  // タッチキャンセル
  image.addEventListener("touchcancel", () => {

    gestureMode = null;
  });

  return { reset };
}
