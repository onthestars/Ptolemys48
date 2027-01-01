
/* ============================
   game/js/game-ball.js
   ボールの基本データと生成を管理する。
   ============================ */

(() => {
  "use strict";

  // ============================
  // ボールの基本設定
  // ============================

  const BALL_CONFIG = {

    // ----------------------------
    // ボールの大きさ
    // ----------------------------

    RADIUS: 10,

    // ----------------------------
    // 基本速度・速度制限
    // ----------------------------

    // 基本速度（px/s）
    INITIAL_SPEED: 300,

    // 最低速度（基本速度の何倍か）
    MIN_SPEED_RATE: 0.75,

    // 初期最高速度（基本速度の何倍か）
    MAX_SPEED_RATE: 2.75,

    // ----------------------------
    // 最高速度上限の時間経過による上昇
    // ----------------------------

    // 上限を引き上げる間隔（秒）
    MAX_SPEED_GROWTH_INTERVAL: 30,

    // 上限を引き上げる倍率
    MAX_SPEED_GROWTH_RATE: 1.10,

    // ----------------------------
    // 流星アタック
    // ----------------------------

    // 通常の最高速度上限に対する倍率
    METEOR_SPEED_RATE: 1.50,

    // ----------------------------
    // 通常の加速・減速
    // ----------------------------

    SPEED_UP_RATE: 1.05,
    SPEED_DOWN_RATE: 0.95,

    // ----------------------------
    // スピンによる加速・減速
    // ----------------------------

    SPIN_SPEED_UP_RATE: 1.10,
    SPIN_SPEED_DOWN_RATE: 0.90,

    // ----------------------------
    // 反射時のランダム角度（度）
    // ----------------------------

    REFLECTION_RANDOM_ANGLE: 1
  };


  // ============================
  // 速度管理
  // ============================

  // 現在の最高速度上限
  let currentMaxSpeed =
    BALL_CONFIG.INITIAL_SPEED *
    BALL_CONFIG.MAX_SPEED_RATE;


  // 現在の最低速度を取得
  function getCurrentMinSpeed() {

    return (
      BALL_CONFIG.INITIAL_SPEED *
      BALL_CONFIG.MIN_SPEED_RATE
    );
  }


  // 現在の最高速度上限を取得
  function getCurrentMaxSpeed() {

    return currentMaxSpeed;
  }


  // 速度を最低・最高速度の範囲内に収める
  function clampSpeed(speed) {

    return Math.max(
      getCurrentMinSpeed(),
      Math.min(speed, currentMaxSpeed)
    );
  }


  // 速度を設定して移動ベクトルを更新
  function setBallSpeed(ball, speed) {

    if (!ball || !Number.isFinite(speed)) return;

    ball.speed = clampSpeed(speed);

    updateVelocity(ball);
  }


  // ============================
  // ボールの生成
  // ============================

  // ボールを生成する
  function createBall(x, y, angle = -Math.PI / 2) {

    return {
      x,
      y,

      // 移動方向と速度
      vx: Math.cos(angle) * BALL_CONFIG.INITIAL_SPEED,
      vy: Math.sin(angle) * BALL_CONFIG.INITIAL_SPEED,

      // 現在の速度
      speed: BALL_CONFIG.INITIAL_SPEED,

      // 大きさ
      radius: BALL_CONFIG.RADIUS,

      // ボールの状態
      active: true
    };
  }


  // ============================
  // 最高速度上限の管理
  // ============================

  // 最高速度上限を引き上げる
  function increaseMaxSpeedLimit(
    rate = BALL_CONFIG.MAX_SPEED_GROWTH_RATE
  ) {

    if (!Number.isFinite(rate) || rate <= 1) return;

    currentMaxSpeed *= rate;

    console.log(
      "最高速度上限上昇:",
      "倍率", rate,
      "現在の上限", currentMaxSpeed.toFixed(2)
    );
  }


  // ============================
  // 加速・減速
  // ============================

  // ボールを加速する
  function increaseSpeed(ball) {

    if (!ball || !ball.active) return;

    setBallSpeed(
      ball,
      ball.speed * BALL_CONFIG.SPEED_UP_RATE
    );
  }


  // ROUNDに応じた衝突加速
  function increaseCollisionSpeed(ball, baseRate, round = 1) {

    if (!ball || !ball.active) return;

    // ROUND 1を基準に、ROUNDが進むほど加速率を強める
    const roundRate =
      1 + (round - 1) * 0.05;

    // 衝突時の加速倍率
    const accelerationRate =
      1 + baseRate * roundRate;

    setBallSpeed(
      ball,
      ball.speed * accelerationRate
    );

    console.log(
      "衝突加速:",
      "ROUND", round,
      "加速率", (accelerationRate * 100).toFixed(2) + "%",
      "現在速度", ball.speed.toFixed(2)
    );
  }


  // ボールを減速する
  function decreaseSpeed(ball) {

    if (!ball || !ball.active) return;

    setBallSpeed(
      ball,
      ball.speed * BALL_CONFIG.SPEED_DOWN_RATE
    );
  }


  // 順スピンによる加速
  function increaseSpinSpeed(ball) {

    if (!ball || !ball.active) return;

    setBallSpeed(
      ball,
      ball.speed * BALL_CONFIG.SPIN_SPEED_UP_RATE
    );
  }


  // 逆スピンによる減速
  function decreaseSpinSpeed(ball) {

    if (!ball || !ball.active) return;

    setBallSpeed(
      ball,
      ball.speed * BALL_CONFIG.SPIN_SPEED_DOWN_RATE
    );
  }


  // ============================
  // 速度制限・リセット
  // ============================

  // ボールの最低速度・最高速度を保証する
  function enforceSpeedLimits(ball) {

    if (!ball || !ball.active) return;

    // 現在の速度を制限範囲内に収める
    setBallSpeed(ball, ball.speed);
  }


  // ボールの速度と最高速度上限を初期状態に戻す
  function resetSpeed(ball) {

    // 最高速度上限を初期値に戻す
    currentMaxSpeed =
      BALL_CONFIG.INITIAL_SPEED *
      BALL_CONFIG.MAX_SPEED_RATE;

    if (!ball) return;

    // ボールの速度を基本速度に戻す
    ball.speed = clampSpeed(
      BALL_CONFIG.INITIAL_SPEED
    );

    updateVelocity(ball);
  }


  // ============================
  // 速度ベクトルの更新
  // ============================

  // 速度と進行方向から移動量を更新する
  function updateVelocity(ball) {

    if (!ball) return;

    const currentSpeed = Math.hypot(
      ball.vx,
      ball.vy
    );

    // 進行方向が失われている場合は更新しない
    if (currentSpeed === 0) return;

    // 進行方向を維持して速度を変更
    ball.vx =
      ball.vx / currentSpeed * ball.speed;

    ball.vy =
      ball.vy / currentSpeed * ball.speed;
  }


  // ============================
  // ボールの反射
  // ============================

  // 物理法則に基づく反射と微小なランダム変化
  function reflectBall(ball, normalX, normalY) {

    if (!ball || !ball.active) return;

    // 法線ベクトルを正規化
    const normalLength = Math.hypot(normalX, normalY);

    if (normalLength === 0) return;

    normalX /= normalLength;
    normalY /= normalLength;

    // ボールの進行方向と法線の内積
    const dot =
      ball.vx * normalX +
      ball.vy * normalY;

    // すでに離れている場合は反射させない
    if (dot >= 0) return;

    // 入射角と反射角が等しくなるように反射
    const vx = ball.vx - 2 * dot * normalX;
    const vy = ball.vy - 2 * dot * normalY;

    // ごくわずかなランダム角度を加える
    const maxAngle =
      BALL_CONFIG.REFLECTION_RANDOM_ANGLE *
      Math.PI / 180;

    const randomAngle =
      (Math.random() * 2 - 1) * maxAngle;

    const cos = Math.cos(randomAngle);
    const sin = Math.sin(randomAngle);

    ball.vx = vx * cos - vy * sin;
    ball.vy = vx * sin + vy * cos;
  }


  // 左右の壁で反射した後、水平に近すぎる角度を補正
  function correctSideWallAngle(ball) {

    if (!ball || !ball.active) return;

    const currentSpeed = Math.hypot(ball.vx, ball.vy);

    if (currentSpeed === 0) return;

    // 水平方向からの角度を取得
    const currentAngle =
      Math.asin(Math.abs(ball.vy) / currentSpeed);

    // 水平から15度未満なら補正
    const minAngle = 15 * Math.PI / 180;

    if (currentAngle >= minAngle) return;

    // 上下方向の進行方向を維持して15度に補正
    const verticalDirection = Math.sign(ball.vy) || -1;

    ball.vx = Math.sign(ball.vx) *
      currentSpeed * Math.cos(minAngle);

    ball.vy =
      verticalDirection * currentSpeed * Math.sin(minAngle);
  }


  // ============================
  // ボールの移動
  // ============================

  // ボールを指定時間だけ移動する
  function moveBall(ball, deltaTime) {

    if (!ball || !ball.active) return;

    ball.x += ball.vx * deltaTime;
    ball.y += ball.vy * deltaTime;
  }


  // ============================
  // 外壁との衝突
  // ============================

  // 外壁との衝突を判定して反射する
  function checkWallCollision(ball, round = 1) {

    if (!ball || !ball.active) return;

    // 左右の外壁の制限位置
    const leftLimit =
      GameMap.SIDE_WALL_WIDTH + ball.radius;

    const rightLimit =
      GameMap.MAP_WIDTH -
      GameMap.SIDE_WALL_WIDTH -
      ball.radius;

    // 上部外壁の制限位置
    const topLimit =
      GameMap.TOP_WALL_HEIGHT + ball.radius;

    // 上部外壁：ROUND 1基準で%加速
    if (ball.y < topLimit) {

      ball.y = topLimit;

      reflectBall(ball, 0, 1);
      increaseCollisionSpeed(ball, 0.10, round);

      // 壁の衝突音
      GameSound.playWallHit();
    }

    // 左壁：ROUND 1基準で%加速
    if (ball.x < leftLimit) {

      ball.x = leftLimit;

      reflectBall(ball, 1, 0);

      // 反射後、水平に近すぎる場合は進行角度を補正
      correctSideWallAngle(ball);

      increaseCollisionSpeed(ball, 0.05, round);

      // 壁の衝突音
      GameSound.playWallHit();
    }

    // 右壁：ROUND 1基準で%加速
    if (ball.x > rightLimit) {

      ball.x = rightLimit;

      reflectBall(ball, -1, 0);

      // 反射後、水平に近すぎる場合は進行角度を補正
      correctSideWallAngle(ball);

      increaseCollisionSpeed(ball, 0.05, round);

      // 壁の衝突音
      GameSound.playWallHit();
    }
  }


  // ============================
  // ボールの描画
  // ============================

  // ボールの影を描画する
  function drawBallShadow(ctx, ball, paddle) {

    if (!ball || !ball.active) return;

    ctx.save();

    // 外壁の内側だけを描画範囲にする
    ctx.beginPath();
    ctx.rect(
      GameMap.SIDE_WALL_WIDTH,
      GameMap.TOP_WALL_HEIGHT,
      GameMap.MAP_WIDTH - GameMap.SIDE_WALL_WIDTH * 2,
      GameMap.MAP_HEIGHT - GameMap.TOP_WALL_HEIGHT
    );
    ctx.clip();

    // ボールの影
    ctx.beginPath();
    ctx.arc(
      ball.x + 15,
      ball.y + 20,
      ball.radius,
      0,
      Math.PI * 2
    );

    ctx.fillStyle = "rgba(0, 0, 0, 0.8)";
    ctx.fill();

    ctx.restore();
  }


  // ボール本体を描画する
  function drawBall(ctx, ball) {

    if (!ball || !ball.active) return;

    // ボール本体
    ctx.beginPath();
    ctx.arc(
      ball.x,
      ball.y,
      ball.radius,
      0,
      Math.PI * 2
    );

    ctx.fillStyle = "#F5E6B8";
    ctx.fill();

    // 外側の白い縁取り
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 1;
    ctx.stroke();

    // 中央の色付き円
    ctx.beginPath();
    ctx.arc(
      ball.x,
      ball.y,
      ball.radius * 0.675,
      0,
      Math.PI * 2
    );

    ctx.fillStyle = "rgb(67, 159, 133)";
    ctx.fill();
  }


  // ============================
  // 外部への公開
  // ============================

  window.GameBall = {

    BALL_CONFIG,

    createBall,

    getCurrentMinSpeed,
    getCurrentMaxSpeed,

    moveBall,
    checkWallCollision,

    drawBall,
    drawBallShadow,

    increaseSpeed,
    increaseCollisionSpeed,
    increaseMaxSpeedLimit,

    reflectBall,

    decreaseSpeed,
    increaseSpinSpeed,
    decreaseSpinSpeed,

    resetSpeed,
    enforceSpeedLimits
  };

})();
