
/* ============================
   game/js/game-constellation-bar.js
   星座バーのデータ読み込み・管理を行う。
   ============================ */

(() => {
  "use strict";

  // 星座バーのJSONファイル
  const DATA_URL = "data/constellation-bars.json";

  // 読み込んだ星座データ
  let constellationData = null;

  // 読み込み状態
  let loadingPromise = null;

  // JSONデータの検証
  function validateData(data) {

    if (!data || typeof data !== "object") {
      throw new Error("星座バーのデータ形式が不正です。");
    }

    if (data.version !== 1) {
      throw new Error("星座バーのデータバージョンが不正です。");
    }

    if (
      data.constellationCount !== 48 ||
      !Array.isArray(data.constellations) ||
      data.constellations.length !== 48
    ) {
      throw new Error("48星座のデータが揃っていません。");
    }

    for (const constellation of data.constellations) {

      if (
        !constellation.id ||
        !constellation.name ||
        !Number.isFinite(constellation.angularSize) ||
        constellation.angularSize <= 0 ||
        !Array.isArray(constellation.points) ||
        !Array.isArray(constellation.segments)
      ) {
        throw new Error("星座データの構造が不正です。");
      }

      // 座標の検証
      for (const point of constellation.points) {

        if (
          !Number.isFinite(point.x) ||
          !Number.isFinite(point.y) ||
          point.x < 0 ||
          point.x > 1 ||
          point.y < 0 ||
          point.y > 1
        ) {
          throw new Error(
            `${constellation.name} の座標が不正です。`
          );
        }
      }

      // 線分の接続先を検証
      for (const segment of constellation.segments) {

        if (
          !Array.isArray(segment) ||
          segment.length !== 2 ||
          !Number.isInteger(segment[0]) ||
          !Number.isInteger(segment[1]) ||
          segment[0] < 0 ||
          segment[1] < 0 ||
          segment[0] >= constellation.points.length ||
          segment[1] >= constellation.points.length
        ) {
          throw new Error(
            `${constellation.name} の線分データが不正です。`
          );
        }
      }
    }

    return true;
  }

  // 星座バーのJSONを読み込む
  function load() {

    // 二重読み込みを防止
    if (loadingPromise) {
      return loadingPromise;
    }

    loadingPromise = fetch(DATA_URL)
      .then(response => {

        if (!response.ok) {
          throw new Error(
            `星座バーの読み込みに失敗しました: ${response.status}`
          );
        }

        return response.json();
      })
      .then(data => {

        validateData(data);

        constellationData = data.constellations;

        console.log(
          `星座バーを読み込みました: ${constellationData.length}星座`
        );

        return constellationData;
      })
      .catch(error => {

        console.error(
          "星座バーの読み込みエラー:",
          error
        );

        loadingPromise = null;

        return null;
      });

    return loadingPromise;
  }

  // 全星座のデータを取得
  function getAll() {
    return constellationData || [];
  }

  // 星座IDからデータを取得
  function getById(id) {

    if (!constellationData) {
      return null;
    }

    return constellationData.find(
      constellation => constellation.id === id
    ) || null;
  }

  // データ読み込み済みか確認
  function isLoaded() {
    return constellationData !== null;
  }


  // 星座の各線分をCanvas上の座標に変換
  function getTransformedSegments(
    constellation,
    x,
    y,
    width,
    height,
    rotationDegrees = 0
  ) {

    if (
      !constellation ||
      !Array.isArray(constellation.points) ||
      !Array.isArray(constellation.segments) ||
      constellation.points.length === 0 ||
      width <= 0 ||
      height <= 0
    ) {
      return null;
    }

    // 星座の座標範囲を取得
    const xs = constellation.points.map(point => point.x);
    const ys = constellation.points.map(point => point.y);

    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    const sourceWidth = maxX - minX;
    const sourceHeight = maxY - minY;

    if (sourceWidth === 0 || sourceHeight === 0) {
      return null;
    }

    // 縦横比を維持して描画サイズを決定
    const scale = Math.min(
      width / sourceWidth,
      height / sourceHeight
    );

    const drawWidth = sourceWidth * scale;
    const drawHeight = sourceHeight * scale;

    // 描画領域の中央に配置
    const offsetX = x + (width - drawWidth) / 2;
    const offsetY = y + (height - drawHeight) / 2;

    // 回転の中心
    const centerX = x + width / 2;
    const centerY = y + height / 2;

    // 度数法からラジアンへ変換
    const angle = rotationDegrees * Math.PI / 180;

    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    // Canvas座標を回転させる
    function rotatePoint(px, py) {

      const dx = px - centerX;
      const dy = py - centerY;

      return {
        x: centerX + dx * cos - dy * sin,
        y: centerY + dx * sin + dy * cos
      };
    }

    // 各線分をCanvas座標に変換
    return constellation.segments.map(segment => {

      const pointA = constellation.points[segment[0]];
      const pointB = constellation.points[segment[1]];

      const a = rotatePoint(
        offsetX + (pointA.x - minX) * scale,
        offsetY + (pointA.y - minY) * scale
      );

      const b = rotatePoint(
        offsetX + (pointB.x - minX) * scale,
        offsetY + (pointB.y - minY) * scale
      );

      return {
        ax: a.x,
        ay: a.y,
        bx: b.x,
        by: b.y
      };
    });
  }

  // 星座の形状をCanvasに描画
  function draw(ctx, constellation, x, y, width, height, options = {}) {

    if (!ctx) {
      return false;
    }

    // 星座線のCanvas座標を取得
    const segments = getTransformedSegments(
      constellation,
      x,
      y,
      width,
      height,
      options.rotationDegrees ?? 0
    );

    if (!segments || segments.length === 0) {
      return false;
    }

    // しおれ具合（0～1）
    const wiltProgress = Math.max(
      0,
      Math.min(1, options.wiltProgress ?? 0)
    );

    // 星座線のY座標範囲
    const allY = segments.flatMap(segment => [
      segment.ay,
      segment.by
    ]);

    const minY = Math.min(...allY);
    const maxY = Math.max(...allY);
    const rangeY = Math.max(1, maxY - minY);

    // しおれによる変形量を計算
    function wiltPoint(px, py) {

      if (wiltProgress <= 0) {
        return { x: px, y: py };
      }

      // 上から下へ順番にしおれが進む
      const position = (py - minY) / rangeY;

      const localProgress = Math.max(
        0,
        Math.min(
          1,
          (wiltProgress - position * 0.72) / 0.28
        )
      );

      // なめらかな変化
      const eased =
        localProgress *
        localProgress *
        (3 - 2 * localProgress);

      // 星座の中心を基準に縦方向を圧縮
      const verticalScale = 1 - 0.95 * eased;

      const centerY = (minY + maxY) / 2;

      const compressedY =
        centerY + (py - centerY) * verticalScale;

      // 下方向へ大きく垂らす
      const droop = height * 0.65 * eased;

      return {
        x: px,
        y: compressedY + droop
      };
    }

    // 描画スタイル
    ctx.save();

    ctx.strokeStyle = options.strokeStyle || "#FFFFFF";
    ctx.lineWidth = options.lineWidth ?? 2;
    ctx.globalAlpha = options.opacity ?? 1;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // 星座線を描画
    ctx.beginPath();

    for (const segment of segments) {

      const a = wiltPoint(segment.ax, segment.ay);
      const b = wiltPoint(segment.bx, segment.by);

      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }

    ctx.stroke();
    ctx.restore();

    return true;
  }

  // ゲーム本体から利用できるように公開
  window.GameConstellationBar = {
    load,
    getAll,
    getById,
    isLoaded,
    getTransformedSegments,
    draw
  };

  // ファイル読み込み時にJSONの読み込みを開始
  load();

})();
