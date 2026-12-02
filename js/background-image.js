/* ============================
   js/background-image.js

   ホーム画面の背景画像を管理する。

   画面の向き（縦・横）に応じて背景画像を
   ランダムに選択し、bodyに設定する。

   ============================ */

// 縦向き背景画像
const portraitImages = [
  "./image/common/background-image-vertical1.jpg",
  "./image/common/background-image-vertical2.jpg",
  "./image/common/background-image-vertical3.jpg"
];

// 横向き背景画像
const landscapeImages = [
  "./image/common/background-image-horizontal1.jpg",
  "./image/common/background-image-horizontal2.jpg",
  "./image/common/background-image-horizontal3.jpg"
];

// 背景画像をランダムに設定
function setRandomBackground() {
  const isPortrait =
    window.matchMedia("(orientation: portrait)").matches;

  const images = isPortrait
    ? portraitImages
    : landscapeImages;

  const randomImage =
    images[Math.floor(Math.random() * images.length)];

  // 背景画像を設定
  document.body.style.backgroundImage =
    `url(${randomImage})`;
}

// 背景画像をランダム表示
setRandomBackground();

// // 背景画像とタイトル画像を設定
// function setRandomBackground() {

//   const isPortrait =
//     window.matchMedia("(orientation: portrait)").matches;

//   const images = isPortrait
//     ? portraitImages
//     : landscapeImages;

//   const randomImage =
//     images[Math.floor(Math.random() * images.length)];

//   // 背景画像を設定
//   document.body.style.backgroundImage =
//     `url(${randomImage})`;

//   // タイトル画像を切り替え
//   const titleImage =
//     randomImage.includes("vertical1") ||
//     randomImage.includes("horizontal1")
//       ? "./image/common/app-title-shadow.png"
//       : "./image/common/app-title-highlight.png";

//   const titleElement =
//     document.getElementById("app-title-image");

//   if (titleElement) {
//     titleElement.src = titleImage;
//   }
// }

// setRandomBackground();
