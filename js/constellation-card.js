/* ============================
   js/constellation-card.js

   星座カードの状態管理と操作を行う。

   カードの表示状態・季節切替・裏返し・前後移動を管理する。
   viewer.js と navigation.js の機能を組み合わせ、
   星座カード全体の動作を制御する。

   ============================ */

// カードアニメーション初期化
animationControlsInit();

// 状態
let currentSeason = null;
let index = 0;
let isBack = false;
let isFinalNull = false;
let animationClass = null;

// DOM
const viewer = document.getElementById("card-img");
const prevBtn = document.getElementById("prevBtn");
const flipBtn = document.getElementById("flipBtn");
const nextBtn = document.getElementById("nextBtn");

const springBtn = document.getElementById("springBtn");
const summerBtn = document.getElementById("summerBtn");
const autumnBtn = document.getElementById("autumnBtn");
const winterBtn = document.getElementById("winterBtn");
const southBtn = document.getElementById("southBtn");

const specialBtn = document.getElementById("specialBtn");
const peteChartBtn = document.getElementById("peteChartBtn");

// 季節ジャンプ（フェードアウト → フェードイン）
function jumpToSeason(season) {
  viewer.classList.remove("flip-rotate");
  viewer.classList.remove(
    "fade-out",
    "fade-in",
    "slide-out-left",
    "slide-out-right",
  );
  void viewer.offsetWidth;
  viewer.classList.add("fade-out");

  setTimeout(() => {
    currentSeason = season;
    updateSeasonButtons(currentSeason, seasonImages);

    index = seasonStart[season];
    isBack = false;
    isFinalNull = false;

    viewer.classList.remove("fade-out");
    void viewer.offsetWidth;
    viewer.classList.add("fade-in");

    updateViewer(
      index,
      isBack,
      viewer,
      specialBtn,
      prevBtn,
      nextBtn,
      peteChartBtn,
    );
  }, 300);
}

// ▼ viewer.js のセットアップ
setupViewerClick(viewer, () => index);
setupPeteChartButton(peteChartBtn);

setupFlipButton(
  flipBtn,
  viewer,
  () => index,
  () => isBack,
  (v) => {
    isBack = v;
  },
  specialBtn,
  prevBtn,
  nextBtn,
  peteChartBtn,
);

// ▼ navigation.js のセットアップ
setupNavigation(
  nextBtn,
  prevBtn,
  viewer,
  () => index,
  (v) => {
    index = v;
  },
  () => isBack,
  (v) => {
    isBack = v;
  },
  () => isFinalNull,
  (v) => {
    isFinalNull = v;
  },
  () => currentSeason,
  (v) => {
    currentSeason = v;
  },
  (idx, back) =>
    updateViewer(idx, back, viewer, specialBtn, prevBtn, nextBtn, peteChartBtn),
  () => updateSeasonButtons(currentSeason, seasonImages),
);

// ▼ 季節ボタン
springBtn.onclick = () => {
  animationClass = "fade-in";
  jumpToSeason("spring");
};

summerBtn.onclick = () => {
  animationClass = "fade-in";
  jumpToSeason("summer");
};

autumnBtn.onclick = () => {
  animationClass = "fade-in";
  jumpToSeason("autumn");
};

winterBtn.onclick = () => {
  animationClass = "fade-in";
  jumpToSeason("winter");
};

southBtn.onclick = () => {
  animationClass = "fade-in";
  jumpToSeason("south");
};


// 外部リンク・共有URLから戻った場合の復帰処理
window.addEventListener("load", () => {

  const params = new URLSearchParams(window.location.search);
  const sharedCardIndex = params.get("cardIndex");
  const sharedCardBack = params.get("cardBack");

  // 初期状態
  isFinalNull = false;

  // 共有URLから開いた場合
  if (
    sharedCardIndex !== null &&
    /^\d+$/.test(sharedCardIndex) &&
    Number(sharedCardIndex) < images.length
  ) {
    index = Number(sharedCardIndex);

    // 星空ガイドパネルを閉じる
    const starGuidePanel = document.getElementById("star-guide-panel");

    if (starGuidePanel) {
      starGuidePanel.style.display = "none";
    }

    isBack = sharedCardBack === "1";
    currentSeason = detectSeasonByIndex(index);

    // カードパネルを表示
    const cardPanel = document.querySelector(".constellation-card-panel");

    if (cardPanel) {
      cardPanel.style.display = "flex";

      if (window.bringPanelToFront) {
        window.bringPanelToFront(cardPanel);
      }
    }

    // 季節ボタンを更新
    updateSeasonButtons(currentSeason, seasonImages);

    // 外部リンクから戻った場合
  } else if (sessionStorage.getItem("fromExternal") === "true") {

    const saved = sessionStorage.getItem("lastCardIndex");
    index = saved !== null ? Number(saved) : 0;

    sessionStorage.removeItem("fromExternal");

    isBack = false;

  } else {

    index = 0;
    isBack = false;
    currentSeason = null;
  }

  updateViewer(
    index,
    isBack,
    viewer,
    specialBtn,
    prevBtn,
    nextBtn,
    peteChartBtn,
  );
});

// ▼ 凡例へ移動
function jumpToExplanatoryNote() {
  viewer.classList.remove(
    "fade-out",
    "fade-in",
    "slide-out-left",
    "slide-out-right",
  );

  void viewer.offsetWidth;

  viewer.classList.add("fade-out");

  setTimeout(() => {
    index = 1;
    isBack = false;
    isFinalNull = false;

    viewer.classList.remove("fade-out");

    void viewer.offsetWidth;

    viewer.classList.add("fade-in");

    updateViewer(
      index,
      isBack,
      viewer,
      specialBtn,
      prevBtn,
      nextBtn,
      peteChartBtn,
    );
  }, 300);
}