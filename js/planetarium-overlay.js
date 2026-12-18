/* ============================
   js/planetarium-overlay.js
   プラネタリウムのオーバーレイと星図連携を管理する。

   オーバーレイの開閉、星図の読み込み、
   観測日時・観測地点・表示設定・天体情報の送受信、
   共有URLからの起動を担当する。
   ============================ */

"use strict";

(function () {
  const CHART_URL = new URL("star-chart/index.html", document.baseURI).href;

  const CHART_ORIGIN = new URL(CHART_URL).origin;

  // iOS端末の判定
  const isIOS =
    /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" &&
      navigator.maxTouchPoints > 1);

  // スマートフォンでは疑似全画面表示を使用
  const usePseudoFullscreen =
    isIOS || /Android.+Mobile/i.test(navigator.userAgent);

  const overlay = document.getElementById("independent-chart-overlay");
  const panel = document.getElementById("independent-chart-panel");
  const title = document.getElementById("independent-chart-title");
  const closeButton = document.getElementById("independent-chart-close");
  const frame = document.getElementById("independent-chart-frame");

  if (!overlay || !panel || !title || !closeButton || !frame) {
    console.error("星図カードオーバーレイのHTML要素が見つかりません。");
    return;
  }

  let selectedMeteor = null;
  let isOpen = false;
  let pendingObservationTimestamp = null;

  // 共有URLの観測地点を優先するか
  let hasSharedChartLocation = false;

  // 星座カードから受け取った中心座標
  let pendingConstellationCenter = null;

  // 観測日時を星図へ送信
  function sendObservationDate() {
    if (
      !isOpen ||
      !frameReady ||
      pendingObservationTimestamp === null ||
      !frame.contentWindow
    ) {
      return;
    }

    frame.contentWindow.postMessage(
      {
        type: "set-observation-date",
        timestamp: pendingObservationTimestamp,
      },
      CHART_ORIGIN,
    );

    pendingObservationTimestamp = null;
  }

  // 観測地点を星図へ送信
  function sendObservationLocation() {
    if (
      !isOpen ||
      !frameReady ||
      !frame.contentWindow ||
      hasSharedChartLocation ||
      typeof window.getObservationLocation !== "function"
    ) {
      return;
    }

    const location =
      typeof window.getEffectiveObservationLocation === "function"
        ? window.getEffectiveObservationLocation()
        : window.getObservationLocation();

    if (!location) return;

    frame.contentWindow.postMessage(
      {
        type: "set-observation-location",
        latitude: location.latitude,
        longitude: location.longitude,
      },
      CHART_ORIGIN,
    );
  }

  // 地面表示設定を星図へ送信
  function sendGroundRenderingSetting() {
    if (
      !isOpen ||
      !frameReady ||
      !frame.contentWindow ||
      typeof window.getGroundRenderingEnabled !== "function"
    ) {
      return;
    }

    frame.contentWindow.postMessage(
      {
        type: "set-ground-rendering",
        enabled: window.getGroundRenderingEnabled(),
      },
      CHART_ORIGIN,
    );
  }

  // 高度線の明るさ設定を星図へ送信
  function sendGridLineBrightnessSetting() {
    if (
      !isOpen ||
      !frameReady ||
      !frame.contentWindow ||
      typeof window.getGridLineBrightness !== "function"
    ) {
      return;
    }

    frame.contentWindow.postMessage(
      {
        type: "set-grid-line-brightness",
        brightness: window.getGridLineBrightness(),
      },
      CHART_ORIGIN,
    );
  }

  // 黄道線の表示設定を星図へ送信
  function sendEclipticLineVisibilitySetting() {
    if (
      !isOpen ||
      !frameReady ||
      !frame.contentWindow ||
      typeof window.getEclipticLineVisibility !== "function"
    ) {
      return;
    }

    frame.contentWindow.postMessage(
      {
        type: "set-ecliptic-line-visibility",
        enabled: window.getEclipticLineVisibility(),
      },
      CHART_ORIGIN,
    );
  }

  let frameReady = false;

  // 全画面状態を星図へ通知
  function sendFullscreenState() {
    if (!frameReady || !frame.contentWindow) {
      return;
    }

    frame.contentWindow.postMessage(
      {
        type: "planetarium-fullscreen-changed",
        isFullscreen:
          document.fullscreenElement === panel ||
          panel.classList.contains("mobile-pseudo-fullscreen"),
      },
      CHART_ORIGIN,
    );
  }

  // 全画面状態の変化を監視
  document.addEventListener("fullscreenchange", function () {
    sendFullscreenState();
  });

  // プラネタリウム表示ボタン
  const showPlanetariumBtn = document.getElementById("showPlanetariumBtn");

  if (showPlanetariumBtn && !showPlanetariumBtn.dataset.initialized) {
    showPlanetariumBtn.addEventListener("click", function () {
      if (!isOpen) {
        openPlanetarium();
      }
    });

    showPlanetariumBtn.dataset.initialized = "true";
  }

  // 上部のプラネタリウムボタンの状態を更新
  function updatePlanetariumButtonState() {
    const button = document.getElementById("showPlanetariumBtn");

    if (!button) return;

    button.style.opacity = isOpen ? 0.4 : 1;
    button.style.pointerEvents = isOpen ? "none" : "auto";
    button.setAttribute("aria-disabled", String(isOpen));
  }

  // 月日を「10月2日」の形式に変換
  function formatMeteorDate(mmdd) {
    const [month, day] = mmdd.split("-");

    return `${Number(month)}月${Number(day)}日`;
  }

  // ヘッダーのタイトルを設定
  function updateChartTitle() {
    title.textContent = "プラネタリウム";
  }

  // プラネタリウムの地点名だけを更新
  function updatePlanetariumLocationLabel(location) {
    const label = document.getElementById("independent-chart-location");

    if (!label) return;

    label.textContent = location?.prefecture
      ? `- ${location.prefecture}`
      : "（共有地点）";
  }

  // 共有URLの座標から登録済みの観測地点を特定
  function updatePlanetariumLocationFromSharedParams(params) {
    const latValue = params.get("lat");
    const lonValue = params.get("lon");

    if (latValue === null || lonValue === null) {
      updatePlanetariumLocationLabel(null);
      return;
    }

    const latitude = Number(latValue);
    const longitude = Number(lonValue);

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      updatePlanetariumLocationLabel(null);
      return;
    }

    // 2地点間の距離をキロメートルで計算
    function getDistanceKm(lat1, lon1, lat2, lon2) {
      const toRad = (degree) => (degree * Math.PI) / 180;
      const dLat = toRad(lat2 - lat1);
      const dLon = toRad(lon2 - lon1);

      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;

      return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    let nearestLocation = null;
    let nearestDistance = Infinity;

    for (const location of Object.values(OBSERVATION_LOCATIONS)) {
      if (
        !Number.isFinite(location.latitude) ||
        !Number.isFinite(location.longitude)
      ) {
        continue;
      }

      const distance = getDistanceKm(
        latitude,
        longitude,
        location.latitude,
        location.longitude,
      );

      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestLocation = location;
      }
    }

    // 登録地点から20km以内なら、その地点名を表示
    updatePlanetariumLocationLabel(
      nearestDistance <= 20 ? nearestLocation : null,
    );
  }

  // 通常の観測地点名をプラネタリウムに反映
  function updatePlanetariumLocationFromCurrentSetting() {
    const location =
      typeof window.getEffectiveObservationLocation === "function"
        ? window.getEffectiveObservationLocation()
        : window.getObservationLocation?.();

    updatePlanetariumLocationLabel(location);
  }

  // 選択した流星群の放射点を星図へ送信
  function sendRadiantCoordinates() {
    if (!isOpen || !selectedMeteor || !frame.contentWindow) {
      return;
    }

    console.log(
      "流星群の送信直前:",
      selectedMeteor.name,
      selectedMeteor.start,
      selectedMeteor.end,
    );

    frame.contentWindow.postMessage(
      {
        type: "set-meteor-radiant",
        name: selectedMeteor.name,
        peak: selectedMeteor.peak,
        start: selectedMeteor.start,
        end: selectedMeteor.end,
        ra: selectedMeteor.radiantRa,
        dec: selectedMeteor.radiantDec,
      },
      CHART_ORIGIN,
    );
  }

  // 星座カードの中心座標を星図へ送信
  function sendConstellationCenter() {
    if (
      !isOpen ||
      !frameReady ||
      !pendingConstellationCenter ||
      !frame.contentWindow
    ) {
      return;
    }

    frame.contentWindow.postMessage(
      {
        type: "set-constellation-center",
        name: pendingConstellationCenter.name,
        ra: pendingConstellationCenter.ra,
        dec: pendingConstellationCenter.dec,
      },
      CHART_ORIGIN,
    );

    pendingConstellationCenter = null;
  }

  // 星図カードを開く
  function openIndependentChart(meteor, timestamp) {
    if (
      !meteor ||
      typeof meteor.name !== "string" ||
      !Number.isFinite(meteor.radiantRa) ||
      !Number.isFinite(meteor.radiantDec) ||
      meteor.radiantRa < 0 ||
      meteor.radiantRa >= 360 ||
      meteor.radiantDec < -90 ||
      meteor.radiantDec > 90
    ) {
      console.error("流星群の放射点データが不正です。", meteor);
      return;
    }

    selectedMeteor = meteor;
    pendingObservationTimestamp = Number.isFinite(timestamp) ? timestamp : null;

    updateChartTitle(meteor);

    overlay.style.display = "block";

    window.bringPanelToFront(overlay);

    isOpen = true;

    updatePlanetariumButtonState();

    if (frame.getAttribute("src") !== CHART_URL) {
      frameReady = false;
      frame.src = CHART_URL;
    } else {
      sendObservationLocation();
      sendObservationDate();
      sendRadiantCoordinates();
    }
  }

  function openPlanetarium(sharedSearch = "") {
    console.log("openPlanetarium 呼び出し:", sharedSearch);
    console.trace("呼び出し元");

    const sharedParams = new URLSearchParams(sharedSearch);

    hasSharedChartLocation = sharedParams.has("lat") && sharedParams.has("lon");

    if (hasSharedChartLocation) {
      updatePlanetariumLocationFromSharedParams(sharedParams);
    } else {
      updatePlanetariumLocationFromCurrentSetting();
    }

    selectedMeteor = null;

    updateChartTitle();

    overlay.style.display = "block";

    window.bringPanelToFront(overlay);

    // 共通アニメーションを再実行
    const panel = document.getElementById("independent-chart-panel");

    panel.classList.remove("panel-fade-in");

    // アニメーションを再実行
    void panel.offsetWidth;

    panel.classList.add("panel-fade-in");

    isOpen = true;

    updatePlanetariumButtonState();

    const chartTargetURL = CHART_URL + sharedSearch;

    if (frame.getAttribute("src") !== chartTargetURL) {
      frameReady = false;
      frame.src = chartTargetURL;
    } else {
      sendObservationLocation();
    }
  }

  // 指定した日時でプラネタリウムを開く
  function openPlanetariumAtDate(timestamp) {
    if (!Number.isFinite(timestamp)) return;

    pendingObservationTimestamp = timestamp;

    openPlanetarium();

    // すでに星図が読み込み済みなら、そのまま日時を送信
    sendObservationDate();
  }

  // 星座カードから中心座標を指定してプラネタリウムを開く
  function openPlanetariumAtConstellation(ra, dec, timestamp, name) {
    if (
      !Number.isFinite(ra) ||
      !Number.isFinite(dec) ||
      ra < 0 ||
      ra >= 360 ||
      dec < -90 ||
      dec > 90 ||
      !Number.isFinite(timestamp)
    ) {
      console.error("星座の中心座標が不正です。");
      return;
    }

    // 観測日時を設定
    pendingObservationTimestamp = timestamp;

    // 通常のプラネタリウムを開く
    openPlanetarium();

    // 中心座標を保留
    pendingConstellationCenter = {
      name: name,
      ra: ra,
      dec: dec,
    };

    // 読み込み済みなら直ちに送信
    sendObservationDate();
    sendConstellationCenter();
  }

  // 星図内のボタンからの依頼を受信
  window.addEventListener("message", function (event) {
    if (event.origin !== CHART_ORIGIN) return;
    if (event.source !== frame.contentWindow) return;
    if (!isOpen || !frameReady) return;

    // 全画面表示を開始
    if (event.data?.type === "request-planetarium-fullscreen") {
      // スマートフォンでは疑似全画面表示
      if (usePseudoFullscreen) {
        panel.classList.add("mobile-pseudo-fullscreen");

        if (typeof window.updateOrientationWarning === "function") {
          window.updateOrientationWarning();
        }

        sendFullscreenState();
        return;
      }

      // PCでは従来どおりブラウザの全画面表示
      if (typeof panel.requestFullscreen !== "function") {
        console.warn("このブラウザは全画面表示に対応していません。");
        return;
      }

      if (document.fullscreenElement !== panel) {
        panel.requestFullscreen().catch((error) => {
          console.warn("全画面表示を開始できませんでした。", error);
        });
      }

      return;
    }

    // 全画面表示を解除
    if (event.data?.type === "exit-planetarium-fullscreen") {
      // スマートフォンでは疑似全画面表示を解除
      if (usePseudoFullscreen) {
        panel.classList.remove("mobile-pseudo-fullscreen");

        if (typeof window.updateOrientationWarning === "function") {
          window.updateOrientationWarning();
        }

        sendFullscreenState();
        return;
      }

      // PCでは従来どおりブラウザの全画面表示を解除
      if (document.fullscreenElement === panel) {
        document.exitFullscreen().catch((error) => {
          console.warn("全画面表示を解除できませんでした。", error);
        });
      }

      return;
    }

    if (event.data?.type === "request-chart-share") {
      // 星図側の既存共有処理を実行
      frame.contentWindow.postMessage(
        { type: "request-chart-share" },
        CHART_ORIGIN,
      );
    }
  });

  // 星図の読み込み完了後に必要な情報を送信
  frame.addEventListener("load", function () {
    if (!isOpen || frame.src === "about:blank") {
      return;
    }

    frameReady = true;

    sendGroundRenderingSetting();
    sendGridLineBrightnessSetting();
    sendEclipticLineVisibilitySetting();

    // 共有URLに観測地点が含まれている場合は、
    // 星図側で復元した観測地点を優先する
    if (!hasSharedChartLocation) {
      sendObservationLocation();
    }

    sendObservationDate();
    sendRadiantCoordinates();
    sendConstellationCenter();

    sendFullscreenState();
  });

  // 観測地点の変更を受信
  window.addEventListener("observation-location-changed", function () {
    sendObservationLocation();
  });

  // 地面表示設定の変更を受信
  window.addEventListener("ground-rendering-changed", function () {
    sendGroundRenderingSetting();
  });

  // 黄道線表示設定の変更を受信
  window.addEventListener(
    "ecliptic-line-visibility-changed",
    function () {
      sendEclipticLineVisibilitySetting();
    },
  );

  // 高度線の明るさ設定の変更を受信
  window.addEventListener("grid-line-brightness-changed", function () {
    sendGridLineBrightnessSetting();
  });

  // 星座評価リセットの通知を受信
  window.addEventListener("constellation-ratings-reset", function () {
    if (!isOpen || !frameReady || !frame.contentWindow) {
      return;
    }

    frame.contentWindow.postMessage(
      { type: "reset-constellation-ratings" },
      CHART_ORIGIN,
    );
  });

  // オーバーレイを閉じる
  function closeIndependentChart() {

    // PCのネイティブ全画面表示を解除
    if (document.fullscreenElement === panel) {
      document.exitFullscreen();
    }

    // スマートフォンの疑似全画面表示を解除
    panel.classList.remove("mobile-pseudo-fullscreen");

    if (typeof window.updateOrientationWarning === "function") {
      window.updateOrientationWarning();
    }

    isOpen = false;
    frameReady = false;
    pendingObservationTimestamp = null;
    hasSharedChartLocation = false;
    pendingConstellationCenter = null;
    updatePlanetariumButtonState();
    selectedMeteor = null;
    overlay.style.display = "none";
    frame.src = "about:blank";

    // 星空ガイド共有状態の解除・復元を確認
    if (typeof window.restoreStarGuideSharedState === "function") {
      window.restoreStarGuideSharedState();
    }

    updatePlanetariumLocationFromCurrentSetting();
  }

  closeButton.addEventListener("click", closeIndependentChart);

  // Escapeキーで全画面解除、またはパネルを閉じる
  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape" || !isOpen) {
      return;
    }

    // 全画面表示中はブラウザ側の解除処理を優先
    if (document.fullscreenElement === panel) {
      return;
    }

    closeIndependentChart();
  });

  // meteor-events.js から呼び出す関数
  window.openIndependentChart = openIndependentChart;

  // 星空ガイドから呼び出す関数
  window.openPlanetarium = openPlanetarium;
  window.openPlanetariumAtDate = openPlanetariumAtDate;

  window.openPlanetariumAtConstellation = openPlanetariumAtConstellation;

  // 共有URLからアクセスした場合はプラネタリウムを自動表示
  const sharedParams = new URLSearchParams(window.location.search);

  const hasSharedChartState = [
    "chartDate",
    "az",
    "alt",
    "fov",
    "text",
    "labels",
  ].some((param) => sharedParams.has(param));

  if (hasSharedChartState) {
    openPlanetarium(window.location.search);
  }

  console.log("星図カードオーバーレイを初期化しました。");
})();