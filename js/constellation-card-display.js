/* ============================
   js/constellation-card-display.jss
   星座カードの表示と操作を制御する。

   カード画像の切替・裏返し、Special Viewerボタンと
   プラネタリウムボタンの表示制御、前後カードへの
   移動ボタンの状態制御を担当する。
   ============================ */

// ▼ Special画像の有無を判定
function hasPhotoFor(i) {

  const cardName = getCardName(i);

  if (!cardName) {
    return false;
  }

  return !!specialPhotos[cardName];
}

// ▼ special viewer ボタンの表示制御
function updateSpecialButton(index, specialBtn) {
  if (hasPhotoFor(index)) {
    specialBtn.disabled = false;
    specialBtn.style.opacity = 1;
  } else {
    specialBtn.disabled = true;
    specialBtn.style.opacity = 0.2;
  }
}

// ▼ プラネタリウムボタンの表示・有効状態
function updatePeteChartButton(index, peteChartBtn) {
  if (!peteChartBtn) return;

  const cardName = getCardName(index);
  const center = cardName
    ? getStarChartCenter(cardName)
    : null;

  peteChartBtn.disabled = !center;
  peteChartBtn.style.opacity = center ? "1" : "0.2";
  peteChartBtn.dataset.cardName = center ? cardName : "";
}

// ▼ プラネタリウムボタンのクリック処理
function setupPeteChartButton(peteChartBtn) {
  if (!peteChartBtn) return;

  peteChartBtn.addEventListener("click", () => {

    const cardName = peteChartBtn.dataset.cardName;

    if (!cardName || peteChartBtn.disabled) {
      return;
    }

    const center = getStarChartCenter(cardName);

    if (!center) {
      return;
    }

    if (typeof window.openPlanetariumAtConstellation === "function") {
      window.openPlanetariumAtConstellation(
        center.ra,
        center.dec,
        Date.now(),
        cardName
      );
    }

  });
}

// ▼ prev/next ボタンの状態制御
function updatePrevNextButtons(index, prevBtn, nextBtn) {

  // prev
  if (index === 0) {
    prevBtn.disabled = true;
    prevBtn.style.opacity = 0.4;
  } else {
    prevBtn.disabled = false;
    prevBtn.style.opacity = 1;
  }

  // next（次が存在しない or nullカードなら無効）
  if (index >= images.length - 1 || images[index + 1] === null) {
    nextBtn.disabled = true;
    nextBtn.style.opacity = 0.4;
  } else {
    nextBtn.disabled = false;
    nextBtn.style.opacity = 1;
  }
}

// ▼ カード表示更新（★完全版：最終ページ対応）
function updateViewer(
  index,
  isBack,
  viewer,
  specialBtn,
  prevBtn,
  nextBtn,
  peteChartBtn
) {

  applyViewerAnimation(viewer);

  // ★ 最終ページ（nullカード）
  if (isFinalNull) {
    viewer.src = "image/common/card-null.png";

    // next は無効
    nextBtn.disabled = true;
    nextBtn.style.opacity = 0.4;

    // prev は有効
    prevBtn.disabled = false;
    prevBtn.style.opacity = 1;

    // ★ special viewer ボタンは消さない（Argo Q の状態を維持）
    updateSpecialButton(index, specialBtn);

    // ★ 最終ページでは星図ボタンを無効化
    if (peteChartBtn) {
      peteChartBtn.disabled = true;
      peteChartBtn.style.opacity = "0.2";
      peteChartBtn.dataset.url = "";
    }

    return;

  }

  // ★ 季節ジャンプ時の nullカード
  if (images[index] === null) {
    viewer.src = "image/common/null-card.png";

    // special viewer は季節ジャンプ時は非表示
    specialBtn.style.opacity = 0.2;
    specialBtn.disabled = true;

    updatePeteChartButton(index, peteChartBtn);
    updatePrevNextButtons(index, prevBtn, nextBtn);
    return;
  }

  // ★ 通常カード（表／裏）
  viewer.src = isBack ? backs[index] : images[index];

  updateSpecialButton(index, specialBtn);
  updatePeteChartButton(index, peteChartBtn);
  updatePrevNextButtons(index, prevBtn, nextBtn);
}

// ▼ カードクリック → 星図リンクを開く
function setupViewerClick(viewer, indexGetter) {

  viewer.addEventListener("click", () => {

    const i = indexGetter();
    const cardName = getCardName(i);

    if (!cardName) {
      return;
    }

    const url = links[cardName];

    if (url) {

      window.open(url, "_blank");

    }

  });

}

// ▼ 裏返しボタン（★完全版：nullカードでもアニメーションだけ動かす）
function setupFlipButton(
  flipBtn,
  viewer,
  indexGetter,
  isBackGetter,
  isBackSetter,
  specialBtn,
  prevBtn,
  nextBtn,
  peteChartBtn
) {

  flipBtn.addEventListener("click", () => {

    flipBtn.disabled = true;

    // アニメ前半
    viewer.classList.remove("flip-rotate");
    void viewer.offsetWidth;
    viewer.classList.add("flip-rotate");

    // ★ nullカードの場合：裏面に切り替えず、同じ画像を維持する
    if (isFinalNull) {

      setTimeout(() => {
        viewer.src = "image/common/card-null.png"; // 裏面も同じ
      }, 400);

      setTimeout(() => {
        viewer.classList.remove("flip-rotate");
        flipBtn.disabled = false;
      }, 800);

      return;
    }

    // ★ 通常カードの裏返し処理
    setTimeout(() => {
      const current = isBackGetter();
      isBackSetter(!current);

      updateViewer(
        indexGetter(),
        !current,
        viewer,
        specialBtn,
        prevBtn,
        nextBtn,
        peteChartBtn
      );
    }, 400);

    setTimeout(() => {
      viewer.classList.remove("flip-rotate");
      flipBtn.disabled = false;
    }, 800);
  });
}
