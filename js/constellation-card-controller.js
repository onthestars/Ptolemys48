/* ============================
   js/constellation-card-controller.js
   星座カード全体の動作を管理する。

   カードの状態管理、表示・裏返し、
   季節切り替え、前後移動、スワイプ操作、
   共有URLからの復帰を担当する。
   ============================ */

// 季節ボタン画像データ（normal / active）

const seasonImages = {
  spring: {
    normal: "image/common/btn-spring.png",
    active: "image/common/btn-spring-active.png"
  },
  summer: {
    normal: "image/common/btn-summer.png",
    active: "image/common/btn-summer-active.png"
  },
  autumn: {
    normal: "image/common/btn-autumn.png",
    active: "image/common/btn-autumn-active.png"
  },
  winter: {
    normal: "image/common/btn-winter.png",
    active: "image/common/btn-winter-active.png"
  },
  south: {
    normal: "image/common/btn-south.png",
    active: "image/common/btn-south-active.png"
  }
};

function setupNavigation(
  nextBtn,
  prevBtn,
  viewer,
  getIndex,
  setIndex,
  getIsBack,
  setIsBack,
  getIsFinalNull,
  setIsFinalNull,
  getCurrentSeason,
  setCurrentSeason,
  updateViewer,
  updateSeasonButtons
) {

  // ▼ 次の index を探す
  function findNextIndex(i) {
    let n = i + 1;
    while (n < images.length && images[n].includes("/A/")) n++;
    return n;
  }

  // ▼ カード画像を事前に読み込む
  function preloadCardImage(src) {
    return new Promise((resolve) => {
      const img = new Image();

      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);

      img.src = src;

      // キャッシュ済み画像への対応
      if (img.complete) {
        resolve(img.naturalWidth > 0);
      }
    });
  }

  // ▼ 前の index を探す
  function findPrevIndex(i) {
    let p = i - 1;
    while (p >= 0 && images[p].includes("/A/")) p--;
    return p;
  }

  // ▼ 季節自動判定
  function autoSeasonUpdate(index) {
    const auto = detectSeasonByIndex(index);
    if (auto !== getCurrentSeason()) {
      setCurrentSeason(auto);
      updateSeasonButtons();
    }
  }

  // ▼ 次へ（JavaScriptアニメーション）
  nextBtn.onclick = async () => {

    if (getIsFinalNull()) return;

    nextBtn.disabled = true;

    // 次のカードを決定
    const next = findNextIndex(getIndex());
    const isLast = next >= images.length;

    // 次に表示する画像のパス
    let nextSrc;

    if (isLast) {
      nextSrc = "image/common/card-null.png";
    } else if (images[next] === null) {
      nextSrc = "image/common/null-card.png";
    } else {
      nextSrc = images[next];
    }

    // 画像を先に読み込む
    const loaded = await preloadCardImage(nextSrc);

    if (!loaded) {
      console.error("次のカード画像を読み込めませんでした:", nextSrc);
      nextBtn.disabled = false;
      return;
    }

    // CSSアニメーションとの重複を防ぐ
    viewer.classList.remove(
      "slide-out-left",
      "slide-out-right",
      "fade-in"
    );

    // 現在のカードを左へ退場
    const exitAnimation = viewer.animate(
      [
        {
          transform: "translateX(0)",
          opacity: 1
        },
        {
          transform: "translateX(-40px)",
          opacity: 0
        }
      ],
      {
        duration: 400,
        easing: "ease",
        fill: "forwards"
      }
    );

    await exitAnimation.finished;

    exitAnimation.cancel();

    // 次のカードへ切り替える
    if (isLast) {

      setIsFinalNull(true);
      setIsBack(true);

    } else {

      setIndex(next);
      setIsBack(false);

    }

    // 画像とボタンを更新
    updateViewer(getIndex(), getIsBack());

    // 季節表示を更新
    autoSeasonUpdate(getIndex());

    // 新しいカードを右から表示
    const enterAnimation = viewer.animate(
      [
        {
          transform: "translateX(30px) scale(0.98)",
          opacity: 0
        },
        {
          transform: "translateX(0) scale(1)",
          opacity: 1
        }
      ],
      {
        duration: 400,
        easing: "ease",
        fill: "forwards"
      }
    );

    await enterAnimation.finished;

    enterAnimation.cancel();
  };

  // ▼ 前へ（JavaScriptアニメーション）
  prevBtn.onclick = async () => {

    if (getIndex() === 0) return;

    prevBtn.disabled = true;

    // 戻る先の index を決定
    let prev;

    if (getIsFinalNull()) {
      prev = ARGO_Q_INDEX;
    } else {
      prev = findPrevIndex(getIndex());
    }

    if (prev < 0) {
      prevBtn.disabled = false;
      return;
    }

    // 戻る先の画像を決定
    const prevSrc = images[prev] === null
      ? "image/common/null-card.png"
      : images[prev];

    // 画像を先に読み込む
    const loaded = await preloadCardImage(prevSrc);

    if (!loaded) {
      console.error("前のカード画像を読み込めませんでした:", prevSrc);
      prevBtn.disabled = false;
      return;
    }

    viewer.classList.remove(
      "slide-out-left",
      "slide-out-right",
      "fade-in"
    );

    // 現在のカードを右へ退場
    const exitAnimation = viewer.animate(
      [
        {
          transform: "translateX(0)",
          opacity: 1
        },
        {
          transform: "translateX(40px)",
          opacity: 0
        }
      ],
      {
        duration: 400,
        easing: "ease",
        fill: "forwards"
      }
    );

    await exitAnimation.finished;
    exitAnimation.cancel();

    // カードを切り替える
    setIsFinalNull(false);
    setIndex(prev);
    setIsBack(false);

    updateViewer(getIndex(), getIsBack());

    autoSeasonUpdate(getIndex());

    // 新しいカードを左から表示
    const enterAnimation = viewer.animate(
      [
        {
          transform: "translateX(-30px) scale(0.98)",
          opacity: 0
        },
        {
          transform: "translateX(0) scale(1)",
          opacity: 1
        }
      ],
      {
        duration: 400,
        easing: "ease",
        fill: "forwards"
      }
    );

    await enterAnimation.finished;
    enterAnimation.cancel();

    prevBtn.disabled = false;
  };

  // ▼ スワイプ操作
  let startX = 0;
  let endX = 0;

  viewer.addEventListener("touchstart", (e) => {
    startX = e.touches[0].clientX;
  });

  viewer.addEventListener("touchend", (e) => {
    endX = e.changedTouches[0].clientX;
    const diff = endX - startX;

    if (Math.abs(diff) < 50) return;

    if (diff < 0) {
      nextBtn.onclick();
    } else {
      prevBtn.onclick();
    }
  });
}

// 季節ボタンの表示画像を切り替える
function updateSeasonButtons(currentSeason, seasonImages) {
  document.querySelectorAll('.btn-season').forEach(btn => {
    const season = btn.dataset.season;

    // 現在選択中の季節はアクティブ画像に切り替える
    // それ以外の季節は通常画像に切り替える
    btn.src = (season === currentSeason)
      ? seasonImages[season].active
      : seasonImages[season].normal;
  });
}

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

// ▼ カード表示機能のセットアップ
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

// ▼ カード移動機能のセットアップ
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