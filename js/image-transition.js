/* ============================
   js/image-transition.js
   写真の切り替えアニメーションを制御する。

   次の画像を先読みしてから、現在の写真を退出させ、
   新しい写真への差し替えと登場アニメーションを行う。
   星座・月のSpecial Viewerで共通利用する。
   ============================ */

async function animateImageTransition(viewer, nextSrc, direction, onComplete) {
  if (!viewer || !nextSrc) return false;

  // 次の画像を先読み
  const preload = new Image();
  preload.src = nextSrc;

  try {
    await preload.decode();
  } catch {
    // 読み込みに失敗した場合は現在の写真を維持
    return false;
  }

  const isNext = direction === "next";

  // 現在の写真を退出させる
  await viewer.animate(
    [
      {
        translate: "0px 0px",
        scale: "1",
        opacity: 1,
      },
      {
        translate: `${isNext ? "-40px" : "40px"} 0px`,
        scale: "0.98",
        opacity: 0,
      },
    ],
    {
      duration: 100,
      easing: "ease",
    },
  ).finished;

  // 写真と関連情報を更新
  viewer.src = nextSrc;

  if (typeof onComplete === "function") {
    onComplete();
  }

  // 新しい写真を登場させる
  await viewer.animate(
    [
      {
        translate: `${isNext ? "30px" : "-30px"} 0px`,
        scale: "0.98",
        opacity: 0,
      },
      {
        translate: "0px 0px",
        scale: "1",
        opacity: 1,
      },
    ],
    {
      duration: 600,
      easing: "ease",
    },
  ).finished;

  return true;
}