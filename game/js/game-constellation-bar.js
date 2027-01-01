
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

  // 星座ごとの座標範囲をキャッシュ
  const constellationBoundsCache = new WeakMap();

  // 星座ごとの恒星データをキャッシュ
  const pointStarDataCache = new WeakMap();

  // 恒星ごとの色・大きさをキャッシュ
  const starAppearanceCache = new WeakMap();

  // 星座の座標範囲を取得（初回のみ計算してキャッシュ）
  function getConstellationBounds(constellation) {
    let bounds = constellationBoundsCache.get(constellation);

    // キャッシュ済みなら再計算しない
    if (bounds) return bounds;

    const points = constellation.points;

    if (!Array.isArray(points) || points.length === 0) {
      return null;
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    // 星座の座標範囲を計算
    for (const point of points) {
      minX = Math.min(minX, point.x);
      maxX = Math.max(maxX, point.x);
      minY = Math.min(minY, point.y);
      maxY = Math.max(maxY, point.y);
    }

    bounds = {
      minX,
      maxX,
      minY,
      maxY,
      sourceWidth: maxX - minX,
      sourceHeight: maxY - minY
    };

    // 計算結果を保存
    constellationBoundsCache.set(constellation, bounds);

    return bounds;
  }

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

  // 星座の各頂点に対応する恒星情報を取得
  function getConstellationStars(constellation) {

    if (
      !constellation ||
      !Array.isArray(constellation.points) ||
      !Array.isArray(constellation.sourceStarIds) ||
      constellation.points.length !== constellation.sourceStarIds.length ||
      !window.GameStarCatalog ||
      !window.GameStarCatalog.isLoaded()
    ) {
      return null;
    }

    // 各頂点に対応する恒星情報を取得
    return constellation.sourceStarIds.map(starId => {

      const star = window.GameStarCatalog.getById(starId);

      if (!star) {
        return null;
      }

      // 実視等級
      const magnitude = Number(star.mag);

      // 等級に応じた星の大きさ
      let radius = 0.4;

      if (Number.isFinite(magnitude)) {

        if (magnitude < 1.5) {
          radius = 4.5;
        } else if (magnitude < 2.5) {
          radius = 3.0;
        } else if (magnitude < 3.5) {
          radius = 2.0;
        } else if (magnitude < 4.5) {
          radius = 1.5;
        } else if (magnitude < 5.5) {
          radius = 0.7;
        }
      }

      // スペクトル型から星の色を取得
      const spect = String(star.spect || "")
        .trim()
        .toUpperCase();

      const spectralClass = spect.match(/^[OBAFGKM]/)?.[0] || "";

      const style = window.STAR_STYLE_CONFIG || {};

      let color =
        style.spectralColors?.[spectralClass] || "#FFFFFF";

      // ズベンエシャマリの個別色
      if (star.id === "hip-74785") {
        color = "#D8FFD8";
      }

      return {
        id: star.id,
        magnitude,
        radius,
        color
      };
    });
  }

  // 星座の各頂点に対応する恒星データを取得
  function getPointStarData(constellation) {

    if (
      !constellation ||
      !Array.isArray(constellation.points) ||
      !Array.isArray(constellation.sourceStarIds)
    ) {
      return [];
    }

    // 恒星カタログが利用できない場合
    if (
      !window.GameStarCatalog ||
      !window.GameStarCatalog.isLoaded()
    ) {
      return [];
    }

    // キャッシュ済みなら再利用
    const cachedData = pointStarDataCache.get(constellation);

    if (cachedData) {
      return cachedData;
    }

    // 各頂点に対応する恒星を取得
    const pointStarData = constellation.points.map((point, index) => {

      const starId = constellation.sourceStarIds[index];

      if (!starId) {
        return null;
      }

      const star = window.GameStarCatalog.getById(starId);

      if (!star) {
        return null;
      }

      return {
        pointIndex: index,
        starId,
        star,
        magnitude: star.mag,
        spectralType: star.spect || ""
      };
    });

    // 取得結果をキャッシュ
    pointStarDataCache.set(constellation, pointStarData);

    return pointStarData;
  }

  // 恒星の色と大きさを取得
  function getStarAppearance(star) {

    if (!star) {
      return null;
    }

    // キャッシュ済みなら再利用
    const cachedAppearance = starAppearanceCache.get(star);

    if (cachedAppearance) {
      return cachedAppearance;
    }

    // スペクトル型から星の色を取得
    const spectralType = String(star.spect || "")
      .trim()
      .toUpperCase();

    const spectralClass =
      spectralType.match(/^[OBAFGKM]/)?.[0] || "";

    const style = window.STAR_STYLE_CONFIG || {};

    let color =
      style.spectralColors?.[spectralClass] || "#FFFFFF";

    // ズベンエシャマリの個別色
    if (star.id === "hip-74785") {
      color = "#D8FFD8";
    }

    // 実視等級から星の大きさを決定
    const magnitude = Number(star.mag);

    let radius = 2.4;

    if (Number.isFinite(magnitude)) {

      if (magnitude < 1.5) {
        radius = 14.0;
      } else if (magnitude < 2.5) {
        radius = 10.0;
      } else if (magnitude < 3.5) {
        radius = 7.6;
      } else if (magnitude < 4.5) {
        radius = 5.6;
      } else if (magnitude < 5.5) {
        radius = 3.6;
      }
    }

    // 恒星の外観情報を保存
    const appearance = {
      color,
      radius
    };

    starAppearanceCache.set(star, appearance);

    return appearance;
  }

  // 4方向に尖った星をCanvasに描画
  function drawFourPointStar(ctx, x, y, radius, color) {

    if (
      !ctx ||
      !Number.isFinite(radius) ||
      radius <= 0
    ) {
      return;
    }

    ctx.fillStyle = color || "#FFFFFF";

    // 残機アイコン中央上の星と同じ形
    ctx.beginPath();
    ctx.moveTo(x, y - radius);
    ctx.lineTo(x + radius * 0.42, y - radius * 0.25);
    ctx.lineTo(x + radius, y);
    ctx.lineTo(x + radius * 0.42, y + radius * 0.25);
    ctx.lineTo(x, y + radius);
    ctx.lineTo(x - radius * 0.42, y + radius * 0.25);
    ctx.lineTo(x - radius, y);
    ctx.lineTo(x - radius * 0.42, y - radius * 0.25);
    ctx.closePath();

    ctx.fill();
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

    // キャッシュ済みの星座座標範囲を取得
    const bounds = getConstellationBounds(constellation);

    if (!bounds) {
      return null;
    }

    const minX = bounds.minX;
    const minY = bounds.minY;
    const sourceWidth = bounds.sourceWidth;
    const sourceHeight = bounds.sourceHeight;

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

  // 星座の各頂点をCanvas上の座標に変換
  function getTransformedPoints(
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
      constellation.points.length === 0 ||
      width <= 0 ||
      height <= 0
    ) {
      return null;
    }

    // キャッシュ済みの星座座標範囲を取得
    const bounds = getConstellationBounds(constellation);

    if (!bounds) {
      return null;
    }

    const minX = bounds.minX;
    const minY = bounds.minY;
    const sourceWidth = bounds.sourceWidth;
    const sourceHeight = bounds.sourceHeight;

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

    // 各頂点をCanvas座標に変換
    return constellation.points.map(point => {

      return rotatePoint(
        offsetX + (point.x - minX) * scale,
        offsetY + (point.y - minY) * scale
      );
    });
  }

  // 星座の形状をCanvasに描画
  function draw(ctx, constellation, x, y, width, height, options = {}) {

    if (!ctx) {
      return false;
    }

    // 星座の各頂点のCanvas座標を取得
    const points = getTransformedPoints(
      constellation,
      x,
      y,
      width,
      height,
      options.rotationDegrees ?? 0
    );

    if (
      !points ||
      points.length === 0 ||
      !Array.isArray(constellation.segments)
    ) {
      return false;
    }

    // 変換済みの頂点座標から星座線を組み立てる
    const segments = constellation.segments.map(segment => {

      const pointA = points[segment[0]];
      const pointB = points[segment[1]];

      return {
        ax: pointA.x,
        ay: pointA.y,
        bx: pointB.x,
        by: pointB.y
      };
    });

    if (segments.length === 0) {
      return false;
    }

    // しおれ具合（0～1）
    const wiltProgress = Math.max(
      0,
      Math.min(1, options.wiltProgress ?? 0)
    );

    // 星座の頂点のY座標範囲
    let minY = Infinity;
    let maxY = -Infinity;

    for (const point of points) {
      if (point.y < minY) minY = point.y;
      if (point.y > maxY) maxY = point.y;
    }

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
    ctx.lineWidth = options.lineWidth ?? 2.7;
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

    // 各頂点に恒星の星マークを描画
    const pointStars = getPointStarData(constellation);

    for (const pointStar of pointStars) {

      if (!pointStar) {
        continue;
      }

      // 恒星の色と大きさを取得
      const appearance = getStarAppearance(pointStar.star);

      if (!appearance) {
        continue;
      }

      // 頂点にしおれ変形を適用
      const position = wiltPoint(
        points[pointStar.pointIndex].x,
        points[pointStar.pointIndex].y
      );

      // 4方向の星を描画
      drawFourPointStar(
        ctx,
        position.x,
        position.y,
        appearance.radius,
        appearance.color
      );
    }

    ctx.restore();

    return true;
  }

  // ゲーム本体から利用できるように公開
  window.GameConstellationBar = {
    load,
    getAll,
    getById,
    isLoaded,
    getPointStarData,
    getStarAppearance,
    getTransformedSegments,
    getTransformedPoints,
    draw
  };

  // ファイル読み込み時にJSONの読み込みを開始
  load();

})();
