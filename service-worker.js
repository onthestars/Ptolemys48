/* =========================================
   service-worker.js
   Ptolemys48 オフラインキャッシュ管理
========================================= */

"use strict";

const CACHE_PREFIX = "pto48-offline-";
// キャッシュ内容を変更するときは、必ず末尾の番号を上げる。
const CACHE_NAME = `${CACHE_PREFIX}v3`;

// 星空ガイドとプラネタリウムの表示に必要なファイル。
// ゲーム関連ファイルは事前キャッシュにも実行時キャッシュにも保存しない。
const PRECACHE_FILES = [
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

  // 星図ページ
  "./star-chart/index.html",
  "./star-chart/css/star-chart.css",
  "./star-chart/js/star-style.js",
  "./star-chart/js/star-chart-common.js",
  "./star-chart/js/star-chart.js",
  "./star-chart/js/star-warp.js",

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

  // 星空ガイドの月齢画像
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

async function installPrecache() {
  const cache = await caches.open(CACHE_NAME);
  const urls = PRECACHE_FILES.map((path) =>
    new URL(path, self.registration.scope).toString()
  );

  // 404/500も失敗として扱う。各バッチの処理完了後に失敗を判定するため、
  // 途中でキャッシュ削除と書き込みが競合しない。
  const batchSize = 8;

  try {
    for (let start = 0; start < urls.length; start += batchSize) {
      const batch = urls.slice(start, start + batchSize);
      const results = await Promise.allSettled(batch.map(async (url) => {
        const response = await fetch(url, { cache: "reload" });

        if (!response || !response.ok) {
          throw new Error(`Precache failed: ${response ? response.status : "no response"} ${url}`);
        }

        await cache.put(url, response.clone());
      }));

      const failed = results.find((result) => result.status === "rejected");
      if (failed) throw failed.reason;
    }
  } catch (error) {
    // 新キャッシュだけを破棄。稼働中の旧キャッシュには触れない。
    await caches.delete(CACHE_NAME);
    throw error;
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    await installPrecache();
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();

    // 新バージョンのinstallが成功してactivateした後にだけ旧版を整理する。
    await Promise.all(
      keys
        .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
        .map((key) => caches.delete(key))
    );

    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") return;

  const requestUrl = new URL(request.url);

  // 外部サイトへの通信や別オリジンのリソースには介入しない。
  if (requestUrl.origin !== self.location.origin) return;

  // ゲーム関連ファイルはオンライン時にネットワークから取得するが、
  // 事前キャッシュ・実行時キャッシュのどちらにも保存しない。
  // オフライン時は503を返し、ゲームを利用できない仕様を維持する。
  const gamePath = new URL("./game/", self.registration.scope).pathname;
  if (requestUrl.pathname.startsWith(gamePath)) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        return response;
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

    try {
      // オンライン時はネットワークを優先する。
      const response = await fetch(request);

      // HTTP 404/500も「通信失敗」と同様にキャッシュを探す。
      if (!response || !response.ok) {
        const cachedErrorFallback = await cache.match(request, { ignoreSearch: true });
        if (cachedErrorFallback) return cachedErrorFallback;
        return response;
      }

      if (response.type !== "opaque") {
        try {
          await cache.put(request, response.clone());
        } catch (cacheError) {
          console.warn("Ptolemys48: cache update skipped.", cacheError);
        }
      }

      return response;
    } catch (networkError) {
      // オフライン時は保存済みファイルを返す。
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;

      if (request.mode === "navigate") {
        const fallback = await cache.match(
          new URL("./index.html", self.registration.scope).toString()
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
