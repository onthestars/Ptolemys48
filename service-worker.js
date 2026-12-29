/* =========================================
   service-worker.js
   Ptolemys48 オフラインキャッシュ管理 v4
========================================= */

"use strict";

const CACHE_PREFIX = "pto48-offline-";
// キャッシュ内容を変更するときは、必ず末尾の番号を上げる。
const CACHE_NAME = `${CACHE_PREFIX}v4`;

// 必須ファイル：アプリの基本表示・操作に必要なHTML/CSS/JavaScript。
// ここで失敗した場合だけ、新しいService Workerのinstallを失敗させる。
const CORE_FILES = [
  "./",
  "./index.html",
  "./manifest.json",

  // CSS
  "./css/app-layout.css",
  "./css/background-title.css",
  "./css/background-meteor.css",
  "./css/constellation-card.css",
  "./css/common-special-viewer.css",
  "./css/star-special-viewer.css",
  "./css/moon-special-viewer.css",
  "./css/moon-star-effects.css",
  "./css/home-controls.css",
  "./css/copyright.css",
  "./css/star-guide.css",
  "./css/planetarium-overlay.css",
  "./css/panel-header.css",
  "./css/panel-management.css",
  "./css/setting-panel.css",
  "./css/share-button.css",
  "./css/offline.css",

  // トップページが読み込むJavaScript
  "./js/constellation-card-data.js",
  "./js/constellation-card-animation.js",
  "./js/image-transition.js",
  "./js/special-image-zoom.js",
  "./js/data-links.js",
  "./js/constellation-card-display.js",
  "./js/background-image.js",
  "./js/data-star-special.js",
  "./js/star-special-viewer.js",
  "./js/background-moon-animation.js",
  "./js/data-moon-special.js",
  "./js/moon-special-viewer.js",
  "./js/background-meteor.js",
  "./js/orientation-warning.js",
  "./js/vendor/astronomy.browser.min.js",
  "./js/data-meteor.js",
  "./js/meteor-events.js",
  "./js/star-guide.js",
  "./js/municipality-data.js",
  "./js/observation-location.js",
  "./js/star-guide-share.js",
  "./js/setting-panel.js",
  "./js/panel-manager.js",
  "./js/constellation-card-panel.js",
  "./js/constellation-card-share.js",
  "./js/constellation-card-controller.js",
  "./js/info-panel-controls.js",
  "./js/planetarium-overlay.js",
  "./js/keyboard-controls.js",
  "./js/offline-manager.js",

  // 星図ページ本体
  "./star-chart/index.html",
  "./star-chart/css/star-chart.css",
  "./star-chart/js/star-style.js",
  "./star-chart/js/star-chart-common.js",
  "./star-chart/js/star-chart.js",
  "./star-chart/js/star-warp.js"
];

// 追加ファイル：一部の取得に失敗しても、ほかのファイルの保存を続ける。
const OPTIONAL_FILES = [
  // 星図が実際に読み込むJSONデータ
  "./star-chart/data/stars-hyg-v42.json",
  "./star-chart/data/deep-sky-objects.json",
  "./star-chart/data/constellation-lines.json",
  "./star-chart/data/asterism-lines.json",
  "./star-chart/data/milky-way-boundary.json",

  // 背景画像（縦・横）
  "./image/common/background-image-vertical1.jpg",
  "./image/common/background-image-vertical2.jpg",
  "./image/common/background-image-vertical3.jpg",
  "./image/common/background-image-horizontal1.jpg",
  "./image/common/background-image-horizontal2.jpg",
  "./image/common/background-image-horizontal3.jpg",

  // 月の背景アニメーション画像
  "./image/common/moon1-full.png",
  "./image/common/moon2-half.png",
  "./image/common/moon3-crescent.png",
  "./image/common/moon4-new.png",
  "./image/common/moon5-crescent.png",
  "./image/common/moon6-half.png",
  "./image/common/moon-harvest.png",

  // 星空ガイドの月齢画像16枚
  ...Array.from({ length: 16 }, (_, i) =>
    `./image/common/moon-phase-${String(i + 1).padStart(2, "0")}.png`
  ),

  // ホーム画面・各パネルのボタン画像
  "./image/common/btn-star-guide.png",
  "./image/common/btn-star-chart.png",
  "./image/common/btn-flashcard.png",
  "./image/common/btn-breakout-game.png",
  "./image/common/btn-info.png",
  "./image/common/btn-setting.png",
  "./image/common/btn-audio-on.png",
  "./image/common/btn-audio-off.png",

  // 星空ガイドの天体・日時操作アイコン
  "./image/common/ico-moon.png",
  "./image/common/ico-moonrise.png",
  "./image/common/ico-moonset.png",
  "./image/common/ico-sun.png",
  "./image/common/ico-sunrise.png",
  "./image/common/ico-sunset.png",
  "./image/common/btn-moon-back-7days.png",
  "./image/common/btn-moon-back-1day.png",
  "./image/common/btn-moon-next-1day.png",
  "./image/common/btn-moon-next-7days.png",

  // 星図の天体アイコン
  "./image/common/ico-star-cluster.png",
  "./image/common/ico-nebula.png",
  "./image/common/ico-galaxy.png",

  // アプリのアイコン
  "./image/icon/favicon.png",
  "./image/icon/icon-192.png",
  "./image/icon/icon-512.png"
];

