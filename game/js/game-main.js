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

  // 星座バーの回転角度
  let paddleRotation = 0;

  if (!ctx) {
    console.error("Canvasの描画コンテキストを取得できません。");
    return;
  }

  // マップの基本サイズを設定
  canvas.width = GameMap.MAP_WIDTH;
  canvas.height = GameMap.MAP_HEIGHT;

  // ボール管理
  let ball = null;

  // H20中央からランダムな角度で発射するボールを生成
  function createLaunchBall() {

    // H20のマスを取得（行番号は0始まりなので19）
    const launchCell = GameMap.getCellRect(
      GameMap.COL.H,
      19
    );

    // 真上から左右30度の範囲でランダムに発射
    const angle =
      -Math.PI / 2 +
      (Math.random() * 60 - 30) * Math.PI / 180;

    return GameBall.createBall(
      launchCell.x + launchCell.width / 2,
      launchCell.y + launchCell.height / 2,
      angle
    );
  }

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
  // リールの星座切り替え間隔（秒）
  const ROULETTE_SPIN_INTERVAL = 0.12;
  const ROULETTE_STOP_INTERVAL_INCREMENT = 0.03;
  const ROULETTE_MAX_STOP_INTERVAL = 0.6;
  // リール停止後、選択された星座を表示する時間（秒）
  const ROULETTE_STOP_DISPLAY_TIME = 1.0;
  // リールのフェードアウト・星座バーの登場時間（秒）
  const CONSTELLATION_BAR_ENTER_TIME = 0.5;

  // 抽選対象となる48星座データ
  let CONSTELLATIONS = [];

  // 星座データの読み込み状態
  let constellationDataReady = false;

  // 星座バーの最小・最大サイズ（マス単位）
  const MIN_CONSTELLATION_BAR_SIZE = 1;
  const MAX_CONSTELLATION_BAR_SIZE = 7;

  // 48星座の角距離の最小値・最大値
  let minConstellationAngularSize = 0;
  let maxConstellationAngularSize = 0;

  // 星座ごとのバー幅を計算
  function calculateConstellationBarSize(constellation) {

    if (
      !constellation ||
      !Number.isFinite(constellation.angularSize) ||
      maxConstellationAngularSize <= minConstellationAngularSize
    ) {
      return MIN_CONSTELLATION_BAR_SIZE;
    }

    const ratio =
      (constellation.angularSize - minConstellationAngularSize) /
      (maxConstellationAngularSize - minConstellationAngularSize);

    return (
      MIN_CONSTELLATION_BAR_SIZE +
      ratio * (
        MAX_CONSTELLATION_BAR_SIZE -
        MIN_CONSTELLATION_BAR_SIZE
      )
    );
  }

  // 48星座の読み込み
  GameConstellationBar.load().then(data => {

    if (!data || data.length !== 48) {
      console.error("48星座の読み込みに失敗しました。");
      return;
    }

    CONSTELLATIONS = data;

    // 48星座の角距離の最小値・最大値を取得
    const angularSizes = CONSTELLATIONS.map(
      constellation => constellation.angularSize
    );

    minConstellationAngularSize = Math.min(...angularSizes);
    maxConstellationAngularSize = Math.max(...angularSizes);

    console.log(
      "星座バーのサイズ範囲:",
      minConstellationAngularSize,
      "～",
      maxConstellationAngularSize
    );

    constellationDataReady = true;

    console.log("抽選用48星座データの準備が完了しました。");
  });

  // リールの現在の選択位置（試験用：先頭のアンドロメダ座）
  let rouletteIndex = 0;
  // リール回転中の経過時間
  let rouletteSpinTime = 0;
  let rouletteStopping = false;
  let rouletteCurrentInterval = ROULETTE_SPIN_INTERVAL;
  // リールの上下移動量（ピクセル）
  let rouletteOffsetY = 0;
  // 抽選で選ばれた星座
  let selectedConstellation = null;

  // ゲームの基本状態
  const gameState = {
    running: false,

    // ゲーム進行状態
    phase: "ready",

    // ROUND開始演出の経過時間
    roundIntroTime: 0,

    // 星座バー登場アニメーションの経過時間
    constellationBarEnterTime: 0,

    // リール停止後の星座名表示時間
    rouletteStopDisplayTime: 0,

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

  // 自機バーを構成する星座線の座標を取得
  function getPaddleSegments() {

    if (
      !selectedConstellation ||
      !selectedConstellation.points ||
      selectedConstellation.points.length === 0
    ) {
      return null;
    }

    const points = selectedConstellation.points;

    const xs = points.map(point => point.x);
    const ys = points.map(point => point.y);

    const sourceWidth = Math.max(...xs) - Math.min(...xs);
    const sourceHeight = Math.max(...ys) - Math.min(...ys);

    if (sourceWidth <= 0 || sourceHeight <= 0) {
      return null;
    }

    // 描画時と同じ星座の表示サイズ
    const drawHeight =
      paddle.width * sourceHeight / sourceWidth;

    // 描画時と同じ配置
    const drawX = paddle.x - paddle.width / 2;

    const drawY =
      paddle.y + paddle.height / 2 - drawHeight / 2;

    // 描画と共通の座標変換を使用
    return GameConstellationBar.getTransformedSegments(
      selectedConstellation,
      drawX,
      drawY,
      paddle.width,
      drawHeight,
      paddleRotation
    );
  }

  // 回転後の星座線が左右の壁に収まるか確認
  function canRotatePaddle(rotationDegrees) {

    if (!selectedConstellation) return true;

    const points = selectedConstellation.points;

    const xs = points.map(point => point.x);
    const ys = points.map(point => point.y);

    const sourceWidth = Math.max(...xs) - Math.min(...xs);
    const sourceHeight = Math.max(...ys) - Math.min(...ys);

    if (sourceWidth <= 0 || sourceHeight <= 0) {
      return true;
    }

    const drawHeight =
      paddle.width * sourceHeight / sourceWidth;

    const drawX = paddle.x - paddle.width / 2;

    const drawY =
      paddle.y + paddle.height / 2 - drawHeight / 2;

    const segments = GameConstellationBar.getTransformedSegments(
      selectedConstellation,
      drawX,
      drawY,
      paddle.width,
      drawHeight,
      rotationDegrees
    );

    if (!segments || segments.length === 0) return true;

    // 星座線の左右端を取得
    const allX = segments.flatMap(segment => [
      segment.ax,
      segment.bx
    ]);

    const minX = Math.min(...allX);
    const maxX = Math.max(...allX);

    // 左右の壁の内側
    const leftLimit = GameMap.SIDE_WALL_WIDTH;
    const rightLimit =
      GameMap.MAP_WIDTH - GameMap.SIDE_WALL_WIDTH;

    return (
      minX >= leftLimit &&
      maxX <= rightLimit
    );
  }

  // 点から線分上の最も近い点を取得
  function getClosestPointOnSegment(px, py, segment) {

    const dx = segment.bx - segment.ax;
    const dy = segment.by - segment.ay;

    const lengthSquared = dx * dx + dy * dy;

    if (lengthSquared === 0) {
      return {
        x: segment.ax,
        y: segment.ay
      };
    }

    // 線分上の位置を0～1の範囲で計算
    const t = Math.max(
      0,
      Math.min(
        1,
        (
          (px - segment.ax) * dx +
          (py - segment.ay) * dy
        ) / lengthSquared
      )
    );

    return {
      x: segment.ax + dx * t,
      y: segment.ay + dy * t
    };
  }

  // 移動するボールと星座線分の衝突を検出
  function getSweptCircleSegmentCollision(
    previousX,
    previousY,
    ball,
    segment
  ) {

    const dx = ball.x - previousX;
    const dy = ball.y - previousY;

    // ボールの半径に星座線の太さを加える
    const radius = ball.radius + 1;

    const candidates = [];

    // 衝突候補を登録
    function addCandidate(t, normalX, normalY) {

      if (t < 0 || t > 1) return;

      // ボールが線から離れていく場合は除外
      const approachSpeed =
        dx * normalX + dy * normalY;

      if (approachSpeed >= -0.000001) return;

      candidates.push({
        t,
        normalX,
        normalY
      });
    }

    const segmentX = segment.bx - segment.ax;
    const segmentY = segment.by - segment.ay;

    const segmentLength = Math.hypot(
      segmentX,
      segmentY
    );

    if (segmentLength === 0) return null;

    // 線分の接線方向と法線方向
    const tangentX = segmentX / segmentLength;
    const tangentY = segmentY / segmentLength;

    const normalX = -tangentY;
    const normalY = tangentX;

    // ボールの移動前後の線分からの距離
    const startDistance =
      (previousX - segment.ax) * normalX +
      (previousY - segment.ay) * normalY;

    const endDistance =
      (ball.x - segment.ax) * normalX +
      (ball.y - segment.ay) * normalY;

    const distanceChange =
      endDistance - startDistance;

    // 線分の中央部分との衝突判定
    if (Math.abs(distanceChange) > 0.000001) {

      for (const side of [-1, 1]) {

        const targetDistance = side * radius;

        const t =
          (targetDistance - startDistance) /
          distanceChange;

        if (t < 0 || t > 1) continue;

        const collisionX = previousX + dx * t;
        const collisionY = previousY + dy * t;

        // 衝突位置が線分の範囲内か確認
        const projection =
          (collisionX - segment.ax) * tangentX +
          (collisionY - segment.ay) * tangentY;

        if (
          projection >= 0 &&
          projection <= segmentLength
        ) {
          addCandidate(
            t,
            normalX * side,
            normalY * side
          );
        }
      }
    }

    // 移動開始時点ですでに線分に接触している場合
    const startProjection =
      (previousX - segment.ax) * tangentX +
      (previousY - segment.ay) * tangentY;

    if (
      Math.abs(startDistance) <= radius &&
      startProjection >= 0 &&
      startProjection <= segmentLength
    ) {

      const side =
        startDistance >= 0 ? 1 : -1;

      addCandidate(
        0,
        normalX * side,
        normalY * side
      );
    }

    // 線分の両端との衝突判定
    const endpoints = [
      { x: segment.ax, y: segment.ay },
      { x: segment.bx, y: segment.by }
    ];

    const movementLengthSquared = dx * dx + dy * dy;

    if (movementLengthSquared > 0) {

      for (const endpoint of endpoints) {

        const mx = previousX - endpoint.x;
        const my = previousY - endpoint.y;

        const a = movementLengthSquared;
        const b = 2 * (mx * dx + my * dy);
        const c = mx * mx + my * my - radius * radius;

        // 移動開始時点ですでに端点と重なっている場合
        if (c <= 0) {

          const distance = Math.hypot(mx, my);

          let nx;
          let ny;

          if (distance > 0.000001) {
            nx = mx / distance;
            ny = my / distance;
          } else {
            // 中心が端点と完全に一致する場合
            const movementLength = Math.sqrt(a);

            nx = -dx / movementLength;
            ny = -dy / movementLength;
          }

          addCandidate(0, nx, ny);
          continue;
        }

        // 移動中に端点へ接触する場合
        const discriminant = b * b - 4 * a * c;

        if (discriminant < 0) continue;

        const t =
          (-b - Math.sqrt(discriminant)) / (2 * a);

        if (t < 0 || t > 1) continue;

        const collisionX = previousX + dx * t;
        const collisionY = previousY + dy * t;

        const nx = collisionX - endpoint.x;
        const ny = collisionY - endpoint.y;

        const length = Math.hypot(nx, ny);

        if (length === 0) continue;

        addCandidate(
          t,
          nx / length,
          ny / length
        );
      }
    }

    // 衝突候補がなければnullを返す
    if (candidates.length === 0) {
      return null;
    }

    // 最も早く発生した衝突を返す
    candidates.sort((a, b) => a.t - b.t);

    return candidates[0];
  }

  // 星座線との衝突判定
  function checkPaddleCollision(
    ball,
    previousX,
    previousY
  ) {

    if (
      !ball ||
      !ball.active ||
      !selectedConstellation
    ) {
      return;
    }

    // 星座を構成する線分を取得
    const segments = getPaddleSegments();

    if (!segments || segments.length === 0) {
      return;
    }

    let earliestCollision = null;

    // すべての星座線分について衝突を調べる
    for (const segment of segments) {

      const collision =
        getSweptCircleSegmentCollision(
          previousX,
          previousY,
          ball,
          segment
        );

      if (!collision) continue;

      // 最も早い衝突を記録
      if (
        !earliestCollision ||
        collision.t < earliestCollision.t
      ) {
        earliestCollision = collision;
      }
    }

    if (!earliestCollision) {
      return;
    }

    // 衝突が発生した位置までボールを戻す
    const dx = ball.x - previousX;
    const dy = ball.y - previousY;

    ball.x =
      previousX + dx * earliestCollision.t;

    ball.y =
      previousY + dy * earliestCollision.t;

    // 星座線からボールを少し離す
    const separation = ball.radius + 1.1;

    ball.x +=
      earliestCollision.normalX * separation;

    ball.y +=
      earliestCollision.normalY * separation;

    // 星座線の法線方向に反射
    GameBall.reflectBall(
      ball,
      earliestCollision.normalX,
      earliestCollision.normalY
    );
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
    if (
      gameState.phase !== "playing" ||
      !ball ||
      !ball.active
    ) {
      return;
    }

    // 1ステップあたりの最大移動距離
    const MAX_STEP_DISTANCE = 4;

    // このフレームで必要な分割数
    const movementDistance =
      ball.speed * deltaTime;

    const stepCount = Math.max(
      1,
      Math.ceil(movementDistance / MAX_STEP_DISTANCE)
    );

    // 1ステップあたりの時間
    const stepDeltaTime =
      deltaTime / stepCount;

    // 小さなステップに分けて更新
    for (let i = 0; i < stepCount; i++) {

      if (!ball.active) break;

      // 移動前の座標を保存
      const previousBallX = ball.x;
      const previousBallY = ball.y;

      // ボールを移動
      GameBall.moveBall(ball, stepDeltaTime);

      // ボールが画面下に落ちた場合
      if (ball.y - ball.radius > GameMap.MAP_HEIGHT) {

        // ボールを停止
        ball.active = false;

        // 星座バーをリセット
        selectedConstellation = null;
        paddleRotation = 0;

        // ROUND開始待ちに戻す
        gameState.phase = "ready";

        return;
      }

      // 外壁との衝突を判定
      GameBall.checkWallCollision(ball);

      // ブロックとの衝突判定
      checkBlockCollision(ball);

      // 自機バーとの衝突判定
      checkPaddleCollision(
        ball,
        previousBallX,
        previousBallY
      );
    }
  }

  // ゲームの描画処理
  function renderGame() {

    // マップを描画
    GameMap.drawMap(ctx);

    // ブロックを描画
    GameBlock.drawBlocks(ctx);

    // ボールの影を描画（外壁・自機バーを除外）
    GameBall.drawBallShadow(ctx, ball, paddle);

    // 星座線そのものを自機バーとして描画
    if (
      selectedConstellation &&
      selectedConstellation.points.length > 0
    ) {

      const points = selectedConstellation.points;

      const xs = points.map(point => point.x);
      const ys = points.map(point => point.y);

      const sourceWidth = Math.max(...xs) - Math.min(...xs);
      const sourceHeight = Math.max(...ys) - Math.min(...ys);

      if (sourceWidth > 0 && sourceHeight > 0) {

        // 星座の縦横比を維持して高さを計算
        const drawHeight =
          paddle.width * sourceHeight / sourceWidth;

        // バーの中心を従来の位置に合わせる
        const drawX = paddle.x - paddle.width / 2;
        const drawY =
          paddle.y + paddle.height / 2 - drawHeight / 2;

        // 星座線を赤紫で描画
        GameConstellationBar.draw(
          ctx,
          selectedConstellation,
          drawX,
          drawY,
          paddle.width,
          drawHeight,
          {
            strokeStyle: "rgb(255, 60, 200)",
            lineWidth: 2,
            rotationDegrees: paddleRotation
          }
        );
      }
    }

    // ボール本体を描画
    GameBall.drawBall(ctx, ball);

    // リールの3段表示（上から下へ移動）
    if (
      gameState.phase === "roulette-ready" ||
      gameState.phase === "roulette-spinning" ||
      gameState.phase === "roulette-stopped"
    ) {

      // リール表示範囲 D20:L25
      const reelAreaLeft = GameMap.getCellRect(3, 20);
      const reelAreaRight = GameMap.getCellRect(11, 25);
      const areaX = reelAreaLeft.x;
      const areaY = reelAreaLeft.y;
      const areaWidth =
        reelAreaRight.x + reelAreaRight.width - areaX;
      const areaHeight =
        reelAreaRight.y + reelAreaRight.height - areaY;

      const centerX = areaX + areaWidth / 2;
      const centerY = areaY + areaHeight / 2;

      // 前後2つずつの星座を循環して取得
      const upper2Index =
        (rouletteIndex + 2) % CONSTELLATIONS.length;

      const upper1Index =
        (rouletteIndex + 1) % CONSTELLATIONS.length;

      const lower1Index =
        (rouletteIndex - 1 + CONSTELLATIONS.length) %
        CONSTELLATIONS.length;

      const lower2Index =
        (rouletteIndex - 2 + CONSTELLATIONS.length) %
        CONSTELLATIONS.length;

      const upper2Constellation =
        CONSTELLATIONS[upper2Index];

      const upper1Constellation =
        CONSTELLATIONS[upper1Index];

      const currentConstellation =
        CONSTELLATIONS[rouletteIndex];

      const lower1Constellation =
        CONSTELLATIONS[lower1Index];

      const lower2Constellation =
        CONSTELLATIONS[lower2Index];

      ctx.save();

      // リール窓から文字がはみ出さないようにする
      ctx.beginPath();
      ctx.rect(areaX, areaY, areaWidth, areaHeight);
      ctx.clip();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      // 星座名の間の区切り線
      ctx.save();

      const lineWidths = [1, 2, 2, 1];
      const lineOpacities = [0.15, 0.30, 0.30, 0.15];

      for (let i = 0; i < 4; i++) {
        const lineY =
          centerY - 72 + i * 48 + rouletteOffsetY;

        ctx.strokeStyle =
          `rgba(255, 255, 255, ${lineOpacities[i]})`;

        ctx.lineWidth = lineWidths[i];

        ctx.beginPath();
        ctx.moveTo(centerX - 300, lineY);
        ctx.lineTo(centerX + 300, lineY);
        ctx.stroke();
      }

      ctx.restore();

      // 最上段：2つ前の星座
      ctx.font = '22px "DotGothic16"';
      ctx.fillStyle = "rgba(255, 255, 255, 0.30)";
      ctx.fillText(
        upper2Constellation.name,
        centerX,
        centerY - 96 + rouletteOffsetY
      );

      // 上段：1つ前の星座
      ctx.font = '28px "DotGothic16"';
      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      ctx.fillText(
        upper1Constellation.name,
        centerX,
        centerY - 48 + rouletteOffsetY
      );

      // 中央：選択対象の星座
      ctx.font = '36px "DotGothic16"';
      ctx.fillStyle =
        gameState.phase === "roulette-stopped"
          ? "#F5D98B"
          : "rgba(255, 255, 255, 0.55)";
      ctx.fillText(currentConstellation.name, centerX, centerY + rouletteOffsetY);

      // 下段：次の星座
      ctx.font = '28px "DotGothic16"';
      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      ctx.fillText(
        lower1Constellation.name,
        centerX,
        centerY + 48 + rouletteOffsetY
      );

      // 最下段：2つ先の星座
      ctx.font = '22px "DotGothic16"';
      ctx.fillStyle = "rgba(255, 255, 255, 0.30)";
      ctx.fillText(
        lower2Constellation.name,
        centerX,
        centerY + 96 + rouletteOffsetY
      );

      ctx.restore();
    }

    // ROUND開始表示
    if (gameState.phase === "round-intro") {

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

      // ROUND表示時間が終了したらリール操作待ちへ
      if (
        gameState.roundIntroTime >= ROUND_INTRO_DISPLAY_TIME
      ) {
        gameState.phase = "roulette-ready";
      }
    }

    // リール回転中の星座切り替え・減速
    if (gameState.phase === "roulette-spinning") {

      // 経過時間に応じて上から下へ滑らかに移動
      rouletteOffsetY +=
        48 * deltaTime / rouletteCurrentInterval;

      // 1段分（48px）移動するごとに星座を切り替える
      while (rouletteOffsetY >= 48) {

        rouletteOffsetY -= 48;

        rouletteIndex =
          (rouletteIndex + 1) % CONSTELLATIONS.length;

        // 停止指示が出ていたら徐々に減速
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
            rouletteOffsetY = 0;

            // 抽選で選ばれた星座を保存
            selectedConstellation = CONSTELLATIONS[rouletteIndex];

            // 星座の角距離からバー幅を計算
            const barSize =
              calculateConstellationBarSize(selectedConstellation);

            // バー幅をマス単位からピクセル単位に変換
            paddle.width = GameMap.CELL_WIDTH * barSize;

            // 停止後の表示時間を初期化
            gameState.rouletteStopDisplayTime = 0;

            break;
          }
        }
      }
    }

    // リール停止後の星座名表示時間を管理
    if (gameState.phase === "roulette-stopped") {

      gameState.rouletteStopDisplayTime += deltaTime;

      // 1秒経過したら星座バー登場演出へ
      if (
        gameState.rouletteStopDisplayTime >=
        ROULETTE_STOP_DISPLAY_TIME
      ) {
        gameState.constellationBarEnterTime = 0;
        gameState.phase = "constellation-bar-entering";
      }
    }

    // リールのフェードアウトと星座バーの登場時間を管理
    if (gameState.phase === "constellation-bar-entering") {

      gameState.constellationBarEnterTime += deltaTime;

      // 登場演出の完了
      if (
        gameState.constellationBarEnterTime >=
        CONSTELLATION_BAR_ENTER_TIME
      ) {
        gameState.constellationBarEnterTime =
          CONSTELLATION_BAR_ENTER_TIME;

        gameState.phase = "constellation-bar-ready";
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

    // ボールをH20中央に仮配置
    ball = createLaunchBall();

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
        // 48星座の読み込みが完了するまで開始しない
        if (!constellationDataReady) {
          return;
        }

        // ミス後はボールをH20中央に再配置
        if (!ball || !ball.active) {
          ball = createLaunchBall();
        }

        gameState.roundIntroTime = 0;
        gameState.phase = "round-intro";
        renderGame();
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

      // 星座バー登場後、ボールを発射
      if (gameState.phase === "constellation-bar-ready") {

        // ボールが存在しない、またはミスで停止している場合
        if (!ball || !ball.active) {

          ball = createLaunchBall();
        }

        // バーの移動速度を初期化
        paddleVelocityX = 0;

        // ゲーム開始
        gameState.phase = "playing";

        return;
      }
    });
  }

  // 左回転ボタン：1クリックにつき45度
  if (rotateLeftButton) {
    rotateLeftButton.addEventListener("click", () => {

      const nextRotation = paddleRotation - 45;

      // 壁を越える場合は回転しない
      if (!canRotatePaddle(nextRotation)) {
        return;
      }

      paddleRotation = nextRotation;

      // 回転角度を -180～180度の範囲に整理
      paddleRotation =
        ((paddleRotation + 180) % 360 + 360) % 360 - 180;

      renderGame();
    });
  }

  // 右回転ボタン：1クリックにつき45度
  if (rotateRightButton) {
    rotateRightButton.addEventListener("click", () => {

      const nextRotation = paddleRotation + 45;

      // 壁を越える場合は回転しない
      if (!canRotatePaddle(nextRotation)) {
        return;
      }

      paddleRotation = nextRotation;

      // 回転角度を -180～180度の範囲に整理
      paddleRotation =
        ((paddleRotation + 180) % 360 + 360) % 360 - 180;

      renderGame();
    });
  }

  // ゲーム開始
  initializeGame();

})();