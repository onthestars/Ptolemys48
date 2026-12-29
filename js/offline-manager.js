/* =========================================
   js/offline-manager.js
   Ptolemys48 オンライン・オフライン状態管理
========================================= */

"use strict";

(() => {
  const bannerId = "pto48-offline-banner";
  const unavailableButtonIds = ["showCardBtn", "showGameBtn"];
  const cloudButtonIds = [
    "star-guide-cloud-recent-button",
    "star-guide-cloud-future-button"
  ];

  let isOnline = navigator.onLine;
  let checkInProgress = false;
  let lastAppliedState = null;
  let lastPrecacheRequest = 0;

  const banner = document.createElement("div");
  banner.id = bannerId;
  banner.hidden = true;
  banner.setAttribute("role", "status");
  banner.setAttribute("aria-live", "polite");
  banner.innerHTML = `
    <svg viewBox="0 0 24 24" fill="none"
      stroke="currentColor" stroke-width="1.8"
      stroke-linecap="round" stroke-linejoin="round"
      aria-hidden="true">
      <path d="M2 8.5a16 16 0 0 1 20 0"></path>
      <path d="M5 12a11 11 0 0 1 14 0"></path>
      <path d="M8.5 15.5a5.5 5.5 0 0 1 7 0"></path>
      <path d="M12 19h.01"></path>
      <path d="M4 4l16 16"></path>
    </svg>
    <span class="pto48-offline-message">
      オフラインで利用中 ｜ 星空ガイドとプラネタリウムのみ利用可能
    </span>
  `;
  document.body.appendChild(banner);

  function requestOptionalCacheRetry() {
    if (!isOnline || !("serviceWorker" in navigator)) return;

    // 接続確認が頻繁に成功しても、再試行要求は30秒に1回まで。
    const now = Date.now();
    if (now - lastPrecacheRequest < 30000) return;
    lastPrecacheRequest = now;

    navigator.serviceWorker.getRegistration("./")
      .then((registration) => {
        if (registration && registration.active) {
          registration.active.postMessage({
            type: "PTO48_RETRY_OPTIONAL_CACHE"
          });
        }
      })
      .catch((error) => {
        console.warn("Ptolemys48: optional cache retry request failed.", error);
      });
  }

  function updateHomeButtons() {
    for (const id of unavailableButtonIds) {
      const button = document.getElementById(id);
      if (!button) continue;

      button.classList.toggle("offline-unavailable", !isOnline);
      button.setAttribute("aria-disabled", String(!isOnline));
      button.title = !isOnline
        ? "オフラインでは利用できません"
        : (id === "showCardBtn" ? "星座カードパネルを表示" : "ゲームコーナー");

      if (!button.dataset.pto48OfflineGuard) {
        button.addEventListener("click", (event) => {
          if (!isOnline) {
            event.preventDefault();
            event.stopImmediatePropagation();
          }
        }, true);
        button.dataset.pto48OfflineGuard = "true";
      }
    }
  }

  function updateCloudButtons() {
    for (const id of cloudButtonIds) {
      const button = document.getElementById(id);
      if (!button) continue;

      // 元のHTMLが設定した日付制限を初回だけ保存し、通信状態とは別に維持する。
      if (button.dataset.pto48DateDisabled === undefined) {
        button.dataset.pto48DateDisabled = button.disabled ? "true" : "false";
      }

      const dateDisabled = button.dataset.pto48DateDisabled === "true";
      const offlineDisabled = !isOnline;
      const disabled = offlineDisabled || dateDisabled;

      button.disabled = disabled;
      button.classList.toggle("offline-unavailable", offlineDisabled);
      button.setAttribute("aria-disabled", String(disabled));
      button.title = offlineDisabled
        ? "オフラインでは利用できません"
        : (dateDisabled ? "この日付は予報対象外です" : "");
    }
  }

  function applyState() {
    banner.hidden = isOnline;
    document.body.classList.toggle("pto48-offline", !isOnline);

    updateHomeButtons();
    updateCloudButtons();

    if (lastAppliedState !== isOnline) {
      lastAppliedState = isOnline;
      window.dispatchEvent(new CustomEvent("pto48-connectivity-change", {
        detail: { online: isOnline }
      }));
    }

    if (isOnline) requestOptionalCacheRetry();
  }

  async function probeEndpoint(url, timeoutMs = 3500) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      await fetch(url, {
        method: "GET",
        mode: "no-cors",
        cache: "no-store",
        credentials: "omit",
        signal: controller.signal
      });
      return true;
    } catch (error) {
      return false;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async function checkInternetConnection() {
    if (checkInProgress) return;
    checkInProgress = true;

    try {
      let reachable = false;

      if (navigator.onLine) {
        const nonce = Date.now();
        reachable = await probeEndpoint(
          `https://www.gstatic.com/generate_204?pto48=${nonce}`
        );

        if (!reachable) {
          reachable = await probeEndpoint(
            `https://www.cloudflare.com/cdn-cgi/trace?pto48=${nonce}`
          );
        }
      }

      isOnline = Boolean(navigator.onLine && reachable);
      applyState();
    } finally {
      checkInProgress = false;
    }
  }

  // 動的に生成されるSCWボタンにも状態を反映する。
  const observer = new MutationObserver(() => updateCloudButtons());
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
  });

  document.addEventListener("click", (event) => {
    const target = event.target;
    const button = target && typeof target.closest === "function"
      ? target.closest("#star-guide-cloud-recent-button, #star-guide-cloud-future-button")
      : null;

    if (button && !isOnline) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);

  window.addEventListener("online", checkInternetConnection);
  window.addEventListener("offline", () => {
    isOnline = false;
    applyState();
  });
  window.addEventListener("focus", checkInternetConnection);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) checkInternetConnection();
  });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./service-worker.js", {
        scope: "./"
      }).then(() => {
        // 登録後、オンラインなら未取得ファイルの再試行を依頼する。
        requestOptionalCacheRetry();
      }).catch((error) => {
        console.error("Ptolemys48: Service Worker registration failed.", error);
      });
    }, { once: true });
  }

  applyState();
  checkInternetConnection();
  window.setInterval(checkInternetConnection, 30000);
})();
