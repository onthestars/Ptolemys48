
/* ============================
   game/js/game-normal-bar.js
   ノーマルバーの画像・描画・回転・衝突判定
============================ */

(() => {
  "use strict";

  // ============================
  // 基本設定
  // ============================

  const NORMAL_BAR_CONFIG = {

    // 初期幅：3マス分
    INITIAL_WIDTH_CELLS: 3,

    // 衝突時の点灯時間（秒ではなくミリ秒）
    LIGHTING_DURATION: 50

  };

  // ============================
  // 画像
  // ============================

  const normalImage = new Image();
  const lightingImage = new Image();

  normalImage.src = "image/normal-bar.png";
  lightingImage.src = "image/normal-bar-lighting.png";

  let loadingPromise = null;
  let loaded = false;

  // ============================
  // 点灯状態
  // ============================

  let lightingUntil = 0;

  // ============================
  // 画像読み込み
  // ============================

  function loadImage(image) {

    return new Promise((resolve, reject) => {

      if (image.complete && image.naturalWidth > 0) {
        resolve();
        return;
      }

      image.onload = () => resolve();

      image.onerror = () => {
        reject(
          new Error(
            `ノーマルバー画像を読み込めません: ${image.src}`
          )
        );
      };

    });

  }

  async function load() {

    if (loaded) return;

    if (loadingPromise) {
      return loadingPromise;
    }

    loadingPromise = Promise.all([
      loadImage(normalImage),
      loadImage(lightingImage)
    ])
      .then(() => {

        loaded = true;

        console.log(
          "ノーマルバー画像読み込み完了:",
          normalImage.naturalWidth,
          "×",
          normalImage.naturalHeight
        );

      })
      .catch(error => {

        loadingPromise = null;
        console.error(error);

        throw error;

      });

    return loadingPromise;
  }

  // ============================
  // サイズ取得
  // ============================

  function getWidth() {

    return GameMap.CELL_WIDTH *
      NORMAL_BAR_CONFIG.INITIAL_WIDTH_CELLS;

  }

  function getHeight() {

    if (!loaded) return null;

    return getWidth() *
      normalImage.naturalHeight /
      normalImage.naturalWidth;

  }

  function getSize() {

    if (!loaded) return null;

    return {
      width: getWidth(),
      height: getHeight()
    };
  }

  // ============================
  // 回転角度の正規化
  // ============================

  function normalizeRotation(degrees = 0) {

    return ((degrees % 360) + 360) % 360;
  }

  // ============================
  // 回転後の外形サイズ
  // ============================

  function getRotatedSize(rotation = 0) {

    const size = getSize();

    if (!size) return null;

    const angle = normalizeRotation(rotation);

    if (angle === 90 || angle === 270) {

      return {
        width: size.height,
        height: size.width
      };

    }

    return {
      width: size.width,
      height: size.height
    };
  }


  // ============================
  // ノーマルバーの描画
  // ============================

  function draw(ctx, centerX, centerY, rotation = 0) {

    if (!loaded) return;

    const now = Date.now();

    // 通常画像・衝突時点灯画像を選択
    const image = now < lightingUntil
      ? lightingImage
      : normalImage;

    const size = getSize();

    if (!size) return;

    const angleDegrees = normalizeRotation(rotation);
    const angle = angleDegrees * Math.PI / 180;

    // ----------------------------
    // 画像自体の回転方向
    //
    // 0°・180°：元画像の向き
    // 90°・270°：左に90°回転
    // ----------------------------

    const imageAngleDegrees =
      angleDegrees === 90 || angleDegrees === 270
        ? -90
        : 0;

    const imageAngle =
      imageAngleDegrees * Math.PI / 180;

    // バー本体の回転に対する画像の補正角度
    const imageCorrection = imageAngle - angle;

    ctx.save();

    // ----------------------------
    // 影を描画（常に右下方向）
    // ----------------------------

    ctx.save();

    ctx.translate(
      centerX + 15,
      centerY + 20
    );

    ctx.rotate(angle);

    ctx.globalAlpha = 0.8;
    ctx.filter = "brightness(0)";

    ctx.drawImage(
      image,
      -size.width / 2,
      -size.height / 2,
      size.width,
      size.height
    );

    ctx.restore();

    // ----------------------------
    // ノーマルバー本体を描画
    // ----------------------------

    ctx.save();

    ctx.translate(centerX, centerY);

    // バー本体の向き
    ctx.rotate(angle);

    // 画像の陰影方向を補正
    ctx.rotate(imageCorrection);

    ctx.filter = "none";
    ctx.globalAlpha = 1;

    ctx.drawImage(
      image,
      -size.width / 2,
      -size.height / 2,
      size.width,
      size.height
    );

    ctx.restore();

    ctx.restore();
  }


  // ============================
  // ボール衝突時の点灯
  // ============================

  function registerHit() {

    lightingUntil =
      Date.now() +
      NORMAL_BAR_CONFIG.LIGHTING_DURATION;

  }

  // ============================
  // 衝突判定
  // 回転した矩形と円形ボールの判定
  // ============================

  function checkCollision(
    ball,
    centerX,
    centerY,
    rotation = 0
  ) {

    if (!loaded || !ball || !ball.active) {
      return null;
    }

    const size = getSize();

    if (!size) return null;

    const angle =
      normalizeRotation(rotation) *
      Math.PI / 180;

    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    // ボール位置をバーのローカル座標へ変換
    const dx = ball.x - centerX;
    const dy = ball.y - centerY;

    const localX = dx * cos + dy * sin;
    const localY = -dx * sin + dy * cos;

    const halfWidth = size.width / 2;
    const halfHeight = size.height / 2;

    // 矩形上の最も近い点
    const closestX = Math.max(
      -halfWidth,
      Math.min(halfWidth, localX)
    );

    const closestY = Math.max(
      -halfHeight,
      Math.min(halfHeight, localY)
    );

    let normalX = localX - closestX;
    let normalY = localY - closestY;

    let distance = Math.hypot(
      normalX,
      normalY
    );

    // ボール中心が矩形内部にある場合
    if (distance === 0) {

      const distanceLeft =
        localX + halfWidth;

      const distanceRight =
        halfWidth - localX;

      const distanceTop =
        localY + halfHeight;

      const distanceBottom =
        halfHeight - localY;

      const minimumDistance = Math.min(
        distanceLeft,
        distanceRight,
        distanceTop,
        distanceBottom
      );

      if (minimumDistance === distanceLeft) {
        normalX = -1;
        normalY = 0;
        distance = distanceLeft;

      } else if (minimumDistance === distanceRight) {
        normalX = 1;
        normalY = 0;
        distance = distanceRight;

      } else if (minimumDistance === distanceTop) {
        normalX = 0;
        normalY = -1;
        distance = distanceTop;

      } else {
        normalX = 0;
        normalY = 1;
        distance = distanceBottom;
      }

    } else {

      // ボールが矩形から離れていれば衝突なし
      if (distance >= ball.radius) {
        return null;
      }

      normalX /= distance;
      normalY /= distance;

    }

    // ローカル法線をゲーム座標へ戻す
    const worldNormalX =
      normalX * cos - normalY * sin;

    const worldNormalY =
      normalX * sin + normalY * cos;

    // 押し戻し量
    const isInside =
      Math.abs(localX) <= halfWidth &&
      Math.abs(localY) <= halfHeight;

    const penetration = isInside
      ? ball.radius + distance
      : ball.radius - distance;

    return {
      normalX: worldNormalX,
      normalY: worldNormalY,
      penetration
    };

  }

  // ============================
  // 公開
  // ============================

  window.GameNormalBar = {

    NORMAL_BAR_CONFIG,

    load,

    isLoaded: () => loaded,

    getWidth,
    getHeight,
    getSize,
    getRotatedSize,

    draw,

    registerHit,

    checkCollision

  };

})();
