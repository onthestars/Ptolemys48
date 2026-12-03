/* ============================
   js/star-guide-share.js
   星空ガイドの共有機能を管理する。

   共有URLから観測地点・観測日を取得して一時適用し、
   共有前の設定の保存、共有状態の解除・復元、
   共有URLから開いた際の通知を担当する。
   ============================ */

// =================================
// 星空ガイド共有URLの受け取り
// =================================

(function () {
    const params = new URLSearchParams(window.location.search);

    const locationId = params.get("guideLocation");
    const observationDate = params.get("guideDate");

    // 星空ガイド共有URLでなければ何もしない
    if (!locationId || !observationDate) {
        return;
    }

    // 日付の形式を確認
    if (!/^\d{4}-\d{2}-\d{2}$/.test(observationDate)) {
        return;
    }

    // 元の設定を取得する関数があるか確認
    if (
        typeof window.getSavedObservationLocationId !== "function" ||
        typeof window.getStarGuideObservationDate !== "function"
    ) {
        return;
    }

    // =================================
    // 共有前の設定を一時退避
    // =================================

    window.starGuideSharedState = {
        active: true,

        originalLocationId: window.getSavedObservationLocationId(),

        originalObservationDate: window.getStarGuideObservationDate(),
    };

    // =================================
    // 共有された設定を一時適用
    // =================================

    if (
        typeof window.setTemporaryObservationLocation !== "function" ||
        !window.setTemporaryObservationLocation(locationId)
    ) {
        return;
    }

    if (
        typeof window.setStarGuideObservationDate !== "function" ||
        !window.setStarGuideObservationDate(observationDate)
    ) {
        window.clearTemporaryObservationLocation();
        return;
    }

    // 星空ガイドを自動表示
    if (typeof window.openStarGuide === "function") {
        window.openStarGuide();
    }

    // =================================
    // 共有URLを開いたときの通知
    // =================================

    const shareNotice = document.getElementById("star-guide-share-notice");

    const shareNoticeClose = document.getElementById(
        "star-guide-share-notice-close",
    );

    let shareNoticeTimer = null;

    // 通知を閉じる
    function hideStarGuideShareNotice() {
        if (shareNotice) {
            shareNotice.hidden = true;
        }

        if (shareNoticeTimer !== null) {
            clearTimeout(shareNoticeTimer);
            shareNoticeTimer = null;
        }
    }

    // 通知を表示する
    if (shareNotice) {
        shareNotice.hidden = false;

        shareNoticeTimer = setTimeout(() => {
            hideStarGuideShareNotice();
        }, 6000);
    }

    // ×ボタン
    if (shareNoticeClose) {
        shareNoticeClose.addEventListener("click", hideStarGuideShareNotice);
    }
})();

// =================================
// 星空ガイド共有状態の解除・復元
// =================================

window.restoreStarGuideSharedState = function () {
    const sharedState = window.starGuideSharedState;

    // 共有状態が有効でなければ何もしない
    if (!sharedState || !sharedState.active) {
        return false;
    }

    // 星空ガイドの表示状態
    const guidePanel = document.getElementById("star-guide-panel");

    // プラネタリウムの表示状態
    const planetariumPanel = document.getElementById("independent-chart-overlay");

    const guideIsOpen =
        guidePanel && window.getComputedStyle(guidePanel).display !== "none";

    const planetariumIsOpen =
        planetariumPanel &&
        window.getComputedStyle(planetariumPanel).display !== "none";

    // どちらか一方でも開いていれば復元しない
    if (guideIsOpen || planetariumIsOpen) {
        return false;
    }

    // 元の観測地点に戻す
    if (typeof window.clearTemporaryObservationLocation === "function") {
        window.clearTemporaryObservationLocation();
    }

    // 共有状態を解除
    sharedState.active = false;

    // 元の星空ガイド選択日に戻す
    if (typeof window.setStarGuideObservationDate === "function") {
        window.setStarGuideObservationDate(sharedState.originalObservationDate);
    }

    console.log("星空ガイド共有状態を解除しました。");

    return true;
};