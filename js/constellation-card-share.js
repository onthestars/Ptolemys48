/* ============================
   js/constellation-card-share.js
   星座カードの共有URL作成とコピー通知を制御する。

   現在のカード番号・表裏状態から共有URLを作成して
   クリップボードへコピーする処理と、
   コピー完了通知の表示・閉じる処理を担当する。
   ============================ */

// ================================
// 星座カード共有
// ================================

const cardShareButton = document.getElementById("card-share-button");

if (cardShareButton && !cardShareButton.dataset.initialized) {

    cardShareButton.addEventListener("click", async () => {

        // 現在のカード情報から共有URLを作成
        const shareURL = new URL(window.location.origin + window.location.pathname);

        shareURL.searchParams.set("cardIndex", index);
        shareURL.searchParams.set("cardBack", isBack ? "1" : "0");

        // クリップボードにコピー
        try {
            await navigator.clipboard.writeText(shareURL.toString());

            console.log("星座カード共有URL:", shareURL.toString());

            // コピー完了通知
            showCardCopyNotice();
        } catch (error) {
            console.error("星座カード共有URLのコピーに失敗しました:", error);
            alert("URLをコピーできませんでした。");
        }

    });

    cardShareButton.dataset.initialized = "true";
}

// =================================
// 星座カード：共有URLコピー完了通知
// =================================

let cardCopyNoticeTimer = null;

// 通知を閉じる
function hideCardCopyNotice() {
    const notice = document.getElementById("card-copy-notice");

    if (notice) {
        notice.hidden = true;
    }

    if (cardCopyNoticeTimer !== null) {
        clearTimeout(cardCopyNoticeTimer);
        cardCopyNoticeTimer = null;
    }
}

// 通知を表示する
function showCardCopyNotice() {
    const notice = document.getElementById("card-copy-notice");

    if (!notice) return;

    if (cardCopyNoticeTimer !== null) {
        clearTimeout(cardCopyNoticeTimer);
    }

    notice.hidden = false;

    cardCopyNoticeTimer = setTimeout(() => {
        hideCardCopyNotice();
    }, 6000);
}

// 閉じるボタン
const cardCopyNoticeClose = document.getElementById("card-copy-notice-close");

if (cardCopyNoticeClose && !cardCopyNoticeClose.dataset.initialized) {
    cardCopyNoticeClose.addEventListener("click", hideCardCopyNotice);
    cardCopyNoticeClose.dataset.initialized = "true";
}