const ALL_CACHE_FILES = [...CORE_FILES, ...OPTIONAL_FILES];
const SCOPE_URL = self.registration.scope;
const CACHE_PATHS = new Set(
  ALL_CACHE_FILES.map((path) => new URL(path, SCOPE_URL).pathname)
);
const OPTIONAL_URLS = OPTIONAL_FILES.map((path) =>
  new URL(path, SCOPE_URL).toString()
);

async function fetchAndCache(cache, url, attempts = 2) {
  let lastError;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await fetch(url, { cache: "reload" });
      if (!response || !response.ok) {
        throw new Error(
          `Cache fetch failed: ${response ? response.status : "no response"} ${url}`
        );
      }
      await cache.put(url, response.clone());
      return true;
    } catch (error) {
      lastError = error;
    }
  }

  console.warn("Ptolemys48: file could not be cached yet.", url, lastError);
  return false;
}

async function cacheCoreFiles() {
  const cache = await caches.open(CACHE_NAME);
  const urls = CORE_FILES.map((path) => new URL(path, SCOPE_URL).toString());
  const batchSize = 8;

  for (let start = 0; start < urls.length; start += batchSize) {
    const batch = urls.slice(start, start + batchSize);
    const results = await Promise.allSettled(
      batch.map((url) => fetchAndCache(cache, url, 2))
    );

    const failed = results.find(
      (result) => result.status === "rejected" || result.value !== true
    );
    if (failed) {
      throw failed.status === "rejected"
        ? failed.reason
        : new Error("必須ファイルの取得に失敗しました。");
    }
  }
}

// 追加ファイルは個別に処理する。失敗してもキャッシュ全体を削除しない。
async function cacheOptionalFiles({ onlyMissing = false } = {}) {
  const cache = await caches.open(CACHE_NAME);
  const batchSize = 4;
  let saved = 0;
  let skipped = 0;
  let failed = 0;

  for (let start = 0; start < OPTIONAL_URLS.length; start += batchSize) {
    const batch = OPTIONAL_URLS.slice(start, start + batchSize);

    const results = await Promise.all(batch.map(async (url) => {
      if (onlyMissing) {
        const existing = await cache.match(url);
        if (existing) return "skipped";
      }

      const success = await fetchAndCache(cache, url, 2);
      return success ? "saved" : "failed";
    }));

    for (const result of results) {
      if (result === "saved") saved++;
      else if (result === "skipped") skipped++;
      else failed++;
    }
  }

  if (failed > 0) {
    console.warn(
      `Ptolemys48: optional cache finished. saved=${saved}, skipped=${skipped}, failed=${failed}`
    );
  } else {
    console.info(
      `Ptolemys48: optional cache finished. saved=${saved}, skipped=${skipped}, failed=0`
    );
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    try {
      // 必須ファイルを確保してから、追加ファイルの取得に進む。
      await cacheCoreFiles();
      await cacheOptionalFiles();
      await self.skipWaiting();
    } catch (error) {
      // 新キャッシュだけを破棄。稼働中の旧キャッシュには触れない。
      await caches.delete(CACHE_NAME);
      throw error;
    }
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();

    // v4のinstall成功後に旧版を整理する。
    await Promise.all(
      keys
        .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
        .map((key) => caches.delete(key))
    );

    await self.clients.claim();
  })());
});

// オンライン復帰時などに、未取得の追加ファイルだけを再試行する。
self.addEventListener("message", (event) => {
  if (!event.data || event.data.type !== "PTO48_RETRY_OPTIONAL_CACHE") return;

  event.waitUntil((async () => {
    try {
      await cacheOptionalFiles({ onlyMissing: true });
    } catch (error) {
      console.warn("Ptolemys48: optional cache retry did not finish.", error);
    }
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const requestUrl = new URL(request.url);
  // 外部サイトへの通信や別オリジンのリソースには介入しない。
  if (requestUrl.origin !== self.location.origin) return;

  // ゲーム関連ファイルはネットワークのみ。キャッシュには保存しない。
  const gamePath = new URL("./game/", SCOPE_URL).pathname;
  if (requestUrl.pathname.startsWith(gamePath)) {
    event.respondWith((async () => {
      try {
        return await fetch(request);
      } catch (networkError) {
        return new Response("オフラインのため、ゲームは利用できません。", {
          status: 503,
          statusText: "Offline",
          headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const isAllowedCachePath = CACHE_PATHS.has(requestUrl.pathname);

    try {
      // オンライン時はネットワークを優先する。
      const response = await fetch(request);

      if (!response || !response.ok) {
        const cachedFallback = await cache.match(request, { ignoreSearch: true });
        if (cachedFallback) return cachedFallback;
        return response;
      }

      // 明示したオフライン対象だけを実行時キャッシュに保存する。
      // 星座カード専用画像など、対象外ファイルの蓄積を防ぐ。
      if (isAllowedCachePath && response.type !== "opaque") {
        try {
          await cache.put(request, response.clone());
        } catch (cacheError) {
          console.warn("Ptolemys48: cache update skipped.", cacheError);
        }
      }

      return response;
    } catch (networkError) {
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;

      if (request.mode === "navigate") {
        const fallback = await cache.match(
          new URL("./index.html", SCOPE_URL).toString()
        );
        if (fallback) return fallback;
      }

      return new Response("オフラインのため、このファイルは利用できません。", {
        status: 503,
        statusText: "Offline",
        headers: { "Content-Type": "text/plain; charset=utf-8" }
      });
    }
  })());
});
