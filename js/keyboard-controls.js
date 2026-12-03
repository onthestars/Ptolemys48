/* ============================
   js/keyboard-controls.js
   アプリ全体のキーボード操作を管理する。

   通常の星座カード画面、星座Special Viewer、
   月Special Viewerのキーボード操作を担当する。
   ============================ */

// ▼ キーボード操作
document.addEventListener("keydown", (e) => {

  // 入力欄などを操作しているときは無視
  if (
    e.target instanceof HTMLElement &&
    (
      e.target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)
    )
  ) {
    return;
  }

  // ▼ 月スペシャルビューア
  if (moonSpecialViewer.style.display === "flex") {

    if (e.key === "4") {
      moonSpecialPrev.click();
    }

    if (e.key === "6") {
      moonSpecialNext.click();
    }

    if (e.key === "Escape") {
      moonSpecialClose.click();
    }

    return;
  }

  // ▼ 星座スペシャルビューア
  if (specialViewer.style.display === "flex") {

    if (e.key === "4") {
      specialPrev.click();
    }

    if (e.key === "6") {
      specialNext.click();
    }

    if (e.key === "8") {
      specialLines.click();
    }

    if (e.key === "2") {
      specialClear.click();
    }

    if (e.key === "Escape") {
      specialClose.click();
    }

    return;
  }

  // ▼ 通常の星座カード

  // 凡例カード：Z
  if (e.key.toLowerCase() === "q") {
    jumpToExplanatoryNote();
    return;
  }

  // 春：X
  if (e.key.toLowerCase() === "a") {
    springBtn.click();
  }

  // 夏：C
  if (e.key.toLowerCase() === "s") {
    summerBtn.click();
  }

  // 秋：V
  if (e.key.toLowerCase() === "d") {
    autumnBtn.click();
  }

  // 冬：B
  if (e.key.toLowerCase() === "f") {
    winterBtn.click();
  }

  // 南：N
  if (e.key.toLowerCase() === "g") {
    southBtn.click();
  }

  // 星図ボタン：8
  if (e.key === "8") {
    if (!peteChartBtn.disabled) {
      peteChartBtn.click();
    }
  }

  // カード前へ：4
  if (e.key === "4") {
    prevBtn.click();
  }

  // カードをめくる：5
  if (e.key === "5") {
    flipBtn.click();
  }

  // カード次へ：6
  if (e.key === "6") {
    nextBtn.click();
  }

  // 星座スペシャルビューア：7
  if (e.key === "2") {
    if (!specialBtn.disabled) {
      specialBtn.click();
    }
  }

});