/* ============================
   star-chart/js/star-chart.js
   プラネタリウムの星図を描画・制御する。

   恒星や星座線、惑星などの描画に加え、
   観測日時・表示設定・宇宙遊泳モード・
   共有URLなど、星図の各種機能を管理する。
   ============================ */

"use strict";

(() => {
  const canvas = document.getElementById("star-chart-canvas");
  const container = document.getElementById("chart-container");
  const status = document.getElementById("chart-status");
  const ctx = canvas.getContext("2d");

  // ==========================================
  // プラネタリウム文字サイズ（大中小）設定
  // ==========================================

  const CHART_TEXT_SIZE_KEY = "chartTextSize";

  // 前回の設定を復元（未設定なら中）
  let chartTextSize = localStorage.getItem(CHART_TEXT_SIZE_KEY) || "medium";

  const CHART_TEXT_SIZES = {
    small: 0.8,
    medium: 1.0,
    large: 1.3,
  };

  // 文字表示・非表示設定
  const CHART_LABELS_VISIBLE_KEY = "chartLabelsVisible";

  // ==========================================
  // 星座のお気に入り評価（☆☆☆）
  // ==========================================

  // 星座ごとの評価を保存するキー
  const CONSTELLATION_RATINGS_KEY = "constellationRatings";

  // 星座ごとの評価データを読み込む
  let constellationRatings = {};

  // 星座評価のタップ判定領域
  let constellationRatingHitAreas = [];

  // 星座名のタップ判定領域
  let constellationNameHitAreas = [];

  // アステリズム名のタップ判定領域
  let asterismNameHitAreas = [];

  try {
    constellationRatings = JSON.parse(
      localStorage.getItem(CONSTELLATION_RATINGS_KEY) || "{}",
    );
  } catch (error) {
    constellationRatings = {};
  }

  // 星座の評価を取得する
  function getConstellationRating(constellationId) {
    return constellationRatings[constellationId] || 0;
  }

  // 星座の評価を保存する
  function saveConstellationRatings() {
    localStorage.setItem(
      CONSTELLATION_RATINGS_KEY,
      JSON.stringify(constellationRatings),
    );
  }

  // 星座の評価を1つ進める
  function incrementConstellationRating(constellationId) {
    const currentRating = getConstellationRating(constellationId);

    constellationRatings[constellationId] = (currentRating + 1) % 4;

    saveConstellationRatings();
  }

  // ==========================================
  // 星座評価（☆☆☆）の表示切り替え
  // ==========================================

  // 初期状態は、保存された星座評価の表示状態を復元する
  const constellationRatingsStorageKey = "constellationRatingsVisible";

  let constellationRatingsVisible =
    localStorage.getItem(constellationRatingsStorageKey) === "true";

  // 表示切り替えボタン
  const constellationRatingToggle = document.getElementById(
    "toggle-constellation-ratings",
  );

  if (constellationRatingToggle) {
    constellationRatingToggle.addEventListener("click", () => {
      constellationRatingsVisible = !constellationRatingsVisible;

      // 表示・非表示の状態を保存する
      localStorage.setItem(
        constellationRatingsStorageKey,
        String(constellationRatingsVisible),
      );

      const icon = constellationRatingsVisible ? "★" : "☆";
      const label = constellationRatingsVisible
        ? "星座評価を非表示"
        : "星座評価を表示";

      constellationRatingToggle.textContent = icon;
      constellationRatingToggle.setAttribute("aria-label", label);
      constellationRatingToggle.title = label;

      drawChart();
    });
  }

  // ==========================================
  // 星座線の表示・非表示切り替え
  // ==========================================

  const constellationLinesToggle = document.getElementById(
    "toggle-constellation-lines",
  );

  if (constellationLinesToggle) {
    constellationLinesToggle.addEventListener("click", () => {
      // 表示状態を切り替える
      constellationLinesVisible = !constellationLinesVisible;

      // 表示・非表示の状態を保存する
      localStorage.setItem(
        CHART_CONSTELLATION_LINES_VISIBLE_KEY,
        String(constellationLinesVisible),
      );

      // 発見した星座と進行中のアニメーションをリセット
      discoveredConstellationIds.clear();
      discoveredAsterismIds.clear();

      // 全体表示に戻したとき、個別表示の記憶を消去
      if (constellationLinesVisible) {
        localStorage.removeItem(
          DISCOVERED_CONSTELLATION_STORAGE_KEY,
        );
      }

      if (constellationLineAnimationFrame !== null) {
        cancelAnimationFrame(constellationLineAnimationFrame);
        constellationLineAnimationFrame = null;
      }

      if (asterismLineAnimationFrame !== null) {
        cancelAnimationFrame(asterismLineAnimationFrame);
        asterismLineAnimationFrame = null;
      }

      selectedConstellationId = null;
      constellationAnimationProgress = 0;
      constellationLineAnimationPhase = "idle";

      selectedAsterismId = null;
      asterismAnimationProgress = 0;

      // ボタン内の星座線アイコンを更新
      const iconLine = constellationLinesToggle.querySelector(
        "#constellation-lines-icon-path",
      );

      if (iconLine) {
        iconLine.style.display = constellationLinesVisible ? "block" : "none";
      }

      // ボタンの表示を更新
      updateConstellationLinesButton();

      // 星図を再描画
      drawChart();
    });
  }

  // ▼ 天体ラベル表示（前回の設定を復元）
  let objectLabelsVisible =
    localStorage.getItem(CHART_LABELS_VISIBLE_KEY) !== "false";

  // 文字サイズ切り替えボタン
  const textSizeButton = document.getElementById("toggle-text-size");

  const labelToggleButton = document.getElementById("toggle-object-labels");

  const TEXT_SIZE_ORDER = ["large", "medium", "small"];

  // ボタンの表示を更新
  function updateTextSizeButton() {
    const labels = {
      large: "大",
      medium: "中",
      small: "小",
    };

    if (!textSizeButton) return;

    textSizeButton.textContent = labels[chartTextSize] || "中";

    textSizeButton.dataset.textSize = chartTextSize;

    textSizeButton.classList.add("active");
  }

  // ボタンのクリック処理
  if (textSizeButton) {
    textSizeButton.addEventListener("click", () => {
      // 現在のサイズの次を選択
      const currentIndex = TEXT_SIZE_ORDER.indexOf(chartTextSize);

      const nextIndex = (currentIndex + 1) % TEXT_SIZE_ORDER.length;

      chartTextSize = TEXT_SIZE_ORDER[nextIndex];

      // 選択したサイズを保存
      localStorage.setItem(CHART_TEXT_SIZE_KEY, chartTextSize);

      // ボタン表示を更新
      updateTextSizeButton();

      // 星図を再描画
      drawChart();
    });
  }

  // 初期表示
  updateTextSizeButton();

  if (labelToggleButton) {
    // 保存された設定をボタンに反映
    labelToggleButton.classList.toggle("active", !objectLabelsVisible);

    labelToggleButton.addEventListener("click", () => {
      objectLabelsVisible = !objectLabelsVisible;

      // 表示状態を保存
      localStorage.setItem(CHART_LABELS_VISIBLE_KEY, objectLabelsVisible);

      labelToggleButton.classList.toggle("active", !objectLabelsVisible);

      drawChart();
    });
  }

  // プラネタリウム専用の流星レイヤー
  const meteorLayer = document.getElementById("star-chart-meteor-layer");

  // 流星専用Canvasの描画コンテキスト
  const meteorCtx = meteorLayer ? meteorLayer.getContext("2d") : null;

  // 流星Canvasの内部解像度を表示サイズに合わせる
  function resizeChartMeteorCanvas() {
    if (!meteorLayer || !meteorCtx) return;

    const rect = meteorLayer.getBoundingClientRect();

    // ▼ 上限1.25倍
    const dpr = getChartDpr();

    meteorLayer.width = Math.round(rect.width * dpr);
    meteorLayer.height = Math.round(rect.height * dpr);

    meteorCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // 画面サイズの変更に対応
  window.addEventListener("resize", resizeChartMeteorCanvas);

  resizeChartMeteorCanvas();

  // 現在の放射点の画面座標
  let meteorRadiantScreen = null;

  // 流星アニメーションの管理
  let activeChartMeteors = [];
  let meteorAnimationFrame = null;

  // 流星発生タイマー
  let meteorSpawnInterval = null;

  // 流星アニメーションを開始する
  function startChartMeteorAnimation() {
    if (!meteorLayer || !meteorCtx) return;

    // アニメーションの二重起動を防止
    if (meteorAnimationFrame !== null) return;

    // 流星アニメーション開始
    meteorAnimationFrame = requestAnimationFrame(animateChartMeteors);

    // 流星発生タイマーの二重起動を防止
    if (meteorSpawnInterval !== null) return;

    // 一定間隔で流星を発生させる
    meteorSpawnInterval = window.setInterval(
      () => {
        if (!meteorRadiantScreen) return;

        // 1回の発生で1〜3個の流星をランダムに発生させる
        const count = Math.random() < 0.25 ? 3 : Math.random() < 0.5 ? 2 : 1;

        for (let i = 0; i < count; i++) {
          // 複数の場合も、少しずつ時間差をつける
          window.setTimeout(
            () => {
              if (meteorRadiantScreen) {
                spawnChartMeteor();
              }
            },
            i * (100 + Math.random() * 250),
          );
        }
      },
      1200 + Math.random() * 800,
    );
  }

  // 放射点の画面座標を更新する
  function updateMeteorRadiantPosition(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      meteorRadiantScreen = null;
      return;
    }

    const newPosition = { x, y };

    // 初回は位置を記録する
    if (!meteorRadiantScreen) {
      meteorRadiantScreen = newPosition;
      return;
    }

    // 放射点の移動量
    const deltaX = newPosition.x - meteorRadiantScreen.x;
    const deltaY = newPosition.y - meteorRadiantScreen.y;

    // 飛行中の流星も放射点の移動に追従させる
    activeChartMeteors.forEach((meteor) => {
      meteor.startX += deltaX;
      meteor.startY += deltaY;
    });

    // 新しい放射点の位置を保存
    meteorRadiantScreen = newPosition;
  }

  // 流星を生成する
  function spawnChartMeteor() {
    if (!meteorLayer || !meteorCtx || !meteorRadiantScreen) {
      return;
    }

    const width = meteorLayer.clientWidth;
    const height = meteorLayer.clientHeight;

    if (width <= 0 || height <= 0) {
      return;
    }

    // 星図画面全体からランダムに出現
    const startX = Math.random() * width;
    const startY = Math.random() * height;

    // 放射点から出現位置へ向かう方向
    const dx = startX - meteorRadiantScreen.x;
    const dy = startY - meteorRadiantScreen.y;

    const distanceFromRadiant = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);

    // 移動距離と飛行時間
    const distance = Math.min(500, 60 + distanceFromRadiant * 0.7);

    const duration = Math.max(600, 1200 - distanceFromRadiant * 0.4);

    // 5色からランダムに選ぶ
    const colors = [
      { core: "#ffffff", tail: "255,255,255" },
      { core: "#fff4b0", tail: "255,244,176" },
      { core: "#ffe070", tail: "255,224,112" },
      { core: "#c8ff90", tail: "200,255,144" },
      { core: "#b5dfff", tail: "181,223,255" },
    ];

    const color = colors[Math.floor(Math.random() * colors.length)];

    // Canvas方式ではDOM要素を作らず、描画用の情報だけ保存する
    activeChartMeteors.push({
      startX,
      startY,
      angle,
      distance,
      duration,
      distanceFromRadiant,
      color,
      startTime: performance.now(),
      fadeStartTime: null,
    });
  }

  // Canvasで流星を描画する
  function animateChartMeteors(now) {
    if (!meteorLayer || !meteorCtx) {
      meteorAnimationFrame = null;
      return;
    }

    const width = meteorLayer.clientWidth;
    const height = meteorLayer.clientHeight;

    // 毎フレーム、流星Canvasだけを消去する
    meteorCtx.clearRect(0, 0, width, height);

    const remainingMeteors = [];

    for (const meteor of activeChartMeteors) {
      const elapsed = now - meteor.startTime;
      const progress = Math.min(elapsed / meteor.duration, 1);

      const currentDistance = meteor.distance * progress;

      const currentX = meteor.startX + Math.cos(meteor.angle) * currentDistance;

      const currentY = meteor.startY + Math.sin(meteor.angle) * currentDistance;

      // 飛行終了後は尾の残光だけを描く
      if (progress >= 1) {
        if (meteor.fadeStartTime === null) {
          meteor.fadeStartTime = now;
        }

        const fadeProgress = (now - meteor.fadeStartTime) / 2000;

        if (fadeProgress >= 1) continue;

        drawMeteorTail(
          meteor,
          meteor.distance,
          0.7 * (1 - fadeProgress),
          width,
          height,
        );

        remainingMeteors.push(meteor);
        continue;
      }

      const coreOpacity = progress > 0.9 ? 1 - (progress - 0.9) / 0.1 : 1;

      // 尾を描画してから核を重ねる
      drawMeteorTail(meteor, currentDistance, 0.7, width, height);

      drawMeteorCore(
        currentX,
        currentY,
        progress,
        meteor.color.core,
        coreOpacity,
      );

      remainingMeteors.push(meteor);
    }

    activeChartMeteors = remainingMeteors;

    meteorAnimationFrame = requestAnimationFrame(animateChartMeteors);
  }

  // 流星の尾を描画する
  function drawMeteorTail(meteor, tailLength, opacity, width, height) {
    if (tailLength <= 0 || opacity <= 0) return;

    // 放射点からの距離に応じて尾の太さを調整
    const tailHeight = Math.max(1.5, 5 - meteor.distanceFromRadiant / 180);

    const halfHeight = tailHeight / 2;
    const length = tailLength;

    const ctx = meteorCtx;

    ctx.save();

    ctx.globalAlpha = opacity;
    ctx.translate(meteor.startX, meteor.startY);
    ctx.rotate(meteor.angle);

    // 尾の根元は透明、核側ほど明るくする
    const gradient = ctx.createLinearGradient(0, 0, length, 0);

    const rgb = meteor.color.tail;

    gradient.addColorStop(0.0, `rgba(${rgb}, 0)`);
    gradient.addColorStop(0.15, `rgba(${rgb}, 0.02)`);
    gradient.addColorStop(0.35, `rgba(${rgb}, 0.08)`);
    gradient.addColorStop(0.55, `rgba(${rgb}, 0.18)`);
    gradient.addColorStop(0.75, `rgba(${rgb}, 0.28)`);
    gradient.addColorStop(0.9, `rgba(${rgb}, 0.42)`);
    gradient.addColorStop(1.0, `rgba(${rgb}, 0.55)`);

    ctx.fillStyle = gradient;

    // 滑らかな笹の葉型の尾
    ctx.beginPath();
    ctx.moveTo(0, 0);

    ctx.bezierCurveTo(
      length * 0.15,
      -halfHeight * 0.35,
      length * 0.3,
      -halfHeight * 1.0,
      length * 0.48,
      -halfHeight * 0.9,
    );

    ctx.bezierCurveTo(
      length * 0.7,
      -halfHeight * 0.75,
      length * 0.9,
      -halfHeight * 0.25,
      length,
      0,
    );

    ctx.bezierCurveTo(
      length * 0.9,
      halfHeight * 0.25,
      length * 0.7,
      halfHeight * 0.75,
      length * 0.48,
      halfHeight * 0.9,
    );

    ctx.bezierCurveTo(
      length * 0.3,
      halfHeight * 1.0,
      length * 0.15,
      halfHeight * 0.35,
      0,
      0,
    );

    ctx.closePath();

    // 流星の尾のボケ
    ctx.filter = "blur(1px)";
    ctx.fill();

    ctx.restore();
  }

  // 流星の核を描画する
  function drawMeteorCore(x, y, progress, coreColor, opacity) {
    const ctx = meteorCtx;

    // 核の大きさ調整
    const radius = ((2 + Math.sin(progress * Math.PI) * 2) / 3) * 0.2;
    const glowRadius = (6 + progress * 10) / 3;

    ctx.save();

    ctx.globalAlpha = opacity;

    // 外側の光から中心の明るい核へ
    const glow = ctx.createRadialGradient(x, y, 0, x, y, glowRadius);

    glow.addColorStop(0.0, "rgba(255,255,255,0.95)");
    glow.addColorStop(0.25, coreColor);
    glow.addColorStop(0.65, `${coreColor}59`);
    glow.addColorStop(1.0, `${coreColor}00`);

    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, glowRadius, 0, Math.PI * 2);
    ctx.fill();

    // 核の中心に白い輝きを加える
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  const DATA_PATH = "data/stars-hyg-v42.json";

  // 星座線データ
  const LINE_DATA_PATH = "data/constellation-lines.json";

  // 特別な星の並び（アステリズム）データ
  const ASTERISM_DATA_PATH = "data/asterism-lines.json";

  // 天の川の輪郭データ
  const MILKY_WAY_BOUNDARY_PATH = "data/milky-way-boundary.json";

  // 初期の視野角（度）(拡大率の初期設定）
  let fieldOfViewDeg = 100;

  // 拡大・縮小できる視野角の範囲（最大拡大率（最大視野角）、最小縮小率（最小視野角））
  const MIN_FIELD_OF_VIEW_DEG = 5;
  const MAX_FIELD_OF_VIEW_DEG = 115;

  // 観測地点：初期設定（大阪付近）
  let latitudeDeg = 34.81;
  let longitudeDeg = 135.53;

  // 初期表示方向：北、高度45°
  let centerAzDeg = 0;
  let centerAltDeg = 35;

  const RAD = Math.PI / 180;

  // ==========================================
  // 観測日時の管理
  // ==========================================

  // 初期観測日時：現在日時
  let observationDate = new Date();

  // 外部から観測日時を設定する
  window.setPlanetariumDate = function (date) {
    observationDate = new Date(date.getTime());

    updateDatetimeDisplay();

    drawChart();
  };

  // 観測日時を取得する
  function getObservationDate() {
    return new Date(observationDate.getTime());
  }

  // 流星群の活動期間内か確認
  function isMeteorActive(meteor, date) {
    if (!meteor || !meteor.start || !meteor.end) {
      return false;
    }

    const monthDay =
      String(date.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(date.getDate()).padStart(2, "0");

    // 年をまたがない活動期間
    if (meteor.start <= meteor.end) {
      return monthDay >= meteor.start && monthDay <= meteor.end;
    }

    // 年をまたぐ活動期間（しぶんぎ座など）
    return monthDay >= meteor.start || monthDay <= meteor.end;
  }

  let stars = [];
  let dataLoaded = false;
  let canvasWidth = 0;
  let canvasHeight = 0;
  let constellations = [];

  // 天の川の輪郭データ
  let milkyWaySegments = [];
  let milkyWayBoundaryLoaded = false;

  // 深空天体データ
  let deepSkyObjects = [];
  let deepSkyObjectsLoaded = false;

  // ==========================================
  // 深空天体アイコン
  // ==========================================

  const deepSkyIcons = {
    "open-cluster": new Image(),
    "globular-cluster": new Image(),
    nebula: new Image(),
    galaxy: new Image(),
  };

  deepSkyIcons["open-cluster"].src = "../image/common/ico-star-cluster.png";

  deepSkyIcons["globular-cluster"].src = "../image/common/ico-star-cluster.png";

  deepSkyIcons["nebula"].src = "../image/common/ico-nebula.png";

  deepSkyIcons["galaxy"].src = "../image/common/ico-galaxy.png";

  for (const icon of Object.values(deepSkyIcons)) {
    icon.onload = () => drawChart();
  }

  // アステリズムデータ
  let asterisms = [];

  // 星座線アニメーション管理
  let selectedConstellationId = null;
  let constellationAnimationProgress = 0;

  // 星座線の表示・非表示（前回の設定を復元）
  const CHART_CONSTELLATION_LINES_VISIBLE_KEY =
    "chartConstellationLinesVisible";

  let constellationLinesVisible =
    localStorage.getItem(CHART_CONSTELLATION_LINES_VISIBLE_KEY) !== "false";

  // 星空だけ表示モード（星空のみ、星空オンリー）
  let starOnlyMode = false;

  // 星空のみモード専用BGM
  const starOnlyBgm = new Audio("../sound/outer-space.mp3");

  starOnlyBgm.loop = true;
  starOnlyBgm.volume = 0.25;
  starOnlyBgm.preload = "auto";

  // BGMフェード処理の管理
  let starOnlyBgmFadeFrame = null;

  // BGMのフェードアウト
  function fadeOutStarOnlyBgm() {
    // 進行中のフェードを停止
    if (starOnlyBgmFadeFrame !== null) {
      cancelAnimationFrame(starOnlyBgmFadeFrame);
      starOnlyBgmFadeFrame = null;
    }

    const startVolume = starOnlyBgm.volume;
    const duration = 2000;
    const startTime = performance.now();

    function fade() {
      const progress = Math.min(
        (performance.now() - startTime) / duration,
        1
      );

      starOnlyBgm.volume = startVolume * (1 - progress);

      if (progress < 1) {
        starOnlyBgmFadeFrame = requestAnimationFrame(fade);
      } else {
        starOnlyBgmFadeFrame = null;
        starOnlyBgm.pause();
        starOnlyBgm.currentTime = 0;
        starOnlyBgm.volume = 0.25;
      }
    }

    fade();
  }

  // 星空だけ表示ボタン
  const starOnlyModeButton = document.getElementById(
    "toggle-star-only-mode",
  );

  if (starOnlyModeButton) {
    starOnlyModeButton.addEventListener("click", () => {
      // 星空だけ表示モードを切り替え
      starOnlyMode = !starOnlyMode;

      // 自動宇宙遊泳を開始・停止

      if (starOnlyMode) {
        startSpaceSwim();
      } else {
        stopSpaceSwim();

        // 宇宙遊泳で発見した星座・アステリズムを初期化
        spaceSwimDiscoveredConstellationIds.clear();
        spaceSwimDiscoveredAsterismIds.clear();

        // 宇宙遊泳で表示した星座名・アステリズム名を初期化
        spaceSwimConstellationLabelStates.clear();
        spaceSwimAsterismLabelStates.clear();

        // 進行中の星座線アニメーションを停止
        if (constellationLineAnimationFrame !== null) {
          cancelAnimationFrame(constellationLineAnimationFrame);
          constellationLineAnimationFrame = null;
        }

        // 進行中のアステリズム線アニメーションを停止
        if (asterismLineAnimationFrame !== null) {
          cancelAnimationFrame(asterismLineAnimationFrame);
          asterismLineAnimationFrame = null;
        }

        // アニメーションの選択状態を初期化
        selectedConstellationId = null;
        constellationAnimationProgress = 0;
        constellationLineAnimationPhase = "idle";

        selectedAsterismId = null;
        asterismAnimationProgress = 0;
      }

      // 星空のみモードのBGMを制御
      if (starOnlyMode) {
        // 進行中のフェードを停止
        if (starOnlyBgmFadeFrame !== null) {
          cancelAnimationFrame(starOnlyBgmFadeFrame);
          starOnlyBgmFadeFrame = null;
        }

        starOnlyBgm.volume = 0.25;
        starOnlyBgm.currentTime = 0;

        starOnlyBgm.play().catch((error) => {
          console.warn("BGMを再生できませんでした:", error);
        });
      } else {
        fadeOutStarOnlyBgm();
      }

      // ボタンの選択状態を更新
      starOnlyModeButton.setAttribute(
        "aria-pressed",
        String(starOnlyMode),
      );

      // 星空だけ表示中の状態を親要素に反映
      document
        .getElementById("chart-container")
        .classList.toggle("star-only-mode-active", starOnlyMode);

      // 星空だけ表示中は、ほかの操作ボタンを無効にする
      const otherButtons = document.querySelectorAll(
        "#chart-share-visible-button, " +
        "#toggle-constellation-lines, " +
        "#toggle-constellation-ratings, " +
        "#toggle-object-labels, " +
        "#chart-text-size-panel button"
      );

      otherButtons.forEach((button) => {
        button.disabled = starOnlyMode;
      });

      // 星図を再描画
      drawChart();
    });
  }

  // 全画面表示切り替えボタン
  const fullscreenButton = document.getElementById(
    "toggle-planetarium-fullscreen",
  );

  if (fullscreenButton) {
    fullscreenButton.addEventListener("click", () => {
      // 全画面表示中なら解除を要求
      if (fullscreenButton.getAttribute("aria-label") === "全画面解除") {
        window.parent.postMessage(
          {
            type: "exit-planetarium-fullscreen",
          },
          window.location.origin,
        );

        return;
      }

      // 全画面表示を要求
      window.parent.postMessage(
        {
          type: "request-planetarium-fullscreen",
        },
        window.location.origin,
      );
    });
  }

  // 星座線ボタンのアイコンを更新
  function updateConstellationLinesButton() {
    const button = document.getElementById("toggle-constellation-lines");

    if (!button) return;

    const iconLine = button.querySelector("#constellation-lines-icon-path");

    if (iconLine) {
      iconLine.style.display = constellationLinesVisible ? "" : "none";
    }

    const label = constellationLinesVisible ? "星座線を非表示" : "星座線を表示";

    button.setAttribute("aria-label", label);
    button.title = label;
  }

  // 非表示中にタップして表示した星座を記録
  const DISCOVERED_CONSTELLATION_STORAGE_KEY =
    "starChartDiscoveredConstellationIds";

  // 保存済みの個別表示星座を復元
  function loadDiscoveredConstellationIds() {
    try {
      const saved = localStorage.getItem(
        DISCOVERED_CONSTELLATION_STORAGE_KEY,
      );

      if (!saved) return [];

      const ids = JSON.parse(saved);

      return Array.isArray(ids) ? ids : [];
    } catch (error) {
      return [];
    }
  }

  // 個別表示の星座IDを管理
  const discoveredConstellationIds = new Set(
    loadDiscoveredConstellationIds(),
  );

  // ==========================================
  // 宇宙遊泳モード：星座発見管理
  // ==========================================

  // 宇宙遊泳中に発見した星座を管理
  const spaceSwimDiscoveredConstellationIds = new Set();

  // ==========================================
  // 宇宙遊泳モード：アステリズム発見管理
  // ==========================================

  // 宇宙遊泳中に発見したアステリズム
  const spaceSwimDiscoveredAsterismIds = new Set();

  // アステリズム名のフェードアニメーション状態
  const spaceSwimAsterismLabelStates = new Map();

  // アステリズムの発見判定を行う視野角
  const SPACE_SWIM_ASTERISM_DISCOVERY_MAX_FOV = 80;

  // アステリズムの発見判定時刻
  let spaceSwimLastAsterismDiscoveryCheckTime = 0;

  // アステリズムの構成星のうち、画面内に必要な割合
  const SPACE_SWIM_ASTERISM_DISCOVERY_VISIBLE_RATIO = 0.70;

  // アステリズムの中心が画面中央から何割以内なら対象にするか
  const SPACE_SWIM_ASTERISM_DISCOVERY_CENTER_RATIO = 0.60;

  // アステリズムの発見判定の間隔（ミリ秒）
  const SPACE_SWIM_ASTERISM_DISCOVERY_INTERVAL = 500;

  // 宇宙遊泳中の星座名の透明度を管理
  const spaceSwimConstellationLabelStates = new Map();

  // 星座発見の判定間隔
  let spaceSwimLastDiscoveryCheckTime = 0;

  // ==========================================
  // 星座発見条件（宇宙遊泳モードで星座線が現れる視野角）
  // ==========================================

  // この視野角以下で発見判定を行う
  const SPACE_SWIM_DISCOVERY_MAX_FOV = 50;

  // 星座の中心が画面中央から何割以内なら対象にするか
  const SPACE_SWIM_DISCOVERY_CENTER_RATIO = 0.60;

  // 星座を構成する恒星のうち、画面内に必要な割合
  const SPACE_SWIM_DISCOVERY_VISIBLE_RATIO = 0.70;

  // 発見判定の間隔（ミリ秒）
  const SPACE_SWIM_DISCOVERY_INTERVAL = 500;

  // 星座名のフェードイン時間（ミリ秒）
  const SPACE_SWIM_LABEL_FADE_DURATION = 2000;


  // 星座ごとのフェード専用アニメーションフレーム
  let constellationFadeAnimationFrame = null;

  // 星座ごとのフェード状態を管理
  const constellationFadeStates = new Map();

  // フェード時間
  const CONSTELLATION_FADE_DURATION = 1200;

  // 星座ごとのフェード状態を更新
  function updateConstellationFadeStates(visibleConstellationIds) {
    const now = performance.now();

    for (const id of visibleConstellationIds) {
      let state = constellationFadeStates.get(id);

      // 初めて表示される星座
      if (!state) {
        constellationFadeStates.set(id, {
          opacity: 0,
          phase: "fadeIn",
          startTime: now,
          startOpacity: 0,
        });
        continue;
      }

      // フェードアウト中に再び表示対象になった場合
      if (state.phase === "fadeOut") {
        state.phase = "fadeIn";
        state.startTime = now;
        state.startOpacity = state.opacity;
      }
    }

    // 表示対象から外れた星座
    for (const [id, state] of constellationFadeStates) {
      if (!visibleConstellationIds.has(id) && state.phase !== "fadeOut") {
        state.phase = "fadeOut";
        state.startTime = now;
        state.startOpacity = state.opacity;
      }
    }

    // フェード中の星座があればアニメーションを開始
    for (const state of constellationFadeStates.values()) {
      if (state.phase === "fadeIn" || state.phase === "fadeOut") {
        requestConstellationFadeFrame();
        break;
      }
    }
  }

  // 星座ごとのフェード進行を更新
  function animateConstellationFadeStates() {
    const now = performance.now();
    let isAnimating = false;

    for (const [id, state] of constellationFadeStates) {
      const elapsed = now - state.startTime;

      const progress = Math.min(elapsed / CONSTELLATION_FADE_DURATION, 1);

      // ゆっくり始まり、自然に加速し、穏やかに停止
      const eased = progress * progress * (3 - 2 * progress);

      if (state.phase === "fadeIn") {
        state.opacity = state.startOpacity + (1 - state.startOpacity) * eased;

        if (progress >= 1) {
          state.opacity = 1;
          state.phase = "visible";
        } else {
          isAnimating = true;
        }
      } else if (state.phase === "fadeOut") {
        state.opacity = state.startOpacity * (1 - eased);

        if (progress >= 1) {
          state.opacity = 0;
          constellationFadeStates.delete(id);
        } else {
          isAnimating = true;
        }
      }
    }

    return isAnimating;
  }

  // 星座フェードの自動更新
  function requestConstellationFadeFrame() {
    if (constellationFadeAnimationFrame !== null) return;

    constellationFadeAnimationFrame = requestAnimationFrame(() => {
      constellationFadeAnimationFrame = null;

      const isAnimating = animateConstellationFadeStates();

      drawChart();

      if (isAnimating) {
        requestConstellationFadeFrame();
      }
    });
  }

  // 選択した星座線の描画アニメーション管理
  let constellationLineAnimationPhase = "idle";
  let constellationLineAnimationFrame = null;

  // アステリズム専用の描画アニメーション管理
  let selectedAsterismId = null;
  let asterismAnimationProgress = 0;
  let asterismLineAnimationFrame = null;
  const discoveredAsterismIds = new Set();

  // 星座選択用のポインター情報
  let pointerStartX = 0;
  let pointerStartY = 0;

  // 複数ポインター操作の判定
  let isMultiPointerGesture = false;

  // ワープ演出の準備状態
  let constellationsLoaded = false;
  let warpStarted = false;

  // 放射点の赤経・赤緯（未受信時は非表示）
  let meteorRadiant = null;

  // 星図の準備が整ったらワープ演出を開始
  function tryStartStarWarp() {
    // 3つの条件が揃っていなければ開始しない
    if (warpStarted || !dataLoaded || !constellationsLoaded) {
      return;
    }

    // ワープ演出の関数が存在するか確認
    if (typeof window.startStarWarp !== "function") {
      console.error("ワープ演出の関数が見つかりません。");
      return;
    }

    // 二重起動を防止
    warpStarted = true;

    // ワープ演出を開始
    window.startStarWarp();

  }

  // ドラッグ・ピンチ操作用
  let isDragging = false;
  let lastPointerX = 0;
  let lastPointerY = 0;

  // 慣性移動用
  let dragVelocityAz = 0;
  let dragVelocityAlt = 0;
  let lastDragMoveTime = 0;
  let inertiaFrameId = null;

  // 2本指によるピンチ操作用
  const activePointers = new Map();
  let lastPinchDistance = 0;

  // スマートフォンの連続タップ操作用
  let tapCount = 0;
  let tapTimer = null;
  let lastTapX = 0;
  let lastTapY = 0;

  // 連続タップの判定時間（ミリ秒）
  const TAP_INTERVAL = 350;

  // タップと判定する最大移動距離
  const TAP_MOVE_LIMIT = 8;

  // ドラッグ・ピンチ操作の設定
  canvas.style.touchAction = "none";

  // マウスホイールによる拡大・縮小
  canvas.addEventListener(
    "wheel",
    (event) => {
      // 星図上でのブラウザ標準スクロールを防止
      event.preventDefault();

      // ホイール上：拡大
      // ホイール下：縮小
      const zoomFactor = event.deltaY < 0 ? 0.9 : 1.1;

      // 視野角を変更
      fieldOfViewDeg = Math.max(
        MIN_FIELD_OF_VIEW_DEG,
        Math.min(MAX_FIELD_OF_VIEW_DEG, fieldOfViewDeg * zoomFactor),
      );

      // 星図を再描画
      drawChart();
    },
    { passive: false },
  );

  // 2本の指の間隔を計算
  function getPinchDistance() {
    const pointers = Array.from(activePointers.values());

    if (pointers.length < 2) return 0;

    const dx = pointers[0].x - pointers[1].x;
    const dy = pointers[0].y - pointers[1].y;

    return Math.hypot(dx, dy);
  }

  // 角度を0～360°に収める
  function normalizeDeg(deg) {
    return ((deg % 360) + 360) % 360;
  }

  // ==========================================
  // 自動宇宙遊泳
  // ==========================================

  let spaceSwimAnimationId = null;
  let spaceSwimLastTime = 0;

  // 手動操作後の自動再開タイマー
  let spaceSwimResumeTimer = null;

  // 自動宇宙遊泳を開始
  function startSpaceSwim() {
    if (!starOnlyMode || spaceSwimAnimationId !== null) return;

    // 現在位置を次の移動の出発点にする
    let startAz = centerAzDeg;
    let startAlt = centerAltDeg;
    let startFov = fieldOfViewDeg;

    let targetAz = startAz;
    let targetAlt = startAlt;
    let targetFov = startFov;

    let segmentStartTime = null;
    let segmentDuration = 0;

    // 指定範囲のランダムな数値を取得
    function randomRange(min, max) {
      return min + Math.random() * (max - min);
    }

    // 次の移動目標を決める
    function setNextTarget(time) {
      startAz = centerAzDeg;
      startAlt = centerAltDeg;
      startFov = fieldOfViewDeg;

      // 方位：左右に大きく漂う
      targetAz = startAz + randomRange(-50, 50);

      // 高度：上下・斜め方向にも移動
      targetAlt = Math.max(
        -80,
        Math.min(80, startAlt + randomRange(-22, 22)),
      );

      // 視野角：狭くなりすぎた場合は、広げる方向を優先
      if (startFov < 40) {
        targetFov = Math.min(
          MAX_FIELD_OF_VIEW_DEG,
          startFov + randomRange(18, 30),
        );
      } else {
        // 通常時は拡大・縮小をランダムに行う
        targetFov = Math.max(
          MIN_FIELD_OF_VIEW_DEG,
          Math.min(
            MAX_FIELD_OF_VIEW_DEG,
            startFov + randomRange(-22, 22),
          ),
        );
      }

      // 移動にかける時間もランダムに変える
      segmentDuration = randomRange(9000, 18000);

      segmentStartTime = time;
    }

    function animateSpaceSwim(time) {
      if (!starOnlyMode) {
        spaceSwimAnimationId = null;
        return;
      }

      // 最初の目標を設定
      if (segmentStartTime === null) {
        setNextTarget(time);
      }

      const progress = Math.min(
        (time - segmentStartTime) / segmentDuration,
        1,
      );

      // 滑らかな加速・減速
      const easedProgress =
        progress * progress * (3 - 2 * progress);

      // 方位
      const currentAz =
        startAz + (targetAz - startAz) * easedProgress;

      centerAzDeg = normalizeDeg(currentAz);

      // 高度
      centerAltDeg =
        startAlt + (targetAlt - startAlt) * easedProgress;

      // 視野角
      fieldOfViewDeg =
        startFov + (targetFov - startFov) * easedProgress;

      drawChart();

      // 目標地点に到着したら、次の目標を決める
      if (progress >= 1) {
        centerAzDeg = normalizeDeg(targetAz);
        centerAltDeg = targetAlt;
        fieldOfViewDeg = targetFov;

        setNextTarget(time);
      }

      spaceSwimAnimationId =
        requestAnimationFrame(animateSpaceSwim);
    }

    spaceSwimAnimationId =
      requestAnimationFrame(animateSpaceSwim);
  }

  // 自動宇宙遊泳を停止
  function stopSpaceSwim() {
    if (spaceSwimAnimationId !== null) {
      cancelAnimationFrame(spaceSwimAnimationId);
      spaceSwimAnimationId = null;
    }

    if (spaceSwimResumeTimer !== null) {
      clearTimeout(spaceSwimResumeTimer);
      spaceSwimResumeTimer = null;
    }

    spaceSwimLastTime = 0;
  }

  // 手動操作による自動宇宙遊泳の一時停止
  function pauseSpaceSwimForInteraction() {
    if (!starOnlyMode) return;

    stopSpaceSwim();
  }

  // 手動操作終了後、自動宇宙遊泳を再開
  function scheduleSpaceSwimResume() {
    if (!starOnlyMode) return;

    // 既存の再開予約を解除
    if (spaceSwimResumeTimer !== null) {
      clearTimeout(spaceSwimResumeTimer);
    }

    // n秒間操作がなければ再開
    spaceSwimResumeTimer = setTimeout(() => {
      spaceSwimResumeTimer = null;

      if (starOnlyMode && activePointers.size === 0) {
        startSpaceSwim();
      }
    }, 2000);
  }

  // ==========================================
  // スマホ姿勢センサーによる星図自動追従
  // ==========================================

  const sensorStartButton = document.getElementById("sensor-start");

  const sensorStopButton = document.getElementById("sensor-stop");

  // iOS端末かどうかを判定
  const isIOS =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  // iPhoneではdeviceorientation
  // Androidではdeviceorientationabsolute
  const sensorEventName = isIOS
    ? "deviceorientation"
    : "deviceorientationabsolute";

  // モード表示の切り替え
  function setSensorMode(mode) {
    const isAuto = mode === "auto";

    sensorStartButton.classList.toggle("active", isAuto);
    sensorStopButton.classList.toggle("active", !isAuto);

    sensorStartButton.setAttribute("aria-pressed", String(isAuto));

    sensorStopButton.setAttribute("aria-pressed", String(!isAuto));
  }

  // 初期状態は手動方角モード
  setSensorMode("manual");

  // スマホ画面正面の向きを計算
  function handleAbsoluteOrientation(event) {
    const alpha = event.alpha;
    const beta = event.beta;
    const gamma = event.gamma;

    if (
      !Number.isFinite(alpha) ||
      !Number.isFinite(beta) ||
      !Number.isFinite(gamma)
    ) {
      return;
    }

    // 角度をラジアンに変換
    const a = alpha * RAD;
    const b = beta * RAD;
    const g = gamma * RAD;

    // スマホ画面正面の方向ベクトル
    const x =
      Math.cos(a) * Math.sin(g) + Math.sin(a) * Math.sin(b) * Math.cos(g);

    const y =
      Math.sin(a) * Math.sin(g) - Math.cos(a) * Math.sin(b) * Math.cos(g);

    const z = Math.cos(b) * Math.cos(g);

    // 方位角：北0°、東90°
    let azimuth;

    if (Number.isFinite(event.webkitCompassHeading)) {
      // iPhone Safari
      // webkitCompassHeading は
      // 北=0° 東=90° 南=180° 西=270°
      // を返すため追加補正不要
      azimuth = normalizeDeg(event.webkitCompassHeading);
    } else {
      // Android
      azimuth = normalizeDeg(Math.atan2(x, y) / RAD + 180);
    }

    // 高度：水平0°、天頂90°（背面方向）
    const altitude = -Math.asin(Math.max(-1, Math.min(1, z))) / RAD;

    // センサーの向きを星図の中心に反映
    centerAzDeg = azimuth;

    centerAltDeg = Math.max(-89.5, Math.min(89.5, altitude));

    // 星図を再描画
    drawChart();
  }

  // センサー開始・停止
  if (sensorStartButton && sensorStopButton) {
    // センサーを開始する関数
    async function startSensor(userAction = false) {
      if (!window.isSecureContext) return;

      if (!("DeviceOrientationEvent" in window)) return;

      try {
        // iPhoneなど、許可要求が必要な端末に対応
        if (
          isIOS &&
          typeof DeviceOrientationEvent.requestPermission === "function"
        ) {
          // ユーザー操作がない場合は自動開始しない
          if (!userAction) return;

          const permission = await DeviceOrientationEvent.requestPermission();

          if (permission !== "granted") return;
        }

        window.removeEventListener(sensorEventName, handleAbsoluteOrientation);

        window.addEventListener(sensorEventName, handleAbsoluteOrientation);

        setSensorMode("auto");
      } catch (error) {
        console.error("センサー開始エラー:", error);
      }
    }

    // 自動方角モード
    sensorStartButton.addEventListener("click", () => {
      startSensor(true);
    });

    // 手動方角モード
    sensorStopButton.addEventListener("click", () => {
      window.removeEventListener(sensorEventName, handleAbsoluteOrientation);

      setSensorMode("manual");
    });
  }

  // 観測日時の地方恒星時を計算する
  function getLocalSiderealTimeDeg(date = getObservationDate()) {
    const jd = date.getTime() / 86400000 + 2440587.5;
    const t = (jd - 2451545.0) / 36525;

    const gmst =
      280.46061837 +
      360.98564736629 * (jd - 2451545.0) +
      0.000387933 * t * t -
      (t * t * t) / 38710000;

    return normalizeDeg(gmst + longitudeDeg);
  }

  // 月の赤経・赤緯を簡易計算する
  function getMoonEquatorialPosition(date = getObservationDate()) {
    const RAD = Math.PI / 180;
    const d = (date.getTime() - Date.UTC(1999, 11, 31, 0)) / 86400000;

    // 月の軌道要素
    const N = 125.1228 - 0.0529538083 * d;
    const i = 5.1454;
    const w = 318.0634 + 0.1643573223 * d;
    const e = 0.0549;
    const M = 115.3654 + 13.0649929509 * d;

    // 離心近点角
    let E =
      M + e * (180 / Math.PI) * Math.sin(M * RAD) * (1 + e * Math.cos(M * RAD));

    for (let j = 0; j < 3; j++) {
      E -=
        (E - (180 / Math.PI) * e * Math.sin(E * RAD) - M) /
        (1 - e * Math.cos(E * RAD));
    }

    const xv = Math.cos(E * RAD) - e;
    const yv = Math.sqrt(1 - e * e) * Math.sin(E * RAD);

    const v = Math.atan2(yv, xv) / RAD;
    const r = Math.sqrt(xv * xv + yv * yv);

    const xh =
      r *
      (Math.cos(N * RAD) * Math.cos((v + w) * RAD) -
        Math.sin(N * RAD) * Math.sin((v + w) * RAD) * Math.cos(i * RAD));

    const yh =
      r *
      (Math.sin(N * RAD) * Math.cos((v + w) * RAD) +
        Math.cos(N * RAD) * Math.sin((v + w) * RAD) * Math.cos(i * RAD));

    const zh = r * Math.sin((v + w) * RAD) * Math.sin(i * RAD);

    let lon = Math.atan2(yh, xh) / RAD;
    let lat = Math.atan2(zh, Math.sqrt(xh * xh + yh * yh)) / RAD;

    // 月の位置を簡易補正
    const L = N + w + M;
    const Ms = 356.047 + 0.9856002585 * d;
    const Ls = 280.46 + 0.9856474 * d;
    const D = L - Ls;
    const F = L - N;

    const sinD = (angle) => Math.sin(angle * RAD);

    lon +=
      -1.274 * sinD(M - 2 * D) +
      0.658 * sinD(2 * D) -
      0.186 * sinD(Ms) -
      0.059 * sinD(2 * M - 2 * D) -
      0.057 * sinD(M - 2 * D + Ms) +
      0.053 * sinD(M + 2 * D) +
      0.046 * sinD(2 * D - Ms) +
      0.041 * sinD(M - Ms);

    lat +=
      -0.173 * sinD(F - 2 * D) -
      0.055 * sinD(M - F - 2 * D) -
      0.046 * sinD(M + F - 2 * D) +
      0.033 * sinD(F + 2 * D) +
      0.017 * sinD(2 * M + F);

    // 黄道座標から赤道座標へ変換
    const epsilon = (23.4393 - 0.0000003563 * d) * RAD;

    const x = Math.cos(lon * RAD) * Math.cos(lat * RAD);
    const y = Math.sin(lon * RAD) * Math.cos(lat * RAD);
    const z = Math.sin(lat * RAD);

    const yEq = y * Math.cos(epsilon) - z * Math.sin(epsilon);
    const zEq = y * Math.sin(epsilon) + z * Math.cos(epsilon);

    const ra = normalizeDeg(Math.atan2(yEq, x) / RAD);
    const dec = Math.asin(zEq) / RAD;

    return { ra, dec };
  }

  // 太陽の赤経・赤緯を簡易計算する
  function getSunEquatorialPosition(date = getObservationDate()) {
    const RAD = Math.PI / 180;

    const d = (date.getTime() - Date.UTC(1999, 11, 31, 0)) / 86400000;

    // 太陽の平均黄経
    const L = normalizeDeg(280.46 + 0.9856474 * d);

    // 太陽の平均近点角
    const g = normalizeDeg(357.528 + 0.9856003 * d);

    // 太陽の黄経
    const lambda = normalizeDeg(
      L + 1.915 * Math.sin(g * RAD) + 0.02 * Math.sin(2 * g * RAD),
    );

    // 黄道傾斜角
    const epsilon = (23.4393 - 0.0000003563 * d) * RAD;

    // 黄道座標から赤道座標へ変換
    const x = Math.cos(lambda * RAD);
    const y = Math.cos(epsilon) * Math.sin(lambda * RAD);
    const z = Math.sin(epsilon) * Math.sin(lambda * RAD);

    const ra = normalizeDeg(Math.atan2(y, x) / RAD);

    const dec = Math.asin(z) / RAD;

    return { ra, dec };
  }

  // 惑星の赤経・赤緯を計算する
  function getPlanetEquatorialPosition(planetName, date = new Date()) {
    const RAD = Math.PI / 180;

    // 2000年1月0日からの経過日数
    const jd = date.getTime() / 86400000 + 2440587.5;
    const d = jd - 2451543.5;

    // 各惑星の軌道要素
    const elements = {
      Mercury: {
        N: 48.3313 + 3.24587e-5 * d,
        i: 7.0047 + 5.0e-8 * d,
        w: 29.1241 + 1.01444e-5 * d,
        a: 0.387098,
        e: 0.205635 + 5.59e-10 * d,
        M: 168.6562 + 4.0923344368 * d,
      },
      Venus: {
        N: 76.6799 + 2.4659e-5 * d,
        i: 3.3946 + 2.75e-8 * d,
        w: 54.891 + 1.38374e-5 * d,
        a: 0.72333,
        e: 0.006773 - 1.302e-9 * d,
        M: 48.0052 + 1.6021302244 * d,
      },
      Earth: {
        N: 0,
        i: 0,
        w: 282.9404 + 4.70935e-5 * d,
        a: 1.0,
        e: 0.016709 - 1.151e-9 * d,
        M: 356.047 + 0.9856002585 * d,
      },
      Mars: {
        N: 49.5574 + 2.11081e-5 * d,
        i: 1.8497 - 1.78e-8 * d,
        w: 286.5016 + 2.92961e-5 * d,
        a: 1.523688,
        e: 0.093405 + 2.516e-9 * d,
        M: 18.6021 + 0.5240207766 * d,
      },
      Jupiter: {
        N: 100.4542 + 2.76854e-5 * d,
        i: 1.303 - 1.557e-7 * d,
        w: 273.8777 + 1.64505e-5 * d,
        a: 5.20256,
        e: 0.048498 + 4.469e-9 * d,
        M: 19.895 + 0.0830853001 * d,
      },
      Saturn: {
        N: 113.6634 + 2.3898e-5 * d,
        i: 2.4886 - 1.081e-7 * d,
        w: 339.3939 + 2.97661e-5 * d,
        a: 9.55475,
        e: 0.055546 - 9.499e-9 * d,
        M: 316.967 + 0.0334442282 * d,
      },
      Uranus: {
        N: 74.0005 + 1.3978e-5 * d,
        i: 0.7733 + 1.9e-8 * d,
        w: 96.6612 + 3.0565e-5 * d,
        a: 19.18171 - 1.55e-8 * d,
        e: 0.047318 + 7.45e-9 * d,
        M: 142.5905 + 0.011725806 * d,
      },
      Neptune: {
        N: 131.7806 + 3.0173e-5 * d,
        i: 1.77 - 2.55e-7 * d,
        w: 272.8461 - 6.027e-6 * d,
        a: 30.05826 + 3.313e-8 * d,
        e: 0.008606 + 2.15e-9 * d,
        M: 260.2471 + 0.005995147 * d,
      },
      Pluto: {
        N: 110.30347,
        i: 17.14175,
        w: 113.76329,
        a: 39.48168677,
        e: 0.24880766,
        M: 14.53 + 0.0039757 * d,
      },
    };

    // 軌道要素から太陽を中心とした座標を計算
    function getHeliocentricPosition(el) {
      const M = normalizeDeg(el.M) * RAD;
      const N = el.N * RAD;
      const i = el.i * RAD;
      const w = el.w * RAD;

      // ケプラー方程式を反復計算
      let E = M;

      for (let j = 0; j < 10; j++) {
        E -= (E - el.e * Math.sin(E) - M) / (1 - el.e * Math.cos(E));
      }

      const xv = el.a * (Math.cos(E) - el.e);
      const yv = el.a * Math.sqrt(1 - el.e * el.e) * Math.sin(E);

      const v = Math.atan2(yv, xv);
      const r = Math.hypot(xv, yv);

      return {
        x:
          r *
          (Math.cos(N) * Math.cos(v + w) -
            Math.sin(N) * Math.sin(v + w) * Math.cos(i)),
        y:
          r *
          (Math.sin(N) * Math.cos(v + w) +
            Math.cos(N) * Math.sin(v + w) * Math.cos(i)),
        z: r * Math.sin(v + w) * Math.sin(i),
      };
    }

    const planetElements = elements[planetName];

    if (!planetElements || planetName === "Earth") {
      return null;
    }

    // 惑星と地球の太陽中心座標
    const planet = getHeliocentricPosition(planetElements);
    const earth = getHeliocentricPosition(elements.Earth);

    // 地球から見た惑星の位置
    const x = planet.x + earth.x;
    const y = planet.y + earth.y;
    const z = planet.z + earth.z;

    // 惑星の満ち欠けの割合を計算
    const planetDistance = Math.hypot(planet.x, planet.y, planet.z);

    const earthDistance = Math.hypot(x, y, z);

    const dot = planet.x * x + planet.y * y + planet.z * z;

    const cosPhaseAngle = Math.max(
      -1,
      Math.min(1, dot / (planetDistance * earthDistance)),
    );

    const illuminatedFraction = (1 + cosPhaseAngle) / 2;

    // 黄道座標
    const lon = Math.atan2(y, x);
    const lat = Math.atan2(z, Math.hypot(x, y));

    // 黄道傾斜角
    const epsilon = (23.4393 - 3.563e-7 * d) * RAD;

    // 黄道座標から赤道座標へ変換
    const xEq = Math.cos(lon) * Math.cos(lat);
    const yEq =
      Math.sin(lon) * Math.cos(lat) * Math.cos(epsilon) -
      Math.sin(lat) * Math.sin(epsilon);

    const zEq =
      Math.sin(lon) * Math.cos(lat) * Math.sin(epsilon) +
      Math.sin(lat) * Math.cos(epsilon);

    const ra = normalizeDeg(Math.atan2(yEq, xEq) / RAD);

    const dec = Math.asin(Math.max(-1, Math.min(1, zEq))) / RAD;

    return {
      ra,
      dec,
      illuminatedFraction,
    };
  }

  // ==========================================
  // 土星の環の見え方を計算
  // ==========================================
  function getSaturnRingAppearance(
    date = getObservationDate(),
    saturnPosition = null,
  ) {
    const RAD = Math.PI / 180;

    // 土星の地球から見た位置（計算済みの位置を再利用）
    const saturn =
      saturnPosition || getPlanetEquatorialPosition("Saturn", date);

    if (!saturn) return null;

    // 土星の自転軸（J2000座標の近似値）
    const poleRA = 40.589 * RAD;
    const poleDec = 83.537 * RAD;

    const saturnRA = saturn.ra * RAD;
    const saturnDec = saturn.dec * RAD;

    // 土星の方向と自転軸の内積
    const dot =
      Math.cos(poleDec) * Math.cos(saturnDec) * Math.cos(poleRA - saturnRA) +
      Math.sin(poleDec) * Math.sin(saturnDec);

    // 地球から見た環の開き角
    const openingAngleDeg = Math.asin(Math.max(-1, Math.min(1, dot))) / RAD;

    // 自転軸の天球上での位置角
    const deltaRA = poleRA - saturnRA;

    const polePositionAngle = Math.atan2(
      Math.cos(poleDec) * Math.sin(deltaRA),
      Math.sin(poleDec) * Math.cos(saturnDec) -
      Math.cos(poleDec) * Math.sin(saturnDec) * Math.cos(deltaRA),
    );

    // 環の長軸は自転軸の見かけの方向と直角
    const ringPositionAngleDeg = normalizeDeg(polePositionAngle / RAD + 90);

    return {
      openingAngleDeg,
      ringPositionAngleDeg,

      // 環の短軸と長軸の比率
      minorAxisRatio: Math.abs(Math.sin(openingAngleDeg * RAD)),
    };
  }

  // 月の満ち欠けを計算する
  function getMoonPhase(
    date = getObservationDate(),
    moonPosition = null,
    sunPosition = null,
  ) {
    const RAD = Math.PI / 180;

    // 計算済みの太陽と月の位置を再利用
    const moon = moonPosition || getMoonEquatorialPosition(date);

    const sun = sunPosition || getSunEquatorialPosition(date);

    // 赤経・赤緯を三次元ベクトルに変換
    function toVector(position) {
      const ra = position.ra * RAD;
      const dec = position.dec * RAD;

      return {
        x: Math.cos(dec) * Math.cos(ra),
        y: Math.cos(dec) * Math.sin(ra),
        z: Math.sin(dec),
      };
    }

    const moonVector = toVector(moon);
    const sunVector = toVector(sun);

    // 太陽と月の離角を計算
    const dot =
      moonVector.x * sunVector.x +
      moonVector.y * sunVector.y +
      moonVector.z * sunVector.z;

    const elongation = Math.acos(Math.max(-1, Math.min(1, dot)));

    // 月の明るい部分の割合
    const illuminatedFraction = (1 - Math.cos(elongation)) / 2;

    // 月から見た太陽の方向（天球上の位置角）
    const deltaRA = (sun.ra - moon.ra) * RAD;
    const moonDec = moon.dec * RAD;
    const sunDec = sun.dec * RAD;

    const positionAngle = Math.atan2(
      Math.cos(sunDec) * Math.sin(deltaRA),
      Math.sin(sunDec) * Math.cos(moonDec) -
      Math.cos(sunDec) * Math.sin(moonDec) * Math.cos(deltaRA),
    );

    return {
      illuminatedFraction,
      positionAngle: positionAngle / RAD,
    };
  }

  // 赤経・赤緯を水平座標系の方向ベクトルに変換する
  // x：東、y：北、z：天頂方向
  function equatorialToHorizontalVector(raDeg, decDeg, lstDeg) {
    const hourAngle = (lstDeg - raDeg) * RAD;
    const dec = decDeg * RAD;
    const lat = latitudeDeg * RAD;

    return {
      x: -Math.cos(dec) * Math.sin(hourAngle),
      y:
        Math.cos(lat) * Math.sin(dec) -
        Math.sin(lat) * Math.cos(dec) * Math.cos(hourAngle),
      z:
        Math.sin(lat) * Math.sin(dec) +
        Math.cos(lat) * Math.cos(dec) * Math.cos(hourAngle),
    };
  }

  // 高度・方位から方向ベクトルを作る
  function horizontalToVector(azDeg, altDeg) {
    const az = azDeg * RAD;
    const alt = altDeg * RAD;

    return {
      x: Math.cos(alt) * Math.sin(az),
      y: Math.cos(alt) * Math.cos(az),
      z: Math.sin(alt),
    };
  }

  function dot(a, b) {
    return a.x * b.x + a.y * b.y + a.z * b.z;
  }

  // 縦長・横長の画面に合わせ、四隅まで描画できる角度を求める
  function getMaxVisibleAngleDeg() {
    const halfWidth = canvasWidth / 2;
    const halfHeight = canvasHeight / 2;

    const scale =
      Math.min(canvasWidth, canvasHeight) /
      2 /
      Math.tan((fieldOfViewDeg * RAD) / 2);

    const cornerRadius = Math.hypot(halfWidth, halfHeight);

    return (2 * Math.atan(cornerRadius / scale)) / RAD;
  }

  // 現在の表示方向に合わせて投影用の座標軸を作る
  function getProjectionBasis() {
    const az = centerAzDeg * RAD;
    const alt = centerAltDeg * RAD;

    return {
      center: horizontalToVector(centerAzDeg, centerAltDeg),

      // 画面右方向
      right: {
        x: Math.cos(az),
        y: -Math.sin(az),
        z: 0,
      },

      // 画面上方向
      up: {
        x: -Math.sin(alt) * Math.sin(az),
        y: -Math.sin(alt) * Math.cos(az),
        z: Math.cos(alt),
      },
    };
  }

  // 星の方向をステレオ投影座標に変換する
  function projectStar(star, lstDeg, basis, minDot) {
    const v = equatorialToHorizontalVector(star.ra, star.dec, lstDeg);

    const centerDot = dot(v, basis.center);

    // 表示範囲外の星は描画しない
    if (centerDot < minDot) {
      return null;
    }

    const denominator = 1 + centerDot;

    if (denominator <= 1e-12) {
      return null;
    }

    return {
      x: dot(v, basis.right) / denominator,
      y: -dot(v, basis.up) / denominator,
      mag: star.mag,
      id: star.id,
      label: star.label || "",
      centerDot: centerDot,
      altitude: Math.asin(Math.max(-1, Math.min(1, v.z))) / RAD,
    };
  }

  // ==========================================
  // 天体の共通描画処理
  // ==========================================

  function drawCelestialObject(
    object,
    ctx,
    lstDeg,
    basis,
    minDot,
    centerX,
    centerY,
    scaleX,
    scaleY,
    occupiedLabelAreas,
  ) {
    // 星図上の位置を計算
    const point = projectStar(object, lstDeg, basis, minDot);

    if (!point) return;

    const x = centerX + point.x * scaleX;
    const y = centerY + point.y * scaleY;

    // 天体の種類に対応するアイコンを取得
    const icon = deepSkyIcons[object.type];

    if (!icon || !icon.complete || icon.naturalWidth === 0) return;

    // アイコンを描画
    const size = 20;

    ctx.drawImage(icon, x - size / 2, y - size / 2, size, size);

    // 天体名を描画
    if (
      objectLabelsVisible &&
      fieldOfViewDeg <= (starOnlyMode ? 40 : 30)
    ) {
      ctx.save();

      const fontSize = 9 * CHART_TEXT_SIZES[chartTextSize];

      ctx.font = `${fontSize}px "Meiryo", sans-serif`;

      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";

      ctx.shadowColor = "rgba(0, 0, 0, 0.9)";
      ctx.shadowBlur = 3;

      // ラベルの基本位置
      const labelX = x + size / 2 + 4;

      const labelWidth = ctx.measureText(object.name).width;

      const labelHeight = fontSize * 1.3;

      // 上下にずらす候補
      const verticalOffsets = [0, -14, 14, -28, 28, -42, 42, -56, 56];

      let selectedLabel = null;

      // 重ならない位置を探す
      for (const offset of verticalOffsets) {
        const labelY = y + offset;

        const candidate = {
          left: labelX,
          right: labelX + labelWidth,
          top: labelY - labelHeight / 2,
          bottom: labelY + labelHeight / 2,
        };

        const overlaps = occupiedLabelAreas.some(
          (area) =>
            candidate.left < area.right + 4 &&
            candidate.right > area.left - 4 &&
            candidate.top < area.bottom + 3 &&
            candidate.bottom > area.top - 3,
        );

        if (!overlaps) {
          selectedLabel = candidate;
          break;
        }
      }

      // 重ならない位置が見つかった場合だけ描画
      if (selectedLabel) {
        ctx.fillText(
          object.name,
          labelX,
          (selectedLabel.top + selectedLabel.bottom) / 2,
        );

        // 描画済みラベルの領域を記録
        occupiedLabelAreas.push(selectedLabel);
      }

      ctx.restore();
    }
  }

  // ==========================================
  // 線分専用：視野境界で切り取って投影する
  // ==========================================

  function projectLineSegment(starA, starB, lstDeg, basis, minDot) {
    const vectorA = equatorialToHorizontalVector(starA.ra, starA.dec, lstDeg);

    const vectorB = equatorialToHorizontalVector(starB.ra, starB.dec, lstDeg);

    // 2つの星の間の角度
    const cosAngle = Math.max(-1, Math.min(1, dot(vectorA, vectorB)));

    const angle = Math.acos(cosAngle);
    const sinAngle = Math.sin(angle);

    // 天球上の2点間を補間する
    function getVectorAt(t) {
      let x, y, z;

      if (angle < 1e-8 || Math.abs(sinAngle) < 1e-8) {
        x = vectorA.x + (vectorB.x - vectorA.x) * t;
        y = vectorA.y + (vectorB.y - vectorA.y) * t;
        z = vectorA.z + (vectorB.z - vectorA.z) * t;
      } else {
        const weightA = Math.sin((1 - t) * angle) / sinAngle;

        const weightB = Math.sin(t * angle) / sinAngle;

        x = vectorA.x * weightA + vectorB.x * weightB;
        y = vectorA.y * weightA + vectorB.y * weightB;
        z = vectorA.z * weightA + vectorB.z * weightB;
      }

      const length = Math.hypot(x, y, z);

      return {
        x: x / length,
        y: y / length,
        z: z / length,
      };
    }

    // 視野内かどうか
    function isVisible(t) {
      return dot(getVectorAt(t), basis.center) >= minDot;
    }

    // 線分上を調べ、視野内の範囲を探す
    const divisions = 64;

    let firstInside = -1;
    let lastInside = -1;

    for (let i = 0; i <= divisions; i++) {
      const t = i / divisions;

      if (isVisible(t)) {
        if (firstInside === -1) {
          firstInside = i;
        }

        lastInside = i;
      }
    }

    // 線分全体が視野外
    if (firstInside === -1) return null;

    // 視野境界との交点を細かく求める
    function findBoundary(outsideT, insideT) {
      let outside = outsideT;
      let inside = insideT;

      for (let i = 0; i < 24; i++) {
        const middle = (outside + inside) / 2;

        if (isVisible(middle)) {
          inside = middle;
        } else {
          outside = middle;
        }
      }

      return inside;
    }

    let startT = firstInside / divisions;
    let endT = lastInside / divisions;

    if (firstInside > 0) {
      startT = findBoundary((firstInside - 1) / divisions, startT);
    }

    if (lastInside < divisions) {
      endT = findBoundary((lastInside + 1) / divisions, endT);
    }

    // 視野内の端点をステレオ投影する
    function projectVector(vector) {
      const centerDot = dot(vector, basis.center);
      const denominator = 1 + centerDot;

      if (denominator <= 1e-12) return null;

      return {
        x: dot(vector, basis.right) / denominator,
        y: -dot(vector, basis.up) / denominator,
      };
    }

    const pointA = projectVector(getVectorAt(startT));
    const pointB = projectVector(getVectorAt(endT));

    if (!pointA || !pointB) return null;

    return {
      pointA,
      pointB,
    };
  }

  // 画面上のタップ位置と線分との距離を計算
  function getDistanceToSegment(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;

    const lengthSquared = dx * dx + dy * dy;

    if (lengthSquared === 0) {
      return Math.hypot(px - ax, py - ay);
    }

    const t = Math.max(
      0,
      Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSquared),
    );

    const nearestX = ax + t * dx;
    const nearestY = ay + t * dy;

    return Math.hypot(px - nearestX, py - nearestY);
  }

  // タップ位置から星座評価を判定
  function findConstellationRatingAt(x, y) {
    const rect = canvas.getBoundingClientRect();

    const px = x - rect.left;
    const py = y - rect.top;

    // 星のタップ領域を調べる
    for (let i = constellationRatingHitAreas.length - 1; i >= 0; i--) {
      const area = constellationRatingHitAreas[i];

      if (
        px >= area.x &&
        px <= area.x + area.width &&
        py >= area.y &&
        py <= area.y + area.height
      ) {
        return area.id;
      }
    }

    return null;
  }

  // タップ位置から星座名を判定
  function findConstellationNameAt(x, y) {
    const rect = canvas.getBoundingClientRect();

    const px = x - rect.left;
    const py = y - rect.top;

    // 星座名のタップ領域を調べる
    for (let i = constellationNameHitAreas.length - 1; i >= 0; i--) {
      const area = constellationNameHitAreas[i];

      if (
        px >= area.x &&
        px <= area.x + area.width &&
        py >= area.y &&
        py <= area.y + area.height
      ) {
        return area.id;
      }
    }

    return null;
  }

  // タップ位置からアステリズム名を判定
  function findAsterismNameAt(x, y) {
    const rect = canvas.getBoundingClientRect();

    const px = x - rect.left;
    const py = y - rect.top;

    // アステリズム名のタップ領域を調べる
    for (let i = asterismNameHitAreas.length - 1; i >= 0; i--) {
      const area = asterismNameHitAreas[i];

      if (
        px >= area.x &&
        px <= area.x + area.width &&
        py >= area.y &&
        py <= area.y + area.height
      ) {
        return area.id;
      }
    }

    return null;
  }

  // タップ位置から星座線を判定
  function findConstellationAt(x, y) {
    // 星座線が表示されない視野角では選択しない
    if (fieldOfViewDeg > 90) return null;

    // 星座線の選択基準
    let constellationMagLimit;

    if (fieldOfViewDeg > 60) {
      constellationMagLimit = 1.5; // 1等星をもつ星座
    } else if (fieldOfViewDeg > 40) {
      constellationMagLimit = 2.5; // 2等星をもつ星座まで追加
    } else {
      constellationMagLimit = 6.5; // すべての星座
    }

    const rect = canvas.getBoundingClientRect();

    const px = x - rect.left;
    const py = y - rect.top;

    const scale =
      Math.min(canvasWidth, canvasHeight) /
      2 /
      Math.tan((fieldOfViewDeg * RAD) / 2);

    const scaleX = scale;
    const scaleY = scale;

    const lstDeg = getLocalSiderealTimeDeg();
    const basis = getProjectionBasis();

    const minDot = Math.cos(getMaxVisibleAngleDeg() * RAD);

    const starById = new Map(stars.map((star) => [star.id, star]));

    const hitDistance = 12;

    let selectedConstellation = null;
    let nearestDistance = hitDistance;

    // すべての星座を調べる
    for (const constellation of constellations) {
      // 星座を構成する恒星の明るさを調べる
      const memberIds = new Set(constellation.segments.flat());

      const magnitudes = [];

      for (const id of memberIds) {
        const star = starById.get(id);

        if (star && star.mag != null && Number.isFinite(Number(star.mag))) {
          magnitudes.push(Number(star.mag));
        }
      }

      if (magnitudes.length === 0) continue;

      const brightestMag = Math.min(...magnitudes);

      // 現在の表示基準に合わない星座は対象外
      if (brightestMag >= constellationMagLimit) continue;

      // 星座線の各線分を調べる
      for (const segment of constellation.segments) {
        const starA = starById.get(segment[0]);
        const starB = starById.get(segment[1]);

        if (!starA || !starB) continue;
        if (starA.id === starB.id) continue;

        const pointA = projectStar(starA, lstDeg, basis, minDot);
        const pointB = projectStar(starB, lstDeg, basis, minDot);

        if (!pointA || !pointB) continue;

        const ax = canvasWidth / 2 + pointA.x * scaleX;
        const ay = canvasHeight / 2 + pointA.y * scaleY;

        const bx = canvasWidth / 2 + pointB.x * scaleX;
        const by = canvasHeight / 2 + pointB.y * scaleY;

        const distance = getDistanceToSegment(px, py, ax, ay, bx, by);

        // 最も近い星座線を選択
        if (distance <= nearestDistance) {
          nearestDistance = distance;
          selectedConstellation = constellation;
        }
      }
    }

    return selectedConstellation;
  }

  // 選択した星座線のアニメーションを開始
  function startConstellationLineAnimation(
    constellation,
    isSpaceSwim = false,
  ) {
    if (!constellation) return;

    // 宇宙遊泳中は、進行中の描画を中断しない
    if (
      isSpaceSwim &&
      (
        constellationLineAnimationPhase === "drawing" ||
        asterismLineAnimationFrame !== null
      )
    ) {
      return;
    }

    // 進行中のアニメーションを停止
    if (constellationLineAnimationFrame !== null) {
      cancelAnimationFrame(constellationLineAnimationFrame);
      constellationLineAnimationFrame = null;
    }

    // 通常操作では、再描画する星座を発見記録から外す
    if (!isSpaceSwim) {
      discoveredConstellationIds.delete(constellation.id);
    }

    selectedConstellationId = constellation.id;
    constellationAnimationProgress = 0;
    constellationLineAnimationPhase = "drawing";

    // 星座線を結ぶ速度（スピード）
    const drawDuration = 4800;
    let phaseStartTime = null;

    function animateConstellation(timestamp) {
      if (phaseStartTime === null) {
        phaseStartTime = timestamp;
      }

      const elapsed = timestamp - phaseStartTime;
      const progress = Math.min(elapsed / drawDuration, 1);

      constellationAnimationProgress =
        progress * progress * (3 - 2 * progress);

      if (progress >= 1) {
        // 描画が完了した星座を記録

        if (isSpaceSwim) {
          spaceSwimDiscoveredConstellationIds.add(constellation.id);

          // 星座線の完成後、星座名のフェードインを開始
          if (starOnlyMode) {
            spaceSwimConstellationLabelStates.set(
              constellation.id,
              {
                startTime: performance.now(),
                opacity: 0,
              },
            );
          }
        } else {
          discoveredConstellationIds.add(constellation.id);

          // 個別表示の星座IDを保存
          localStorage.setItem(
            DISCOVERED_CONSTELLATION_STORAGE_KEY,
            JSON.stringify([...discoveredConstellationIds]),
          );
        }

        constellationLineAnimationPhase = "idle";
        constellationAnimationProgress = 1;

        drawChart();

        constellationLineAnimationFrame = null;
        return;
      }

      drawChart();

      constellationLineAnimationFrame =
        requestAnimationFrame(animateConstellation);
    }

    constellationLineAnimationFrame =
      requestAnimationFrame(animateConstellation);
  }

  // 選択したアステリズムの線のアニメーションを開始
  function startAsterismLineAnimation(
    asterism,
    isSpaceSwim = false,
  ) {
    if (!asterism) return;

    // 進行中のアニメーションを停止
    if (asterismLineAnimationFrame !== null) {
      cancelAnimationFrame(asterismLineAnimationFrame);
      asterismLineAnimationFrame = null;
    }

    selectedAsterismId = asterism.id;
    asterismAnimationProgress = 0;

    // 描画速度
    const drawDuration = 5200;
    let phaseStartTime = null;

    function animateAsterism(timestamp) {
      if (phaseStartTime === null) {
        phaseStartTime = timestamp;
      }

      const elapsed = timestamp - phaseStartTime;
      const progress = Math.min(elapsed / drawDuration, 1);

      // 滑らかに進むアニメーション
      asterismAnimationProgress =
        progress * progress * (3 - 2 * progress);

      drawChart();

      if (progress >= 1) {
        // 描画が完了したアステリズムを記録
        if (isSpaceSwim) {
          spaceSwimDiscoveredAsterismIds.add(asterism.id);

          // 星群名のフェードインを開始
          spaceSwimAsterismLabelStates.set(
            asterism.id,
            {
              startTime: performance.now(),
              opacity: 0,
            },
          );
        } else {
          discoveredAsterismIds.add(asterism.id);
        }

        asterismAnimationProgress = 1;
        asterismLineAnimationFrame = null;

        drawChart();
        return;
      }

      asterismLineAnimationFrame =
        requestAnimationFrame(animateAsterism);
    }

    asterismLineAnimationFrame =
      requestAnimationFrame(animateAsterism);
  }

  // 方角の位置を星図上の座標に変換する
  function projectDirection(azDeg, altDeg, basis, minDot) {
    const v = horizontalToVector(azDeg, altDeg);
    const centerDot = dot(v, basis.center);

    if (centerDot < minDot - 1e-9) {
      return null;
    }

    const denominator = 1 + centerDot;

    if (denominator <= 1e-12) {
      return null;
    }

    return {
      x: dot(v, basis.right) / denominator,
      y: -dot(v, basis.up) / denominator,
    };
  }

  // 惑星位置の計算結果を一時保存
  let planetPositionCacheTime = null;
  const planetPositionCache = new Map();

  function getCachedPlanetPosition(planetKey, observation) {
    const currentTime = observation.getTime();

    // 観測日時が変わった場合だけキャッシュを更新
    if (planetPositionCacheTime !== currentTime) {
      planetPositionCache.clear();
      planetPositionCacheTime = currentTime;
    }

    // まだ計算していない惑星だけ位置を計算
    if (!planetPositionCache.has(planetKey)) {
      planetPositionCache.set(
        planetKey,
        getPlanetEquatorialPosition(planetKey, observation),
      );
    }

    return planetPositionCache.get(planetKey);
  }

  // ▼▼▼drawChart();ここから
  // 星図全体を再描画
  function drawChart() {

    if (canvasWidth <= 0 || canvasHeight <= 0) return;

    // 円形の星図を維持する共通倍率
    const scale =
      Math.min(canvasWidth, canvasHeight) /
      2 /
      Math.tan((fieldOfViewDeg * RAD) / 2);

    const scaleX = scale;
    const scaleY = scale;

    // 今回の描画で使用する観測日時
    const observation = getObservationDate();

    // 観測日時に基づく地方恒星時
    const lstDeg = getLocalSiderealTimeDeg(observation);

    // ==========================================
    // 空の明るさ：太陽高度を取得
    // ==========================================

    // 太陽の赤経・赤緯を取得
    const sunForSky = getSunEquatorialPosition(observation);

    // 太陽を水平座標系に変換
    const sunVectorForSky = equatorialToHorizontalVector(
      sunForSky.ra,
      sunForSky.dec,
      lstDeg,
    );

    // 太陽高度を角度に変換
    const sunAltitudeDeg =
      Math.asin(Math.max(-1, Math.min(1, sunVectorForSky.z))) / RAD;

    const basis = getProjectionBasis();
    const centerX = canvasWidth / 2;
    const centerY = canvasHeight / 2;

    // 星図の表示範囲を計算（描画中は共通）
    const minDot = Math.cos(getMaxVisibleAngleDeg() * RAD);

    // ==========================================
    // 恒星の投影座標を描画中だけ一時保存
    // ==========================================

    const projectedStarCache = new Map();

    function getCachedProjectedStar(star, projectionMinDot = minDot) {
      const cacheKey = `${star.id}|${projectionMinDot}`;

      if (!projectedStarCache.has(cacheKey)) {
        projectedStarCache.set(
          cacheKey,
          projectStar(star, lstDeg, basis, projectionMinDot),
        );
      }

      return projectedStarCache.get(cacheKey);
    }

    // 天頂の投影座標を計算
    const zenithVector = horizontalToVector(0, 90);
    const zenithDot = dot(zenithVector, basis.center);
    const zenithDenominator = 1 + zenithDot;

    let gradientCenterX = centerX;
    let gradientCenterY = centerY;

    if (zenithDenominator > 1e-12) {
      gradientCenterX =
        centerX + (dot(zenithVector, basis.right) / zenithDenominator) * scaleX;

      gradientCenterY =
        centerY - (dot(zenithVector, basis.up) / zenithDenominator) * scaleY;
    }

    // ==========================================
    // 星図背景：太陽高度に応じた空の色彩
    // ==========================================

    // 地平線・目盛り線の色調整用（既存処理との互換性を維持）
    const dayMix = Math.max(0, Math.min(1, (sunAltitudeDeg + 18) / 18));

    // 太陽高度ごとの空の色彩
    // zenith：天頂
    // middle：中間高度
    // horizon：地平線
    const skyPalette = [
      {
        altitude: -18,
        zenith: [1, 4, 25],
        middle: [2, 8, 38],
        horizon: [5, 16, 58],
      },
      {
        altitude: -12,
        zenith: [2, 7, 32],
        middle: [5, 13, 48],
        horizon: [12, 25, 72],
      },
      {
        altitude: -6,
        zenith: [25, 38, 74],
        middle: [63, 66, 112],
        horizon: [165, 91, 91],
      },
      {
        altitude: 0,
        zenith: [48, 76, 125],
        middle: [115, 105, 135],
        horizon: [205, 125, 105],
      },
      {
        altitude: 6,
        zenith: [48, 105, 166],
        middle: [101, 151, 190],
        horizon: [167, 199, 222],
      },
      {
        altitude: 18,
        zenith: [43, 103, 165],
        middle: [100, 151, 193],
        horizon: [173, 207, 232],
      },
    ];

    // 太陽高度に応じて色を滑らかに補間
    function getSkyColors(altitude) {
      let lower = skyPalette[0];
      let upper = skyPalette[skyPalette.length - 1];

      for (let i = 0; i < skyPalette.length - 1; i++) {
        if (altitude <= skyPalette[i + 1].altitude) {
          lower = skyPalette[i];
          upper = skyPalette[i + 1];
          break;
        }
      }

      const ratio = Math.max(
        0,
        Math.min(
          1,
          (altitude - lower.altitude) / (upper.altitude - lower.altitude),
        ),
      );

      function mixColor(a, b) {
        return a.map((value, index) =>
          Math.round(value + (b[index] - value) * ratio),
        );
      }

      return {
        zenith: mixColor(lower.zenith, upper.zenith),
        middle: mixColor(lower.middle, upper.middle),
        horizon: mixColor(lower.horizon, upper.horizon),
      };
    }

    // RGB配列をCanvas用の色に変換
    function skyColorToCss(color) {
      return `rgb(${color[0]}, ${color[1]}, ${color[2]})`;
    }

    const skyColors = getSkyColors(sunAltitudeDeg);

    // 天頂から地平線へ広がるグラデーション
    const skyGradient = ctx.createRadialGradient(
      gradientCenterX,
      gradientCenterY,
      0,
      gradientCenterX,
      gradientCenterY,
      scale,
    );

    skyGradient.addColorStop(0.0, skyColorToCss(skyColors.zenith));

    skyGradient.addColorStop(0.48, skyColorToCss(skyColors.middle));

    skyGradient.addColorStop(1.0, skyColorToCss(skyColors.horizon));

    // 背景を描画
    ctx.fillStyle = skyGradient;
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    if (groundRenderingEnabled && !starOnlyMode) {
      // ==========================================
      // 地面・地平線・水平線・地上：低解像度Canvasによる海のグラデーション
      // ==========================================

      // 地面専用Canvasを初回だけ作成
      if (!groundCanvas) {
        groundCanvas = document.createElement("canvas");
        groundCtx = groundCanvas.getContext("2d");
      }

      // 元のCanvasの解像度を下げる（解像度を下げると負荷軽減につながる）
      const groundWidth = Math.max(1, Math.ceil(canvasWidth * 0.5));

      const groundHeight = Math.max(1, Math.ceil(canvasHeight * 0.5));

      // サイズが変わったときだけ再設定
      if (
        groundCanvas.width !== groundWidth ||
        groundCanvas.height !== groundHeight
      ) {
        groundCanvas.width = groundWidth;
        groundCanvas.height = groundHeight;

        groundImageData = groundCtx.createImageData(groundWidth, groundHeight);
      }

      // 地面の描画条件を確認
      const currentGroundCacheKey = [
        canvasWidth,
        canvasHeight,
        groundWidth,
        groundHeight,
        centerX,
        centerY,
        scaleX,
        scaleY,
        basis.center.z,
        basis.right.z,
        basis.up.z,
        dayMix,
      ].join("|");

      // 条件が変わったときだけ地面を再計算
      if (groundCacheKey !== currentGroundCacheKey) {
        const pixels = groundImageData.data;
        pixels.fill(0);

        // 色の境界を滑らかにつなぐ
        const smoothstep = (edge0, edge1, value) => {
          const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
          return t * t * (3 - 2 * t);
        };

        // 2色を滑らかに混ぜる
        const mixColor = (a, b, t) => {
          return Math.round(a + (b - a) * t);
        };

        // 低解像度の各画素を調べる
        for (let y = 0; y < groundHeight; y++) {
          const fullY = ((y + 0.5) * canvasHeight) / groundHeight;

          const q = (centerY - fullY) / scaleY;

          for (let x = 0; x < groundWidth; x++) {
            const fullX = ((x + 0.5) * canvasWidth) / groundWidth;

            const p = (fullX - centerX) / scaleX;

            // 逆投影して高度を計算
            const numerator =
              basis.center.z * (1 - p * p - q * q) +
              2 * p * basis.right.z +
              2 * q * basis.up.z;

            const denominator = 1 + p * p + q * q;

            const altitudeDeg =
              Math.asin(Math.max(-1, Math.min(1, numerator / denominator))) /
              RAD;

            // 地平線より上は透明のまま
            if (altitudeDeg > 0) continue;

            // 地平線から足元に向かう距離感
            const depth = Math.max(0, Math.min(1, -altitudeDeg / 90));

            // 太陽高度による明るさ
            const day = dayMix;

            // 4種類の地形の色
            const deepSea = [8 + 10 * day, 30 + 65 * day, 75 + 60 * day];

            const shallowSea = [10 + 15 * day, 70 + 95 * day, 95 + 105 * day];

            const sand = [105 + 85 * day, 82 + 90 * day, 45 + 55 * day];

            const grass = [12 + 28 * day, 42 + 90 * day, 20 + 35 * day];

            // 海岸線に自然な凹凸を加える
            const coastOffset =
              (Math.sin(p * 5.5) + 0.45 * Math.sin(p * 11 + q * 3)) * 0.012;

            // 海から浅瀬へ
            let t = smoothstep(0.03 + coastOffset, 0.09 + coastOffset, depth);

            let r = mixColor(deepSea[0], shallowSea[0], t);
            let g = mixColor(deepSea[1], shallowSea[1], t);
            let b = mixColor(deepSea[2], shallowSea[2], t);

            // 浅瀬から砂浜へ
            t = smoothstep(0.11 + coastOffset, 0.17 + coastOffset, depth);

            r = mixColor(r, sand[0], t);
            g = mixColor(g, sand[1], t);
            b = mixColor(b, sand[2], t);

            // 砂浜から緑地へ
            t = smoothstep(0.17 + coastOffset, 0.26 + coastOffset, depth);

            r = mixColor(r, grass[0], t);
            g = mixColor(g, grass[1], t);
            b = mixColor(b, grass[2], t);

            const index = (y * groundWidth + x) * 4;

            pixels[index] = r;
            pixels[index + 1] = g;
            pixels[index + 2] = b;
            pixels[index + 3] = 128;
          }
        }

        // 低解像度Canvasに反映
        groundCtx.putImageData(groundImageData, 0, 0);

        // 今回の描画条件を保存
        groundCacheKey = currentGroundCacheKey;
      }

      // 星図サイズに滑らかに拡大して重ねる
      ctx.save();

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      ctx.drawImage(groundCanvas, 0, 0, canvasWidth, canvasHeight);

      ctx.restore();
    }

    // ==========================================
    // 天の川の輪郭
    // ==========================================

    if (milkyWayBoundaryLoaded && milkyWaySegments.length > 0) {
      ctx.save();

      ctx.strokeStyle = "rgba(190, 205, 225, 0.35)";
      ctx.lineWidth = 1;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      for (const segment of milkyWaySegments) {
        let drawing = false;

        ctx.beginPath();

        for (let i = 0; i < segment.ra.length; i++) {
          const v = equatorialToHorizontalVector(
            segment.ra[i],
            segment.dec[i],
            lstDeg,
          );

          // 地平線より下は通常モードでは描かない
          if (v.z < 0 && !starOnlyMode) {
            drawing = false;
            continue;
          }

          const centerDot = dot(v, basis.center);

          // 視野角の外側は描かない
          if (centerDot < minDot) {
            drawing = false;
            continue;
          }

          const denominator = 1 + centerDot;

          if (denominator <= 1e-12) {
            drawing = false;
            continue;
          }

          const x = centerX + (dot(v, basis.right) / denominator) * scaleX;

          const y = centerY - (dot(v, basis.up) / denominator) * scaleY;

          if (!Number.isFinite(x) || !Number.isFinite(y)) {
            drawing = false;
            continue;
          }

          if (!drawing) {
            ctx.moveTo(x, y);
            drawing = true;
          } else {
            ctx.lineTo(x, y);
          }
        }

        ctx.stroke();
      }

      ctx.restore();
    }

    // 地平線・目盛り線の共通色
    const gridLineAlpha = {
      off: 0,
      dim: 0.2,
      normal: 0.4,
      bright: 0.8,
    }[gridLineBrightness];

    const gridLineColor = `rgba(
      ${Math.round(160 - 125 * dayMix)},
      ${Math.round(180 - 125 * dayMix)},
      ${Math.round(200 - 120 * dayMix)},
      ${gridLineAlpha}
    )`;

    // 地平線を描画
    if (!starOnlyMode) {
      ctx.save();
      ctx.strokeStyle = gridLineColor;
      // 地平線の透明度（プラネタリウム、宇宙遊泳共通。
      // 意図的に非表示にする場合は、0.0）
      ctx.globalAlpha = 0.0;
      // 地平線の太さ（プラネタリウム、宇宙遊泳共通。
      // 意図的に非表示にする場合は、0.0）
      ctx.lineWidth = 0.0;

      // 前回の描画パスを引き継がない
      ctx.beginPath();

      let horizonDrawing = false;

      for (let az = 0; az <= 360; az += 1) {
        const point = projectDirection(az, 0, basis, minDot);

        if (!point) {
          horizonDrawing = false;
          continue;
        }

        const x = centerX + point.x * scaleX;
        const y = centerY + point.y * scaleY;

        if (!Number.isFinite(x) || !Number.isFinite(y)) {
          horizonDrawing = false;
          continue;
        }

        if (!horizonDrawing) {
          ctx.moveTo(x, y);
          horizonDrawing = true;
        } else {
          ctx.lineTo(x, y);
        }
      }

      ctx.stroke();

      ctx.restore();
    }

    // 地平座標の目盛り線
    ctx.save();

    ctx.strokeStyle = gridLineColor;
    ctx.lineWidth = 0.7;

    // 高度線：10°刻み（地平線の0°は既存の線を使用）
    if (!starOnlyMode) {
      for (let alt = 10; alt <= 80; alt += 10) {
        let drawing = false;

        ctx.beginPath();

        for (let az = 0; az <= 360; az += 1) {
          const point = projectDirection(az, alt, basis, minDot);

          if (!point) {
            drawing = false;
            continue;
          }

          const x = centerX + point.x * scaleX;
          const y = centerY + point.y * scaleY;

          if (!Number.isFinite(x) || !Number.isFinite(y)) {
            drawing = false;
            continue;
          }

          if (!drawing) {
            ctx.moveTo(x, y);
            drawing = true;
          } else {
            ctx.lineTo(x, y);
          }
        }

        ctx.stroke();
      }
    }

    // 方位角線：30°刻み
    // 北・東・南・西の線は既存の方位表示を活用する
    if (!starOnlyMode) {
      for (let az = 0; az < 360; az += 30) {
        let drawing = false;

        ctx.beginPath();

        for (let alt = 0; alt <= 90; alt += 1) {
          const point = projectDirection(az, alt, basis, minDot);

          if (!point) {
            drawing = false;
            continue;
          }

          const x = centerX + point.x * scaleX;
          const y = centerY + point.y * scaleY;

          if (!Number.isFinite(x) || !Number.isFinite(y)) {
            drawing = false;
            continue;
          }

          if (!drawing) {
            ctx.moveTo(x, y);
            drawing = true;
          } else {
            ctx.lineTo(x, y);
          }
        }

        ctx.stroke();
      }
    }

    ctx.restore();

    // 黄道を描画
    // 黄道傾斜角：約23.4393°
    if (!starOnlyMode && eclipticLineVisible) {
      ctx.save();

      ctx.strokeStyle = "rgba(210, 185, 100, 0.55)";
      ctx.lineWidth = 0.8;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();

      const eclipticObliquity = (23.4393 * Math.PI) / 180;
      let eclipticDrawing = false;

      // 黄経0°～360°を1°刻みで計算
      for (let lambdaDeg = 0; lambdaDeg <= 360; lambdaDeg += 1) {
        const lambda = (lambdaDeg * Math.PI) / 180;

        // 黄道座標から赤道座標（赤経・赤緯）へ変換
        const ra = Math.atan2(
          Math.sin(lambda) * Math.cos(eclipticObliquity),
          Math.cos(lambda),
        );

        const dec = Math.asin(Math.sin(lambda) * Math.sin(eclipticObliquity));

        const raDeg = ((ra * 180) / Math.PI + 360) % 360;
        const decDeg = (dec * 180) / Math.PI;

        // 赤道座標から地平座標へ変換
        const horizontal = equatorialToHorizontalVector(raDeg, decDeg, lstDeg);

        const azDeg =
          ((Math.atan2(horizontal.x, horizontal.y) * 180) / Math.PI + 360) % 360;

        const altDeg =
          (Math.asin(Math.max(-1, Math.min(1, horizontal.z))) * 180) / Math.PI;

        // 現在の星図と同じ投影方式で描画位置を求める
        const point = projectDirection(azDeg, altDeg, basis, minDot);

        if (!point) {
          eclipticDrawing = false;
          continue;
        }

        const x = centerX + point.x * scaleX;
        const y = centerY + point.y * scaleY;

        if (!Number.isFinite(x) || !Number.isFinite(y)) {
          eclipticDrawing = false;
          continue;
        }

        if (!eclipticDrawing) {
          ctx.moveTo(x, y);
          eclipticDrawing = true;
        } else {
          ctx.lineTo(x, y);
        }
      }

      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 地平線上の東西南北・中間方位を表示
    const directions = [
      { az: 0, label: "北", primary: true },
      { az: 45, label: "北東" },
      { az: 90, label: "東", primary: true },
      { az: 135, label: "南東" },
      { az: 180, label: "南", primary: true },
      { az: 225, label: "南西" },
      { az: 270, label: "西", primary: true },
      { az: 315, label: "北西" },
    ];

    ctx.font = 'bold 16px "Meiryo", sans-serif';
    ctx.fillStyle = "#FFD700";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    for (const direction of directions) {
      const point = projectDirection(direction.az, 0, basis, minDot);

      if (!point) continue;

      const x = centerX + point.x * scaleX;
      const y = centerY + point.y * scaleY;

      // 方位表示の位置
      const labelX = x;
      const labelY = y;

      // 方位表示：半透明の白い丸＋濃紺の文字
      ctx.save();

      const isPrimary = direction.primary;

      // 背景の白い丸
      ctx.beginPath();
      ctx.arc(labelX, labelY, isPrimary ? 13 : 10, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
      ctx.fill();

      // 方位の文字
      ctx.font = isPrimary
        ? 'bold 16px "Meiryo", sans-serif'
        : 'bold 8px "Meiryo", sans-serif';

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgb(6, 7, 64)";
      ctx.fillText(direction.label, labelX, labelY);

      ctx.restore();
    }

    // 天頂の表示
    const zenithPoint = projectDirection(0, 90, basis, minDot);

    if (zenithPoint) {
      const zenithX = centerX + zenithPoint.x * scaleX;
      const zenithY = centerY + zenithPoint.y * scaleY;

      ctx.save();

      // 半透明の白い丸
      ctx.beginPath();
      ctx.arc(zenithX, zenithY, 28, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
      ctx.fill();

      // 「天頂」の文字
      ctx.font = 'bold 18px "Meiryo", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgb(6, 7, 64)";
      ctx.fillText("天頂", zenithX, zenithY);

      ctx.restore();
    }

    if (dataLoaded) {
      // 星座線の表示基準（拡大率によって変える）
      let constellationMagLimit;

      if (fieldOfViewDeg > 75) {
        constellationMagLimit = null; // 星座線なし
      } else if (fieldOfViewDeg > 65) {
        constellationMagLimit = 1.5; // 1等星をもつ星座
      } else if (fieldOfViewDeg > 55) {
        constellationMagLimit = 2.5; // 2等星をもつ星座まで追加
      } else {
        constellationMagLimit = 6.5; // すべての星座
      }

      const starById = new Map(stars.map((star) => [star.id, star]));

      // ==========================================
      // 宇宙遊泳：星座の自動発見判定
      // ==========================================

      if (
        starOnlyMode &&
        fieldOfViewDeg <= SPACE_SWIM_DISCOVERY_MAX_FOV &&
        constellationLineAnimationPhase !== "drawing"
      ) {
        const now = Date.now();

        // 一定間隔で発見候補を調べる
        if (
          now - spaceSwimLastDiscoveryCheckTime >=
          SPACE_SWIM_DISCOVERY_INTERVAL
        ) {
          spaceSwimLastDiscoveryCheckTime = now;

          let bestConstellation = null;
          let nearestCenterDistance = Infinity;

          const centerLimit =
            (Math.min(canvasWidth, canvasHeight) / 2) *
            SPACE_SWIM_DISCOVERY_CENTER_RATIO;

          // すべての星座を調べる
          for (const constellation of constellations) {
            // 発見済みの星座は対象外
            if (
              spaceSwimDiscoveredConstellationIds.has(
                constellation.id,
              )
            ) {
              continue;
            }

            // 星座を構成する恒星を取得
            const memberIds = new Set(
              constellation.segments.flat(),
            );

            if (memberIds.size === 0) continue;

            const visiblePoints = [];

            // 画面内に見えている構成星を調べる
            for (const id of memberIds) {
              const star = starById.get(id);
              if (!star) {
                continue;
              }

              const projected = getCachedProjectedStar(star);
              if (!projected) {
                continue;
              }

              const x = centerX + projected.x * scaleX;
              const y = centerY + projected.y * scaleY;

              if (
                x < 0 ||
                x > canvasWidth ||
                y < 0 ||
                y > canvasHeight
              ) {
                continue;
              }

              visiblePoints.push({ x, y });
            }

            // 星座の構成星が十分に見えているか確認
            const visibleRatio =
              visiblePoints.length / memberIds.size;

            if (
              visibleRatio <
              SPACE_SWIM_DISCOVERY_VISIBLE_RATIO
            ) {
              continue;
            }

            // 見えている構成星の中心位置を計算
            const centerOfConstellation = {
              x:
                visiblePoints.reduce(
                  (sum, point) => sum + point.x,
                  0,
                ) / visiblePoints.length,
              y:
                visiblePoints.reduce(
                  (sum, point) => sum + point.y,
                  0,
                ) / visiblePoints.length,
            };

            // 画面中央からの距離
            const distance = Math.hypot(
              centerOfConstellation.x - centerX,
              centerOfConstellation.y - centerY,
            );

            // 中央付近にある星座のうち、最も近いものを選ぶ
            if (
              distance <= centerLimit &&
              distance < nearestCenterDistance
            ) {
              nearestCenterDistance = distance;
              bestConstellation = constellation;
            }
          }

          // 最も中央に近い星座を一つだけ発見
          if (bestConstellation) {
            startConstellationLineAnimation(
              bestConstellation,
              true,
            );
          }
        }
      }

      // ==========================================
      // 宇宙遊泳：アステリズムの自動発見判定
      // ==========================================

      if (
        starOnlyMode &&
        fieldOfViewDeg <= SPACE_SWIM_ASTERISM_DISCOVERY_MAX_FOV &&
        constellationLineAnimationPhase !== "drawing" &&
        asterismLineAnimationFrame === null
      ) {
        const now = Date.now();

        // 一定間隔で発見候補を調べる
        if (
          now - spaceSwimLastAsterismDiscoveryCheckTime >=
          SPACE_SWIM_ASTERISM_DISCOVERY_INTERVAL
        ) {
          spaceSwimLastAsterismDiscoveryCheckTime = now;

          let bestAsterism = null;
          let nearestCenterDistance = Infinity;

          const centerLimit =
            (Math.min(canvasWidth, canvasHeight) / 2) *
            SPACE_SWIM_ASTERISM_DISCOVERY_CENTER_RATIO;

          // すべてのアステリズムを調べる
          for (const asterism of asterisms) {
            // 発見済みのアステリズムは対象外
            if (
              spaceSwimDiscoveredAsterismIds.has(
                asterism.id,
              )
            ) {
              continue;
            }

            // アステリズムを構成する恒星を取得
            const memberIds = new Set(
              asterism.segments.flat(),
            );

            if (memberIds.size === 0) continue;

            const visiblePoints = [];

            // 画面内に見えている構成星を調べる
            for (const id of memberIds) {
              const star = starById.get(id);
              if (!star) continue;

              const projected = getCachedProjectedStar(star);
              if (!projected) continue;

              const x = centerX + projected.x * scaleX;
              const y = centerY + projected.y * scaleY;

              if (
                x < 0 ||
                x > canvasWidth ||
                y < 0 ||
                y > canvasHeight
              ) {
                continue;
              }

              visiblePoints.push({ x, y });
            }

            // 構成星が十分に見えているか確認
            const visibleRatio =
              visiblePoints.length / memberIds.size;

            if (
              visibleRatio <
              SPACE_SWIM_ASTERISM_DISCOVERY_VISIBLE_RATIO
            ) {
              continue;
            }

            // 見えている構成星の中心位置を計算
            const centerOfAsterism = {
              x:
                visiblePoints.reduce(
                  (sum, point) => sum + point.x,
                  0,
                ) / visiblePoints.length,
              y:
                visiblePoints.reduce(
                  (sum, point) => sum + point.y,
                  0,
                ) / visiblePoints.length,
            };

            // 画面中央からの距離
            const distance = Math.hypot(
              centerOfAsterism.x - centerX,
              centerOfAsterism.y - centerY,
            );

            // 中央付近にある候補のうち、最も近いものを選ぶ
            if (
              distance <= centerLimit &&
              distance < nearestCenterDistance
            ) {
              nearestCenterDistance = distance;
              bestAsterism = asterism;
            }
          }

          // 最も中央に近いアステリズムを一つだけ発見
          if (bestAsterism) {
            startAsterismLineAnimation(
              bestAsterism,
              true,
            );
          }
        }
      }

      // 現在の視野角で表示対象となる星座を収集
      const visibleConstellationIds = new Set();

      if (constellationMagLimit !== null) {
        for (const constellation of constellations) {
          const memberIds = new Set(constellation.segments.flat());

          let brightestMag = Infinity;

          for (const id of memberIds) {
            const star = starById.get(id);

            if (star && star.mag != null && Number.isFinite(Number(star.mag))) {
              brightestMag = Math.min(brightestMag, Number(star.mag));
            }
          }

          if (brightestMag < constellationMagLimit) {
            visibleConstellationIds.add(constellation.id);
          }
        }
      }

      // アステリズムをフェード対象に追加
      if (fieldOfViewDeg <= 95) {
        for (const asterism of asterisms) {
          visibleConstellationIds.add(`asterism:${asterism.id}`);
        }
      }

      // 星座ごとのフェード状態を更新
      updateConstellationFadeStates(visibleConstellationIds);

      // ==========================================
      // 春の大曲線専用：滑らかな曲線と柔らかなグロー
      // ==========================================

      function drawSpringArc(ctx, asterism, opacity, progress = 1) {
        // 星を接続順に並べる
        const starIds = [];

        for (const segment of asterism.segments) {
          if (starIds.length === 0) {
            starIds.push(segment[0]);
          }

          if (starIds[starIds.length - 1] !== segment[0]) {
            starIds.push(segment[0]);
          }

          starIds.push(segment[1]);
        }

        // 星の位置を投影
        const points = [];

        for (const id of starIds) {
          const star = starById.get(id);
          if (!star) return;

          const projected = getCachedProjectedStar(star, -0.999999);

          if (!projected) return;

          points.push({
            x: centerX + projected.x * scaleX,
            y: centerY + projected.y * scaleY,
          });
        }

        if (points.length < 2) return;

        // Catmull-Rom曲線を生成
        const curvePoints = [points[0]];

        for (let i = 0; i < points.length - 1; i++) {
          const p0 = points[Math.max(0, i - 1)];
          const p1 = points[i];
          const p2 = points[i + 1];
          const p3 = points[Math.min(points.length - 1, i + 2)];

          // ミザール → アルカイドをわずかに左へ膨らませる
          if (i === 1) {
            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const length = Math.hypot(dx, dy);

            // 星と星の間隔に比例した膨らみ量
            const bulge = length * 0.08;

            const controlX = (p1.x + p2.x) / 2 - (dy / length) * bulge;

            const controlY = (p1.y + p2.y) / 2 + (dx / length) * bulge;

            for (let step = 1; step <= 12; step++) {
              const t = step / 12;
              const invT = 1 - t;

              curvePoints.push({
                x: invT * invT * p1.x + 2 * invT * t * controlX + t * t * p2.x,

                y: invT * invT * p1.y + 2 * invT * t * controlY + t * t * p2.y,
              });
            }

            continue;
          }

          // アルカイド → アークトゥルスを少し左へ膨らませる
          if (i === 2) {
            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const length = Math.hypot(dx, dy);

            // 星と星の間隔に比例した膨らみ量
            const bulge = length * 0.04;

            const controlX = (p1.x + p2.x) / 2 - (dy / length) * bulge;

            const controlY = (p1.y + p2.y) / 2 + (dx / length) * bulge;

            for (let step = 1; step <= 12; step++) {
              const t = step / 12;
              const invT = 1 - t;

              curvePoints.push({
                x: invT * invT * p1.x + 2 * invT * t * controlX + t * t * p2.x,

                y: invT * invT * p1.y + 2 * invT * t * controlY + t * t * p2.y,
              });
            }

            continue;
          }

          // それ以外は滑らかなCatmull-Rom曲線
          for (let step = 1; step <= 12; step++) {
            const t = step / 12;
            const t2 = t * t;
            const t3 = t2 * t;

            curvePoints.push({
              x:
                0.5 *
                (2 * p1.x +
                  (-p0.x + p2.x) * t +
                  (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
                  (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),

              y:
                0.5 *
                (2 * p1.y +
                  (-p0.y + p2.y) * t +
                  (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
                  (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
            });
          }
        }

        // 曲線全体の長さ
        let totalLength = 0;

        for (let i = 1; i < curvePoints.length; i++) {
          totalLength += Math.hypot(
            curvePoints[i].x - curvePoints[i - 1].x,
            curvePoints[i].y - curvePoints[i - 1].y,
          );
        }

        if (totalLength <= 0) return;

        // アニメーション時の描画範囲
        const remainingLimit = totalLength * Math.max(0, Math.min(1, progress));

        // 曲線を指定した長さまで描画
        function strokeCurve(lineWidth, alpha, blur) {
          let remaining = remainingLimit;
          if (remaining <= 0) return;

          ctx.beginPath();
          ctx.moveTo(curvePoints[0].x, curvePoints[0].y);

          for (let i = 1; i < curvePoints.length; i++) {
            const a = curvePoints[i - 1];
            const b = curvePoints[i];

            const length = Math.hypot(b.x - a.x, b.y - a.y);

            if (length <= 0) continue;

            const drawLength = Math.min(length, remaining);
            const ratio = drawLength / length;

            ctx.lineTo(a.x + (b.x - a.x) * ratio, a.y + (b.y - a.y) * ratio);

            remaining -= drawLength;

            if (drawLength < length) break;
          }

          ctx.lineWidth = lineWidth;
          ctx.globalAlpha = opacity * alpha;
          ctx.shadowColor = "rgba(255, 105, 180, 0.8)";
          ctx.shadowBlur = blur;

          ctx.stroke();
        }

        ctx.save();

        ctx.strokeStyle = "#FF69B4";
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        // 外側の柔らかな光
        strokeCurve(12, 0.18, 18);

        // 中間の光
        strokeCurve(7, 0.14, 10);

        // 中心のピンク色の線
        // strokeCurve(asterism.lineWidth || 2.7, 0.72, 3);

        ctx.restore();
      }

      // ==========================================
      // 秋の大曲線専用：滑らかな曲線と柔らかなオレンジ色のグロー
      // ==========================================

      function drawAutumnArc(ctx, asterism, opacity, progress = 1) {
        // 星を接続順に並べる
        const starIds = [];

        for (const segment of asterism.segments) {
          if (starIds.length === 0) {
            starIds.push(segment[0]);
          }

          if (starIds[starIds.length - 1] !== segment[0]) {
            starIds.push(segment[0]);
          }

          starIds.push(segment[1]);
        }

        // 星の位置を投影
        const points = [];

        for (const id of starIds) {
          const star = starById.get(id);
          if (!star) return;

          const projected = getCachedProjectedStar(star, -0.999999);

          if (!projected) return;

          points.push({
            x: centerX + projected.x * scaleX,
            y: centerY + projected.y * scaleY,
          });
        }

        if (points.length < 2) return;

        // Catmull-Rom曲線を生成
        const curvePoints = [points[0]];

        for (let i = 0; i < points.length - 1; i++) {
          const p0 = points[Math.max(0, i - 1)];
          const p1 = points[i];
          const p2 = points[i + 1];
          const p3 = points[Math.min(points.length - 1, i + 2)];

          for (let step = 1; step <= 12; step++) {
            const t = step / 12;
            const t2 = t * t;
            const t3 = t2 * t;

            curvePoints.push({
              x:
                0.5 *
                (2 * p1.x +
                  (-p0.x + p2.x) * t +
                  (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
                  (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),

              y:
                0.5 *
                (2 * p1.y +
                  (-p0.y + p2.y) * t +
                  (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
                  (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
            });
          }
        }

        // 曲線全体の長さ
        let totalLength = 0;

        for (let i = 1; i < curvePoints.length; i++) {
          totalLength += Math.hypot(
            curvePoints[i].x - curvePoints[i - 1].x,
            curvePoints[i].y - curvePoints[i - 1].y,
          );
        }

        if (totalLength <= 0) return;

        // アニメーション時の描画範囲
        const remainingLimit =
          totalLength * Math.max(0, Math.min(1, progress));

        // 曲線を指定した長さまで描画
        function strokeCurve(lineWidth, alpha, blur) {
          let remaining = remainingLimit;
          if (remaining <= 0) return;

          ctx.beginPath();
          ctx.moveTo(curvePoints[0].x, curvePoints[0].y);

          for (let i = 1; i < curvePoints.length; i++) {
            const a = curvePoints[i - 1];
            const b = curvePoints[i];

            const length = Math.hypot(b.x - a.x, b.y - a.y);

            if (length <= 0) continue;

            const drawLength = Math.min(length, remaining);
            const ratio = drawLength / length;

            ctx.lineTo(
              a.x + (b.x - a.x) * ratio,
              a.y + (b.y - a.y) * ratio,
            );

            remaining -= drawLength;

            if (drawLength < length) break;
          }

          ctx.lineWidth = lineWidth;
          ctx.globalAlpha = opacity * alpha;
          ctx.shadowColor = "rgba(232, 117, 50, 0.8)";
          ctx.shadowBlur = blur;

          ctx.stroke();
        }

        ctx.save();

        ctx.strokeStyle = asterism.lineColor || "#E87532";
        ctx.lineCap = "round";
        ctx.setLineDash(
          asterism.lineStyle === "dashed" ? [3, 7] : [],
        );
        ctx.lineJoin = "round";

        // 外側の柔らかな光
        strokeCurve(12, 0.18, 18);

        // 中間の光
        strokeCurve(7, 0.14, 10);

        // 中心のオレンジ色の線
        // strokeCurve(asterism.lineWidth || 1.3, 0.82, 3);

        ctx.restore();
      }

      if (!starOnlyMode) {
        // ==========================================
        // アステリズム（特別な星の並び）を描画
        // ==========================================

        if (constellationLinesVisible) {
          // 春の大曲線を先に描画
          const springArc = asterisms.find((a) => a.id === "spring-arc");

          if (springArc) {
            const state = constellationFadeStates.get(`asterism:${springArc.id}`);

            if (
              state &&
              state.opacity > 0 &&
              !(
                springArc.id === selectedAsterismId &&
                asterismAnimationProgress < 1
              )
            ) {
              drawSpringArc(ctx, springArc, state.opacity);
            }
          }

          // 秋の大曲線を描画
          const autumnArc = asterisms.find((a) => a.id === "autumn-arc");

          if (autumnArc) {
            const state = constellationFadeStates.get(`asterism:${autumnArc.id}`);

            if (
              state &&
              state.opacity > 0 &&
              !(
                autumnArc.id === selectedAsterismId &&
                asterismAnimationProgress < 1
              )
            ) {
              drawAutumnArc(ctx, autumnArc, state.opacity);
            }
          }

          for (const asterism of asterisms) {

            if (
              asterism.id === selectedAsterismId &&
              asterismAnimationProgress < 1
            ) {
              continue;
            }

            // アステリズムのフェード状態を取得
            const state = constellationFadeStates.get(`asterism:${asterism.id}`);

            if (!state || state.opacity <= 0) continue;

            ctx.save();

            ctx.beginPath();

            ctx.strokeStyle = asterism.lineColor || "#FFD700";

            ctx.lineWidth = asterism.lineWidth || 1.8;

            ctx.lineCap = "round";

            ctx.setLineDash(asterism.lineStyle === "dashed" ? [3, 7] : []);

            // フェードイン・フェードアウト
            ctx.globalAlpha = state.opacity;

            for (const segment of asterism.segments) {
              if (asterism.id === "spring-arc" || asterism.id === "autumn-arc") continue;

              const starA = starById.get(segment[0]);
              const starB = starById.get(segment[1]);

              if (!starA || !starB) continue;

              const clipped = projectLineSegment(
                starA,
                starB,
                lstDeg,
                basis,
                minDot,
              );

              if (!clipped) continue;

              const pointA = clipped.pointA;
              const pointB = clipped.pointB;

              ctx.moveTo(
                centerX + pointA.x * scaleX,
                centerY + pointA.y * scaleY,
              );

              ctx.lineTo(
                centerX + pointB.x * scaleX,
                centerY + pointB.y * scaleY,
              );
            }

            ctx.stroke();

            ctx.restore();
          }
        }

        // 星座ごとの透明度に応じて星座線を描画
        for (const constellation of constellations) {
          // 星座線の非表示中は通常の星座線を描かない
          if (!constellationLinesVisible) continue;

          // アニメーション中の星座は通常描画から除外
          if (
            constellationLineAnimationPhase === "drawing" &&
            constellation.id === selectedConstellationId
          )
            continue;

          const state = constellationFadeStates.get(constellation.id);

          if (!state || state.opacity <= 0) continue;

          ctx.globalAlpha = state.opacity;

          ctx.beginPath();
          ctx.strokeStyle = constellation.lineColor || "#FF3CC8";
          ctx.lineWidth = 0.75;

          for (const segment of constellation.segments) {
            const starA = starById.get(segment[0]);
            const starB = starById.get(segment[1]);

            if (!starA || !starB) continue;

            const clipped = projectLineSegment(
              starA,
              starB,
              lstDeg,
              basis,
              minDot,
            );

            if (!clipped) continue;

            const pointA = clipped.pointA;
            const pointB = clipped.pointB;

            ctx.moveTo(centerX + pointA.x * scaleX, centerY + pointA.y * scaleY);

            ctx.lineTo(centerX + pointB.x * scaleX, centerY + pointB.y * scaleY);
          }

          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        // 星座線の非表示中に発見済みの星座を描画
        if (!constellationLinesVisible) {
          for (const constellation of constellations) {
            if (!discoveredConstellationIds.has(constellation.id)) continue;

            ctx.beginPath();
            ctx.strokeStyle = constellation.lineColor || "#FF3CC8";
            ctx.lineWidth = 0.75;
            ctx.globalAlpha = 1;

            for (const segment of constellation.segments) {
              const starA = starById.get(segment[0]);
              const starB = starById.get(segment[1]);

              if (!starA || !starB) {
                continue;
              }

              const pointA = getCachedProjectedStar(starA);
              const pointB = getCachedProjectedStar(starB);

              if (!pointA || !pointB) {
                continue;
              }
              ctx.moveTo(
                centerX + pointA.x * scaleX,
                centerY + pointA.y * scaleY,
              );

              ctx.lineTo(
                centerX + pointB.x * scaleX,
                centerY + pointB.y * scaleY,
              );
            }

            ctx.stroke();
            ctx.globalAlpha = 1;
          }
        }

        // ==========================================
        // 宇宙遊泳：発見済み星座線を常時表示
        // ==========================================

        // 発見済み星座線を表示
        if (starOnlyMode) {
          for (const constellation of constellations) {
            if (
              !spaceSwimDiscoveredConstellationIds.has(
                constellation.id,
              ) &&
              !(
                constellationLineAnimationPhase === "drawing" &&
                constellation.id === selectedConstellationId
              )
            ) {
              continue;
            }

            const projectedSegments = [];


            for (const segment of constellation.segments) {
              const starA = starById.get(segment[0]);
              const starB = starById.get(segment[1]);

              if (!starA || !starB) continue;

              // 視野境界で線分を切り取って投影
              const clipped = projectLineSegment(
                starA,
                starB,
                lstDeg,
                basis,
                minDot,
              );

              if (!clipped) continue;

              const ax = centerX + clipped.pointA.x * scaleX;
              const ay = centerY + clipped.pointA.y * scaleY;
              const bx = centerX + clipped.pointB.x * scaleX;
              const by = centerY + clipped.pointB.y * scaleY;

              const length = Math.hypot(bx - ax, by - ay);

              if (length === 0) continue;

              projectedSegments.push({
                ax,
                ay,
                bx,
                by,
                length,
              });
            }


            const totalLength = projectedSegments.reduce(
              (sum, segment) => sum + segment.length,
              0,
            );

            if (totalLength <= 0) continue;

            const isDrawing =
              constellationLineAnimationPhase === "drawing" &&
              constellation.id === selectedConstellationId;

            let remainingLength =
              totalLength *
              (isDrawing ? constellationAnimationProgress : 1);

            ctx.save();
            ctx.beginPath();
            ctx.strokeStyle =
              constellation.lineColor || "#FF3CC8";
            ctx.lineWidth = 0.75;
            ctx.globalAlpha = 1;

            for (const segment of projectedSegments) {
              if (remainingLength <= 0) break;

              const drawLength = Math.min(
                segment.length,
                remainingLength,
              );

              const ratio = drawLength / segment.length;

              ctx.moveTo(segment.ax, segment.ay);
              ctx.lineTo(
                segment.ax + (segment.bx - segment.ax) * ratio,
                segment.ay + (segment.by - segment.ay) * ratio,
              );

              remainingLength -= drawLength;
            }

            ctx.stroke();
            ctx.restore();
          }
        }

        // 星座線の非表示中に発見済みのアステリズムを描画
        if (!constellationLinesVisible) {
          for (const asterism of asterisms) {
            if (!discoveredAsterismIds.has(asterism.id)) continue;

            // 春の大曲線は滑らかな曲線で描画
            if (asterism.id === "spring-arc") {
              drawSpringArc(ctx, asterism, 1);

              continue;
            }

            // 秋の大曲線は滑らかな曲線で描画
            if (asterism.id === "autumn-arc") {
              drawAutumnArc(ctx, asterism, 1);

              continue;
            }

            // それ以外のアステリズムを表現する線は直線で描画
            ctx.beginPath();
            ctx.strokeStyle = asterism.lineColor || "#439F85";
            ctx.lineWidth = asterism.lineWidth || 1.8;
            ctx.lineCap = "round";
            ctx.setLineDash(asterism.lineStyle === "dashed" ? [3, 7] : []);
            ctx.globalAlpha = 1;

            for (const segment of asterism.segments) {
              const starA = starById.get(segment[0]);
              const starB = starById.get(segment[1]);

              if (!starA || !starB) continue;

              const clipped = projectLineSegment(
                starA,
                starB,
                lstDeg,
                basis,
                minDot,
              );

              if (!clipped) continue;

              const pointA = clipped.pointA;
              const pointB = clipped.pointB;

              ctx.moveTo(
                centerX + pointA.x * scaleX,
                centerY + pointA.y * scaleY,
              );

              ctx.lineTo(
                centerX + pointB.x * scaleX,
                centerY + pointB.y * scaleY,
              );
            }

            ctx.stroke();
            ctx.globalAlpha = 1;
          }
        }

        // 選択したアステリズムの線をアニメーション描画
        if (
          (starOnlyMode || !constellationLinesVisible || selectedAsterismId !== null) &&
          selectedAsterismId !== null &&
          asterismAnimationProgress < 1
        ) {
          const selectedAsterism = asterisms.find(
            (asterism) => asterism.id === selectedAsterismId,
          );

          if (selectedAsterism) {
            // 春の大曲線は滑らかな曲線でアニメーション描画
            if (selectedAsterism.id === "spring-arc") {
              drawSpringArc(ctx, selectedAsterism, 1, asterismAnimationProgress);
            }

            // 秋の大曲線は滑らかな曲線でアニメーション描画
            if (selectedAsterism.id === "autumn-arc") {
              drawAutumnArc(
                ctx,
                selectedAsterism,
                1,
                asterismAnimationProgress,
              );
            }

            // 春・秋の大曲線以外は従来どおり直線で描画
            if (
              selectedAsterism.id !== "spring-arc" &&
              selectedAsterism.id !== "autumn-arc"
            ) {
              // アステリズムを表現する線を配列順に投影
              const projectedSegments = [];

              for (const segment of selectedAsterism.segments) {
                const starA = starById.get(segment[0]);
                const starB = starById.get(segment[1]);

                if (!starA || !starB) continue;
                if (starA.id === starB.id) continue;

                const pointA = getCachedProjectedStar(starA);
                const pointB = getCachedProjectedStar(starB);

                if (!pointA || !pointB) continue;

                const ax = centerX + pointA.x * scaleX;
                const ay = centerY + pointA.y * scaleY;
                const bx = centerX + pointB.x * scaleX;
                const by = centerY + pointB.y * scaleY;

                const length = Math.hypot(bx - ax, by - ay);

                if (length === 0) continue;

                projectedSegments.push({
                  ax,
                  ay,
                  bx,
                  by,
                  length,
                });
              }

              const totalLength = projectedSegments.reduce(
                (sum, segment) => sum + segment.length,
                0,
              );

              if (totalLength > 0) {
                let remainingLength =
                  totalLength * asterismAnimationProgress;

                ctx.strokeStyle = selectedAsterism.lineColor || "#439F85";
                ctx.lineWidth = selectedAsterism.lineWidth || 1.8;
                ctx.lineCap = "round";
                ctx.setLineDash(
                  selectedAsterism.lineStyle === "dashed" ? [3, 7] : [],
                );
                ctx.globalAlpha = 1;

                // 配列順に一本ずつ描画
                for (const segment of projectedSegments) {
                  if (remainingLength <= 0) break;

                  const drawLength = Math.min(segment.length, remainingLength);

                  const ratio = drawLength / segment.length;

                  const endX = segment.ax + (segment.bx - segment.ax) * ratio;

                  const endY = segment.ay + (segment.by - segment.ay) * ratio;

                  ctx.beginPath();
                  ctx.moveTo(segment.ax, segment.ay);
                  ctx.lineTo(endX, endY);
                  ctx.stroke();

                  remainingLength -= drawLength;
                }
                ctx.globalAlpha = 1;
              }
            }
          }
        }

        ctx.setLineDash([]);

        // 選択した星座線のアニメーション描画
        if (
          constellationLineAnimationPhase === "drawing" &&
          selectedConstellationId !== null
        ) {
          const selectedConstellation = constellations.find(
            (constellation) => constellation.id === selectedConstellationId,
          );

          if (selectedConstellation) {
            // 星座線を配列順に投影
            const projectedSegments = [];

            for (const segment of selectedConstellation.segments) {
              const starA = starById.get(segment[0]);
              const starB = starById.get(segment[1]);

              if (!starA || !starB) continue;
              if (starA.id === starB.id) continue;

              const pointA = getCachedProjectedStar(starA);

              const pointB = getCachedProjectedStar(starB);

              if (!pointA || !pointB) continue;

              const ax = centerX + pointA.x * scaleX;
              const ay = centerY + pointA.y * scaleY;
              const bx = centerX + pointB.x * scaleX;
              const by = centerY + pointB.y * scaleY;

              const length = Math.hypot(bx - ax, by - ay);

              if (length === 0) continue;

              projectedSegments.push({
                ax,
                ay,
                bx,
                by,
                length,
              });
            }

            const totalLength = projectedSegments.reduce(
              (sum, segment) => sum + segment.length,
              0,
            );

            if (totalLength > 0) {
              let remainingLength = totalLength * constellationAnimationProgress;

              ctx.strokeStyle = selectedConstellation.lineColor || "#FF3CC8";
              ctx.lineWidth = 0.75;
              ctx.globalAlpha = 1;

              // 配列順に一本ずつ描画
              for (const segment of projectedSegments) {
                if (remainingLength <= 0) break;

                const drawLength = Math.min(segment.length, remainingLength);

                const ratio = drawLength / segment.length;

                const endX = segment.ax + (segment.bx - segment.ax) * ratio;

                const endY = segment.ay + (segment.by - segment.ay) * ratio;

                ctx.beginPath();
                ctx.moveTo(segment.ax, segment.ay);
                ctx.lineTo(endX, endY);
                ctx.stroke();

                remainingLength -= drawLength;
              }

              ctx.globalAlpha = 1;
            }
          }
        }
      }

      // ==========================================
      // 宇宙遊泳：発見済み星座線と描画中の星座線
      // ==========================================

      if (starOnlyMode) {
        for (const constellation of constellations) {
          const isDrawing =
            constellationLineAnimationPhase === "drawing" &&
            constellation.id === selectedConstellationId;

          const isDiscovered =
            spaceSwimDiscoveredConstellationIds.has(
              constellation.id,
            );

          // 描画中でも発見済みでもない星座は対象外
          if (!isDrawing && !isDiscovered) continue;

          // 星座線の各区間を投影
          const projectedSegments = [];

          for (const segment of constellation.segments) {
            const starA = starById.get(segment[0]);
            const starB = starById.get(segment[1]);

            if (!starA || !starB) continue;

            const pointA = getCachedProjectedStar(starA);
            const pointB = getCachedProjectedStar(starB);

            if (!pointA || !pointB) continue;

            const ax = centerX + pointA.x * scaleX;
            const ay = centerY + pointA.y * scaleY;
            const bx = centerX + pointB.x * scaleX;
            const by = centerY + pointB.y * scaleY;

            const length = Math.hypot(bx - ax, by - ay);

            if (length === 0) continue;

            projectedSegments.push({
              ax,
              ay,
              bx,
              by,
              length,
            });
          }

          const totalLength = projectedSegments.reduce(
            (sum, segment) => sum + segment.length,
            0,
          );

          if (totalLength <= 0) continue;

          // 描画中なら進行度に応じた長さにする
          // 発見済みなら全体を表示する
          let remainingLength =
            totalLength *
            (isDrawing ? constellationAnimationProgress : 1);

          ctx.save();
          ctx.beginPath();
          ctx.strokeStyle =
            constellation.lineColor || "#FF3CC8";
          ctx.lineWidth = 0.75;
          ctx.globalAlpha = 1;

          // 星座線を配列順に少しずつ描画
          for (const segment of projectedSegments) {
            if (remainingLength <= 0) break;

            const drawLength = Math.min(
              segment.length,
              remainingLength,
            );

            const ratio = drawLength / segment.length;

            ctx.moveTo(segment.ax, segment.ay);
            ctx.lineTo(
              segment.ax + (segment.bx - segment.ax) * ratio,
              segment.ay + (segment.by - segment.ay) * ratio,
            );

            remainingLength -= drawLength;
          }

          ctx.stroke();
          ctx.restore();
        }
      }


      // ==========================================
      // 宇宙遊泳：発見済みアステリズム線と描画中の線
      // ==========================================

      if (starOnlyMode) {
        for (const asterism of asterisms) {
          const isDrawing =
            asterismLineAnimationFrame !== null &&
            asterism.id === selectedAsterismId;

          const isDiscovered =
            spaceSwimDiscoveredAsterismIds.has(
              asterism.id,
            );

          // 描画中でも発見済みでもない星群は対象外
          if (!isDrawing && !isDiscovered) continue;

          const progress = isDrawing
            ? asterismAnimationProgress
            : 1;

          // 春の大曲線は滑らかな曲線で描画
          if (asterism.id === "spring-arc") {
            drawSpringArc(
              ctx,
              asterism,
              1,
              progress,
            );

            continue;
          }

          // 秋の大曲線も滑らかな曲線で描画
          if (asterism.id === "autumn-arc") {
            drawAutumnArc(
              ctx,
              asterism,
              1,
              progress,
            );

            continue;
          }

          // それ以外のアステリズムは直線で描画
          const projectedSegments = [];

          for (const segment of asterism.segments) {
            const starA = starById.get(segment[0]);
            const starB = starById.get(segment[1]);

            if (!starA || !starB) continue;

            const pointA = getCachedProjectedStar(starA);
            const pointB = getCachedProjectedStar(starB);

            if (!pointA || !pointB) continue;

            const ax = centerX + pointA.x * scaleX;
            const ay = centerY + pointA.y * scaleY;
            const bx = centerX + pointB.x * scaleX;
            const by = centerY + pointB.y * scaleY;

            const length = Math.hypot(
              bx - ax,
              by - ay,
            );

            if (length === 0) continue;

            projectedSegments.push({
              ax,
              ay,
              bx,
              by,
              length,
            });
          }

          const totalLength = projectedSegments.reduce(
            (sum, segment) => sum + segment.length,
            0,
          );

          if (totalLength <= 0) continue;

          // 描画中なら進行度に応じた長さにする
          // 発見済みなら全体を表示する
          let remainingLength = totalLength * progress;

          ctx.save();
          ctx.beginPath();

          ctx.strokeStyle =
            asterism.lineColor || "#439F85";

          ctx.lineWidth = asterism.lineWidth || 1.8;
          ctx.lineCap = "round";
          // アルゴルの五角形だけ点線にする
          ctx.setLineDash(
            asterism.id === "algol-pentagon" ? [3, 7] : [],
          );
          ctx.globalAlpha = 1;

          // 星群の線を配列順に少しずつ描画
          for (const segment of projectedSegments) {
            if (remainingLength <= 0) break;

            const drawLength = Math.min(
              segment.length,
              remainingLength,
            );

            const ratio = drawLength / segment.length;

            ctx.moveTo(segment.ax, segment.ay);
            ctx.lineTo(
              segment.ax +
              (segment.bx - segment.ax) * ratio,
              segment.ay +
              (segment.by - segment.ay) * ratio,
            );

            remainingLength -= drawLength;
          }

          ctx.stroke();
          ctx.restore();
        }
      }

      // ==========================================
      // 恒星を描画
      // ==========================================

      // 星座評価のタップ判定領域を初期化
      constellationRatingHitAreas = [];

      // 星座名のタップ判定領域を初期化
      constellationNameHitAreas = [];

      // アステリズム名のタップ判定領域を初期化
      asterismNameHitAreas = [];

      // 配置済みラベルの領域（星座名・アステリズム名・恒星名で共有）
      const occupiedLabelAreas = [];

      // 恒星名を一時保存する配列
      const starLabels = [];

      for (const star of stars) {
        const projected = getCachedProjectedStar(star);

        if (!projected) continue;

        const x = centerX + projected.x * scaleX;
        const y = centerY + projected.y * scaleY;

        // キャンバスの外にある星は描かない
        if (x < 0 || x > canvasWidth || y < 0 || y > canvasHeight) {
          continue;
        }

        // 星の等級・スペクトル型に応じて色と大きさを決める
        const isPolaris = projected.id === "hip-11767";
        const mag = projected.mag;

        // 視野角に応じて恒星の透明度を制御
        // 等級ごとの表示境界を中心に4度の範囲でフェード

        let fadeThreshold = null;

        if (mag >= 6.5) {
          fadeThreshold = 10;
        } else if (mag >= 5.5) {
          fadeThreshold = 20;
        } else if (mag >= 4.5) {
          fadeThreshold = 30;
        } else if (mag >= 3.5) {
          fadeThreshold = 50;
        } else if (mag >= 2.5) {
          fadeThreshold = 80;
        } else if (mag >= 1.5) {
          fadeThreshold = 90;
        }

        let starOpacity = 1.0;

        if (fadeThreshold !== null) {
          const fadeProgress = Math.max(
            0,
            Math.min(
              1,
              (fadeThreshold + 2 - fieldOfViewDeg) / 4,
            ),
          );

          // 滑らかなフェード
          starOpacity =
            fadeProgress *
            fadeProgress *
            (3 - 2 * fadeProgress);
        }

        // 完全に透明な星は描画しない
        if (starOpacity <= 0) continue;

        // スペクトル型から恒星の色を取得
        const spect = String(star.spect || "")
          .trim()
          .toUpperCase();
        const spectralClass = spect.match(/^[OBAFGKM]/)?.[0] || "";

        const style = window.STAR_STYLE_CONFIG || {};
        let color = style.spectralColors?.[spectralClass] || "#FFFFFF";

        // ▼ てんびん座のズベンエシャマリ（HIP 74785）はわずかに緑色
        if (star.id === "hip-74785") {
          color = "#D8FFD8";
        }

        // 等星の区分に応じて星の半径を決める
        let radius;

        if (mag < 1.5) {
          // 1等星：0等星・マイナス等級も含む
          radius = 4.5;
        } else if (mag < 2.5) {
          // 2等星
          radius = 3.0;
        } else if (mag < 3.5) {
          // 3等星
          radius = 2.0;
        } else if (mag < 4.5) {
          // 4等星
          radius = 1.5;
        } else if (mag < 5.5) {
          // 5等星
          radius = 0.7;
        } else {
          // 6等星
          radius = 0.4;
        }

        // 地平線の透明度と等級フェードを適用
        const groundOpacity =
          groundRenderingEnabled &&
            !starOnlyMode &&
            projected.altitude < 0
            ? 0.1
            : 1.0;

        ctx.save();
        ctx.globalAlpha = groundOpacity * starOpacity;

        // グローの設定
        const glow = style.glow || {};
        const glowEnabled = glow.enabled !== false;

        // 等星の区分に応じてグローの強さを決める
        let glowFactor;

        if (mag < 1.5) {
          // 1等星：0等星・マイナス等級も含む
          glowFactor = 1.5;
        } else if (mag < 2.5) {
          // 2等星
          glowFactor = 1.0;
        } else if (mag < 3.5) {
          // 3等星
          glowFactor = 0.5;
        } else if (mag < 4.5) {
          // 4等星
          glowFactor = 0.3;
        } else if (mag < 5.5) {
          // 5等星
          glowFactor = 0.2;
        } else {
          // 6等星
          glowFactor = 0.1;
        }

        // 星の周囲に控えめな光を描く
        // 1～3等星だけグローを表示
        if (glowEnabled && mag < 3.5) {
          ctx.save();

          // 光の広がり
          // 1等星はグロー範囲を拡大
          const glowScale = mag < 1.5 ? 0.7 : 0.5;

          const glowRadius = (glow.radius ?? 12) * glowScale * glowFactor;

          // 光の強さ
          const glowStrength = 0.8;

          // 星の中心から外側へ自然に透明になるグラデーション
          const glowGradient = ctx.createRadialGradient(
            x,
            y,
            0,
            x,
            y,
            glowRadius,
          );

          glowGradient.addColorStop(0.0, `${color}CC`);
          glowGradient.addColorStop(0.3, `${color}80`);
          glowGradient.addColorStop(0.65, `${color}35`);
          glowGradient.addColorStop(1.0, `${color}00`);

          ctx.globalAlpha = glowStrength * groundOpacity * starOpacity;
          ctx.fillStyle = glowGradient;

          ctx.beginPath();
          ctx.arc(x, y, glowRadius, 0, Math.PI * 2);

          ctx.fill();

          ctx.restore();
        }

        // 1等星の十字形の光芒
        if (mag < 1.5) {
          ctx.save();

          const rayLength = 28;
          const rayWidth = 1.2;

          ctx.globalAlpha = 0.9 * groundOpacity * starOpacity;

          // 短い光芒8本（45度間隔・淡いグラデーション）
          const shortRayLength = 22;
          const shortRayWidth = 0.5;

          ctx.globalAlpha = 0.12 * groundOpacity * starOpacity;
          ctx.lineWidth = shortRayWidth;
          ctx.lineCap = "round";

          for (let i = 0; i < 8; i++) {
            const angle = ((i * 45 + 22.5) * Math.PI) / 180;

            const dx = Math.cos(angle);
            const dy = Math.sin(angle);

            const startX = x + dx * 1.5;
            const startY = y + dy * 1.5;

            const endX = x + dx * shortRayLength;
            const endY = y + dy * shortRayLength;

            const rayGradient = ctx.createLinearGradient(
              startX,
              startY,
              endX,
              endY,
            );

            rayGradient.addColorStop(0.0, `${color}CC`);
            rayGradient.addColorStop(0.35, `${color}80`);
            rayGradient.addColorStop(1.0, `${color}00`);

            ctx.strokeStyle = rayGradient;

            ctx.beginPath();
            ctx.moveTo(startX, startY);
            ctx.lineTo(endX, endY);
            ctx.stroke();
          }

          // 縦方向の光芒
          const verticalGradient = ctx.createLinearGradient(
            x,
            y - rayLength,
            x,
            y + rayLength,
          );

          verticalGradient.addColorStop(0.0, `${color}00`);
          verticalGradient.addColorStop(0.5, `${color}CC`);
          verticalGradient.addColorStop(1.0, `${color}00`);

          ctx.fillStyle = verticalGradient;
          ctx.fillRect(
            x - rayWidth / 2,
            y - rayLength,
            rayWidth,
            rayLength * 2,
          );

          // 横方向の光芒
          const horizontalGradient = ctx.createLinearGradient(
            x - rayLength,
            y,
            x + rayLength,
            y,
          );

          horizontalGradient.addColorStop(0.0, `${color}00`);
          horizontalGradient.addColorStop(0.5, `${color}CC`);
          horizontalGradient.addColorStop(1.0, `${color}00`);

          ctx.fillStyle = horizontalGradient;
          ctx.fillRect(
            x - rayLength,
            y - rayWidth / 2,
            rayLength * 2,
            rayWidth,
          );

          ctx.restore();
        }

        // 星の中心はシャープに描く
        ctx.fillStyle = color;

        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);

        ctx.fill();

        ctx.restore();

        // 拡大率（視野角）に応じて恒星名の表示対象を切り替える
        // 宇宙遊泳モード : 通常プラネタリウムモード
        const shouldShowStarLabel =
          fieldOfViewDeg <= (starOnlyMode ? 40 : 30) &&
          projected.label &&
          projected.label.trim() !== "";

        // 恒星名を一時保存
        if (shouldShowStarLabel && (isPolaris || projected.label)) {
          starLabels.push({
            id: star.id,
            text: isPolaris ? "北極星(ポラリス)" : projected.label,

            // 恒星名表示位置（恒星からの相対座標）
            x: x + 9,
            y: y - 8,
            mag: mag,
          });
        }
      }

      if (!starOnlyMode) {

        // ==========================================
        // 通常モード：恒星名の表示領域を先に確保
        // ==========================================

        if (objectLabelsVisible) {
          const starLabelFontSize =
            9 * CHART_TEXT_SIZES[chartTextSize];

          ctx.save();
          ctx.font =
            `${starLabelFontSize}px "Meiryo", sans-serif`;

          for (const label of starLabels) {
            const textWidth = ctx.measureText(label.text).width;
            const textHeight = starLabelFontSize * 1.3;

            occupiedLabelAreas.push({
              left: label.x,
              right: label.x + textWidth,
              top: label.y - textHeight / 2,
              bottom: label.y + textHeight / 2,
            });
          }

          ctx.restore();
        }

        // 全星座の名前を描画
        for (const constellation of constellations) {
          // 指定視野角（拡大率）より広い場合は星座名を描画しない
          if (fieldOfViewDeg > 50) continue;

          const state = constellationFadeStates.get(constellation.id);

          if (!state || state.opacity <= 0) continue;

          // 星座を構成する恒星の位置を取得
          const memberIds = new Set(constellation.segments.flat());

          const points = [];

          for (const id of memberIds) {
            const star = starById.get(id);
            if (!star) {
              continue;
            }

            const projected = getCachedProjectedStar(star);

            if (!projected) continue;

            points.push({
              x: centerX + projected.x * scaleX,
              y: centerY + projected.y * scaleY,
            });
          }

          if (points.length > 0) {
            // 星座の表示範囲を計算
            const minX = Math.min(...points.map((p) => p.x));
            const maxX = Math.max(...points.map((p) => p.x));
            const minY = Math.min(...points.map((p) => p.y));
            const maxY = Math.max(...points.map((p) => p.y));

            // 星座名の表示位置
            const labelX = minX + (maxX - minX) * 0.5;
            const labelY = minY + (maxY - minY) * 0.5;

            ctx.save();

            const textScale = CHART_TEXT_SIZES[chartTextSize];
            const fontSize = 10 * textScale;
            const paddingY = 5 * textScale;

            ctx.font = `bold ${fontSize}px "Meiryo", sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";

            // 星座名の幅を取得
            const textWidth = ctx.measureText(constellation.name).width;

            // 角丸背景のサイズ
            const paddingX = 5;
            const boxWidth = textWidth + paddingX * 2;
            const boxHeight = fontSize + paddingY * 2;

            // 背景の位置
            const boxX = labelX - boxWidth / 2;
            const boxY = labelY - boxHeight / 2;

            // 星座名の表示領域
            if (objectLabelsVisible) {
              const candidateLabelArea = {
                left: boxX,
                right: boxX + boxWidth,
                top: boxY,
                bottom: boxY + boxHeight,
              };

              // 恒星名や先に配置したラベルと重なるか確認
              const overlaps = occupiedLabelAreas.some(
                (area) =>
                  candidateLabelArea.left < area.right + 4 &&
                  candidateLabelArea.right > area.left - 4 &&
                  candidateLabelArea.top < area.bottom + 3 &&
                  candidateLabelArea.bottom > area.top - 3,
              );

              // 重ならない場合だけ星座名を表示
              if (!overlaps) {
                occupiedLabelAreas.push(candidateLabelArea);

                // 星座名などの背景（角丸矩形）の透明度を設定
                ctx.globalAlpha = state.opacity * 0.3;

                ctx.fillStyle = "#FFFFFF";
                ctx.beginPath();
                ctx.roundRect(boxX, boxY, boxWidth, boxHeight, 10);
                ctx.fill();

                // 星座名は完全不透明
                ctx.globalAlpha = 1.0;
                ctx.fillStyle = "rgb(6, 7, 64)";

                ctx.fillText(constellation.name, labelX, labelY);

                // 星座名のタップ判定領域を記録
                constellationNameHitAreas.push({
                  id: constellation.id,
                  x: boxX,
                  y: boxY,
                  width: boxWidth,
                  height: boxHeight,
                });
              }
            }

            // 星座の評価を描画
            if (constellationRatingsVisible) {
              const rating = getConstellationRating(constellation.id);
              const ratingText = "★".repeat(rating) + "☆".repeat(3 - rating);

              // 選択中の文字サイズに合わせる
              const ratingFontSize = 13 * (CHART_TEXT_SIZES[chartTextSize] || 1);

              ctx.save();
              ctx.globalAlpha = state.opacity;
              ctx.font = `bold ${ratingFontSize}px "Meiryo", sans-serif`;
              ctx.textAlign = "center";
              ctx.textBaseline = "top";
              ctx.fillStyle = "#FFD700";

              ctx.fillText(ratingText, labelX, boxY + boxHeight + 8);

              ctx.restore();

              // 星のタップ判定領域を記録
              constellationRatingHitAreas.push({
                id: constellation.id,
                x: labelX - 22,
                y: boxY + boxHeight + 8,
                width: 44,
                height: 22,
              });
            }
          }
        }

        // ==========================================
        // アステリズム名を描画
        // ==========================================

        if (objectLabelsVisible) {
          for (const asterism of asterisms) {

            // アルゴルの五角形を表示する視野角（拡大率）
            if (asterism.id === "algol-pentagon" && fieldOfViewDeg > 40) {
              continue;
            }
            // アステリズムのフェード状態を取得
            const state = constellationFadeStates.get(`asterism:${asterism.id}`);

            if (!state || state.opacity <= 0) continue;

            // 構成する恒星の位置を取得
            const memberIds = new Set(asterism.segments.flat());

            const points = [];

            for (const id of memberIds) {
              const star = starById.get(id);
              if (!star) continue;

              const projected = getCachedProjectedStar(star);

              if (!projected) continue;

              points.push({
                x: centerX + projected.x * scaleX,
                y: centerY + projected.y * scaleY,
              });
            }

            if (points.length === 0) continue;

            // 表示範囲の中央を名前の位置にする
            const minX = Math.min(...points.map((p) => p.x));
            const maxX = Math.max(...points.map((p) => p.x));
            const minY = Math.min(...points.map((p) => p.y));
            const maxY = Math.max(...points.map((p) => p.y));

            const labelX = (minX + maxX) / 2;
            const labelY = (minY + maxY) / 2;

            ctx.save();

            const textScale = CHART_TEXT_SIZES[chartTextSize];
            const fontSize = 10 * textScale;
            const paddingY = 5 * textScale;

            ctx.font = `bold ${fontSize}px "Meiryo", sans-serif`;

            ctx.textAlign = "center";
            ctx.textBaseline = "middle";

            const textWidth = ctx.measureText(asterism.name).width;


            // 重なり回避をせず、本来の位置に表示
            let selectedLabelX = labelX;
            let selectedLabelY = labelY;

            // 秋の大曲線は、秋の四辺形の外側に固定配置
            if (asterism.id === "autumn-arc") {
              const autumnSquareStarIds = [
                "hip-677",    // アルフェラッツ
                "hip-113881", // シェアト
                "hip-113963", // マルカブ
                "hip-1067",   // アルゲニブ
              ];

              const squarePoints = new Map();

              for (const id of autumnSquareStarIds) {
                const star = starById.get(id);
                if (!star) continue;

                const projected = getCachedProjectedStar(star, -0.999999);
                if (!projected) continue;

                squarePoints.set(id, {
                  x: centerX + projected.x * scaleX,
                  y: centerY + projected.y * scaleY,
                });
              }

              // 四隅すべての投影座標が取得できた場合だけ計算
              if (squarePoints.size === 4) {
                const squareCenterX =
                  [...squarePoints.values()].reduce((sum, p) => sum + p.x, 0) / 4;

                const squareCenterY =
                  [...squarePoints.values()].reduce((sum, p) => sum + p.y, 0) / 4;

                const alpheratz = squarePoints.get("hip-677");
                const scheat = squarePoints.get("hip-113881");

                // アルフェラッツとシェアトを結ぶ辺の中点
                const edgeMidX = (alpheratz.x + scheat.x) / 2;
                const edgeMidY = (alpheratz.y + scheat.y) / 2;

                // 四辺形の中心から辺の中点へ向かう方向
                const outwardX = edgeMidX - squareCenterX;
                const outwardY = edgeMidY - squareCenterY;

                const directionLength = Math.hypot(outwardX, outwardY);
                const edgeLength = Math.hypot(
                  scheat.x - alpheratz.x,
                  scheat.y - alpheratz.y,
                );

                if (directionLength > 0) {
                  // 辺の長さの40%だけ外側へ離す
                  const offset = edgeLength * 0.4;

                  selectedLabelX =
                    edgeMidX + (outwardX / directionLength) * offset;

                  selectedLabelY =
                    edgeMidY + (outwardY / directionLength) * offset;
                }
              }
            }

            // 春の大曲線は、うしかい座の反対側に固定配置
            if (asterism.id === "spring-arc") {
              const alkaid = starById.get("hip-67301");
              const arcturus = starById.get("hip-69673");

              // アルカイドとアルクトゥルスの投影座標を取得
              const alkaidProjected = alkaid
                ? getCachedProjectedStar(alkaid, -0.999999)
                : null;

              const arcturusProjected = arcturus
                ? getCachedProjectedStar(arcturus, -0.999999)
                : null;

              // うしかい座の構成星を取得
              const bootes = constellations.find(
                (constellation) => constellation.name === "うしかい座",
              );

              if (alkaidProjected && arcturusProjected && bootes) {
                const alkaidPoint = {
                  x: centerX + alkaidProjected.x * scaleX,
                  y: centerY + alkaidProjected.y * scaleY,
                };

                const arcturusPoint = {
                  x: centerX + arcturusProjected.x * scaleX,
                  y: centerY + arcturusProjected.y * scaleY,
                };

                // アルカイドとアルクトゥルスの中点
                const edgeMidX =
                  (alkaidPoint.x + arcturusPoint.x) / 2;

                const edgeMidY =
                  (alkaidPoint.y + arcturusPoint.y) / 2;

                // うしかい座の構成星の投影座標を取得
                const bootesStarIds = new Set(
                  bootes.segments.flat(),
                );

                const bootesPoints = [];

                for (const id of bootesStarIds) {
                  const star = starById.get(id);
                  if (!star) continue;

                  const projected = getCachedProjectedStar(
                    star,
                    -0.999999,
                  );

                  if (!projected) continue;

                  bootesPoints.push({
                    x: centerX + projected.x * scaleX,
                    y: centerY + projected.y * scaleY,
                  });
                }

                if (bootesPoints.length > 0) {
                  // うしかい座の中心
                  const bootesCenterX =
                    bootesPoints.reduce((sum, p) => sum + p.x, 0) /
                    bootesPoints.length;

                  const bootesCenterY =
                    bootesPoints.reduce((sum, p) => sum + p.y, 0) /
                    bootesPoints.length;

                  // うしかい座の中心から反対方向へ向かう
                  const outwardX = edgeMidX - bootesCenterX;
                  const outwardY = edgeMidY - bootesCenterY;

                  const directionLength = Math.hypot(
                    outwardX,
                    outwardY,
                  );

                  const edgeLength = Math.hypot(
                    arcturusPoint.x - alkaidPoint.x,
                    arcturusPoint.y - alkaidPoint.y,
                  );

                  if (directionLength > 0) {
                    // 恒星間の距離の20%だけ外側へ離す
                    const offset = edgeLength * 0.2;

                    selectedLabelX =
                      edgeMidX +
                      (outwardX / directionLength) * offset;

                    selectedLabelY =
                      edgeMidY +
                      (outwardY / directionLength) * offset;
                  }
                }
              }
            }

            // アルゴルの五角形は、アルゴル寄りの位置に固定配置
            if (asterism.id === "algol-pentagon") {
              const algol = starById.get("hip-14576");
              const almach = starById.get("hip-9640");

              if (algol && almach) {
                const algolProjected =
                  getCachedProjectedStar(algol, -0.999999);

                const almachProjected =
                  getCachedProjectedStar(almach, -0.999999);

                if (algolProjected && almachProjected) {
                  const algolX =
                    centerX + algolProjected.x * scaleX;
                  const algolY =
                    centerY + algolProjected.y * scaleY;

                  const almachX =
                    centerX + almachProjected.x * scaleX;
                  const almachY =
                    centerY + almachProjected.y * scaleY;

                  // アルゴルからアルマクへ35%進んだ位置
                  const ratio = 0.35;

                  selectedLabelX =
                    algolX + (almachX - algolX) * ratio;

                  selectedLabelY =
                    algolY + (almachY - algolY) * ratio;
                }
              }
            }

            // 背景のサイズ
            const paddingX = 7;
            const boxWidth = textWidth + paddingX * 2;
            const boxHeight = fontSize + paddingY * 2;

            // 背景の位置
            const boxX = selectedLabelX - boxWidth / 2;
            const boxY = selectedLabelY - boxHeight / 2;

            // アステリズム名の表示領域
            const candidateLabelArea = {
              left: boxX,
              right: boxX + boxWidth,
              top: boxY,
              bottom: boxY + boxHeight,
            };

            // 恒星名・星座名・先に配置したラベルとの重なりを確認
            const overlaps = occupiedLabelAreas.some(
              (area) =>
                candidateLabelArea.left < area.right + 4 &&
                candidateLabelArea.right > area.left - 4 &&
                candidateLabelArea.top < area.bottom + 3 &&
                candidateLabelArea.bottom > area.top - 3,
            );

            // 重ならない場合だけ表示領域を登録
            if (overlaps) {
              ctx.restore();
              continue;
            }

            occupiedLabelAreas.push(candidateLabelArea);

            // 線と同じフェード状態で背景（角丸矩形）を描画
            ctx.globalAlpha = state.opacity * 0.65;
            ctx.fillStyle =
              asterism.id === "spring-arc"
                ? "rgba(255, 170, 205, 0.90)" // 春の大曲線専用
                : asterism.id === "autumn-arc"
                  ? "#E87532" // 秋の大曲線専用
                  : asterism.id === "algol-pentagon"
                    ? "#2457A6" // アルゴルの五角形（K-A-Z提唱）専用
                    : "#439F85";

            ctx.beginPath();
            ctx.roundRect(boxX, boxY, boxWidth, boxHeight, 8);
            ctx.fill();

            // 文字は背景とは別に透明度を設定
            ctx.globalAlpha = state.opacity;
            ctx.fillStyle = "rgb(6, 7, 64)";

            ctx.fillText(asterism.name, selectedLabelX, selectedLabelY);

            // アステリズム名のタップ判定領域を記録
            asterismNameHitAreas.push({
              id: asterism.id,
              x: boxX,
              y: boxY,
              width: boxWidth,
              height: boxHeight,
            });

            ctx.restore();
          }
        }
      }

      // 宇宙遊泳モードの星座名を描画
      if (starOnlyMode) {

        // 同じ恒星名を重複して描画しない
        const renderedStarLabelIds = new Set();

        for (const constellation of constellations) {
          const labelState =
            spaceSwimConstellationLabelStates.get(
              constellation.id,
            );

          // 星座線の完成前は名前を表示しない
          if (!labelState) continue;

          // フェードインの進行度を計算
          const elapsed =
            performance.now() - labelState.startTime;

          const progress = Math.max(
            0,
            Math.min(
              1,
              elapsed / SPACE_SWIM_LABEL_FADE_DURATION,
            ),
          );

          // 滑らかなフェードイン
          const opacity =
            progress * progress * (3 - 2 * progress);

          labelState.opacity = opacity;

          // 星座を構成する恒星の位置を取得
          const memberIds = new Set(
            constellation.segments.flat(),
          );

          const points = [];

          for (const id of memberIds) {
            const star = starById.get(id);
            if (!star) continue;

            const projected = getCachedProjectedStar(star);
            if (!projected) continue;

            points.push({
              x: centerX + projected.x * scaleX,
              y: centerY + projected.y * scaleY,
            });
          }

          if (points.length === 0) continue;

          // 星座の表示範囲を計算
          const minX = Math.min(...points.map((p) => p.x));
          const maxX = Math.max(...points.map((p) => p.x));
          const minY = Math.min(...points.map((p) => p.y));
          const maxY = Math.max(...points.map((p) => p.y));

          // 星座名の表示位置
          const labelX = (minX + maxX) / 2;
          const labelY = (minY + maxY) / 2;

          ctx.save();

          // 文字サイズと上下パディングを設定
          const textScale = CHART_TEXT_SIZES[chartTextSize];
          const fontSize = 10 * textScale;
          const paddingY = 5 * textScale;

          // 星座名の文字スタイルを設定
          ctx.font = `bold ${fontSize}px "Meiryo", sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";

          // 星座名の幅を取得
          const textWidth =
            ctx.measureText(constellation.name).width;

          // 角丸背景のサイズを計算
          const paddingX = 5;
          const boxWidth = textWidth + paddingX * 2;
          const boxHeight = fontSize + paddingY * 2;

          const boxX = labelX - boxWidth / 2;
          const boxY = labelY - boxHeight / 2;

          // 半透明の白い角丸背景
          ctx.globalAlpha = opacity * 0.3;
          ctx.fillStyle = "#FFFFFF";
          ctx.beginPath();
          ctx.roundRect(
            boxX,
            boxY,
            boxWidth,
            boxHeight,
            10,
          );
          ctx.fill();

          // 濃紺の星座名
          ctx.globalAlpha = opacity;
          ctx.fillStyle = "rgb(6, 7, 64)";
          ctx.fillText(
            constellation.name,
            labelX,
            labelY,
          );

          ctx.restore();

          // ==========================================
          // 宇宙遊泳：発見した星座の恒星名を表示
          // ==========================================

          // 星座名のフェードインが完了してから開始
          const starLabelFadeDuration = 1200;

          const starLabelProgress = Math.max(
            0,
            Math.min(
              1,
              (elapsed - SPACE_SWIM_LABEL_FADE_DURATION) /
              starLabelFadeDuration,
            ),
          );

          const starLabelOpacity =
            starLabelProgress *
            starLabelProgress *
            (3 - 2 * starLabelProgress);

          if (starLabelOpacity > 0) {
            // この星座に属する恒星名だけを抽出
            const constellationStarLabels = starLabels
              .filter(
                (label) =>
                  memberIds.has(label.id) &&
                  !renderedStarLabelIds.has(label.id),
              )
              .sort((a, b) => a.mag - b.mag);

            const starLabelFontSize =
              9 * CHART_TEXT_SIZES[chartTextSize];

            ctx.save();

            ctx.font =
              `${starLabelFontSize}px "Meiryo", sans-serif`;

            ctx.fillStyle = "#F5DFA0";
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.globalAlpha = starLabelOpacity;

            for (const label of constellationStarLabels) {

              // 重なり回避をせず、本来の恒星位置に表示
              renderedStarLabelIds.add(label.id);

              ctx.fillText(
                label.text,
                label.x,
                label.y,
              );
            }

            ctx.restore();
          }
        }
      }

      // ==========================================
      // 宇宙遊泳：発見したアステリズム名を表示
      // ==========================================

      if (starOnlyMode) {
        for (const asterism of asterisms) {
          const labelState =
            spaceSwimAsterismLabelStates.get(
              asterism.id,
            );

          // アステリズム線の完成前は名前を表示しない
          if (!labelState) continue;

          // フェードインの進行度を計算
          const elapsed =
            performance.now() - labelState.startTime;

          const progress = Math.max(
            0,
            Math.min(
              1,
              elapsed / SPACE_SWIM_LABEL_FADE_DURATION,
            ),
          );

          // 滑らかなフェードイン
          const opacity =
            progress * progress * (3 - 2 * progress);

          labelState.opacity = opacity;

          // アステリズムを構成する恒星の位置を取得
          const memberIds = new Set(
            asterism.segments.flat(),
          );

          const points = [];

          for (const id of memberIds) {
            const star = starById.get(id);
            if (!star) continue;

            const projected = getCachedProjectedStar(star);
            if (!projected) continue;

            points.push({
              x: centerX + projected.x * scaleX,
              y: centerY + projected.y * scaleY,
            });
          }

          if (points.length === 0) continue;

          // アステリズムの表示範囲を計算
          const minX = Math.min(...points.map((p) => p.x));
          const maxX = Math.max(...points.map((p) => p.x));
          const minY = Math.min(...points.map((p) => p.y));
          const maxY = Math.max(...points.map((p) => p.y));

          // アステリズム名の表示位置（宇宙遊泳モードの目印）
          let labelX = (minX + maxX) / 2;
          let labelY = (minY + maxY) / 2;

          // 秋の大曲線は、秋の四辺形の外側に固定配置
          if (asterism.id === "autumn-arc") {
            const autumnSquareStarIds = [
              "hip-677",    // アルフェラッツ
              "hip-113881", // シェアト
              "hip-113963", // マルカブ
              "hip-1067",   // アルゲニブ
            ];

            const squarePoints = new Map();

            for (const id of autumnSquareStarIds) {
              const star = starById.get(id);
              if (!star) continue;

              const projected = getCachedProjectedStar(star, -0.999999);
              if (!projected) continue;

              squarePoints.set(id, {
                x: centerX + projected.x * scaleX,
                y: centerY + projected.y * scaleY,
              });
            }

            // 四隅すべての投影座標が取得できた場合だけ計算
            if (squarePoints.size === 4) {
              const squareCenterX =
                [...squarePoints.values()].reduce((sum, p) => sum + p.x, 0) / 4;

              const squareCenterY =
                [...squarePoints.values()].reduce((sum, p) => sum + p.y, 0) / 4;

              const alpheratz = squarePoints.get("hip-677");
              const scheat = squarePoints.get("hip-113881");

              // アルフェラッツとシェアトを結ぶ辺の中点
              const edgeMidX = (alpheratz.x + scheat.x) / 2;
              const edgeMidY = (alpheratz.y + scheat.y) / 2;

              // 四辺形の中心から辺の中点へ向かう方向
              const outwardX = edgeMidX - squareCenterX;
              const outwardY = edgeMidY - squareCenterY;

              const directionLength = Math.hypot(outwardX, outwardY);
              const edgeLength = Math.hypot(
                scheat.x - alpheratz.x,
                scheat.y - alpheratz.y,
              );

              if (directionLength > 0) {
                // 辺の長さの40%だけ外側へ離す
                const offset = edgeLength * 0.4;

                labelX =
                  edgeMidX + (outwardX / directionLength) * offset;

                labelY =
                  edgeMidY + (outwardY / directionLength) * offset;
              }
            }
          }

          // アルゴルの五角形は、アルゴル寄りの位置に固定配置
          if (asterism.id === "algol-pentagon") {
            const algol = starById.get("hip-14576");
            const almach = starById.get("hip-9640");

            if (algol && almach) {
              const algolProjected =
                getCachedProjectedStar(algol, -0.999999);

              const almachProjected =
                getCachedProjectedStar(almach, -0.999999);

              if (algolProjected && almachProjected) {
                const algolX =
                  centerX + algolProjected.x * scaleX;
                const algolY =
                  centerY + algolProjected.y * scaleY;

                const almachX =
                  centerX + almachProjected.x * scaleX;
                const almachY =
                  centerY + almachProjected.y * scaleY;

                // アルゴルからアルマクへ35%進んだ位置
                const ratio = 0.35;

                labelX =
                  algolX + (almachX - algolX) * ratio;

                labelY =
                  algolY + (almachY - algolY) * ratio;
              }
            }
          }

          // 春の大曲線は、うしかい座とは反対側に固定配置
          if (asterism.id === "spring-arc") {
            const alkaid = starById.get("hip-67301");
            const arcturus = starById.get("hip-69673");

            const bootes = constellations.find(
              (constellation) => constellation.name === "うしかい座",
            );

            if (alkaid && arcturus && bootes) {
              const alkaidProjected =
                getCachedProjectedStar(alkaid, -0.999999);

              const arcturusProjected =
                getCachedProjectedStar(arcturus, -0.999999);

              if (alkaidProjected && arcturusProjected) {
                // アルカイドとアルクトゥルスの投影座標
                const alkaidX =
                  centerX + alkaidProjected.x * scaleX;
                const alkaidY =
                  centerY + alkaidProjected.y * scaleY;

                const arcturusX =
                  centerX + arcturusProjected.x * scaleX;
                const arcturusY =
                  centerY + arcturusProjected.y * scaleY;

                // 2つの星を結ぶ線分の中点
                const edgeMidX = (alkaidX + arcturusX) / 2;
                const edgeMidY = (alkaidY + arcturusY) / 2;

                // うしかい座を構成する恒星のID
                const bootesStarIds = new Set(
                  bootes.segments.flat(),
                );

                const bootesPoints = [];

                for (const id of bootesStarIds) {
                  const star = starById.get(id);
                  if (!star) continue;

                  const projected =
                    getCachedProjectedStar(star, -0.999999);

                  if (!projected) continue;

                  bootesPoints.push({
                    x: centerX + projected.x * scaleX,
                    y: centerY + projected.y * scaleY,
                  });
                }

                // うしかい座の中心を計算
                if (bootesPoints.length > 0) {
                  const bootesCenterX =
                    bootesPoints.reduce((sum, p) => sum + p.x, 0) /
                    bootesPoints.length;

                  const bootesCenterY =
                    bootesPoints.reduce((sum, p) => sum + p.y, 0) /
                    bootesPoints.length;

                  // うしかい座の中心から中点へ向かう方向
                  const outwardX = edgeMidX - bootesCenterX;
                  const outwardY = edgeMidY - bootesCenterY;

                  const directionLength = Math.hypot(
                    outwardX,
                    outwardY,
                  );

                  const edgeLength = Math.hypot(
                    arcturusX - alkaidX,
                    arcturusY - alkaidY,
                  );

                  if (directionLength > 0) {
                    // 星の間隔の20%だけ、うしかい座と反対側へ離す
                    const offset = edgeLength * 0.2;

                    labelX =
                      edgeMidX +
                      (outwardX / directionLength) * offset;

                    labelY =
                      edgeMidY +
                      (outwardY / directionLength) * offset;
                  }
                }
              }
            }
          }

          ctx.save();

          ctx.font =
            `bold ${10 * CHART_TEXT_SIZES[chartTextSize]}px "Meiryo", sans-serif`;

          ctx.textAlign = "center";
          ctx.textBaseline = "middle";

          const textWidth =
            ctx.measureText(asterism.name).width;

          const paddingX = 7;
          const boxWidth = textWidth + paddingX * 2;
          const boxHeight = 20;

          const boxX = labelX - boxWidth / 2;
          const boxY = labelY - boxHeight / 2;

          // アステリズムの線と同じ色の背景
          ctx.globalAlpha = opacity * 0.65;
          ctx.fillStyle =
            asterism.id === "spring-arc"
              ? "rgba(255, 170, 205, 0.90)"
              : asterism.lineColor || "#439F85";

          ctx.beginPath();
          ctx.roundRect(boxX, boxY, boxWidth, boxHeight, 8);
          ctx.fill();

          // 濃紺のアステリズム名
          ctx.globalAlpha = opacity;
          ctx.fillStyle = "rgb(6, 7, 64)";
          ctx.fillText(
            asterism.name,
            labelX,
            labelY,
          );

          ctx.restore();
        }
      }

      if (!starOnlyMode) {
        // ==========================================
        // 恒星名の重なりを回避して描画
        // ==========================================

        const starLabelFontSize = 9 * CHART_TEXT_SIZES[chartTextSize];

        ctx.font = `${starLabelFontSize}px "Meiryo", sans-serif`;

        ctx.fillStyle = "#F5DFA0";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";

        // 明るい恒星の名前から優先的に配置
        const sortedStarLabels = [...starLabels].sort((a, b) => a.mag - b.mag);

        // 配置済みラベルの領域

        for (const label of sortedStarLabels) {
          // 恒星名が非表示なら描画しない
          if (!objectLabelsVisible) continue;

          // 恒星名を本来の恒星位置に表示
          ctx.fillText(label.text, label.x, label.y);

        }

        // 星の描画範囲の制限を解除する
        ctx.restore();
      }
    }

    // ==========================================
    // 深空天体（星団、星雲、銀河など）を表示
    // ==========================================

    if (
      deepSkyObjectsLoaded &&
      // 表示を開始する拡大率（視野角）
      fieldOfViewDeg <= (starOnlyMode ? 40 : 30)
    ) {
      // 描画済みラベルの領域を記録
      const occupiedLabelAreas = [];

      for (const object of deepSkyObjects) {
        drawCelestialObject(
          object,
          ctx,
          lstDeg,
          basis,
          minDot,
          centerX,
          centerY,
          scaleX,
          scaleY,
          occupiedLabelAreas,
        );
      }
    }

    // 太陽を星図に表示
    const sun = sunForSky;

    const sunPoint = projectStar(
      {
        ra: sun.ra,
        dec: sun.dec,
        mag: 0,
        id: "sun",
        label: "太陽",
      },
      lstDeg,
      basis,
      minDot,
    );

    if (sunPoint) {
      const sunX = centerX + sunPoint.x * scaleX;
      const sunY = centerY + sunPoint.y * scaleY;

      // 太陽の大きさ（仮設定）
      const sunRadius = 11;

      ctx.save();

      // 地面表示がONの場合だけ、地平線の下で太陽の光彩を半透明処理
      ctx.globalAlpha =
        groundRenderingEnabled && !starOnlyMode && sunPoint.altitude < 0
          ? 0.1
          : 1.0;

      // 太陽の周囲に強い光彩を描く
      ctx.save();

      const glowRadius = 38;

      const glowGradient = ctx.createRadialGradient(
        sunX,
        sunY,
        sunRadius * 0.5,
        sunX,
        sunY,
        glowRadius,
      );

      glowGradient.addColorStop(0, "rgba(255, 255, 120, 0.80)");
      glowGradient.addColorStop(0.2, "rgba(255, 245, 80, 0.45)");
      glowGradient.addColorStop(0.5, "rgba(255, 220, 40, 0.18)");
      glowGradient.addColorStop(1, "rgba(255, 210, 0, 0)");

      ctx.fillStyle = glowGradient;
      ctx.beginPath();
      ctx.arc(sunX, sunY, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      ctx.fillStyle = "#FFD76A";

      ctx.beginPath();
      ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // 太陽本体
      ctx.save();

      // 地面表示がONの場合だけ、地平線の下で太陽本体を半透明処理
      ctx.globalAlpha =
        groundRenderingEnabled && !starOnlyMode && sunPoint.altitude < 0
          ? 0.1
          : 1.0;

      ctx.fillStyle = "#FFF0A0";

      ctx.beginPath();
      ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // 太陽の名前
      if (objectLabelsVisible && !starOnlyMode) {
        ctx.font = `${10 * CHART_TEXT_SIZES[chartTextSize]}px "Meiryo", sans-serif`;
        ctx.fillStyle = "#FFF0A0";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText("太陽", sunX + sunRadius + 4, sunY);
      }
    }

    // ==========================================
    // 惑星を星図に表示
    // ==========================================

    const planetDisplayList = [
      {
        name: "水星",
        key: "Mercury",
        color: "#B8B8B8",
        radius: 5,
        glow: 3,
      },
      {
        name: "金星",
        key: "Venus",
        color: "#FFE4A0",
        radius: 7,
        glow: 16,
      },
      {
        name: "火星",
        key: "Mars",
        color: "#FF7040",
        radius: 5,
        glow: 7,
      },
      {
        name: "木星",
        key: "Jupiter",
        color: "#E8C99A",
        radius: 9,
        glow: 13,
      },
      {
        name: "土星",
        key: "Saturn",
        color: "#F0DCA0",
        radius: 7,
        glow: 6,
      },
      {
        name: "天王星",
        key: "Uranus",
        color: "#A0E8E8",
        radius: 4,
        glow: 5,
      },
      {
        name: "海王星",
        key: "Neptune",
        color: "#5080FF",
        radius: 4,
        glow: 7,
      },
      {
        name: "冥王星",
        key: "Pluto",
        color: "#C5A6A0",
        radius: 3,
        glow: 3,
      },
    ];

    for (const planet of planetDisplayList) {
      const position = getCachedPlanetPosition(planet.key, observation);

      if (!position) {
        continue;
      }

      const point = projectStar(
        {
          ra: position.ra,
          dec: position.dec,
          mag: 0,
          id: `planet-${planet.key}`,
          label: planet.name,
        },
        lstDeg,
        basis,
        minDot,
      );

      if (!point) {
        continue;
      }

      const x = centerX + point.x * scaleX;
      const y = centerY + point.y * scaleY;

      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        continue;
      }

      ctx.save();

      // 地平線の下で惑星を半透明処理
      ctx.globalAlpha =
        groundRenderingEnabled && !starOnlyMode && point.altitude < 0
          ? 0.1
          : 1.0;

      // 惑星の光彩
      ctx.save();

      ctx.shadowColor = planet.color;
      ctx.shadowBlur = planet.glow;

      ctx.fillStyle = planet.color;
      ctx.beginPath();
      ctx.arc(x, y, planet.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // 惑星本体
      if (planet.key === "Jupiter") {
        const r = planet.radius;

        ctx.save();

        // 木星の円形範囲でクリッピング
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.clip();

        // 木星の本体
        ctx.fillStyle = "#E8C99A";
        ctx.fillRect(x - r, y - r, r * 2, r * 2);

        // 上部の濃い縞
        ctx.beginPath();
        ctx.moveTo(x - r - 1, y - 5);
        ctx.bezierCurveTo(x - 3, y - 4, x + 3, y - 6, x + r + 1, y - 5);
        ctx.lineTo(x + r + 1, y - 3);
        ctx.bezierCurveTo(x + 3, y - 4, x - 3, y - 2, x - r - 1, y - 3);
        ctx.closePath();
        ctx.fillStyle = "#B98560";
        ctx.fill();

        // 上部の明るい帯
        ctx.beginPath();
        ctx.moveTo(x - r - 1, y - 2);
        ctx.bezierCurveTo(x - 3, y - 3, x + 3, y - 1, x + r + 1, y - 2);
        ctx.lineTo(x + r + 1, y);
        ctx.bezierCurveTo(x + 3, y + 1, x - 3, y - 1, x - r - 1, y);
        ctx.closePath();
        ctx.fillStyle = "#F5E2C2";
        ctx.fill();

        // 中央の赤茶色の縞
        ctx.beginPath();
        ctx.moveTo(x - r - 1, y + 1);
        ctx.bezierCurveTo(x - 3, y + 2, x + 3, y, x + r + 1, y + 1);
        ctx.lineTo(x + r + 1, y + 4);
        ctx.bezierCurveTo(x + 3, y + 3, x - 3, y + 5, x - r - 1, y + 4);
        ctx.closePath();
        ctx.fillStyle = "#C99A72";
        ctx.fill();

        // 下部の明るい帯
        ctx.beginPath();
        ctx.moveTo(x - r - 1, y + 5);
        ctx.bezierCurveTo(x - 3, y + 4, x + 3, y + 6, x + r + 1, y + 5);
        ctx.lineTo(x + r + 1, y + 7);
        ctx.bezierCurveTo(x + 3, y + 8, x - 3, y + 6, x - r - 1, y + 7);
        ctx.closePath();
        ctx.fillStyle = "#F0D7B2";
        ctx.fill();

        // 木星の大赤斑（観測日時に応じて自転）

        // 木星の自転周期：約9時間55分40秒
        const jupiterRotationPeriod = (9 * 60 + 55) * 60 * 1000 + 40 * 1000;

        // 回転位置の基準日時（2026年11月9日 0時）
        const jupiterReferenceDate = new Date(2026, 10, 9, 0, 0, 0);

        // 基準日時からの経過時間
        const elapsedTime =
          observation.getTime() - jupiterReferenceDate.getTime();

        // 自転による回転角度
        const rotationAngle =
          (elapsedTime / jupiterRotationPeriod) * Math.PI * 2 + 0.4;

        // 大赤斑が木星の表側にあるか判定
        const spotVisible = Math.cos(rotationAngle) > 0;

        if (spotVisible) {
          // 大赤斑の位置
          const spotX = x + r * 0.62 * Math.sin(rotationAngle);

          const spotY = y + 2.3;

          // 木星の縁に近づくほど大赤斑の横幅を縮める
          const spotWidth = Math.cos(rotationAngle);

          // 大赤斑の外側
          ctx.beginPath();
          ctx.ellipse(
            spotX,
            spotY,
            2.5 * spotWidth,
            1.3,
            -0.12,
            0,
            Math.PI * 2,
          );
          ctx.fillStyle = "#A95340";
          ctx.fill();

          // 大赤斑の内側
          ctx.beginPath();
          ctx.ellipse(
            spotX,
            spotY,
            1.8 * spotWidth,
            0.8,
            -0.12,
            0,
            Math.PI * 2,
          );
          ctx.fillStyle = "#C97858";
          ctx.fill();
        }

        // 木星の球体感を出すための周辺部の陰影
        const jupiterShade = ctx.createRadialGradient(x, y, r * 0.25, x, y, r);

        jupiterShade.addColorStop(0, "rgba(50, 30, 20, 0)");

        jupiterShade.addColorStop(0.65, "rgba(50, 30, 20, 0.03)");

        jupiterShade.addColorStop(1, "rgba(50, 30, 20, 0.38)");

        ctx.fillStyle = jupiterShade;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      } else if (planet.key === "Saturn") {
        // 土星の環の見え方を取得
        const ringAppearance = getSaturnRingAppearance(observation, position);

        if (ringAppearance) {
          const RAD = Math.PI / 180;

          // 土星の赤経・赤緯
          const ra = position.ra * RAD;
          const dec = position.dec * RAD;

          // 環の長軸の位置角
          const pa = ringAppearance.ringPositionAngleDeg * RAD;

          // 天球上の東方向ベクトル
          const east = {
            x: -Math.sin(ra),
            y: Math.cos(ra),
            z: 0,
          };

          // 天球上の北方向ベクトル
          const north = {
            x: -Math.sin(dec) * Math.cos(ra),
            y: -Math.sin(dec) * Math.sin(ra),
            z: Math.cos(dec),
          };

          // 環の長軸方向
          const tangent = {
            x: north.x * Math.cos(pa) + east.x * Math.sin(pa),

            y: north.y * Math.cos(pa) + east.y * Math.sin(pa),

            z: north.z * Math.cos(pa) + east.z * Math.sin(pa),
          };

          // 土星の方向ベクトル
          const saturnVector = {
            x: Math.cos(dec) * Math.cos(ra),
            y: Math.cos(dec) * Math.sin(ra),
            z: Math.sin(dec),
          };

          // 長軸方向へわずかに移動した点を作る
          const step = 0.001;

          const vx = saturnVector.x + tangent.x * step;

          const vy = saturnVector.y + tangent.y * step;

          const vz = saturnVector.z + tangent.z * step;

          const length = Math.hypot(vx, vy, vz);

          // 天球座標に戻す
          const ringRA = normalizeDeg(Math.atan2(vy, vx) / RAD);

          const ringDec = Math.asin(vz / length) / RAD;

          // 星図上に投影
          const ringPoint = projectStar(
            {
              ra: ringRA,
              dec: ringDec,
              mag: 0,
              id: "saturn-ring-direction",
              label: "",
            },
            lstDeg,
            basis,
            minDot,
          );

          // 画面上の環の回転角
          let ringRotation = -0.25;

          if (ringPoint) {
            const ringX = centerX + ringPoint.x * scaleX;

            const ringY = centerY + ringPoint.y * scaleY;

            ringRotation = Math.atan2(ringY - y, ringX - x);
          }

          // 環の長軸・短軸
          const ringRadius = 10;

          const ringMinorRadius = Math.max(
            0.15,
            ringRadius * ringAppearance.minorAxisRatio,
          );

          // 環の前後関係
          const frontStart = ringAppearance.openingAngleDeg >= 0 ? 0 : Math.PI;

          const frontEnd = frontStart + Math.PI;

          const backStart = ringAppearance.openingAngleDeg >= 0 ? Math.PI : 0;

          const backEnd = backStart + Math.PI;

          ctx.save();

          ctx.translate(x, y);
          ctx.rotate(ringRotation);

          // 土星の環（後ろ側）
          ctx.strokeStyle = "#BDA77E";
          ctx.lineWidth = 2;

          ctx.beginPath();

          ctx.ellipse(0, 0, ringRadius, ringMinorRadius, 0, backStart, backEnd);

          ctx.stroke();

          // 土星本体
          ctx.fillStyle = planet.color;

          ctx.beginPath();

          ctx.arc(0, 0, planet.radius, 0, Math.PI * 2);

          ctx.fill();

          // 土星の環（前側）
          ctx.strokeStyle = "#E8D5A8";
          ctx.lineWidth = 2;

          ctx.beginPath();

          ctx.ellipse(
            0,
            0,
            ringRadius,
            ringMinorRadius,
            0,
            frontStart,
            frontEnd,
          );

          ctx.stroke();

          ctx.restore();
        }
      } else if (planet.key === "Venus" || planet.key === "Mercury") {
        // 金星と太陽の方向を地平座標に変換
        const venusVector = equatorialToHorizontalVector(
          position.ra,
          position.dec,
          lstDeg,
        );

        const sunVector = equatorialToHorizontalVector(
          sunForSky.ra,
          sunForSky.dec,
          lstDeg,
        );

        // 金星から太陽へ向かう方向
        const sunDotVenus = dot(sunVector, venusVector);

        const lightVector = {
          x: sunVector.x - sunDotVenus * venusVector.x,
          y: sunVector.y - sunDotVenus * venusVector.y,
          z: sunVector.z - sunDotVenus * venusVector.z,
        };

        // 星図上での明るい側の方向
        const denominator = 1 + dot(venusVector, basis.center);

        const venusRight = dot(venusVector, basis.right);
        const venusUp = dot(venusVector, basis.up);

        const lightRight = dot(lightVector, basis.right);
        const lightUp = dot(lightVector, basis.up);
        const lightCenter = dot(lightVector, basis.center);

        const lightX =
          ((lightRight * denominator - venusRight * lightCenter) /
            (denominator * denominator)) *
          scaleX;

        const lightY =
          (-(lightUp * denominator - venusUp * lightCenter) /
            (denominator * denominator)) *
          scaleY;

        const lightAngle = Math.atan2(lightY, lightX);

        // 金星の円形クリッピング
        ctx.save();

        ctx.beginPath();
        ctx.arc(x, y, planet.radius, 0, Math.PI * 2);
        ctx.clip();

        // 暗い部分
        ctx.fillStyle = "#55566A";
        ctx.fillRect(
          x - planet.radius,
          y - planet.radius,
          planet.radius * 2,
          planet.radius * 2,
        );

        // 明るい部分の方向に回転
        ctx.translate(x, y);
        ctx.rotate(lightAngle);
        ctx.translate(-x, -y);

        // 明るい部分
        ctx.fillStyle = planet.color;

        ctx.beginPath();

        ctx.arc(x, y, planet.radius, -Math.PI / 2, Math.PI / 2);

        const phaseWidth =
          planet.radius * (2 * position.illuminatedFraction - 1);

        ctx.ellipse(
          x,
          y,
          Math.abs(phaseWidth),
          planet.radius,
          0,
          Math.PI / 2,
          -Math.PI / 2,
          phaseWidth < 0,
        );

        ctx.fill();

        ctx.restore();
      } else {
        // そのほかの惑星
        ctx.fillStyle = planet.color;

        ctx.beginPath();
        ctx.arc(x, y, planet.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // 惑星名
      ctx.font = `${10 * CHART_TEXT_SIZES[chartTextSize]}px "Meiryo", sans-serif`;
      ctx.fillStyle = planet.color;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";

      if (objectLabelsVisible && !starOnlyMode) {
        ctx.fillText(planet.name, x + planet.radius + 4, y);
      }

      ctx.restore();
    }

    // 月を星図に表示（月を描画）
    const moon = getMoonEquatorialPosition(observation);

    const moonPoint = projectStar(
      {
        ra: moon.ra,
        dec: moon.dec,
        mag: 0,
        id: "moon",
        label: "月",
      },
      lstDeg,
      basis,
      minDot,
    );

    if (moonPoint) {
      const moonX = centerX + moonPoint.x * scaleX;
      const moonY = centerY + moonPoint.y * scaleY;

      ctx.save();

      // 地面表示がONの場合だけ、地平線の下で月を半透明処理
      ctx.globalAlpha =
        groundRenderingEnabled && !starOnlyMode && moonPoint.altitude < 0
          ? 0.1
          : 1.0;

      // 太陽の位置はdrawChart冒頭で計算済みの値を再利用
      const sun = sunForSky;

      // 月の満ち欠けを取得（計算済みの位置を再利用）
      const phase = getMoonPhase(observation, moon, sun);

      // 月と太陽の方向を地平座標のベクトルに変換
      const moonVector = equatorialToHorizontalVector(
        moon.ra,
        moon.dec,
        lstDeg,
      );

      const sunVector = equatorialToHorizontalVector(sun.ra, sun.dec, lstDeg);

      // 月から太陽へ向かう方向を計算
      const sunDotMoon = dot(sunVector, moonVector);

      const lightVector = {
        x: sunVector.x - sunDotMoon * moonVector.x,
        y: sunVector.y - sunDotMoon * moonVector.y,
        z: sunVector.z - sunDotMoon * moonVector.z,
      };

      // 星図の投影座標における方向を計算
      const denominator = 1 + dot(moonVector, basis.center);

      const moonRight = dot(moonVector, basis.right);
      const moonUp = dot(moonVector, basis.up);

      const lightRight = dot(lightVector, basis.right);
      const lightUp = dot(lightVector, basis.up);
      const lightCenter = dot(lightVector, basis.center);

      const lightX =
        ((lightRight * denominator - moonRight * lightCenter) /
          (denominator * denominator)) *
        scaleX;

      const lightY =
        (-(lightUp * denominator - moonUp * lightCenter) /
          (denominator * denominator)) *
        scaleY;

      // 月の明るい側を向ける画面上の角度
      const lightAngle = Math.atan2(lightY, lightX);

      // 月の大きさ。月の視直径を基準に、見やすさのため2倍に補正
      const moonRadius = Math.max(
        8,
        Math.min(10, (8 * scale * (0.25 * RAD)) / (1 + moonPoint.centerDot)),
      );

      // 月の周囲に淡い光彩を描く
      ctx.save();

      ctx.shadowColor = "rgba(255, 235, 150, 1.0)";
      ctx.shadowBlur = 28;

      ctx.fillStyle = "rgba(255, 235, 150, 0.55)";
      ctx.beginPath();
      ctx.arc(moonX, moonY, moonRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // 月の円形クリッピング
      ctx.save();

      ctx.beginPath();
      ctx.arc(moonX, moonY, moonRadius, 0, Math.PI * 2);
      ctx.clip();

      // 暗い部分
      ctx.fillStyle = "#55566A";
      ctx.fillRect(
        moonX - moonRadius,
        moonY - moonRadius,
        moonRadius * 2,
        moonRadius * 2,
      );

      ctx.translate(moonX, moonY);
      ctx.rotate(lightAngle);
      ctx.translate(-moonX, -moonY);

      // 明るい部分の描画
      ctx.fillStyle = "#FFF2B0";

      ctx.beginPath();

      ctx.arc(moonX, moonY, moonRadius, -Math.PI / 2, Math.PI / 2);

      const phaseWidth = moonRadius * (2 * phase.illuminatedFraction - 1);

      ctx.ellipse(
        moonX,
        moonY,
        Math.abs(phaseWidth),
        moonRadius,
        0,
        Math.PI / 2,
        -Math.PI / 2,
        phaseWidth < 0,
      );

      ctx.fill();

      ctx.restore();

      // 月の名前
      if (objectLabelsVisible && !starOnlyMode) {
        ctx.font = `${10 * CHART_TEXT_SIZES[chartTextSize]}px "Meiryo", sans-serif`;
        ctx.fillStyle = "#FFF2B0";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText("月", moonX + moonRadius + 4, moonY);
      }

      ctx.restore();
    }

    // 流星群の放射点を赤い十字＋円で表示
    if (meteorRadiant && isMeteorActive(meteorRadiant, observationDate)) {
      const radiantPoint = projectStar(
        {
          ra: meteorRadiant.ra,
          dec: meteorRadiant.dec,
          mag: 0,
          id: "meteor-radiant",
          label: "",
        },
        lstDeg,
        basis,
        minDot,
      );

      if (radiantPoint) {
        const x = centerX + radiantPoint.x * scaleX;
        const y = centerY + radiantPoint.y * scaleY;

        // 放射点の座標が有効な場合だけ表示
        if (Number.isFinite(x) && Number.isFinite(y)) {
          // 流星アニメーションへ放射点の画面座標を渡す
          updateMeteorRadiantPosition(x, y);

          ctx.save();

          // 放射点の十字
          ctx.beginPath();
          ctx.moveTo(x - 15, y);
          ctx.lineTo(x + 15, y);

          ctx.moveTo(x, y - 15);
          ctx.lineTo(x, y + 15);

          // 放射点の色
          ctx.strokeStyle = "#ffd700";
          // 放射点十字部分の太さ
          ctx.lineWidth = 1.5;
          ctx.stroke();

          // 放射点名・極大日を表示
          if (meteorRadiant.name) {
            ctx.textAlign = "left";
            ctx.textBaseline = "top";

            // 流星群名（10px）
            ctx.font = `${10 * CHART_TEXT_SIZES[chartTextSize]}px "Meiryo", sans-serif`;

            const meteorName = meteorRadiant.name + "流星群";

            const nameX = x + 19;
            const nameY = y + 5;

            // 流星群名
            ctx.fillStyle = "#ffd700";
            ctx.fillText(meteorName, nameX, nameY);

            // 観測日が極大日か判定
            const monthDay =
              String(observationDate.getMonth() + 1).padStart(2, "0") +
              "-" +
              String(observationDate.getDate()).padStart(2, "0");

            const isPeakDay = meteorRadiant.peak === monthDay;

            // 極大日のみ黄色い角丸ラベルを表示
            if (isPeakDay) {
              const labelText = "極大日";
              const labelX = nameX;
              const labelY = nameY - 17;

              const labelWidth = 42;
              const labelHeight = 15;
              const radius = 4;

              ctx.fillStyle = "rgb(255, 215, 0)";
              ctx.beginPath();

              ctx.roundRect(labelX, labelY, labelWidth, labelHeight, radius);

              ctx.fill();

              // ラベル内の文字
              ctx.font = 'bold 10px "Meiryo", sans-serif';
              ctx.fillStyle = "rgb(6, 7, 64)";
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";

              ctx.fillText(
                labelText,
                labelX + labelWidth / 2,
                labelY + labelHeight / 2,
              );
            }

            // 極大日の案内（従来どおり）
            if (meteorRadiant.peak) {
              const [month, day] = meteorRadiant.peak.split("-");

              const peakText = `${Number(month)}/${Number(day)}頃極大`;

              ctx.font = '9px "Meiryo", sans-serif';
              ctx.fillStyle = "#ffd700";
              ctx.textAlign = "left";
              ctx.textBaseline = "top";

              ctx.fillText(peakText, x + 19, y + 19);
            }
          }

          ctx.restore();
        } else {
          updateMeteorRadiantPosition(null, null);
        }
      } else {
        updateMeteorRadiantPosition(null, null);
      }
    } else {
      updateMeteorRadiantPosition(null, null);
    }
  }

  // キャンバスの大きさを更新
  function resizeCanvas() {
    const rect = container.getBoundingClientRect();

    if (rect.width <= 0 || rect.height <= 0) return;

    const dpr = getChartDpr();

    canvasWidth = rect.width;
    canvasHeight = rect.height;

    canvas.width = Math.round(canvasWidth * dpr);
    canvas.height = Math.round(canvasHeight * dpr);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    drawChart();
  }

  // ▲▲▲drawChart();ここまで

  // 地面表示設定（初期状態はON）
  let groundRenderingEnabled = true;

  // 高度線・方位角線の明るさ（初期値は普通）
  let gridLineBrightness = "normal";

  // 黄道線の表示設定
  const ECLIPTIC_LINE_VISIBILITY_KEY =
    "planetariumEclipticLineVisibility";

  // 前回の設定を復元（未設定ならON）
  let eclipticLineVisible =
    localStorage.getItem(ECLIPTIC_LINE_VISIBILITY_KEY) !==
    "false";

  // 地面描画専用Canvas（低解像度）
  let groundCanvas = null;
  let groundCtx = null;
  let groundImageData = null;
  let groundCacheKey = null;

  // 慣性移動
  function startInertia() {
    if (inertiaFrameId !== null) {
      cancelAnimationFrame(inertiaFrameId);
      inertiaFrameId = null;
    }

    // 視野角に応じて慣性の初速を調整
    const zoomSensitivity = Math.min(1, fieldOfViewDeg / 90);

    const inertiaStrength = starOnlyMode ? 0.9 : 0.5;

    dragVelocityAz *= inertiaStrength * zoomSensitivity;
    dragVelocityAlt *= inertiaStrength * zoomSensitivity;

    // 速度が小さければ慣性を開始しない
    if (Math.hypot(dragVelocityAz, dragVelocityAlt) < 1.5) {
      return;
    }

    let previousTime = 0;

    function animateInertia(time) {
      if (previousTime === 0) {
        previousTime = time;
      }

      const deltaTime = Math.min((time - previousTime) / 1000, 0.05);

      previousTime = time;

      // 慣性による移動
      centerAzDeg = normalizeDeg(centerAzDeg + dragVelocityAz * deltaTime);

      centerAltDeg = Math.max(
        -89.5,
        Math.min(89.5, centerAltDeg + dragVelocityAlt * deltaTime),
      );

      // 星空のみモードでは慣性を強める
      const friction = Math.exp(
        -(starOnlyMode ? 1.5 : 5) * deltaTime
      );

      dragVelocityAz *= friction;
      dragVelocityAlt *= friction;

      drawChart();

      // 十分に遅くなったら停止
      const stopThreshold = starOnlyMode ? 0.15 : 0.8;

      if (Math.hypot(dragVelocityAz, dragVelocityAlt) < stopThreshold) {
        inertiaFrameId = null;
        dragVelocityAz = 0;
        dragVelocityAlt = 0;
        return;
      }

      inertiaFrameId = requestAnimationFrame(animateInertia);
    }

    inertiaFrameId = requestAnimationFrame(animateInertia);
  }

  // 指の操作開始
  canvas.addEventListener("pointerdown", (event) => {

    // 手動操作を開始したら自動宇宙遊泳を停止
    pauseSpaceSwimForInteraction();

    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }

    // 進行中の慣性を停止
    if (inertiaFrameId !== null) {
      cancelAnimationFrame(inertiaFrameId);
      inertiaFrameId = null;
    }

    // 慣性速度をリセット
    dragVelocityAz = 0;
    dragVelocityAlt = 0;

    // 最初の1本の指（またはマウス）の開始位置を記録
    if (activePointers.size === 0) {
      pointerStartX = event.clientX;
      pointerStartY = event.clientY;
      isMultiPointerGesture = false;
    } else {
      // 2本目が加わったら星座選択・連続タップ判定を解除
      isMultiPointerGesture = true;

      // 保留中のタップ判定をキャンセル
      clearTimeout(tapTimer);
      tapTimer = null;
      tapCount = 0;
    }

    activePointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });

    canvas.setPointerCapture(event.pointerId);

    if (activePointers.size === 1) {
      // 1本指：ドラッグ開始
      isDragging = true;
      lastPointerX = event.clientX;
      lastPointerY = event.clientY;
      lastDragMoveTime = event.timeStamp;
    } else if (activePointers.size === 2) {
      // 2本指：ピンチ開始
      isDragging = false;
      lastPinchDistance = getPinchDistance();
    }
  });

  // 指の移動
  canvas.addEventListener("pointermove", (event) => {
    if (!activePointers.has(event.pointerId)) return;

    activePointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });

    if (activePointers.size >= 2) {
      // 2本指：間隔の変化で拡大・縮小
      const currentDistance = getPinchDistance();

      if (lastPinchDistance > 0 && currentDistance > 0) {
        const zoomFactor = lastPinchDistance / currentDistance;

        fieldOfViewDeg = Math.max(
          MIN_FIELD_OF_VIEW_DEG,
          Math.min(MAX_FIELD_OF_VIEW_DEG, fieldOfViewDeg * zoomFactor),
        );

        drawChart();
      }

      lastPinchDistance = currentDistance;
      return;
    }

    if (!isDragging) return;

    // 1本指：移動量を計算
    const deltaX = event.clientX - lastPointerX;
    const deltaY = event.clientY - lastPointerY;

    lastPointerX = event.clientX;
    lastPointerY = event.clientY;

    const minSize = Math.min(canvasWidth, canvasHeight);
    if (minSize <= 0) return;

    // 拡大率に応じてスワイプ感度を調整
    const zoomSensitivity = Math.min(1, fieldOfViewDeg / 90);

    const degreesPerPixel = (180 / minSize) * zoomSensitivity;

    const cosAlt = Math.max(0.05, Math.abs(Math.cos(centerAltDeg * RAD)));

    // 方位角・高度の移動量
    const deltaAz = (-deltaX * degreesPerPixel) / cosAlt;

    const deltaAlt = deltaY * degreesPerPixel;

    // 移動速度を計測
    const elapsed = (event.timeStamp - lastDragMoveTime) / 1000;

    if (elapsed > 0 && elapsed < 0.1) {
      const instantAz = deltaAz / elapsed;
      const instantAlt = deltaAlt / elapsed;

      // 速度を滑らかに更新
      dragVelocityAz = dragVelocityAz * 0.65 + instantAz * 0.35;

      dragVelocityAlt = dragVelocityAlt * 0.65 + instantAlt * 0.35;
    } else {
      // 移動間隔が長い場合は速度をリセット
      dragVelocityAz = 0;
      dragVelocityAlt = 0;
    }

    lastDragMoveTime = event.timeStamp;

    // 星図の表示方向を変更
    centerAzDeg = normalizeDeg(centerAzDeg + deltaAz);

    centerAltDeg = Math.max(-89.5, Math.min(89.5, centerAltDeg + deltaAlt));

    drawChart();
  });

  // タップ操作のズーム量を視野角に応じて調整
  function applyTapZoom(isZoomIn) {
    // 視野角30°以下では15%、120°では65%の変化量
    const normalizedFov = Math.max(
      0,
      Math.min(1, (fieldOfViewDeg - 30) / (MAX_FIELD_OF_VIEW_DEG - 30)),
    );

    // ダブルタップ（拡大）のズーム量
    const zoomInAmount = 0.2 + normalizedFov * 0.5;

    // トリプルタップ（縮小）のズーム量
    const zoomOutAmount = 0.6 + normalizedFov * 0.9;

    // 拡大または縮小
    const zoomFactor = isZoomIn ? 1 - zoomInAmount : 1 + zoomOutAmount;

    const startFov = fieldOfViewDeg;
    const targetFov = Math.max(
      MIN_FIELD_OF_VIEW_DEG,
      Math.min(MAX_FIELD_OF_VIEW_DEG, startFov * zoomFactor),
    );

    // アニメーション設定
    const duration = 250;
    const startTime = performance.now();

    function animateZoom(currentTime) {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);

      // 最初と最後がゆっくりになる滑らかな変化
      const easedProgress = progress * progress * (3 - 2 * progress);

      fieldOfViewDeg = startFov + (targetFov - startFov) * easedProgress;

      drawChart();

      if (progress < 1) {
        requestAnimationFrame(animateZoom);
      } else {
        fieldOfViewDeg = targetFov;
        drawChart();
      }
    }

    requestAnimationFrame(animateZoom);
  }

  // 星図上のタップによる星座・アステリズム選択
  function handleChartTap(x, y) {
    // まず星座評価のタップを判定
    const ratingId = findConstellationRatingAt(x, y);

    if (ratingId) {
      incrementConstellationRating(ratingId);
      drawChart();
    } else if (
      !constellationLinesVisible ||
      findConstellationNameAt(x, y) ||
      findAsterismNameAt(x, y)
    ) {

      // アステリズム名のタップを判定
      const asterismId = findAsterismNameAt(x, y);

      if (asterismId) {
        const selectedAsterism = asterisms.find((a) => a.id === asterismId);

        if (selectedAsterism) {
          if (!constellationLinesVisible) {
            discoveredAsterismIds.delete(selectedAsterism.id);
          }

          startAsterismLineAnimation(selectedAsterism);
        }

        if (selectedAsterism) {
          startAsterismLineAnimation(selectedAsterism);
        }
      } else {
        // 星座名または星座線のタップを判定
        const nameId = findConstellationNameAt(x, y);

        const selectedByName = nameId
          ? constellations.find((c) => c.id === nameId)
          : null;

        const selected = selectedByName || findConstellationAt(x, y);

        if (selected) {
          startConstellationLineAnimation(selected);
        }
      }
    }
  }

  // 指の操作終了
  function stopDragging(event) {
    // すでに処理済みのイベントは無視する
    if (!activePointers.has(event.pointerId)) return;

    const wasDragging = isDragging;

    // 星座選択用のタップ判定
    const moveDistance = Math.hypot(
      event.clientX - pointerStartX,
      event.clientY - pointerStartY,
    );

    const wasTap =
      event.type === "pointerup" &&
      activePointers.size === 1 &&
      !isMultiPointerGesture &&
      moveDistance <= 8;

    // タップした位置を記録
    if (wasTap && event.pointerType === "touch") {
      const currentX = event.clientX;
      const currentY = event.clientY;

      // 連続タップの位置が大きく離れていたらリセット
      const tapDistance = Math.hypot(currentX - lastTapX, currentY - lastTapY);

      if (tapCount > 0 && tapDistance > TAP_MOVE_LIMIT * 3) {
        clearTimeout(tapTimer);
        tapCount = 0;
      }

      lastTapX = currentX;
      lastTapY = currentY;

      tapCount++;

      // 前の判定タイマーを解除
      clearTimeout(tapTimer);

      // 3回タップなら縮小
      if (tapCount >= 3) {
        tapCount = 0;
        applyTapZoom(false);
      } else {
        // 2回以下なら、追加タップを待つ
        tapTimer = setTimeout(() => {
          if (tapCount === 2) {
            // ダブルタップなら拡大
            applyTapZoom(true);
          } else if (tapCount === 1) {
            // シングルタップなら従来の星座選択
            handleChartTap(lastTapX, lastTapY);
          }

          tapCount = 0;
        }, TAP_INTERVAL);
      }
    } else if (wasTap && event.pointerType === "mouse") {
      // PCのマウス操作は従来どおり
      handleChartTap(event.clientX, event.clientY);
    }

    // タッチ操作がキャンセルされた場合は連続タップ判定を解除
    if (event.type === "pointercancel" || event.type === "lostpointercapture") {
      clearTimeout(tapTimer);
      tapTimer = null;
      tapCount = 0;
    }

    activePointers.delete(event.pointerId);

    isDragging = false;
    lastPinchDistance = 0;

    // 2本指の片方を離した後、残った指でドラッグを再開
    if (activePointers.size === 1) {
      const remainingPointer = Array.from(activePointers.values())[0];

      lastPointerX = remainingPointer.x;
      lastPointerY = remainingPointer.y;

      // ピンチからドラッグに切り替える際は速度をリセット
      dragVelocityAz = 0;
      dragVelocityAlt = 0;

      isDragging = true;
      lastDragMoveTime = event.timeStamp;
      return;
    }

    // 最後の指を通常に離したときだけ慣性を開始
    if (
      activePointers.size === 0 &&
      wasDragging &&
      event.type === "pointerup"
    ) {
      startInertia();
    } else if (activePointers.size === 0) {
      dragVelocityAz = 0;
      dragVelocityAlt = 0;
    }

    // すべての指を離したら自動宇宙遊泳の再開を予約
    if (activePointers.size === 0) {
      scheduleSpaceSwimResume();
    }

  }

  canvas.addEventListener("pointerup", stopDragging);
  canvas.addEventListener("pointercancel", stopDragging);
  canvas.addEventListener("lostpointercapture", stopDragging);

  // 星図操作中のブラウザ標準スクロールを抑制（iPhoneのLINEブラウザ対策テスト）
  canvas.addEventListener(
    "touchmove",
    (event) => {
      if (event.cancelable) {
        event.preventDefault();
      }
    },
    { passive: false },
  );

  // 星データを読み込む
  async function loadStarData() {
    try {
      const response = await fetch(DATA_PATH);

      if (!response.ok) {
        throw new Error(`HTTPエラー: ${response.status}`);
      }

      const data = await response.json();

      if (!Array.isArray(data)) {
        throw new Error("星データが配列形式ではありません。");
      }

      stars = data.filter(
        (star) =>
          star.id !== "hyg-0" &&
          Number.isFinite(star.ra) &&
          Number.isFinite(star.dec) &&
          Number.isFinite(star.mag) &&
          star.ra >= 0 &&
          star.ra < 360 &&
          star.dec >= -90 &&
          star.dec <= 90,
      );

      dataLoaded = true;
      drawChart();

      status.textContent = `星図表示中：${stars.length}個の恒星データを読み込みました。`;

      tryStartStarWarp();
    } catch (error) {
      console.error("星データの読み込みに失敗しました:", error);
      status.textContent = "星データを読み込めませんでした。";
    }
  }

  // ==========================================
  // 深空天体データを読み込む（M44のテスト）
  // ==========================================

  async function loadDeepSkyObjects() {

    try {
      const response = await fetch("data/deep-sky-objects.json");

      if (!response.ok) {
        throw new Error(`HTTPエラー: ${response.status}`);
      }

      const data = await response.json();

      if (!Array.isArray(data)) {
        throw new Error("深空天体データが配列形式ではありません。");
      }

      // 有効な深空天体をすべて表示対象にする
      deepSkyObjects = data.filter(
        (object) =>
          Number.isFinite(object.ra) &&
          Number.isFinite(object.dec) &&
          deepSkyIcons[object.type],
      );

      deepSkyObjectsLoaded = true;

      drawChart();
    } catch (error) {
      console.error("深空天体データの読み込みに失敗しました:", error);
    }
  }

  // 星座線データを読み込む
  async function loadConstellationLines() {
    try {
      const response = await fetch(LINE_DATA_PATH);

      if (!response.ok) {
        throw new Error(`HTTPエラー: ${response.status}`);
      }

      const data = await response.json();

      if (!Array.isArray(data.constellations)) {
        throw new Error("星座線データの形式が正しくありません。");
      }

      constellations = data.constellations;
      drawChart();

      constellationsLoaded = true;
      tryStartStarWarp();

    } catch (error) {
      console.error("星座線データの読み込みに失敗しました:", error);
    }
  }

  // アステリズムデータを読み込む
  async function loadAsterismLines() {
    try {
      const response = await fetch(ASTERISM_DATA_PATH);

      if (!response.ok) {
        throw new Error(`HTTPエラー: ${response.status}`);
      }

      const data = await response.json();

      if (!Array.isArray(data.asterisms)) {
        throw new Error("アステリズムデータの形式が正しくありません。");
      }

      asterisms = data.asterisms;

      drawChart();

    } catch (error) {
      console.error("アステリズムデータの読み込みに失敗しました:", error);
    }
  }

  // 天の川の輪郭データを読み込む
  async function loadMilkyWayBoundary() {
    try {
      const response = await fetch(MILKY_WAY_BOUNDARY_PATH);

      if (!response.ok) {
        throw new Error(`HTTPエラー: ${response.status}`);
      }

      const data = await response.json();

      if (!Array.isArray(data.segments)) {
        throw new Error("天の川の輪郭データの形式が正しくありません。");
      }

      milkyWaySegments = data.segments.filter(
        (segment) =>
          Array.isArray(segment.ra) &&
          Array.isArray(segment.dec) &&
          segment.ra.length === segment.dec.length &&
          segment.ra.length >= 2 &&
          segment.ra.every(Number.isFinite) &&
          segment.dec.every(Number.isFinite),
      );

      milkyWayBoundaryLoaded = true;

      drawChart();
    } catch (error) {
      console.error("天の川の輪郭データの読み込みに失敗しました:", error);
    }
  }

  // 親ページから流星群の放射点を受信する
  window.addEventListener("message", function (event) {
    // iframeの親ページからのメッセージだけを受け取る
    if (event.source !== window.parent) return;

    // 同じオリジンからのメッセージだけを受け取る
    if (event.origin !== window.location.origin) return;

    const data = event.data;

    if (!data) return;

    // 共有リクエスト
    if (data.type === "request-chart-share") {
      // 既存の共有処理を実行
      shareButton?.click();

      return;
    }

    // 親ページから全画面状態を受信
    if (data.type === "planetarium-fullscreen-changed") {
      if (typeof data.isFullscreen !== "boolean") return;

      // 疑似全画面レイアウトの切り替え
      document.body.classList.toggle(
        "planetarium-fullscreen",
        data.isFullscreen,
      );

      const fullscreenButton = document.getElementById(
        "toggle-planetarium-fullscreen",
      );

      const enterIcon = document.getElementById(
        "fullscreen-enter-icon",
      );

      const exitIcon = document.getElementById(
        "fullscreen-exit-icon",
      );

      if (!fullscreenButton || !enterIcon || !exitIcon) return;

      // アイコンを切り替え
      enterIcon.style.display = data.isFullscreen ? "none" : "block";
      exitIcon.style.display = data.isFullscreen ? "block" : "none";

      // ボタンの説明を切り替え
      fullscreenButton.setAttribute(
        "aria-label",
        data.isFullscreen ? "全画面解除" : "全画面表示",
      );

      fullscreenButton.title = data.isFullscreen
        ? "全画面解除"
        : "全画面表示";

      return;
    }

    // 親ページから観測地点を受信
    if (data.type === "set-observation-location") {
      // 緯度・経度の値を確認
      if (
        !Number.isFinite(data.latitude) ||
        !Number.isFinite(data.longitude) ||
        data.latitude < -90 ||
        data.latitude > 90 ||
        data.longitude < -180 ||
        data.longitude > 180
      ) {
        console.error("観測地点のデータが不正です。", data);
        return;
      }

      // 観測地点を更新
      latitudeDeg = data.latitude;
      longitudeDeg = data.longitude;

      // 星図を再描画
      drawChart();

      return;
    }

        // 親ページから地面表示設定を受信
    if (data.type === "set-ground-rendering") {
      if (typeof data.enabled !== "boolean") return;

      groundRenderingEnabled = data.enabled;

      // 星図を再描画
      drawChart();

      return;
    }

    // 親ページから高度線の明るさ設定を受信
    if (data.type === "set-grid-line-brightness") {
      const validBrightness = [
        "off",
        "dim",
        "normal",
        "bright",
      ];

      if (!validBrightness.includes(data.brightness)) return;

      gridLineBrightness = data.brightness;

      // 星図を再描画
      drawChart();

      return;
    }

    // 親ページから黄道線表示設定を受信
    if (data.type === "set-ecliptic-line-visibility") {
      if (typeof data.enabled !== "boolean") return;

      eclipticLineVisible = data.enabled;

      // 星図を再描画
      drawChart();

      return;
    }

    // 親ページから観測日時を受信
    if (data.type === "set-observation-date") {
      if (!Number.isFinite(data.timestamp)) return;

      const newDate = new Date(data.timestamp);

      if (Number.isNaN(newDate.getTime())) return;

      observationDate = newDate;

      updateDatetimeDisplay();
      drawChart();

      return;
    }

    // 親ページから星座カードの中心座標を受信
    if (data.type === "set-constellation-center") {
      // 赤経・赤緯の値を確認
      if (
        !Number.isFinite(data.ra) ||
        !Number.isFinite(data.dec) ||
        data.ra < 0 ||
        data.ra >= 360 ||
        data.dec < -90 ||
        data.dec > 90
      ) {
        console.error("星座カードの中心座標が不正です。", data);
        return;
      }

      // 以前の流星群の放射点表示を解除
      meteorRadiant = null;

      // 現在の地方恒星時を取得
      const lstDeg = getLocalSiderealTimeDeg();

      // 赤経・赤緯から水平座標の方向ベクトルを求める
      const centerVector = equatorialToHorizontalVector(
        data.ra,
        data.dec,
        lstDeg,
      );

      // 方位角を計算（北0°、東90°）
      const constellationAzDeg = normalizeDeg(
        Math.atan2(centerVector.x, centerVector.y) / RAD,
      );

      // 高度を計算
      const constellationAltDeg =
        Math.asin(Math.max(-1, Math.min(1, centerVector.z))) / RAD;

      // 星図の中心を星座カードの中心に合わせる
      centerAzDeg = constellationAzDeg;
      centerAltDeg = constellationAltDeg;
      //プラネタリウムパネルの初期拡大率（視野角）
      fieldOfViewDeg = 30;

      // 星図を再描画
      drawChart();

      // 状態を表示
      status.textContent = `${data.name || "星座カード"}の中心を表示中`;

      return;
    }

    // 親ページから星座評価のリセットを受信
    if (data.type === "reset-constellation-ratings") {
      constellationRatings = {};

      saveConstellationRatings();
      drawChart();

      status.textContent = "星座評価をリセットしました";

      return;
    }

    // 流星群の放射点以外は処理しない
    if (data.type !== "set-meteor-radiant") {
      return;
    }

    // 赤経・赤緯の値を確認
    if (
      !Number.isFinite(data.ra) ||
      !Number.isFinite(data.dec) ||
      data.ra < 0 ||
      data.ra >= 360 ||
      data.dec < -90 ||
      data.dec > 90
    ) {
      console.error("流星群の放射点データが不正です。", data);
      return;
    }

    // 受信した放射点の赤経・赤緯を保存
    meteorRadiant = {
      name: data.name,
      peak: data.peak,
      start: data.start,
      end: data.end,
      ra: data.ra,
      dec: data.dec,
    };

    // 現在の地方恒星時を取得
    const lstDeg = getLocalSiderealTimeDeg();

    // 赤経・赤緯から水平座標の方向ベクトルを求める
    const radiantVector = equatorialToHorizontalVector(
      data.ra,
      data.dec,
      lstDeg,
    );

    // 方位角を計算（北0°、東90°）
    const radiantAzDeg = normalizeDeg(
      Math.atan2(radiantVector.x, radiantVector.y) / RAD,
    );

    // 高度を計算
    const radiantAltDeg =
      Math.asin(Math.max(-1, Math.min(1, radiantVector.z))) / RAD;

    // 星図の中心を放射点に合わせる
    centerAzDeg = radiantAzDeg;
    centerAltDeg = radiantAltDeg;

    // 星図を再描画
    drawChart();

    // 状態を確認
    status.textContent =
      `流星群の放射点を表示中：方位 ${radiantAzDeg.toFixed(1)}° ` +
      `高度 ${radiantAltDeg.toFixed(1)}°`;

  });

  // ==========================================
  // 共有URLから星空の状態を復元
  // ==========================================

  function restoreSharedChartState() {
    const params = new URLSearchParams(window.location.search);

    // 流星群情報を共有URLから復元
    const meteorName = params.get("meteorName");
    const meteorPeak = params.get("meteorPeak");
    const meteorStart = params.get("meteorStart");
    const meteorEnd = params.get("meteorEnd");
    const meteorRa = params.get("meteorRa");
    const meteorDec = params.get("meteorDec");

    // 6項目がすべて存在する場合のみ復元
    if (
      meteorName &&
      meteorPeak &&
      meteorStart &&
      meteorEnd &&
      meteorRa !== null &&
      meteorDec !== null
    ) {
      const ra = Number(meteorRa);
      const dec = Number(meteorDec);

      const startDate = new Date(meteorStart);
      const endDate = new Date(meteorEnd);

      if (
        Number.isFinite(ra) &&
        ra >= 0 &&
        ra < 360 &&
        Number.isFinite(dec) &&
        dec >= -90 &&
        dec <= 90 &&
        !Number.isNaN(startDate.getTime()) &&
        !Number.isNaN(endDate.getTime())
      ) {
        meteorRadiant = {
          name: meteorName,
          peak: meteorPeak,
          start: meteorStart,
          end: meteorEnd,
          ra: ra,
          dec: dec,
        };
      }
    }

    // 観測地点（緯度・経度）
    const sharedLat = params.get("lat");
    const sharedLon = params.get("lon");

    if (sharedLat !== null && sharedLon !== null) {
      const lat = Number(sharedLat);
      const lon = Number(sharedLon);

      if (
        Number.isFinite(lat) &&
        Number.isFinite(lon) &&
        lat >= -90 &&
        lat <= 90 &&
        lon >= -180 &&
        lon <= 180
      ) {
        latitudeDeg = lat;
        longitudeDeg = lon;
      }
    }

    // 観測日時
    const sharedDate = params.get("chartDate");

    if (sharedDate) {
      const date = new Date(sharedDate);

      if (!Number.isNaN(date.getTime())) {
        observationDate = date;
      }
    }

    // 方角
    if (params.has("az")) {
      const az = Number(params.get("az"));

      if (Number.isFinite(az)) {
        centerAzDeg = normalizeDeg(az);
      }
    }

    // 高度
    if (params.has("alt")) {
      const alt = Number(params.get("alt"));

      if (Number.isFinite(alt)) {
        centerAltDeg = Math.max(-89.5, Math.min(89.5, alt));
      }
    }

    // 拡大率（視野角）
    if (params.has("fov")) {
      const fov = Number(params.get("fov"));

      if (
        Number.isFinite(fov) &&
        fov >= MIN_FIELD_OF_VIEW_DEG &&
        fov <= MAX_FIELD_OF_VIEW_DEG
      ) {
        fieldOfViewDeg = fov;
      }
    }

    // 文字サイズ
    const sharedText = params.get("text");

    if (["small", "medium", "large"].includes(sharedText)) {
      chartTextSize = sharedText;
    }

    // 天体ラベルの表示・非表示
    const sharedLabels = params.get("labels");

    if (sharedLabels === "1") {
      objectLabelsVisible = true;
    } else if (sharedLabels === "0") {
      objectLabelsVisible = false;
    }

    // 星座評価（★★★）の表示・非表示
    const sharedRatings = params.get("ratings");

    if (sharedRatings === "1") {
      constellationRatingsVisible = true;
    } else if (sharedRatings === "0") {
      constellationRatingsVisible = false;
    }

    // 星座線の表示・非表示
    const sharedConstellationLines = params.get("constellationLines");

    if (sharedConstellationLines === "1") {
      constellationLinesVisible = true;
    } else if (sharedConstellationLines === "0") {
      constellationLinesVisible = false;
    }

    // 限定表示する星座のIDを復元
    const sharedConstellations = params.get("constellations");

    if (sharedConstellations !== null) {
      discoveredConstellationIds.clear();

      // 発見したアステリズムと進行中のアニメーションをリセット
      discoveredAsterismIds.clear();

      if (asterismLineAnimationFrame !== null) {
        cancelAnimationFrame(asterismLineAnimationFrame);
        asterismLineAnimationFrame = null;
      }

      selectedAsterismId = null;
      asterismAnimationProgress = 0;

      sharedConstellations
        .split(",")
        .filter((id) => id !== "")
        .forEach((id) => {
          discoveredConstellationIds.add(id);
        });
    }

    // 共有URLから表示するアステリズムを表現する線のIDを復元
    const sharedAsterisms = params.get("asterisms");

    if (sharedAsterisms !== null) {
      discoveredAsterismIds.clear();

      sharedAsterisms
        .split(",")
        .filter((id) => id !== "")
        .forEach((id) => {
          discoveredAsterismIds.add(id);
        });
    }

    // 星座評価ボタンの表示を更新
    const ratingButton = document.getElementById(
      "toggle-constellation-ratings",
    );

    if (ratingButton) {
      const icon = constellationRatingsVisible ? "★" : "☆";
      const label = constellationRatingsVisible
        ? "星座評価を非表示"
        : "星座評価を表示";

      ratingButton.textContent = icon;
      ratingButton.setAttribute("aria-label", label);
      ratingButton.title = label;
    }

    // 星座線ボタンの表示を更新
    updateConstellationLinesButton();

    // 文字サイズボタンの選択状態を更新
    document
      .querySelectorAll("#chart-text-size-panel button[data-text-size]")
      .forEach((button) => {
        button.classList.toggle(
          "active",
          button.dataset.textSize === chartTextSize,
        );
      });
  }

  // 共有情報を初回描画前に反映
  restoreSharedChartState();

  // =================================
  // 共有プラネタリウムの受信通知
  // =================================

  const chartSharedNotice = document.getElementById("chart-shared-notice");

  const chartSharedNoticeClose = document.getElementById(
    "chart-shared-notice-close",
  );

  let chartSharedNoticeTimer = null;

  // 通知を閉じる
  function hideChartSharedNotice() {
    if (chartSharedNotice) {
      chartSharedNotice.hidden = true;
    }

    if (chartSharedNoticeTimer !== null) {
      clearTimeout(chartSharedNoticeTimer);
      chartSharedNoticeTimer = null;
    }
  }

  // 共有日時がURLに含まれている場合だけ表示
  if (
    new URLSearchParams(window.location.search).has("chartDate") &&
    chartSharedNotice
  ) {
    chartSharedNotice.hidden = false;

    chartSharedNoticeTimer = setTimeout(() => {
      hideChartSharedNotice();
    }, 6000);
  }

  // ×ボタン
  if (chartSharedNoticeClose) {
    chartSharedNoticeClose.addEventListener("click", hideChartSharedNotice);
  }

  // 初回表示
  resizeCanvas();

  // 画面サイズ変更に対応
  window.addEventListener("resize", resizeCanvas);

  // コンテナのサイズ変化に対応
  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(resizeCanvas);
    observer.observe(container);
  }

  // 1分ごとに星図を再描画
  window.setInterval(drawChart, 60_000);

  loadStarData();
  loadConstellationLines();
  loadAsterismLines();
  loadDeepSkyObjects();
  loadMilkyWayBoundary();

  // プラネタリウムの流星アニメーションを開始
  startChartMeteorAnimation();

  // =================================
  // 観測日時ボタンの選択
  // =================================

  const datetimeFields = document.querySelectorAll(".datetime-field");

  // 最初のボタン選択（year,month,day,hour,minute）
  let selectedDatetimeUnit = "hour";

  // 選択状態を更新
  function updateDatetimeSelection() {
    datetimeFields.forEach((button) => {
      const isSelected = button.dataset.unit === selectedDatetimeUnit;

      button.classList.toggle("active", isSelected);
    });
  }

  // 年月日時分ボタンをクリック
  datetimeFields.forEach((button) => {
    button.addEventListener("click", () => {
      selectedDatetimeUnit = button.dataset.unit;

      updateDatetimeSelection();
    });
  });

  // 初期状態を反映
  updateDatetimeSelection();

  // =================================
  // 観測日時の表示更新
  // =================================

  function updateDatetimeDisplay() {
    const date = getObservationDate();

    document.getElementById("datetime-year").textContent = date.getFullYear();

    document.getElementById("datetime-month").textContent = String(
      date.getMonth() + 1,
    ).padStart(2, "0");

    document.getElementById("datetime-day").textContent = String(
      date.getDate(),
    ).padStart(2, "0");

    document.getElementById("datetime-hour").textContent = String(
      date.getHours(),
    ).padStart(2, "0");

    document.getElementById("datetime-minute").textContent = String(
      date.getMinutes(),
    ).padStart(2, "0");
  }

  // 初期日時を画面に反映
  updateDatetimeDisplay();

  // =================================
  // 観測日時の変更
  // =================================

  function changeObservationDate(direction) {
    const date = getObservationDate();

    switch (selectedDatetimeUnit) {
      case "year":
        date.setFullYear(date.getFullYear() + direction);
        break;

      case "month":
        date.setMonth(date.getMonth() + direction);
        break;

      case "day":
        date.setDate(date.getDate() + direction);
        break;

      case "hour":
        date.setHours(date.getHours() + direction);
        break;

      case "minute":
        date.setMinutes(date.getMinutes() + direction);
        break;
    }

    observationDate = date;

    updateDatetimeDisplay();

    // 年月日時分を金色にフラッシュ
    const datetimeDisplay = document.getElementById("datetime-display");

    datetimeDisplay.classList.remove("datetime-flash");

    // アニメーションを再実行
    void datetimeDisplay.offsetWidth;

    datetimeDisplay.classList.add("datetime-flash");

    drawChart();
  }

  // =================================
  // 左右矢印の長押し連続変更
  // =================================

  let datetimeRepeatTimer = null;
  let datetimeRepeatInterval = null;

  // 連続変更を停止
  function stopDatetimeRepeat() {
    // 1秒後の開始予約を解除
    if (datetimeRepeatTimer !== null) {
      clearTimeout(datetimeRepeatTimer);

      datetimeRepeatTimer = null;
    }

    // 連続変更を停止
    if (datetimeRepeatInterval !== null) {
      clearInterval(datetimeRepeatInterval);

      datetimeRepeatInterval = null;
    }
  }

  // 矢印を押したとき
  function startDatetimeRepeat(direction) {
    // すでに動作中なら何もしない
    if (datetimeRepeatTimer !== null || datetimeRepeatInterval !== null) return;

    // 最初の1回はすぐに変更
    changeObservationDate(direction);

    // 設定ミリ秒後から連続変更を開始
    datetimeRepeatTimer = setTimeout(() => {
      datetimeRepeatTimer = null;

      datetimeRepeatInterval = setInterval(() => {
        changeObservationDate(direction);
      }, 150);
    }, 300);
  }

  // 左矢印
  document
    .getElementById("datetime-prev")
    .addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;

      event.preventDefault();

      startDatetimeRepeat(-1);
    });

  // 右矢印
  document
    .getElementById("datetime-next")
    .addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;

      event.preventDefault();

      startDatetimeRepeat(1);
    });

  // マウス・指を離したら停止
  window.addEventListener("pointerup", stopDatetimeRepeat);

  // 操作がキャンセルされたら停止
  window.addEventListener("pointercancel", stopDatetimeRepeat);

  // ウィンドウからフォーカスが外れたら停止
  window.addEventListener("blur", stopDatetimeRepeat);

  // =================================
  // 今の空に戻す
  // =================================

  document.getElementById("datetime-now").addEventListener("click", () => {
    // 長押し処理が動いていれば停止
    stopDatetimeRepeat();

    // 現在日時を取得
    observationDate = new Date();

    // 日時表示を更新
    updateDatetimeDisplay();

    // 年月日時分を金色にフラッシュ
    const datetimeDisplay = document.getElementById("datetime-display");

    datetimeDisplay.classList.remove("datetime-flash");

    // アニメーションを再実行
    void datetimeDisplay.offsetWidth;

    datetimeDisplay.classList.add("datetime-flash");

    // 星図を再描画
    drawChart();
  });

  // =================================
  // プラネタリウムの共有
  // =================================

  const shareButton = document.getElementById("chart-share-button");

  const visibleShareButton = document.getElementById(
    "chart-share-visible-button",
  );

  const shareNotice = document.getElementById("chart-share-notice");

  const shareNoticeClose = document.getElementById("chart-share-notice-close");

  let shareNoticeTimer = null;

  // メッセージを閉じる
  function hideShareNotice() {
    shareNotice.hidden = true;

    if (shareNoticeTimer !== null) {
      clearTimeout(shareNoticeTimer);
      shareNoticeTimer = null;
    }
  }

  // メッセージを表示する
  function showShareNotice() {
    if (shareNoticeTimer !== null) {
      clearTimeout(shareNoticeTimer);
    }

    shareNotice.hidden = false;

    // 秒後に自動で消す
    shareNoticeTimer = setTimeout(() => {
      hideShareNotice();
    }, 6000);
  }

  // ×ボタン
  if (shareNoticeClose) {
    shareNoticeClose.addEventListener("click", hideShareNotice);
  }

  // 共有ボタン
  if (shareButton) {
    shareButton.addEventListener("click", async () => {
      // 現在の観測日時
      const date = getObservationDate();

      const localDateTime =
        `${date.getFullYear()}-` +
        `${String(date.getMonth() + 1).padStart(2, "0")}-` +
        `${String(date.getDate()).padStart(2, "0")}T` +
        `${String(date.getHours()).padStart(2, "0")}:` +
        `${String(date.getMinutes()).padStart(2, "0")}`;

      // 親ページのindex.htmlを共有URLのベースにする
      const shareURL = new URL("../index.html", window.location.href);

      shareURL.searchParams.set("chartDate", localDateTime);

      // 観測地点（緯度・経度）
      shareURL.searchParams.set("lat", latitudeDeg.toString());
      shareURL.searchParams.set("lon", longitudeDeg.toString());

      shareURL.searchParams.set("az", centerAzDeg.toFixed(2));
      shareURL.searchParams.set("alt", centerAltDeg.toFixed(2));
      shareURL.searchParams.set("fov", fieldOfViewDeg.toFixed(2));
      shareURL.searchParams.set("text", chartTextSize);
      shareURL.searchParams.set("labels", objectLabelsVisible ? "1" : "0");

      // ★★★の表示・非表示状態
      shareURL.searchParams.set(
        "ratings",
        constellationRatingsVisible ? "1" : "0",
      );

      // 星座線の表示状態
      shareURL.searchParams.set(
        "constellationLines",
        constellationLinesVisible ? "1" : "0",
      );

      // 限定表示中の星座ID一覧
      shareURL.searchParams.set(
        "constellations",
        Array.from(discoveredConstellationIds).join(","),
      );

      // 表示中のアステリズムを表現する線のID一覧
      shareURL.searchParams.set(
        "asterisms",
        Array.from(discoveredAsterismIds).join(","),
      );

      // 流星群情報を共有URLに追加
      if (
        meteorRadiant &&
        meteorRadiant.name &&
        meteorRadiant.peak &&
        meteorRadiant.start &&
        meteorRadiant.end &&
        Number.isFinite(Number(meteorRadiant.ra)) &&
        Number.isFinite(Number(meteorRadiant.dec))
      ) {
        shareURL.searchParams.set("meteorName", meteorRadiant.name);

        shareURL.searchParams.set("meteorPeak", meteorRadiant.peak);

        shareURL.searchParams.set("meteorStart", meteorRadiant.start);

        shareURL.searchParams.set("meteorEnd", meteorRadiant.end);

        shareURL.searchParams.set("meteorRa", meteorRadiant.ra);

        shareURL.searchParams.set("meteorDec", meteorRadiant.dec);
      }

      // クリップボードにコピー
      try {
        await navigator.clipboard.writeText(shareURL.toString());

        showShareNotice();
      } catch (error) {
        console.error("共有情報のコピーに失敗しました:", error);

        hideShareNotice();
      }
    });
  }

  // 画面上の共有ボタンから既存の共有処理を呼び出す
  if (visibleShareButton) {
    visibleShareButton.addEventListener("click", () => {
      shareButton?.click();
    });
  }
})();