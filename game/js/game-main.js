/* ============================
   game/js/game-main.js
   ゲーム全体の初期化・時間管理・描画を管理する。
   ============================ */

(() => {
  "use strict";

  const canvas = document.getElementById("game-canvas");

  if (!canvas) {
    console.error("ゲーム用Canvasが見つかりません。");
    return;
  }

  const ctx = canvas.getContext("2d");

  // 操作ボタン
  const rotateLeftButton =
    document.getElementById("rotate-left-button");

  const shotButton =
    document.getElementById("shot-button");

  const rotateRightButton =
    document.getElementById("rotate-right-button");


  if (!ctx) {
    console.error("Canvasの描画コンテキストを取得できません。");
    return;
  }

  // マップの基本サイズを設定
  canvas.width = GameMap.MAP_WIDTH;
  canvas.height = GameMap.MAP_HEIGHT;

  // ボール管理
  let ball = null;

  // 仮の自機バー
  const paddle = {
    x: GameMap.MAP_WIDTH / 2,
    y: GameMap.getCellRect(7, 27).y,
    width: GameMap.CELL_WIDTH * 3,
    height: GameMap.CELL_HEIGHT
  };

  // バーの移動速度を記録する
  let paddleVelocityX = 0;
  let lastPaddleMoveTime = 0;
  let previousPaddleMoveTime = 0;

  // ROUND開始演出の表示時間（秒）
  const ROUND_INTRO_DISPLAY_TIME = 1.5;
  // リール扉の開く時間（秒）
  const ROULETTE_DOOR_OPEN_TIME = 0.5;
  // リールの星座切り替え間隔（秒）
  const ROULETTE_SPIN_INTERVAL = 0.12;
  const ROULETTE_STOP_INTERVAL_INCREMENT = 0.03;
  const ROULETTE_MAX_STOP_INTERVAL = 0.6;

  // リール動作試験用の星座データ（仮の10星座）
  const TEST_CONSTELLATIONS = [
    { id: "And", name: "アンドロメダ座" },
    { id: "Aql", name: "わし座" },
    { id: "Aqr", name: "みずがめ座" },
    { id: "Ara", name: "さいだん座" },
    { id: "Ari", name: "おひつじ座" },
    { id: "Aur", name: "ぎょしゃ座" },
    { id: "Boo", name: "うしかい座" },
    { id: "CMa", name: "おおいぬ座" },
    { id: "CMi", name: "こいぬ座" },
    { id: "Cap", name: "やぎ座" }
  ];

  // リールの現在の選択位置（試験用：先頭のアンドロメダ座）
  let rouletteIndex = 0;
  // リール回転中の経過時間
  let rouletteSpinTime = 0;
  let rouletteStopping = false;
  let rouletteCurrentInterval = ROULETTE_SPIN_INTERVAL;

  // ゲームの基本状態
  const gameState = {
    running: false,

    // ゲーム進行状態
    phase: "ready",

    // ROUND開始演出の経過時間
    roundIntroTime: 0,

    // リール扉の開閉経過時間
    rouletteDoorTime: 0,

    // 時間管理
    elapsedTime: 0,
    deltaTime: 0,

    // スコア・残機
    score: 0,
    lives: GameConfig.INITIAL_LIVES,

    // ラウンド
    round: 1
  };

  // 前回の描画時刻
  let lastFrameTime = 0;

  // バーの移動によるスピン補正
  function applyPaddleSpin(ball, incomingVx) {

    // バーが停止している場合は補正しない
    if (paddleVelocityX === 0 || incomingVx === 0) return 0;

    // ボールの横方向とバーの移動方向を比較
    const sameDirection =
      Math.sign(paddleVelocityX) === Math.sign(incomingVx);

    // バーの移動速度から補正の強さを計算
    const spinStrength = Math.min(
      Math.abs(paddleVelocityX) / 900,
      1
    );

    // 補正する最大角度（仮設定：12度）
    const maxSpinAngle = 12 * Math.PI / 180;

    // 現在の反射角度を垂直方向から計算
    let angle = Math.atan2(
      Math.abs(ball.vx),
      Math.abs(ball.vy)
    );

    // 順スピンは浅く、逆スピンは鋭くする
    if (sameDirection) {
      angle += maxSpinAngle * spinStrength;
    } else {
      angle -= maxSpinAngle * spinStrength;
    }

    // 反射方向を維持しながら速度を再設定
    angle = Math.max(0, Math.min(Math.PI / 2, angle));

    const horizontalDirection = Math.sign(incomingVx);

    ball.vx =
      horizontalDirection * ball.speed * Math.sin(angle);

    ball.vy =
      -ball.speed * Math.cos(angle);
    return sameDirection ? 1 : -1;
  }

  // 仮の自機バーとの衝突判定
  function checkPaddleCollision(ball) {

    if (!ball || !ball.active) return;

    const paddleLeft = paddle.x - paddle.width / 2;
    const paddleRight = paddle.x + paddle.width / 2;
    const paddleTop = paddle.y;

    // ボールがバーの上面に接触したか判定
    if (
      ball.vy > 0 &&
      ball.y + ball.radius >= paddleTop &&
      ball.y - ball.radius < paddleTop &&
      ball.x >= paddleLeft - ball.radius &&
      ball.x <= paddleRight + ball.radius
    ) {

      // ボールをバーの上に戻す
      ball.y = paddleTop - ball.radius;

      // 衝突直前のボールの横方向を記録
      const incomingVx = ball.vx;

      // 古いバー移動速度を無効化
      if (performance.now() - lastPaddleMoveTime > 100) {
        paddleVelocityX = 0;
      }

      // 通常の物理法則に従って反射
      // 最大±1度のランダム要素を加える
      GameBall.reflectBall(ball, 0, -1);

      const spinDirection = applyPaddleSpin(ball, incomingVx);

      if (spinDirection > 0) {
        // 順スピン：15%加速
        GameBall.increaseSpinSpeed(ball);
      } else if (spinDirection < 0) {
        // 逆スピン：15%減速
        GameBall.decreaseSpinSpeed(ball);
      }
    }
  }

  // ブロックとの衝突判定
  function checkBlockCollision(ball) {

    if (!ball || !ball.active) return;

    const blocks = GameBlock.getBlocks();

    for (const block of blocks) {

      if (!block.active) continue;

      // ボールとブロックの最も近い位置を取得
      const closestX = Math.max(
        block.x,
        Math.min(ball.x, block.x + block.width)
      );

      const closestY = Math.max(
        block.y,
        Math.min(ball.y, block.y + block.height)
      );

      const distanceX = ball.x - closestX;
      const distanceY = ball.y - closestY;

      // 円と四角形の衝突判定
      if (
        distanceX * distanceX +
        distanceY * distanceY >
        ball.radius * ball.radius
      ) {
        continue;
      }

      // 衝突したブロックにダメージを与える
      const result = GameBlock.damageBlock(block);

      if (!result.damaged) continue;

      // ブロック破壊時
      if (result.destroyed) {

        // 得点を加算
        gameState.score += result.score;

        // 破壊したブロックは反射せず貫通
        continue;
      }

      // 衝突位置から最も近い面を判定
      const penetrations = [
        {
          distance: ball.x + ball.radius - block.x,
          normalX: -1,
          normalY: 0,
          side: "left"
        },
        {
          distance: block.x + block.width - (ball.x - ball.radius),
          normalX: 1,
          normalY: 0,
          side: "right"
        },
        {
          distance: ball.y + ball.radius - block.y,
          normalX: 0,
          normalY: -1,
          side: "top"
        },
        {
          distance: block.y + block.height - (ball.y - ball.radius),
          normalX: 0,
          normalY: 1,
          side: "bottom"
        }
      ];

      const collision = penetrations.reduce(
        (minimum, current) =>
          current.distance < minimum.distance
            ? current
            : minimum
      );

      // ボールをブロックの外側へ戻す
      switch (collision.side) {

        case "left":
          ball.x = block.x - ball.radius;
          break;

        case "right":
          ball.x = block.x + block.width + ball.radius;
          break;

        case "top":
          ball.y = block.y - ball.radius;
          break;

        case "bottom":
          ball.y = block.y + block.height + ball.radius;
          break;
      }

      // ボールを反射させる
      GameBall.reflectBall(
        ball,
        collision.normalX,
        collision.normalY
      );

      // 耐久力が残っているブロックとの衝突で加速
      GameBall.increaseSpeed(ball);

      // 1フレームにつき1個のブロックだけ処理
      return;
    }
  }

  // ゲームの更新処理
  function updateGame(deltaTime) {

    // ゲーム中だけボールを更新
    if (gameState.phase !== "playing") {
      return;
    }

    // ボールの移動
    GameBall.updateBall(ball, deltaTime);

    // ブロックとの衝突判定
    checkBlockCollision(ball);

    // 仮の自機バーとの衝突判定
    checkPaddleCollision(ball);

  }

  // ゲームの描画処理
  function renderGame() {

    // マップを描画
    GameMap.drawMap(ctx);

    // ブロックを描画
    GameBlock.drawBlocks(ctx);

    // ボールの影を描画（外壁・自機バーを除外）
    GameBall.drawBallShadow(ctx, ball, paddle);

    // 仮の自機バーを描画
    ctx.fillStyle = "#D4AF37";
    ctx.fillRect(
      paddle.x - paddle.width / 2,
      paddle.y,
      paddle.width,
      paddle.height
    );

    ctx.strokeStyle = "#F5D98B";
    ctx.lineWidth = 2;
    ctx.strokeRect(
      paddle.x - paddle.width / 2,
      paddle.y,
      paddle.width,
      paddle.height
    );

    // ボール本体を描画
    GameBall.drawBall(ctx, ball);

    // リール扉の描画
    if (gameState.phase === "roulette-door-opening") {

      // リール表示範囲 E20:K22
      const doorAreaLeft = GameMap.getCellRect(4, 20);
      const doorAreaRight = GameMap.getCellRect(10, 22);

      const areaX = doorAreaLeft.x;
      const areaY = doorAreaLeft.y;
      const areaWidth =
        doorAreaRight.x + doorAreaRight.width - areaX;
      const areaHeight =
        doorAreaRight.y + doorAreaRight.height - areaY;

      const centerX = areaX + areaWidth / 2;
      const halfWidth = areaWidth / 2;

      // 開く進行度（0～1）
      const progress = Math.min(
        gameState.rouletteDoorTime / ROULETTE_DOOR_OPEN_TIME,
        1
      );

      // 扉の描画範囲をリール窓内に制限
      ctx.save();
      ctx.beginPath();
      ctx.rect(areaX, areaY, areaWidth, areaHeight);
      ctx.clip();

      ctx.fillStyle = "#050914";

      // 左の扉
      ctx.fillRect(
        areaX - halfWidth * progress,
        areaY,
        halfWidth,
        areaHeight
      );

      // 右の扉
      ctx.fillRect(
        centerX + halfWidth * progress,
        areaY,
        halfWidth,
        areaHeight
      );

      ctx.restore();
    }

    // リールの3段表示（静止状態）
    if (
      gameState.phase === "roulette-ready" ||
      gameState.phase === "roulette-spinning" ||
      gameState.phase === "roulette-stopped"
    ) {

      // リール表示範囲 E20:K22
      const reelAreaLeft = GameMap.getCellRect(4, 20);
      const reelAreaRight = GameMap.getCellRect(10, 22);

      const areaX = reelAreaLeft.x;
      const areaY = reelAreaLeft.y;
      const areaWidth =
        reelAreaRight.x + reelAreaRight.width - areaX;
      const areaHeight =
        reelAreaRight.y + reelAreaRight.height - areaY;

      // 前後の星座を循環して取得
      const previousIndex =
        (rouletteIndex - 1 + TEST_CONSTELLATIONS.length) %
        TEST_CONSTELLATIONS.length;

      const nextIndex =
        (rouletteIndex + 1) % TEST_CONSTELLATIONS.length;

      const previousConstellation =
        TEST_CONSTELLATIONS[previousIndex];

      const currentConstellation =
        TEST_CONSTELLATIONS[rouletteIndex];

      const nextConstellation =
        TEST_CONSTELLATIONS[nextIndex];

      const centerX = areaX + areaWidth / 2;

      ctx.save();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      // 上段：前の星座
      ctx.font = '22px "DotGothic16"';
      ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
      ctx.fillText(
        previousConstellation.name,
        centerX,
        areaY + areaHeight / 6
      );

      // 中央：選択対象の星座
      ctx.font = '26px "DotGothic16"';
      ctx.fillStyle = "#F5D98B";
      ctx.fillText(
        currentConstellation.name,
        centerX,
        areaY + areaHeight / 2
      );

      // 下段：次の星座
      ctx.font = '22px "DotGothic16"';
      ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
      ctx.fillText(
        nextConstellation.name,
        centerX,
        areaY + areaHeight * 5 / 6
      );

      ctx.restore();
    }

    // ROUND開始表示
    if (
      gameState.phase === "round-intro" ||
      gameState.phase === "roulette-door-opening"
    ) {

      const areaLeft = GameMap.getCellRect(1, 19);
      const areaRight = GameMap.getCellRect(13, 27);

      const centerX =
        (areaLeft.x + areaRight.x + areaRight.width) / 2;

      const centerY =
        (areaLeft.y + areaRight.y + areaRight.height) / 2;

      ctx.save();

      ctx.font = '24px "PressStart2P"';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#FFFFFF";

      // ROUND番号
      ctx.fillText(
        `ROUND ${gameState.round}`,
        centerX,
        centerY - 20
      );

      // READY
      ctx.fillText(
        "READY",
        centerX,
        centerY + 24
      );

      ctx.restore();
    }

  }

  // ゲームループ
  function gameLoop(timestamp) {

    if (!gameState.running) return;

    // 経過時間を秒単位で取得
    const deltaTime = lastFrameTime === 0
      ? 0
      : Math.min(
        (timestamp - lastFrameTime) / 1000,
        GameConfig.MAX_DELTA_TIME
      );

    lastFrameTime = timestamp;

    gameState.deltaTime = deltaTime;
    gameState.elapsedTime += deltaTime;

    // ROUND開始演出の時間管理
    if (gameState.phase === "round-intro") {

      gameState.roundIntroTime += deltaTime;

      // ROUND表示時間が終了したら扉を開く段階へ
      if (
        gameState.roundIntroTime >= ROUND_INTRO_DISPLAY_TIME
      ) {
        gameState.rouletteDoorTime = 0;
        gameState.phase = "roulette-door-opening";
      }
    }

    // リール扉の開閉時間を管理
    if (gameState.phase === "roulette-door-opening") {

      gameState.rouletteDoorTime += deltaTime;

      // 扉が開き終わったらリール操作待ちへ
      if (gameState.rouletteDoorTime >= ROULETTE_DOOR_OPEN_TIME) {
        gameState.phase = "roulette-ready";
      }
    }

    // リール回転中の星座切り替え・減速
    if (gameState.phase === "roulette-spinning") {

      rouletteSpinTime += deltaTime;

      while (rouletteSpinTime >= rouletteCurrentInterval) {

        rouletteSpinTime -= rouletteCurrentInterval;

        rouletteIndex =
          (rouletteIndex + 1) % TEST_CONSTELLATIONS.length;

        // 停止指示が出ていたら、徐々に減速
        if (rouletteStopping) {

          rouletteCurrentInterval = Math.min(
            rouletteCurrentInterval + ROULETTE_STOP_INTERVAL_INCREMENT,
            ROULETTE_MAX_STOP_INTERVAL
          );

          // 最大間隔に達したら停止
          if (
            rouletteCurrentInterval >= ROULETTE_MAX_STOP_INTERVAL
          ) {
            rouletteStopping = false;
            gameState.phase = "roulette-stopped";
            break;
          }
        }
      }
    }

    // ゲーム状態を更新
    updateGame(deltaTime);

    // 画面を描画
    renderGame();

    requestAnimationFrame(gameLoop);
  }

  // ゲーム開始
  function initializeGame() {

    gameState.running = true;
    gameState.elapsedTime = 0;
    lastFrameTime = 0;

    // ブロックを初期配置
    GameBlock.initializeBlocks();

    // ボールを仮配置
    ball = GameBall.createBall(
      GameMap.MAP_WIDTH / 2,
      GameMap.MAP_HEIGHT - 120,
      -Math.PI / 8
    );

    renderGame();

    requestAnimationFrame(gameLoop);
  }

  // 移動スライダーの幅をマップ内側に合わせる
  const paddleTrack = document.getElementById("paddle-control-track");

  // 移動スライダーのつまみ
  const paddleThumb = document.getElementById("paddle-control-thumb");

  // スライダーの移動に合わせて仮バーを左右に動かす
  function movePaddle(clientX, eventTime) {

    if (!paddleTrack) return;

    const rect = paddleTrack.getBoundingClientRect();

    // スライダー上の相対位置を0～1に変換
    const ratio = Math.max(
      0,
      Math.min(1, (clientX - rect.left) / rect.width)
    );

    // バーが左右の壁に接触しない範囲に制限
    const leftLimit =
      GameMap.SIDE_WALL_WIDTH + paddle.width / 2;

    const rightLimit =
      GameMap.MAP_WIDTH -
      GameMap.SIDE_WALL_WIDTH -
      paddle.width / 2;

    // 移動前のバーの位置を記録
    const previousX = paddle.x;

    // バーの新しい位置を設定
    paddle.x =
      leftLimit + (rightLimit - leftLimit) * ratio;

    // バーの移動速度を計算
    const elapsed =
      (eventTime - previousPaddleMoveTime) / 1000;

    if (elapsed > 0.001) {
      paddleVelocityX = (paddle.x - previousX) / elapsed;
    }

    if (paddle.x !== previousX) {
      lastPaddleMoveTime = eventTime;
    }

    previousPaddleMoveTime = eventTime;

    // つまみの位置を更新
    if (paddleThumb) {
      paddleThumb.style.left = `${ratio * 100}%`;
    }

    renderGame();
  }

  function updatePaddleTrackWidth() {

    if (!paddleTrack) return;

    const canvasWidth = canvas.getBoundingClientRect().width - 2;

    paddleTrack.style.width =
      `${canvasWidth * 13 / 15}px`;
  }

  // 画面サイズ変更にも対応
  const resizeObserver = new ResizeObserver(updatePaddleTrackWidth);
  resizeObserver.observe(canvas);

  updatePaddleTrackWidth();

  // スライダー操作
  if (paddleTrack) {

    let dragging = false;

    paddleTrack.addEventListener("pointerdown", (event) => {
      dragging = true;
      paddleTrack.setPointerCapture(event.pointerId);

      // 移動速度の計測を初期化
      paddleVelocityX = 0;
      previousPaddleMoveTime = event.timeStamp;

      movePaddle(event.clientX, event.timeStamp);
    });

    paddleTrack.addEventListener("pointermove", (event) => {
      if (!dragging) return;

      movePaddle(event.clientX, event.timeStamp);
    });

    paddleTrack.addEventListener("pointerup", () => {
      dragging = false;
      paddleVelocityX = 0;
    });

    paddleTrack.addEventListener("pointercancel", () => {
      dragging = false;
      paddleVelocityX = 0;
    });
  }

  // ショットボタン：ROUND開始・リール回転・停止
  if (shotButton) {
    shotButton.addEventListener("click", () => {
      if (gameState.phase === "ready") {
        gameState.roundIntroTime = 0;
        gameState.phase = "round-intro";
        return;
      }

      if (gameState.phase === "roulette-ready") {
        rouletteSpinTime = 0;
        rouletteCurrentInterval = ROULETTE_SPIN_INTERVAL;
        rouletteStopping = false;
        gameState.phase = "roulette-spinning";
        return;
      }

      if (gameState.phase === "roulette-spinning") {
        rouletteStopping = true;
      }
    });
  }

  // ゲーム開始
  initializeGame();

})();