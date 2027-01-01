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

  // スコア表示
  const playerScoreValue =
    document.getElementById("player-score-value");

  // ハイスコア表示
  const highScoreValue =
    document.getElementById("high-score-value");

  // ハイスコアの保存キー
  const HIGH_SCORE_STORAGE_KEY =
    "ptolemys48_game_high_score";

  // 星座バーの回転角度
  let paddleRotation = 0;

  // 回転アニメーションの設定
  const PADDLE_ROTATION_DURATION = 0.1;

  // 回転アニメーションの状態
  let paddleRotationStart = 0;
  let paddleRotationTarget = 0;
  let paddleRotationElapsed = 0;
  let paddleRotationAnimating = false;

  // ============================
  // Rotationメーター・流星アタック
  // ============================

  // メーターのコマ数
  const ROTATION_METER_CELLS = 10;

  // 10コマ満タンまでの時間（秒）
  const ROTATION_CHARGE_DURATION = 1.5;

  // 短押し時の点灯時間（秒）
  const ROTATION_SHORT_FLASH_DURATION = 0.18;

  // 満タン時の明滅間隔（秒）
  const ROTATION_BLINK_INTERVAL = 0.12;

  // 流星アタック用Rotationメーターの蓄積許可
  let rotationChargeEnabled = false;

  // 回転ボタンが押されているか
  let rotationButtonHeld = false;

  // 長押しの経過時間
  let rotationHoldElapsed = 0;

  // メーターの蓄積数（0～10）
  let rotationMeterCharge = 0;

  // 短押し時の点灯経過時間
  let rotationShortFlashElapsed = 0;

  // 高速回転状態か
  let rotationFastMode = false;

  // 満タン時の明滅経過時間
  let rotationBlinkElapsed = 0;

  // ============================
  // 流星アタックの状態
  // ============================

  // 流星アタックが発動中か
  let meteorActive = false;

  // 発動前の通常ボール速度
  let meteorSavedSpeed = 0;

  // 流星弾の固定速度
  let meteorSpeed = 0;

  // 流星アタック中の接触回数
  let meteorContactCount = 0;

  // 流星弾が現在接触しているブロック
  let meteorOverlappingBlocks = new Set();

  // 流星アタック中の破壊ブロック数
  let meteorDestroyedBlockCount = 0;

  // ============================
  // 流星アタックのチリ
  // =============================
  let meteorParticles = [];

  // チリの発生間隔
  const METEOR_PARTICLE_INTERVAL = 0.006;

  // チリの最大同時表示数
  const METEOR_PARTICLE_MAX = 240;

  // チリの色
  const METEOR_PARTICLE_COLORS = [
    "#FF4545",
    "#4C9FFF",
    "#50E878",
    "#FFE45C",
    "#C77DFF",
    "#55E8FF",
    "#FFFFFF"
  ];

  let meteorParticleSpawnElapsed = 0;

  // ============================
  // 流星アタック発動
  // ============================
  function activateMeteorAttack(ball) {

    if (
      !ball ||
      !ball.active ||
      meteorActive
    ) {
      return;
    }

    // 発動前の通常ボール速度を保存
    meteorSavedSpeed = ball.speed;

    // 現在の最高速度上限の指定数倍
    meteorSpeed =
      GameBall.getCurrentMaxSpeed() *
      GameBall.BALL_CONFIG.METEOR_SPEED_RATE;

    // 真上を中心に左右30度の範囲でランダム発射
    const angle =
      -Math.PI / 2 +
      (Math.random() * 60 - 30) * Math.PI / 180;

    // 流星弾の速度と方向を設定
    ball.vx = Math.cos(angle) * meteorSpeed;
    ball.vy = Math.sin(angle) * meteorSpeed;
    ball.speed = meteorSpeed;

    // 流星アタック開始
    meteorActive = true;

    // 流星アタック中の破壊数を初期化
    meteorDestroyedBlockCount = 0;

    // 流星アタック発動音
    GameSound.playMeteorAttack();

    // チリの発生タイマーを初期化
    meteorParticles = [];
    meteorParticleSpawnElapsed = 0;

    meteorContactCount = 0;
    meteorOverlappingBlocks = new Set();

    // Rotationメーターを初期化
    rotationButtonHeld = false;
    rotationHoldElapsed = 0;
    rotationMeterCharge = 0;
    rotationShortFlashElapsed = 0;
    rotationFastMode = false;
    rotationBlinkElapsed = 0;
    rotationRepeatElapsed = 0;

    console.log(
      "流星アタック発動！",
      "速度:", meteorSpeed.toFixed(2),
      "通常速度:", meteorSavedSpeed.toFixed(2)
    );
  }

  // ============================
  // 流星アタック終了
  // ============================
  function endMeteorAttack(ball) {

    if (!meteorActive || !ball) return;

    // 流星アタックを終了
    meteorActive = false;

    // チリをすべて消去
    meteorParticles = [];
    meteorParticleSpawnElapsed = 0;

    // 発動前の通常速度に戻す
    const currentSpeed = Math.hypot(ball.vx, ball.vy);

    if (currentSpeed > 0) {
      ball.vx =
        ball.vx / currentSpeed * meteorSavedSpeed;

      ball.vy =
        ball.vy / currentSpeed * meteorSavedSpeed;
    }

    ball.speed = meteorSavedSpeed;

    console.log(
      "流星アタック終了",
      "通常速度:", meteorSavedSpeed.toFixed(2),
      "破壊数:", meteorDestroyedBlockCount
    );

    // 流星状態を初期化
    meteorSavedSpeed = 0;
    meteorSpeed = 0;
    meteorContactCount = 0;
    meteorOverlappingBlocks = new Set();

    // 破壊数をリセット
    meteorDestroyedBlockCount = 0;
  }

  // ============================
  // 流星アタックの接触回数を加算
  // ============================
  function registerMeteorContact(ball, contactType) {

    if (!meteorActive) return false;

    meteorContactCount++;

    console.log(
      "流星アタック接触:",
      contactType,
      meteorContactCount,
      "/ 3"
    );

    // 3回目の接触で流星アタック終了
    if (meteorContactCount >= 3) {
      endMeteorAttack(ball);
      return false;
    }

    return true;
  }

  // ============================
  // 流星弾の壁衝突処理
  // ============================
  function checkMeteorWallCollision(ball) {

    if (!ball || !ball.active || !meteorActive) return;

    const leftLimit =
      GameMap.SIDE_WALL_WIDTH + ball.radius;

    const rightLimit =
      GameMap.MAP_WIDTH -
      GameMap.SIDE_WALL_WIDTH -
      ball.radius;

    const topLimit =
      GameMap.TOP_WALL_HEIGHT + ball.radius;

    // 上壁
    if (ball.y < topLimit) {

      ball.y = topLimit;

      GameBall.reflectBall(ball, 0, 1);

      GameSound.playWallHit();

      if (!registerMeteorContact(ball, "外壁")) {
        return;
      }
    }

    // 左壁
    if (ball.x < leftLimit) {

      ball.x = leftLimit;

      GameBall.reflectBall(ball, 1, 0);

      GameSound.playWallHit();

      if (!registerMeteorContact(ball, "外壁")) {
        return;
      }
    }

    // 右壁
    if (ball.x > rightLimit) {

      ball.x = rightLimit;

      GameBall.reflectBall(ball, -1, 0);

      GameSound.playWallHit();

      if (!registerMeteorContact(ball, "外壁")) {
        return;
      }
    }

    // 流星弾の速度を一定に保つ
    if (meteorActive) {
      ball.speed = meteorSpeed;
    }
  }

  // 星座バーの揺れ演出（回転ボタン押下時、壁に接する場合）
  const PADDLE_SHAKE_DURATION = 0.25;
  const PADDLE_SHAKE_AMPLITUDE = 5;

  // 揺れの経過時間（-1は揺れていない状態）
  let paddleShakeTime = -1;

  // 星座バーの揺れを開始
  function startPaddleShake() {
    paddleShakeTime = 0;
  }

  if (!ctx) {
    console.error("Canvasの描画コンテキストを取得できません。");
    return;
  }

  // マップの基本サイズを設定
  canvas.width = GameMap.MAP_WIDTH;
  canvas.height = GameMap.MAP_HEIGHT;

  // ボール管理
  let ball = null;

  // H20中央から自機側へランダムな角度で発射するボールを生成
  function createLaunchBall() {

    // H20のマスを取得（行番号は0始まりなので19）
    const launchCell = GameMap.getCellRect(
      GameMap.COL.H,
      19
    );

    // 真下から左右30度の範囲でランダムに発射
    const angle =
      Math.PI / 2 +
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
  let previousPaddleMoveTime = 0;

  // 自機の前回位置を記録
  let previousPaddleX = paddle.x;

  // 自機の前回回転角度を記録
  let previousPaddleRotation = paddleRotation;

  // ROUND開始演出の表示時間（秒）
  const ROUND_INTRO_DISPLAY_TIME = 1.5;

  // ROUND移行アニメーション
  const ROUND_TRANSITION_EXIT_TIME = 1.2;
  const ROUND_TRANSITION_WAIT_TIME = 0.5;

  // リール回転中の自動停止時間（秒）
  const AUTO_SHOT_DELAY = 15;

  // リールの星座切り替え間隔（秒）
  const ROULETTE_SPIN_INTERVAL = 0.12;
  const ROULETTE_STOP_INTERVAL_INCREMENT = 0.10;
  const ROULETTE_MAX_STOP_INTERVAL = 0.60;

  // 星座バーがフレームインする時間（秒）
  const CONSTELLATION_BAR_ENTER_TIME = 1.0;

  // 星座バー停止後、リールが消え始めるまでの待機時間（秒）
  const CONSTELLATION_BAR_HOLD_TIME = 0.3;

  // リールのフェードアウト時間（秒）
  const ROULETTE_FADE_TIME = 0.5;

  // ミス時に星座バーがしおれる時間（秒）
  const CONSTELLATION_BAR_WILT_TIME = 1.8;

  // しおれた星座バーのフェードアウト時間（秒）
  const CONSTELLATION_BAR_WILT_FADE_TIME = 0.4;

  // 星座バーが消えた後、自動再開するまでの待ち時間（秒）
  const MISS_RESTART_DELAY = 0.3;

  // クリア演出の時間設定（秒）
  const CLEAR_DELAY = 2.5;
  const CONGRATULATIONS_DELAY = 0.5;
  const BONUS_DELAY = 2;
  const CONGRATULATIONS_TIME = 10;

  // 白いフラッシュの設定
  const CLEAR_FLASH_TIMES = [0.7, 1.3];
  const CLEAR_FLASH_DURATION = 0.12;

  // クリアボーナス
  const CLEAR_BONUS = 5000;

  // ボーナス加算の設定
  const BONUS_SCORE_STEP = 100;
  const BONUS_SCORE_INTERVAL = 0.05;

  // ボーナス加算完了後、GAME OVER表示までの待機時間（秒）
  const GAME_OVER_DELAY = 1;

  // 抽選対象となる48星座データ
  let CONSTELLATIONS = [];

  // ルーレットの抽選対象（48星座＋ノーマルバー3枠）
  let ROULETTE_ENTRIES = [];

  // 星座データの読み込み状態
  let constellationDataReady = false;

  // 最初の起動音を再生したか
  let startTonePlayed = false;


  // 48星座データ・星座バーサイズ設定・フォントの読み込み
  Promise.all([
    GameConstellationBar.load(),
    GameBalance.ready,
    GameNormalBar.load(),

    // 星座リールで使用するDotGothic16を先に読み込む
    document.fonts.load(
      '36px "DotGothic16"',
      "あいうえお"
    )
  ])
    .then(([data]) => {

      if (!data || data.length !== 48) {
        throw new Error("48星座の読み込みに失敗しました。");
      }

      // 星座名の五十音順に並べ替え
      const collator = new Intl.Collator("ja", {
        usage: "sort",
        sensitivity: "base"
      });

      CONSTELLATIONS = [...data].sort(
        (a, b) => collator.compare(a.name, b.name)
      );

      // ルーレットの51枠を作成
      ROULETTE_ENTRIES = [];

      CONSTELLATIONS.forEach((constellation, index) => {

        // 星座を登録
        ROULETTE_ENTRIES.push({
          type: "constellation",
          name: constellation.name,
          constellation
        });

        // 16星座ごとにノーマルバーを1枠挿入
        if (
          index === 15 ||
          index === 31 ||
          index === 47
        ) {
          const normalNumber =
            Math.floor(index / 16) + 1;

          ROULETTE_ENTRIES.push({
            type: "normal",
            name: "ノーマルバー",
            id: `normal-${normalNumber}`
          });
        }

      });

      // リールの初期位置をランダムに設定
      rouletteIndex = Math.floor(
        Math.random() * ROULETTE_ENTRIES.length
      );

      constellationDataReady = true;

      console.log(
        "48星座データ・星座バーサイズ設定・フォントの準備が完了しました。"
      );

      // すべての読み込みが完了してからゲームを初期化
      initializeGame();

    })
    .catch(error => {

      constellationDataReady = false;

      console.error(
        "ゲームデータまたはフォントの読み込みに失敗しました。",
        error
      );

    });

  // リールの現在の選択位置
  let rouletteIndex = 0;
  // リール回転中の経過時間
  let rouletteSpinTime = 0;
  let rouletteStopping = false;
  let rouletteCurrentInterval = ROULETTE_SPIN_INTERVAL;
  // リールの上下移動量（ピクセル）
  let rouletteOffsetY = 0;

  // 選択中のバーの種類
  // "constellation"：星座バー
  // "normal"：ノーマルバー
  let selectedBarType = null;

  // 抽選で選ばれた星座
  let selectedConstellation = null;

  // 星座バーの元サイズをキャッシュ
  let constellationSourceWidth = 0;
  let constellationSourceHeight = 0;

  // ゲームの基本状態
  const gameState = {
    running: false,

    // ゲーム進行状態
    phase: "ready",

    // ROUND開始演出の経過時間
    roundIntroTime: 0,

    // 星座バー登場アニメーションの経過時間
    constellationBarEnterTime: 0,

    // 星座バー停止後の待機時間
    constellationBarHoldTime: 0,

    // リールのフェードアウト経過時間
    rouletteFadeTime: 0,

    // ミス時の星座バーしおれ演出の経過時間
    constellationBarWiltTime: 0,

    // ミス後の自動再開待ち時間（nullは待機していない状態）
    missRestartTime: null,

    // クリア演出の時間管理
    clearWaitTime: 0,
    congratulationsTime: 0,

    // ROUNDクリア時のボール明滅
    roundClearBlinkTime: 0,

    // クリアボーナスの加算管理
    clearBonusAwarded: false,
    clearBonusAdded: 0,
    clearBonusElapsed: 0,

    // GAME OVER表示までの待機時間
    gameOverDelayTime: 0,

    // 時間管理
    elapsedTime: 0,
    deltaTime: 0,
    roundAccelerationTime: 0,
    autoShotElapsedTime: null,

    // スコア・残機
    score: 0,
    lives: GameConfig.INITIAL_LIVES,

    // ハイスコア更新・お祝い演出
    newHighScore: false,
    highScoreCelebrationPlayed: false,
    highScoreCelebrationActive: false,
    highScoreCelebrationTime: 0,

    // ラウンド
    round: 1,
    roundTransitionTime: 0,
    roundTransitionWaitTime: 0,
  };

  // 保存されているハイスコアを読み込む
  let highScore = 0;

  // 1UPの累積得点条件（5,000 / 10,000 / 20,000以降10,000点ごと）
  let nextExtraLifeScore = 5000;

  // ワンアップで増えた残機アイコンを約3秒間明滅させる開始時刻
  let oneUpBlinkStart = 0;

  // 累積得点の節目を超えたら残機を追加
  function checkExtraLife() {
    while (
      gameState.score >= nextExtraLifeScore
    ) {
      gameState.lives++;
      oneUpBlinkStart = performance.now();

      // 残機増加ファンファーレ
      GameSound.playOneUpFanfare();

      if (nextExtraLifeScore === 5000) {
        nextExtraLifeScore = 10000;
      } else if (nextExtraLifeScore === 10000) {
        nextExtraLifeScore = 20000;
      } else {
        nextExtraLifeScore += 10000;
      }
    }
  }

  try {
    const savedHighScore =
      Number(localStorage.getItem(HIGH_SCORE_STORAGE_KEY));

    if (
      Number.isSafeInteger(savedHighScore) &&
      savedHighScore >= 0
    ) {
      highScore = savedHighScore;
    }

  } catch (error) {
    console.warn("ハイスコアを読み込めませんでした。", error);
  }

  // 前回の描画時刻
  let lastFrameTime = 0;

  // ブロック破壊時の獲得ポイント表示
  const BLOCK_SCORE_DISPLAY_TIME = 1.0;

  // 獲得ポイント表示の管理
  let blockScorePopups = [];

  // 獲得ポイント表示を更新
  function updateBlockScorePopups(deltaTime) {

    for (const popup of blockScorePopups) {
      popup.elapsed += deltaTime;
    }

    // 表示時間が終了したものを削除
    blockScorePopups = blockScorePopups.filter(
      popup => popup.elapsed < BLOCK_SCORE_DISPLAY_TIME
    );
  }

  gameState.running = true;

  // プレーヤー得点・ハイスコアの表示を更新
  function updateScoreDisplay() {

    // プレーヤー得点を表示
    if (playerScoreValue) {
      playerScoreValue.textContent =
        String(gameState.score).padStart(6, "0");
    }

    // ハイスコアを更新
    if (gameState.score > highScore) {

      // 今回のゲームでハイスコアを更新したことを記録
      gameState.newHighScore = true;

      highScore = gameState.score;

      // ブラウザに保存
      try {
        localStorage.setItem(
          HIGH_SCORE_STORAGE_KEY,
          String(highScore)
        );

      } catch (error) {
        console.warn("ハイスコアを保存できませんでした。", error);
      }
    }

    // ハイスコアを表示
    if (highScoreValue) {
      highScoreValue.textContent =
        String(highScore).padStart(6, "0");
    }
  }

  // ハイスコア更新時のお祝い演出
  function startHighScoreCelebration() {

    // 今回のゲームで記録を更新していなければ何もしない
    if (!gameState.newHighScore) return;

    // すでに演出済みなら何もしない
    if (gameState.highScoreCelebrationPlayed) return;

    // 演出を1回だけ開始
    gameState.highScoreCelebrationPlayed = true;
    gameState.highScoreCelebrationActive = true;
    gameState.highScoreCelebrationTime = 0;

    // ハイスコア更新ファンファーレ
    GameSound.playHighScoreFanfare();
  }

  // =================================
  // 別ページからのハイスコアリセット通知
  // =================================

  window.addEventListener("storage", function (event) {

    // ハイスコアリセットの通知以外は無視
    if (
      event.key !==
      "ptolemys48_game_high_score_reset_signal"
    ) {
      return;
    }

    // 内部ハイスコアを0にする
    highScore = 0;

    // ハイスコア表示を即座にリセット
    if (highScoreValue) {
      highScoreValue.textContent = "000000";
      highScoreValue.style.opacity = "1";
    }

    // 新しいハイスコア演出に備えて状態を初期化
    gameState.newHighScore = false;
    gameState.highScoreCelebrationPlayed = false;
    gameState.highScoreCelebrationActive = false;
    gameState.highScoreCelebrationTime = 0;

  });

  // バーの移動によるスピン補正
  function applyPaddleSpin(ball, incomingVx) {

    // バーが停止している場合は補正しない
    if (paddleVelocityX === 0 || incomingVx === 0) {
      return 0;
    }

    // ボールの横方向とバーの移動方向を比較
    const sameDirection =
      Math.sign(paddleVelocityX) === Math.sign(incomingVx);

    // バーの移動速度から補正の強さを計算
    const spinStrength = Math.min(
      Math.abs(paddleVelocityX) / 900,
      1
    );

    // 補正する最大角度
    const maxSpinAngle = 12 * Math.PI / 180;

    // 反射後の実際の速度と方向を取得
    const speed = Math.hypot(ball.vx, ball.vy);

    if (speed <= 0.000001) {
      return 0;
    }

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

    angle = Math.max(0, Math.min(Math.PI / 2, angle));

    // 反射後の方向を維持する
    const horizontalDirection =
      Math.sign(ball.vx) || Math.sign(incomingVx);

    const verticalDirection = Math.sign(ball.vy);

    ball.vx =
      horizontalDirection * speed * Math.sin(angle);

    ball.vy =
      verticalDirection * speed * Math.cos(angle);

    return sameDirection ? 1 : -1;
  }

  // 自機バーを構成する星座線の座標を取得
  function getPaddleSegments(
    paddleX = paddle.x,
    rotationDegrees = paddleRotation
  ) {

    if (
      !selectedConstellation ||
      !selectedConstellation.points ||
      selectedConstellation.points.length === 0
    ) {
      return null;
    }

    const sourceWidth = constellationSourceWidth;
    const sourceHeight = constellationSourceHeight;

    if (sourceWidth <= 0 || sourceHeight <= 0) {
      return null;
    }

    // 描画時と同じ星座の表示サイズ
    const drawHeight =
      paddle.width * sourceHeight / sourceWidth;

    // 描画時と同じ配置
    const drawX = paddleX - paddle.width / 2;
    const drawY =
      paddle.y + paddle.height / 2 - drawHeight / 2;

    // 描画と共通の座標変換を使用
    return GameConstellationBar.getTransformedSegments(
      selectedConstellation,
      drawX,
      drawY,
      paddle.width,
      drawHeight,
      rotationDegrees
    );
  }

  // 回転後のバーが壁に収まるか確認
  function canRotatePaddle(rotationDegrees) {

    // ============================
    // ノーマルバーの場合
    // ============================
    if (selectedBarType === "normal") {

      const barWidth = GameNormalBar.getWidth();
      const barHeight = GameNormalBar.getHeight();

      const radians = rotationDegrees * Math.PI / 180;

      // 回転後の外接範囲を計算
      const rotatedWidth =
        Math.abs(barWidth * Math.cos(radians)) +
        Math.abs(barHeight * Math.sin(radians));

      const rotatedHeight =
        Math.abs(barWidth * Math.sin(radians)) +
        Math.abs(barHeight * Math.cos(radians));

      const centerX = paddle.x;
      const centerY = paddle.y + paddle.height / 2;

      const minX = centerX - rotatedWidth / 2;
      const maxX = centerX + rotatedWidth / 2;
      const minY = centerY - rotatedHeight / 2;

      const leftLimit = GameMap.SIDE_WALL_WIDTH;
      const rightLimit =
        GameMap.MAP_WIDTH - GameMap.SIDE_WALL_WIDTH;
      const topLimit = GameMap.TOP_WALL_HEIGHT;

      return (
        minX >= leftLimit &&
        maxX <= rightLimit &&
        minY >= topLimit
      );
    }

    // 星座バーが選択されていない場合
    if (!selectedConstellation) return true;

    // ============================
    // 星座バーの場合（従来の判定）
    // ============================
    const sourceWidth = constellationSourceWidth;
    const sourceHeight = constellationSourceHeight;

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

    // 星座線の上下端を取得
    const allY = segments.flatMap(segment => [
      segment.ay,
      segment.by
    ]);

    const minY = Math.min(...allY);

    // 左右・上の壁の内側に収まるか確認
    const leftLimit = GameMap.SIDE_WALL_WIDTH;
    const rightLimit =
      GameMap.MAP_WIDTH - GameMap.SIDE_WALL_WIDTH;
    const topLimit = GameMap.TOP_WALL_HEIGHT;

    return (
      minX >= leftLimit &&
      maxX <= rightLimit &&
      minY >= topLimit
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

  // 移動前後の星座線分から中間位置の線分を取得
  function getInterpolatedSegment(
    segment0,
    segment1,
    t
  ) {

    return {
      ax: segment0.ax +
        (segment1.ax - segment0.ax) * t,

      ay: segment0.ay +
        (segment1.ay - segment0.ay) * t,

      bx: segment0.bx +
        (segment1.bx - segment0.bx) * t,

      by: segment0.by +
        (segment1.by - segment0.by) * t
    };
  }

  // ボールの中心と星座線分の最短距離を取得
  function getBallSegmentDistance(
    ballX,
    ballY,
    segment
  ) {

    // 星座線分上で最も近い点を取得
    const closestPoint = getClosestPointOnSegment(
      ballX,
      ballY,
      segment
    );

    // ボール中心から最も近い点までの距離
    const dx = ballX - closestPoint.x;
    const dy = ballY - closestPoint.y;

    const distance = Math.hypot(dx, dy);

    return {
      distance,
      normalX: distance === 0 ? 0 : dx / distance,
      normalY: distance === 0 ? 0 : dy / distance,
      closestPoint
    };
  }

  // 指定した時刻におけるボールと移動中の星座線分の接触状態を取得
  function getMovingSegmentContact(
    previousX,
    previousY,
    ballX,
    ballY,
    segment0,
    segment1,
    t
  ) {

    // 指定時刻におけるボールの位置
    const currentBallX =
      previousX + (ballX - previousX) * t;

    const currentBallY =
      previousY + (ballY - previousY) * t;

    // 指定時刻における星座線分の位置
    const currentSegment = getInterpolatedSegment(
      segment0,
      segment1,
      t
    );

    // ボールと星座線分の距離を取得
    const contact = getBallSegmentDistance(
      currentBallX,
      currentBallY,
      currentSegment
    );

    return {
      t,
      ballX: currentBallX,
      ballY: currentBallY,
      segment: currentSegment,
      distance: contact.distance,
      normalX: contact.normalX,
      normalY: contact.normalY,
      closestPoint: contact.closestPoint,
      isContact: contact.distance <= ball.radius + 1
    };
  }

  // 移動中の星座線分との最初の接触時刻を探す
  function findMovingSegmentCollision(
    previousX,
    previousY,
    ballX,
    ballY,
    segment0,
    segment1
  ) {

    const radius = ball.radius + 1;

    // ボールの移動量
    const ballDX = ballX - previousX;
    const ballDY = ballY - previousY;

    // 星座線の両端点の移動量
    const moveAX = segment1.ax - segment0.ax;
    const moveAY = segment1.ay - segment0.ay;
    const moveBX = segment1.bx - segment0.bx;
    const moveBY = segment1.by - segment0.by;

    // 接近速度の最大値
    const maxRelativeMovement =
      Math.hypot(ballDX, ballDY) +
      Math.max(
        Math.hypot(moveAX, moveAY),
        Math.hypot(moveBX, moveBY)
      );

    if (maxRelativeMovement <= 0.000001) {
      return null;
    }

    // 接触位置での相対的な接近方向を確認する
    function checkApproaching(contact) {

      const segment = contact.segment;

      const segmentDX = segment.bx - segment.ax;
      const segmentDY = segment.by - segment.ay;

      const lengthSquared =
        segmentDX * segmentDX +
        segmentDY * segmentDY;

      // 最近点の線分上の位置
      let u = 0;

      if (lengthSquared > 0.000001) {

        u = Math.max(
          0,
          Math.min(
            1,
            (
              (contact.closestPoint.x - segment.ax) * segmentDX +
              (contact.closestPoint.y - segment.ay) * segmentDY
            ) / lengthSquared
          )
        );
      }

      // 最近点における星座線の移動量
      const segmentMoveX =
        moveAX + (moveBX - moveAX) * u;

      const segmentMoveY =
        moveAY + (moveBY - moveAY) * u;

      // ボールと星座線の相対移動量
      const relativeDX = ballDX - segmentMoveX;
      const relativeDY = ballDY - segmentMoveY;

      let normalX = contact.normalX;
      let normalY = contact.normalY;

      // 法線がゼロの場合は線分の垂直方向から補完
      if (
        Math.hypot(normalX, normalY) <= 0.000001
      ) {

        const segmentLength =
          Math.hypot(segmentDX, segmentDY);

        if (segmentLength <= 0.000001) {
          return false;
        }

        normalX = -segmentDY / segmentLength;
        normalY = segmentDX / segmentLength;

        const direction =
          relativeDX * normalX +
          relativeDY * normalY;

        if (Math.abs(direction) <= 0.000001) {
          return false;
        }

        // 接近方向と反対向きに法線をそろえる
        if (direction > 0) {
          normalX *= -1;
          normalY *= -1;
        }
      }

      // 相対速度が法線方向に接近しているか確認
      const approachSpeed =
        relativeDX * normalX +
        relativeDY * normalY;

      if (approachSpeed >= -0.000001) {
        return false;
      }

      // 補完した法線を接触情報に反映
      contact.normalX = normalX;
      contact.normalY = normalY;

      return true;
    }

    let t = 0;

    const MAX_ITERATIONS = 256;
    const SAFETY_FACTOR = 0.8;
    const MIN_TIME_STEP = 0.000001;

    for (let i = 0; i < MAX_ITERATIONS; i++) {

      const contact = getMovingSegmentContact(
        previousX,
        previousY,
        ballX,
        ballY,
        segment0,
        segment1,
        t
      );

      // 接触している場合
      if (contact.distance <= radius + 0.0001) {

        // 接近している場合だけ衝突として扱う
        if (checkApproaching(contact)) {
          return contact;
        }

        // すでに離れている場合は再衝突させない
        return null;
      }

      const remainingDistance =
        contact.distance - radius;

      const timeStep =
        Math.max(
          remainingDistance / maxRelativeMovement *
          SAFETY_FACTOR,
          MIN_TIME_STEP
        );

      t += timeStep;

      if (t > 1) {
        return null;
      }
    }

    return null;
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
    previousY,
    paddleSegments0,
    paddleSegments1,
    stepDeltaTime
  ) {

    if (
      !ball ||
      !ball.active ||
      !selectedConstellation ||
      !Number.isFinite(stepDeltaTime) ||
      stepDeltaTime <= 0
    ) {
      return;
    }

    if (
      !paddleSegments0 ||
      !paddleSegments1 ||
      paddleSegments0.length === 0 ||
      paddleSegments1.length === 0 ||
      paddleSegments0.length !== paddleSegments1.length
    ) {
      return;
    }

    let earliestCollision = null;
    let hitIndex = -1;

    // すべての星座線分について衝突を調べる
    for (let i = 0; i < paddleSegments0.length; i++) {

      const collision = findMovingSegmentCollision(
        previousX,
        previousY,
        ball.x,
        ball.y,
        paddleSegments0[i],
        paddleSegments1[i]
      );

      if (!collision) continue;

      if (
        !earliestCollision ||
        collision.t < earliestCollision.t
      ) {
        earliestCollision = collision;
        hitIndex = i;
      }
    }

    if (!earliestCollision) return;

    // 衝突前から流星アタック中だったか記録
    const wasMeteorActive = meteorActive;

    const normalLength = Math.hypot(
      earliestCollision.normalX,
      earliestCollision.normalY
    );

    if (normalLength <= 0.000001) return;

    const normalX =
      earliestCollision.normalX / normalLength;

    const normalY =
      earliestCollision.normalY / normalLength;

    // 衝突時点の星座線
    const segment = earliestCollision.segment;

    if (!segment || !earliestCollision.closestPoint) return;

    const segmentDX = segment.bx - segment.ax;
    const segmentDY = segment.by - segment.ay;

    const lengthSquared =
      segmentDX * segmentDX +
      segmentDY * segmentDY;

    // 接触点が線分上のどこにあるか
    let u = 0;

    if (lengthSquared > 0.000001) {
      u = Math.max(
        0,
        Math.min(
          1,
          (
            (earliestCollision.closestPoint.x - segment.ax) *
            segmentDX +
            (earliestCollision.closestPoint.y - segment.ay) *
            segmentDY
          ) / lengthSquared
        )
      );
    }

    if (hitIndex < 0) return;

    const segment0 = paddleSegments0[hitIndex];
    const segment1 = paddleSegments1[hitIndex];

    const moveAX = segment1.ax - segment0.ax;
    const moveAY = segment1.ay - segment0.ay;
    const moveBX = segment1.bx - segment0.bx;
    const moveBY = segment1.by - segment0.by;

    const movingSegmentVx =
      (moveAX + (moveBX - moveAX) * u) / stepDeltaTime;

    const movingSegmentVy =
      (moveAY + (moveBY - moveAY) * u) / stepDeltaTime;

    // ボールと星座線の相対速度
    const relativeVx = ball.vx - movingSegmentVx;
    const relativeVy = ball.vy - movingSegmentVy;

    const approachSpeed =
      relativeVx * normalX +
      relativeVy * normalY;

    // 相対的に接近していない場合は反射させない
    if (approachSpeed >= -0.000001) return;

    // 衝突が確定してからボールの位置を変更
    ball.x = earliestCollision.ballX;
    ball.y = earliestCollision.ballY;

    // 星座線から少し離す
    const separation = ball.radius + 1.1;

    ball.x += normalX * separation;
    ball.y += normalY * separation;

    const incomingVx = ball.vx;

    // 相対速度を反射させる
    ball.vx = relativeVx;
    ball.vy = relativeVy;

    GameBall.reflectBall(
      ball,
      normalX,
      normalY
    );

    // 星座線の移動速度を戻す
    ball.vx += movingSegmentVx;
    ball.vy += movingSegmentVy;

    // 反射後の速度を更新
    ball.speed = Math.hypot(ball.vx, ball.vy);

    GameSound.playPaddleHit();

    // 星座バーの上面に、下からではなく上から接近した衝突だけスピンを適用
    if (
      relativeVy > 0 &&
      normalY < -Math.abs(normalX)
    ) {

      const spinDirection = applyPaddleSpin(
        ball,
        incomingVx
      );

      if (spinDirection === 1) {
        GameBall.increaseSpinSpeed(ball);

      } else if (spinDirection === -1) {
        GameBall.decreaseSpinSpeed(ball);
      }
    }

    // 流星アタック中に星座バーへ衝突した場合
    if (wasMeteorActive) {

      registerMeteorContact(ball, "星座バー");

    } else {

      GameBall.enforceSpeedLimits(ball);

      if (rotationFastMode && paddleShakeTime < 0) {
        activateMeteorAttack(ball);
      }
    }
  }

  // ============================
  // ノーマルバーとの衝突判定
  // ============================
  function checkNormalBarCollision(
    ball,
    paddleX0,
    paddleX1,
    rotation,
    stepDeltaTime
  ) {

    if (
      !ball ||
      !ball.active ||
      !Number.isFinite(stepDeltaTime) ||
      stepDeltaTime <= 0
    ) {
      return;
    }

    const centerY =
      paddle.y + paddle.height / 2;

    // ノーマルバーとボールの衝突を判定
    const collision = GameNormalBar.checkCollision(
      ball,
      paddleX1,
      centerY,
      rotation
    );

    if (!collision) return;

    const normalX = collision.normalX;
    const normalY = collision.normalY;

    // ノーマルバーの左右移動速度
    const paddleVx =
      (paddleX1 - paddleX0) / stepDeltaTime;

    // ボールとバーの相対速度
    const relativeVx = ball.vx - paddleVx;
    const relativeVy = ball.vy;

    const approachSpeed =
      relativeVx * normalX +
      relativeVy * normalY;

    // 相対的に接近していない場合は反射させない
    if (approachSpeed >= -0.000001) return;

    // バーからボールを押し戻す
    ball.x += normalX * collision.penetration;
    ball.y += normalY * collision.penetration;

    const incomingVx = ball.vx;

    // 相対速度を反射させる
    ball.vx = relativeVx;
    ball.vy = relativeVy;

    GameBall.reflectBall(
      ball,
      normalX,
      normalY
    );

    // バーの移動速度を戻す
    ball.vx += paddleVx;

    // 反射後の速度を更新
    ball.speed = Math.hypot(
      ball.vx,
      ball.vy
    );

    // 衝突時の点灯
    GameNormalBar.registerHit();

    // 衝突音
    GameSound.playPaddleHit();

    // 上面に下から接近した衝突だけスピンを適用
    if (
      relativeVy > 0 &&
      normalY < -Math.abs(normalX)
    ) {

      const spinDirection = applyPaddleSpin(
        ball,
        incomingVx
      );

      if (spinDirection === 1) {
        GameBall.increaseSpinSpeed(ball);

      } else if (spinDirection === -1) {
        GameBall.decreaseSpinSpeed(ball);
      }
    }

    // 流星アタック中にノーマルバーへ衝突した場合
    if (meteorActive) {

      registerMeteorContact(ball, "ノーマルバー");

    } else {

      GameBall.enforceSpeedLimits(ball);

      if (rotationFastMode && paddleShakeTime < 0) {
        activateMeteorAttack(ball);
      }
    }
  }

  // ROUNDクリア時の処理
  function handleRoundClear() {

    // すでに移行処理またはクリア処理中なら何もしない
    if (
      gameState.phase === "clear-wait" ||
      gameState.phase === "round-transition-exit" ||
      gameState.phase === "round-transition-wait" ||
      gameState.phase === "round-clear-blinking"
    ) {
      return;
    }

    // ボールの明滅演出を開始
    gameState.roundClearBlinkTime = 0;

    // 明滅中の専用フェーズへ
    gameState.phase = "round-clear-blinking";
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
      const result = GameBlock.damageBlock(
        block,
        gameState.round
      );

      if (!result.damaged) continue;

      // ブロック破壊時の得点加算
      if (result.destroyed) {

        // 通常ブロックの破壊音
        if (block.type.startsWith("normal")) {
          GameSound.playSoftBreakTone();
        }

        // 選択中の星座の得点倍率を取得
        const scoreMultiplier =
          GameBalance.getScoreMultiplier(
            selectedConstellation?.id
          );

        // 得点倍率を適用して得点を加算
        const awardedScore = Math.round(
          result.score * (scoreMultiplier ?? 1)
        );

        gameState.score += awardedScore;
        checkExtraLife();
        updateScoreDisplay();

        // 破壊されたブロックの位置に獲得ポイントを記録
        blockScorePopups.push({
          x: block.x + block.width / 2,
          y: block.y + block.height / 2,
          score: awardedScore,
          elapsed: 0,
        });
      }

      // 破壊可能なブロックがすべてなくなったか確認
      const remainingBlocks = GameBlock.getBlocks().some(
        block => block.active && block.type !== "unbreakable"
      );

      if (!remainingBlocks) {
        handleRoundClear();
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

      // ハード・不死身ブロックとの衝突音と加速
      if (
        block.type === "hard" ||
        block.type === "unbreakable"
      ) {
        // 金属音を再生
        GameSound.playMetalHit(block.type);

        // 衝突による加速
        GameBall.increaseCollisionSpeed(
          ball,
          0.02,
          gameState.round
        );
      }

      // 1フレームにつき1個のブロックだけ処理
      return;
    }
  }

  // ============================
  // 流星弾専用ブロック衝突処理
  // ============================
  function checkMeteorBlockCollision(ball) {

    if (
      !ball ||
      !ball.active ||
      !meteorActive
    ) {
      return;
    }

    const blocks = GameBlock.getBlocks();

    // 今回の判定で接触しているブロック
    const currentOverlappingBlocks = new Set();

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

      // 接触中のブロックとして記録
      currentOverlappingBlocks.add(block);

      // 前の判定でも接触していた場合は再ダメージを与えない
      if (meteorOverlappingBlocks.has(block)) {
        continue;
      }

      // 流星弾のブロック別ダメージ量
      const meteorDamage =
        block.type === "unbreakable" ? 125 : 256;

      // ブロックにダメージを与える
      const result = GameBlock.damageBlock(
        block,
        gameState.round,
        meteorDamage
      );

      if (!result.damaged) continue;

      // ブロック破壊時の得点加算
      if (result.destroyed) {

        // 通常ブロックの破壊音
        if (block.type.startsWith("normal")) {
          GameSound.playSoftBreakTone();
        }

        // 今回の流星アタックで破壊したブロック数を加算
        // ブロックの種類は問わない
        meteorDestroyedBlockCount++;

        // 破壊順に応じた流星倍率
        // 1個目: 1.00倍
        // 2個目: 1.25倍
        // 3個目: 1.50倍
        // 以降、1個増えるごとに0.25倍加算
        const meteorMultiplier =
          1 + (meteorDestroyedBlockCount - 1) * 0.25;

        // 選択中の星座の得点倍率を取得
        const scoreMultiplier =
          GameBalance.getScoreMultiplier(
            selectedConstellation?.id
          );

        // 星座倍率と流星倍率を両方適用
        // 最後に一度だけ四捨五入
        const awardedScore = Math.round(
          result.score *
          (scoreMultiplier ?? 1) *
          meteorMultiplier
        );

        gameState.score += awardedScore;
        checkExtraLife();
        updateScoreDisplay();

        // 獲得ポイントを記録
        blockScorePopups.push({
          x: block.x + block.width / 2,
          y: block.y + block.height / 2,
          score: awardedScore,
          elapsed: 0,

          // 1個目は白、2個目以降は黄色
          meteorBonus: meteorDestroyedBlockCount >= 2
        });

        console.log(
          "流星アタック破壊ボーナス",
          "破壊数:", meteorDestroyedBlockCount,
          "流星倍率:", meteorMultiplier.toFixed(2),
          "星座倍率:", scoreMultiplier ?? 1,
          "獲得得点:", awardedScore
        );
      }
    }

    // 今回の接触状態を次回判定用に保存
    meteorOverlappingBlocks = currentOverlappingBlocks;

    // 破壊可能なブロックがすべてなくなったか確認
    const remainingBlocks = GameBlock.getBlocks().some(
      block => block.active && block.type !== "unbreakable"
    );

    if (!remainingBlocks) {
      endMeteorAttack(ball);
      handleRoundClear();
    }
  }

  // ============================
  // 流星アタックのチリを更新
  // ============================
  function updateMeteorParticles(deltaTime) {

    // 流星アタックが終了したら粒子も消去
    if (!meteorActive || !ball || !ball.active) {
      meteorParticles = [];
      meteorParticleSpawnElapsed = 0;
      return;
    }

    // 発生タイマーを更新
    meteorParticleSpawnElapsed += deltaTime;

    const speed = Math.hypot(ball.vx, ball.vy);

    if (speed > 0) {

      // ボールの進行方向
      const directionX = ball.vx / speed;
      const directionY = ball.vy / speed;

      // 後方へ向かう方向
      const backX = -directionX;
      const backY = -directionY;

      // 後方に対する左右方向
      const sideX = -directionY;
      const sideY = directionX;

      // 発生間隔ごとに粒子を生成
      while (
        meteorParticleSpawnElapsed >= METEOR_PARTICLE_INTERVAL
      ) {

        meteorParticleSpawnElapsed -=
          METEOR_PARTICLE_INTERVAL;

        if (meteorParticles.length >= METEOR_PARTICLE_MAX) {
          break;
        }

        // 後方への速度
        const backSpeed = 45 + Math.random() * 90;

        // 左右への散らばり
        const sideSpeed = (Math.random() - 0.5) * 140;

        // 発生位置を少し後方へずらす
        const offset = ball.radius * 1.2;

        meteorParticles.push({

          x:
            ball.x +
            backX * offset +
            sideX * (Math.random() - 0.5) * 8,

          y:
            ball.y +
            backY * offset +
            sideY * (Math.random() - 0.5) * 8,

          vx:
            backX * backSpeed +
            sideX * sideSpeed,

          vy:
            backY * backSpeed +
            sideY * sideSpeed,

          size: 2 + Math.random() * 3,

          life: 0,

          maxLife: 0.28 + Math.random() * 0.27,

          color:
            METEOR_PARTICLE_COLORS[
            Math.floor(
              Math.random() * METEOR_PARTICLE_COLORS.length
            )
            ]

        });
      }
    }

    // 粒子の移動・寿命更新
    for (let i = meteorParticles.length - 1; i >= 0; i--) {

      const particle = meteorParticles[i];

      particle.life += deltaTime;

      particle.x += particle.vx * deltaTime;
      particle.y += particle.vy * deltaTime;

      // 寿命が尽きた粒子を削除
      if (particle.life >= particle.maxLife) {
        meteorParticles.splice(i, 1);
      }
    }
  }

  // ============================
  // 流星アタックのチリを描画
  // ============================
  function drawMeteorParticles(ctx) {

    if (meteorParticles.length === 0) return;

    ctx.save();

    for (const particle of meteorParticles) {

      // 寿命に応じて透明にする
      const progress =
        particle.life / particle.maxLife;

      const opacity = 1 - progress;

      ctx.globalAlpha = opacity;

      ctx.fillStyle = particle.color;

      // 小さな四角いドット
      ctx.fillRect(
        particle.x - particle.size / 2,
        particle.y - particle.size / 2,
        particle.size,
        particle.size
      );
    }

    ctx.restore();
  }

  // 自機の回転アニメーションを更新
  function updatePaddleRotationAnimation(deltaTime) {

    if (!paddleRotationAnimating) {
      return;
    }

    // 経過時間を加算
    paddleRotationElapsed += deltaTime;

    // 回転の進行度（0～1）
    const progress = Math.min(
      paddleRotationElapsed / PADDLE_ROTATION_DURATION,
      1
    );

    // 回転開始と終了を滑らかにつなぐ
    const easedProgress =
      progress * progress * (3 - 2 * progress);

    // 回転角度を更新
    const rotationDelta =
      paddleRotationTarget - paddleRotationStart;

    paddleRotation =
      paddleRotationStart +
      rotationDelta * easedProgress;

    // 回転完了
    if (progress >= 1) {

      paddleRotation = paddleRotationTarget;

      paddleRotationAnimating = false;
    }
  }

  // ゲームの更新処理
  function updateGame(deltaTime) {

    // ゲーム中でない場合は自機の前回位置を同期
    if (
      gameState.phase !== "playing" ||
      !ball ||
      !ball.active
    ) {
      previousPaddleX = paddle.x;
      previousPaddleRotation = paddleRotation;
      return;
    }

    // 最高速度上限上昇用タイマー
    gameState.roundAccelerationTime += deltaTime;

    // 30秒経過するごとに最高速度上限を5%上げる
    while (gameState.roundAccelerationTime >= 30) {

      // 30秒分の時間を差し引く
      gameState.roundAccelerationTime -= 30;

      // 最高速度上限を5%引き上げる
      GameBall.increaseMaxSpeedLimit(1.05);
    }

    // 1ステップあたりの最大移動距離
    const MAX_STEP_DISTANCE = 4;

    // ボールの移動距離
    const ballMovementDistance =
      ball.speed * deltaTime;

    // 自機の左右移動距離
    const paddleMovementDistance =
      Math.abs(paddle.x - previousPaddleX);

    // 自機の回転角度の変化量（最短方向）
    const rotationDelta =
      (
        (paddleRotation - previousPaddleRotation + 180) %
        360 + 360
      ) % 360 - 180;

    // 回転によって星座線の端が移動する距離
    const paddleRotationDistance =
      (paddle.width / 2) *
      Math.abs(rotationDelta * Math.PI / 180);

    // ボールと自機の移動距離から分割数を決定
    const stepCount = Math.max(
      1,
      Math.ceil(
        Math.max(
          ballMovementDistance,
          paddleMovementDistance,
          paddleRotationDistance
        ) / MAX_STEP_DISTANCE
      )
    );

    // 1ステップあたりの時間
    const stepDeltaTime =
      deltaTime / stepCount;

    // 小さなステップに分けて更新
    for (let i = 0; i < stepCount; i++) {

      if (!ball.active) break;

      // このステップの開始・終了時刻（0～1）
      const t0 = i / stepCount;
      const t1 = (i + 1) / stepCount;

      // 自機の左右位置を補間
      const paddleX0 =
        previousPaddleX +
        (paddle.x - previousPaddleX) * t0;

      const paddleX1 =
        previousPaddleX +
        (paddle.x - previousPaddleX) * t1;

      // 自機の回転角度を補間
      const paddleRotation0 =
        previousPaddleRotation + rotationDelta * t0;

      const paddleRotation1 =
        previousPaddleRotation + rotationDelta * t1;

      // 星座バーの場合だけ星座線分を取得
      let paddleSegments0 = null;
      let paddleSegments1 = null;

      if (selectedBarType !== "normal") {

        // このステップの開始時点の星座線分を取得
        paddleSegments0 = getPaddleSegments(
          paddleX0,
          paddleRotation0
        );

        // このステップの終了時点の星座線分を取得
        paddleSegments1 = getPaddleSegments(
          paddleX1,
          paddleRotation1
        );

      }

      // 移動前のボール座標を保存
      const previousBallX = ball.x;
      const previousBallY = ball.y;

      // ボールを移動
      GameBall.moveBall(ball, stepDeltaTime);

      if (ball.y - ball.radius > GameMap.MAP_HEIGHT) {

        // ミス時の効果音
        GameSound.playMissTone();

        // 流星アタック中なら終了処理
        if (meteorActive) {
          endMeteorAttack(ball);
        }

        // ボールを停止する
        ball.active = false;

        // ボールの速度を基本速度に戻す
        GameBall.resetSpeed(ball);

        // Rotationメーターの蓄積を禁止
        rotationChargeEnabled = false;

        // メーターと高速回転状態を初期化
        rotationHoldElapsed = 0;
        rotationMeterCharge = 0;
        rotationFastMode = false;
        rotationBlinkElapsed = 0;
        rotationShortFlashElapsed = 0;

        // 30秒タイマーをリセットする
        gameState.roundAccelerationTime = 0;
        gameState.autoShotElapsedTime = null;

        // 残機がなくなったらGAME OVER
        if (gameState.lives <= 0) {
          gameState.phase = "game-over";

          // GAME OVERの効果音
          GameSound.playGameOver();

          // ハイスコア更新のお祝い演出
          startHighScoreCelebration();

          renderGame();
          return;
        }

        // 星座バーのしおれ演出を開始する
        gameState.constellationBarWiltTime = 0;
        gameState.phase = "constellation-bar-wilting";

        // 自機の位置を同期する
        previousPaddleX = paddle.x;
        previousPaddleRotation = paddleRotation;

        return;
      }

      // 自機バーとの衝突判定
      if (selectedBarType === "normal") {

        checkNormalBarCollision(
          ball,
          paddleX0,
          paddleX1,
          paddleRotation1,
          stepDeltaTime
        );

      } else {

        checkPaddleCollision(
          ball,
          previousBallX,
          previousBallY,
          paddleSegments0,
          paddleSegments1,
          stepDeltaTime
        );

      }

      // 外壁との衝突を判定
      if (meteorActive) {

        // 流星弾専用の壁衝突処理
        checkMeteorWallCollision(ball);

      } else {

        // 通常ボールの壁衝突処理
        GameBall.checkWallCollision(
          ball,
          gameState.round
        );
      }

      // ブロックとの衝突判定
      if (meteorActive) {

        // 流星弾はブロックを貫通
        checkMeteorBlockCollision(ball);

      } else {

        // 通常ボールは従来どおり反射
        checkBlockCollision(ball);
      }

      // クリア演出に入ったら移動処理を終了
      if (gameState.phase !== "playing") {
        break;
      }
    }

    // 次のフレームに向けて自機の前回位置を保存
    previousPaddleX = paddle.x;
    previousPaddleRotation = paddleRotation;

  }

  // ============================
  // 残機表示
  // ============================

  function drawLives() {

    // B30付近を基準に配置
    const startX = GameMap.getCellRect(1, 29).x + 20;
    const centerY =
      GameMap.getCellRect(1, 28).y +
      GameMap.CELL_HEIGHT / 2;

    // SVGと同じ星座線の色
    const lineColor = "#FF3CC8";

    // 残機アイコンの間隔
    const iconSpacing = 54;

    // 6機以上の場合はアイコンを1個だけ表示
    const iconCount =
      gameState.lives >= 6 ? 1 : gameState.lives;

    ctx.save();

    for (let i = 0; i < iconCount; i++) {

      const x = startX + i * iconSpacing;
      const y = centerY;

      ctx.save();

      // ワンアップした最後の残機だけ、約3秒間はっきり明滅
      if (i === iconCount - 1 && oneUpBlinkStart > 0) {
        const elapsed = performance.now() - oneUpBlinkStart;

        if (elapsed < 3000) {
          const blinkPhase = Math.floor(elapsed / 250);
          ctx.globalAlpha = blinkPhase % 2 === 0 ? 0.05 : 1;
        } else {
          oneUpBlinkStart = 0;
        }
      }

      ctx.translate(x, y);
      ctx.scale(1.8, 1.8);

      // 星座線
      ctx.beginPath();
      ctx.moveTo(5, 17);
      ctx.lineTo(12, 7);
      ctx.lineTo(19, 14);

      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 1.5;
      ctx.lineCap = "round";
      ctx.stroke();

      // 左下の星
      ctx.beginPath();
      ctx.moveTo(5, 13.5);
      ctx.lineTo(6, 16);
      ctx.lineTo(8, 17);
      ctx.lineTo(6, 18);
      ctx.lineTo(5, 20.5);
      ctx.lineTo(4, 18);
      ctx.lineTo(2, 17);
      ctx.closePath();

      ctx.fillStyle = "#FFFFFF";
      ctx.fill();

      // 中央上の星
      ctx.beginPath();
      ctx.moveTo(12, 2);
      ctx.lineTo(13.5, 5.5);
      ctx.lineTo(16, 7);
      ctx.lineTo(13.5, 8.5);
      ctx.lineTo(12, 12);
      ctx.lineTo(10.5, 8.5);
      ctx.lineTo(8, 7);
      ctx.lineTo(10.5, 5.5);
      ctx.closePath();
      ctx.fill();

      // 右側の星
      ctx.beginPath();
      ctx.moveTo(19, 10);
      ctx.lineTo(20, 12.5);
      ctx.lineTo(22, 13.5);
      ctx.lineTo(20, 14.5);
      ctx.lineTo(19, 17);
      ctx.lineTo(18, 14.5);
      ctx.lineTo(16, 13.5);
      ctx.lineTo(18, 12.5);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    // 6機以上の場合は残機数を数字で表示
    if (gameState.lives >= 6) {

      ctx.save();

      ctx.font = '24px "Press Start 2P"';
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";

      // アイコンの右側に残機数を表示
      ctx.fillText(
        `= ${gameState.lives}`,
        startX + 54,
        centerY + 15
      );

      ctx.restore();
    }

    ctx.restore();
  }

  // ブロック破壊時の獲得ポイントを描画
  function drawBlockScorePopups() {

    if (blockScorePopups.length === 0) return;

    ctx.save();

    // SCOREと同じドット風フォント
    ctx.font = '28px "PressStart2P", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    for (const popup of blockScorePopups) {

      const progress =
        popup.elapsed / BLOCK_SCORE_DISPLAY_TIME;

      // 徐々に透明にする
      ctx.globalAlpha = 1 - progress;

      // 流星アタックの2個目以降は黄色
      ctx.fillStyle =
        popup.meteorBonus ? "#FFFF00" : "#FFFFFF";

      // 獲得ポイントを表示（数字のみ）
      ctx.fillText(
        `${popup.score}`,
        popup.x,
        popup.y
      );
    }

    ctx.restore();
  }

  // ============================
  // 星座名・得点補正率を描画
  // ============================
  function drawConstellationInfo() {

    // ノーマルバーの得点補正率は固定で1.0
    const isNormalBar =
      selectedBarType === "normal";

    // 星座バーの場合は星座情報を確認
    if (!isNormalBar && !selectedConstellation) {
      return;
    }

    // 得点補正率を取得
    const multiplier = isNormalBar
      ? 1.0
      : GameBalance.getScoreMultiplier(
        selectedConstellation.id
      );

    if (multiplier == null) {
      return;
    }

    // 画面右下の表示位置
    const x =
      GameMap.MAP_WIDTH -
      GameMap.SIDE_WALL_WIDTH -
      12;

    const y =
      GameMap.MAP_HEIGHT - 58;

    ctx.save();

    // 右揃え
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";

    // 星座バーの場合のみ星座名を表示
    if (!isNormalBar) {

      ctx.fillStyle = "#FFFFFF";
      ctx.font = '27px "DotGothic16", sans-serif';

      ctx.fillText(
        selectedConstellation.name,
        x,
        y
      );
    }

    // 得点補正率：金色24px
    ctx.fillStyle = "#F5D98B";
    ctx.font = '24px "PressStart2P", monospace';

    ctx.fillText(
      `PTS ×${multiplier.toFixed(2)}`,
      x,
      isNormalBar ? y + 17 : y + 33
    );

    ctx.restore();
  }

  // ゲームの描画処理
  function renderGame() {

    // マップを描画
    GameMap.drawMap(ctx);

    // ブロックを描画
    GameBlock.drawBlocks(ctx);

    // 流星アタックのチリを描画
    drawMeteorParticles(ctx);

    // ボールの影を描画（ROUNDクリア後は非表示）
    if (gameState.roundClearBlinkTime < 1.0) {
      GameBall.drawBallShadow(ctx, ball, paddle);
    }

    // ROUNDクリア時のボール明滅
    let ballVisible = true;

    if (gameState.roundClearBlinkTime > 0) {

      const blinkInterval = 0.25;

      ballVisible =
        Math.floor(
          gameState.roundClearBlinkTime / blinkInterval
        ) % 2 === 0;

      // 1秒経過後はボール本体を非表示
      if (gameState.roundClearBlinkTime >= 1.0) {
        ballVisible = false;
      }
    }

    // ボール本体を描画
    if (ballVisible) {
      GameBall.drawBall(ctx, ball);
    }

    // Rotationメーターを描画
    drawRotationMeter(ctx);

    // 星座線そのものを自機バーとして描画
    if (
      selectedConstellation &&
      selectedConstellation.points.length > 0
    ) {

      const sourceWidth = constellationSourceWidth;
      const sourceHeight = constellationSourceHeight;

      if (sourceWidth > 0 && sourceHeight > 0) {

        // 星座の縦横比を維持して高さを計算
        const drawHeight =
          paddle.width * sourceHeight / sourceWidth;

        // バーの中心を従来の位置に合わせる
        const drawX = paddle.x - paddle.width / 2;
        const targetY =
          paddle.y + paddle.height / 2 - drawHeight / 2;

        // 星座バーの登場位置を計算
        let drawY = targetY;

        if (gameState.phase === "constellation-bar-entering") {

          // 登場アニメーションの進行度（0～1）
          const progress =
            gameState.phase === "constellation-bar-entering"
              ? Math.min(
                gameState.constellationBarEnterTime /
                CONSTELLATION_BAR_ENTER_TIME,
                1
              )
              : 0;

          // 終点に近づくほど減速する
          const easedProgress =
            1 - Math.pow(1 - progress, 3);

          // Canvas下端から定位置まで移動
          const startY = canvas.height;

          drawY =
            startY +
            (targetY - startY) * easedProgress;
        }

        // ROUND移行時は画面下へ退場
        if (gameState.phase === "round-transition-exit") {

          const progress = Math.min(
            gameState.roundTransitionTime /
            ROUND_TRANSITION_EXIT_TIME,
            1
          );

          // 徐々に加速して画面下へ移動
          const easedProgress =
            progress * progress * (3 - 2 * progress);

          drawY =
            targetY + canvas.height * easedProgress;
        }

        // 星座バーのしおれ演出の進行度
        let wiltProgress = 0;
        let opacity = 1;

        if (gameState.phase === "constellation-bar-wilting") {

          const wiltTime = gameState.constellationBarWiltTime;

          // 上から下へしおれる進行度
          wiltProgress = Math.min(
            wiltTime / CONSTELLATION_BAR_WILT_TIME,
            1
          );

          // しおれ完了後にフェードアウト
          if (wiltTime > CONSTELLATION_BAR_WILT_TIME) {
            opacity = 1 - Math.min(
              (
                wiltTime - CONSTELLATION_BAR_WILT_TIME
              ) / CONSTELLATION_BAR_WILT_FADE_TIME,
              1
            );
          }
        }

        // 星座バーの揺れ演出
        ctx.save();

        if (paddleShakeTime >= 0) {

          const progress =
            paddleShakeTime / PADDLE_SHAKE_DURATION;

          // 徐々に揺れを小さくする
          const amplitude =
            PADDLE_SHAKE_AMPLITUDE * (1 - progress);

          // 左右に小刻みに揺らす
          const shakeX =
            Math.sin(progress * Math.PI * 12) * amplitude;

          ctx.translate(shakeX, 0);
        }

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
            lineWidth: 4, // 星座バーの太さ
            rotationDegrees: paddleRotation,
            wiltProgress,
            opacity
          }
        );

        ctx.restore();
      }
    }

    // ============================
    // ノーマルバーを描画
    // ============================
    if (selectedBarType === "normal") {

      // ノーマルバーの画像サイズを取得
      const barHeight = GameNormalBar.getHeight();

      if (barHeight !== null) {

        // バーの描画位置（中央）
        const targetCenterY =
          paddle.y + paddle.height / 2;

        let drawCenterY = targetCenterY;

        // ----------------------------
        // 登場アニメーション
        // ----------------------------
        if (gameState.phase === "constellation-bar-entering") {

          const progress = Math.min(
            gameState.constellationBarEnterTime /
            CONSTELLATION_BAR_ENTER_TIME,
            1
          );

          const easedProgress =
            1 - Math.pow(1 - progress, 3);

          const startCenterY =
            canvas.height + barHeight / 2;

          drawCenterY =
            startCenterY +
            (targetCenterY - startCenterY) * easedProgress;
        }

        // ----------------------------
        // ROUND移行時の退場アニメーション
        // ----------------------------
        if (gameState.phase === "round-transition-exit") {

          const progress = Math.min(
            gameState.roundTransitionTime /
            ROUND_TRANSITION_EXIT_TIME,
            1
          );

          // 徐々に加速して画面下へ移動
          const easedProgress =
            progress * progress * (3 - 2 * progress);

          drawCenterY =
            targetCenterY + canvas.height * easedProgress;
        }

        // ----------------------------
        // ミス時のフェードアウト
        // ----------------------------
        let opacity = 1;

        if (gameState.phase === "constellation-bar-wilting") {

          const wiltTime =
            gameState.constellationBarWiltTime;

          if (wiltTime > CONSTELLATION_BAR_WILT_TIME) {

            opacity = 1 - Math.min(
              (
                wiltTime - CONSTELLATION_BAR_WILT_TIME
              ) / CONSTELLATION_BAR_WILT_FADE_TIME,
              1
            );
          }
        }

        // ----------------------------
        // 揺れ演出
        // ----------------------------
        ctx.save();

        if (paddleShakeTime >= 0) {

          const progress =
            paddleShakeTime / PADDLE_SHAKE_DURATION;

          const amplitude =
            PADDLE_SHAKE_AMPLITUDE * (1 - progress);

          const shakeX =
            Math.sin(progress * Math.PI * 12) * amplitude;

          ctx.translate(shakeX, 0);
        }

        ctx.globalAlpha = opacity;

        // ノーマルバーを描画
        GameNormalBar.draw(
          ctx,
          paddle.x,
          drawCenterY,
          paddleRotation
        );

        ctx.restore();
      }
    }

    // リールの3段表示（上から下へ移動・フェードアウト）
    if (
      gameState.phase === "roulette-ready" ||
      gameState.phase === "roulette-spinning" ||
      gameState.phase === "constellation-bar-entering" ||
      gameState.phase === "constellation-bar-holding" ||
      gameState.phase === "roulette-fading"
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
        (rouletteIndex + 2) % ROULETTE_ENTRIES.length;

      const upper1Index =
        (rouletteIndex + 1) % ROULETTE_ENTRIES.length;

      const lower1Index =
        (rouletteIndex - 1 + ROULETTE_ENTRIES.length) %
        ROULETTE_ENTRIES.length;

      const lower2Index =
        (rouletteIndex - 2 + ROULETTE_ENTRIES.length) %
        ROULETTE_ENTRIES.length;

      const upper2Constellation =
        ROULETTE_ENTRIES[upper2Index];

      const upper1Constellation =
        ROULETTE_ENTRIES[upper1Index];

      const currentConstellation =
        ROULETTE_ENTRIES[rouletteIndex];

      const lower1Constellation =
        ROULETTE_ENTRIES[lower1Index];

      const lower2Constellation =
        ROULETTE_ENTRIES[lower2Index];

      ctx.save();

      // リールのフェードアウト
      if (gameState.phase === "roulette-fading") {
        const fadeProgress = Math.min(
          gameState.rouletteFadeTime /
          ROULETTE_FADE_TIME,
          1
        );

        ctx.globalAlpha = 1 - fadeProgress;
      }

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
      const isSelectedPhase =
        gameState.phase === "roulette-stopped" ||
        gameState.phase === "constellation-bar-entering" ||
        gameState.phase === "constellation-bar-holding" ||
        gameState.phase === "roulette-fading";

      ctx.fillStyle =
        isSelectedPhase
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

    // クリア時の白いフラッシュ
    if (gameState.phase === "clear-wait") {

      const shouldFlash = CLEAR_FLASH_TIMES.some(
        flashTime =>
          gameState.clearWaitTime >= flashTime &&
          gameState.clearWaitTime <
          flashTime + CLEAR_FLASH_DURATION
      );

      if (shouldFlash) {

        ctx.save();

        ctx.fillStyle = "#FFFFFF";

        ctx.fillRect(
          GameMap.SIDE_WALL_WIDTH,
          GameMap.TOP_WALL_HEIGHT,
          GameMap.MAP_WIDTH - GameMap.SIDE_WALL_WIDTH * 2,
          GameMap.MAP_HEIGHT - GameMap.TOP_WALL_HEIGHT
        );

        ctx.restore();
      }
    }

    // クリア時のお祝い表示
    if (gameState.phase === "congratulations") {

      const centerX = GameMap.MAP_WIDTH / 2;
      const centerY = GameMap.MAP_HEIGHT / 2;

      ctx.save();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      // CONGRATULATIONS!
      ctx.font = '48px "PressStart2P"';
      ctx.fillStyle = "#F5D98B";

      ctx.fillText(
        "HAPPY NEW YEAR!",
        // "CONGRATULATIONS!",
        centerX,
        centerY - 24
      );

      // ボーナス表示
      if (gameState.congratulationsTime >= BONUS_DELAY) {

        ctx.font = '32px "PressStart2P"';
        ctx.fillStyle = "#FFFFFF";

        ctx.fillText(
          "BONUS POINTS 5000",
          centerX,
          centerY + 32
        );
      }

      ctx.restore();
    }

    // GAME OVER / GAME CLEAR表示
    if (gameState.phase === "game-over") {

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

      const isGameClear = gameState.isGameClear === true;

      ctx.fillStyle = isGameClear
        ? "#FFE45C"
        : "#FF3B3B";

      ctx.fillText(
        isGameClear ? "GAME CLEAR" : "GAME OVER",
        centerX,
        centerY + 24
      );

      ctx.restore();
    }

    // 残機アイコンを描画
    drawLives();

    // 星座名・得点補正率を描画
    drawConstellationInfo();

    // ブロック破壊時の獲得ポイントを描画
    drawBlockScorePopups();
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

    // ROUNDクリア時のボール明滅時間を更新
    if (
      gameState.phase === "round-clear-blinking" &&
      gameState.roundClearBlinkTime < 1.0
    ) {
      gameState.roundClearBlinkTime = Math.min(
        gameState.roundClearBlinkTime + deltaTime,
        1.0
      );
    }

    // ボールの明滅終了後、次の処理へ移行
    if (
      gameState.phase === "round-clear-blinking" &&
      gameState.roundClearBlinkTime >= 1.0
    ) {

      if (gameState.round < GameConfig.ROUND_ORDER.length) {

        // 次のROUNDへの移行準備
        gameState.roundTransitionTime = 0;
        gameState.roundTransitionWaitTime = 0;
        gameState.phase = "round-transition-wait";

      } else {

        // 最終ROUNDクリアを記録
        gameState.isGameClear = true;

        // 最終クリア処理へ
        gameState.clearWaitTime = 0;
        gameState.stageClearSoundPlayed = false;
        gameState.phase = "clear-wait";

      }
    }

    // 獲得ポイント表示の時間を更新
    updateBlockScorePopups(deltaTime);

    // リール回転中の自動停止タイマーを進める
    if (
      gameState.phase === "roulette-spinning" &&
      gameState.autoShotElapsedTime !== null
    ) {
      gameState.autoShotElapsedTime += deltaTime;

      // 20秒経過したら通常の停止処理を開始
      if (
        gameState.autoShotElapsedTime >= AUTO_SHOT_DELAY &&
        !rouletteStopping
      ) {
        rouletteStopping = true;
        gameState.autoShotElapsedTime = null;
      }
    }

    // ハイスコア更新時の明滅（点滅）演出
    if (gameState.highScoreCelebrationActive) {
      gameState.highScoreCelebrationTime += deltaTime;

      const blinkCount = 3;
      const blinkInterval = 0.3;
      const totalTime = blinkCount * blinkInterval * 2;

      if (gameState.highScoreCelebrationTime < totalTime) {
        const isVisible =
          Math.floor(
            gameState.highScoreCelebrationTime / blinkInterval
          ) % 2 === 0;

        if (highScoreValue) {
          highScoreValue.style.color =
            isVisible ? "#FFD700" : "#808080";
        }
      } else {
        gameState.highScoreCelebrationActive = false;

        if (highScoreValue) {
          highScoreValue.style.color = "";
          highScoreValue.style.opacity = "1";
        }
      }
    }

    // 星座バーの揺れ時間を更新
    if (paddleShakeTime >= 0) {

      paddleShakeTime += deltaTime;

      if (paddleShakeTime >= PADDLE_SHAKE_DURATION) {
        paddleShakeTime = -1;
      }
    }

    // ROUND移行前の待機時間を管理
    if (gameState.phase === "round-transition-wait") {

      gameState.roundTransitionWaitTime += deltaTime;

      // 0.5秒経過したらバーの退場を開始
      if (
        gameState.roundTransitionWaitTime >=
        ROUND_TRANSITION_WAIT_TIME
      ) {

        gameState.roundTransitionWaitTime =
          ROUND_TRANSITION_WAIT_TIME;

        gameState.roundTransitionTime = 0;
        gameState.phase = "round-transition-exit";
      }
    }

    // ROUND移行アニメーションの時間管理
    else if (gameState.phase === "round-transition-exit") {

      gameState.roundTransitionTime += deltaTime;

      // バーの退場が完了したらROUND 2へ移行
      if (
        gameState.roundTransitionTime >=
        ROUND_TRANSITION_EXIT_TIME
      ) {

        gameState.roundTransitionTime =
          ROUND_TRANSITION_EXIT_TIME;

        // ROUNDクリアによる残機ボーナス
        gameState.lives++;

        // 次のROUNDに切り替え
        gameState.round++;

        // 次のROUNDのブロック配置を読み込む
        GameBlock.initializeBlocks(gameState.round);

        // 前のROUNDのバー情報を初期化
        selectedConstellation = null;
        selectedBarType = null;

        // 星座バーのサイズキャッシュを初期化
        constellationSourceWidth = 0;
        constellationSourceHeight = 0;

        paddleRotation = 0;
        previousPaddleRotation = 0;

        // ボールを初期位置に戻す
        ball = createLaunchBall();

        // ROUNDごとの速度上昇時間をリセット
        gameState.roundAccelerationTime = 0;

        // 自動ショット時間を初期化
        gameState.autoShotElapsedTime = null;

        // Rotationメーターを初期化
        rotationChargeEnabled = false;
        rotationHoldElapsed = 0;
        rotationMeterCharge = 0;
        rotationFastMode = false;
        rotationBlinkElapsed = 0;
        rotationShortFlashElapsed = 0;

        // 流星アタックの残留エフェクトを消去
        meteorParticles = [];

        // ROUND 2開始演出へ
        gameState.roundIntroTime = 0;

        // ボール本体と影を再表示
        gameState.roundClearBlinkTime = 0;

        gameState.phase = "round-intro";
      }
    }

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

        rouletteIndex = (rouletteIndex + 1) % ROULETTE_ENTRIES.length;

        // 星座が切り替わるたびに機械音を鳴らす
        GameSound.playRouletteClick();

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

            // 抽選で選ばれたバーを取得
            const selectedEntry =
              ROULETTE_ENTRIES[rouletteIndex];

            // バーの種類を保存
            selectedBarType = selectedEntry.type;

            if (selectedBarType === "constellation") {

              // 星座バーの場合
              selectedConstellation =
                selectedEntry.constellation;

              // 星座の元サイズを一度だけ計算して保存
              const points = selectedConstellation.points;

              let minX = Infinity;
              let maxX = -Infinity;
              let minY = Infinity;
              let maxY = -Infinity;

              for (const point of points) {
                minX = Math.min(minX, point.x);
                maxX = Math.max(maxX, point.x);
                minY = Math.min(minY, point.y);
                maxY = Math.max(maxY, point.y);
              }

              constellationSourceWidth = maxX - minX;
              constellationSourceHeight = maxY - minY;

              // 星座バーのサイズを取得
              const barSize =
                GameBalance.getBarSize(selectedConstellation);

              // バー幅をマス単位からピクセル単位に変換
              paddle.width = GameMap.CELL_WIDTH * barSize;

            } else {

              // ノーマルバーの場合
              selectedConstellation = null;

              // 初期幅を3マス（240px）に設定
              paddle.width = GameNormalBar.getWidth();

            }

            // 停止後の表示時間を初期化
            gameState.rouletteStopDisplayTime = 0;

            break;
          }
        }
      }
    }

    // 抽選停止後、星座バーの登場演出へ移行
    if (gameState.phase === "roulette-stopped") {
      gameState.constellationBarEnterTime = 0;
      gameState.constellationBarHoldTime = 0;
      gameState.rouletteFadeTime = 0;

      // 星座バーが登場するたびに残機を1つ減らす
      gameState.lives = Math.max(0, gameState.lives - 1);

      // 星座バー登場時の電子レンジ風「チン！」音
      GameSound.playConstellationChime();

      gameState.phase = "constellation-bar-entering";
    }

    // 星座バーのフレームイン時間を管理
    if (gameState.phase === "constellation-bar-entering") {
      gameState.constellationBarEnterTime += deltaTime;

      if (
        gameState.constellationBarEnterTime >=
        CONSTELLATION_BAR_ENTER_TIME
      ) {
        gameState.constellationBarEnterTime =
          CONSTELLATION_BAR_ENTER_TIME;

        gameState.constellationBarHoldTime = 0;
        gameState.phase = "constellation-bar-holding";
      }
    }

    // 星座バー停止後の待機時間を管理
    else if (gameState.phase === "constellation-bar-holding") {
      gameState.constellationBarHoldTime += deltaTime;

      if (
        gameState.constellationBarHoldTime >=
        CONSTELLATION_BAR_HOLD_TIME
      ) {
        gameState.constellationBarHoldTime =
          CONSTELLATION_BAR_HOLD_TIME;

        gameState.rouletteFadeTime = 0;
        gameState.phase = "roulette-fading";
      }
    }

    // リールのフェードアウト時間を管理
    else if (gameState.phase === "roulette-fading") {
      gameState.rouletteFadeTime += deltaTime;

      if (
        gameState.rouletteFadeTime >=
        ROULETTE_FADE_TIME
      ) {
        gameState.rouletteFadeTime =
          ROULETTE_FADE_TIME;

        gameState.phase = "constellation-bar-ready";
      }
    }

    // ミス時の星座バーしおれ演出を管理
    if (gameState.phase === "constellation-bar-wilting") {

      gameState.constellationBarWiltTime += deltaTime;

      // しおれとフェードアウトが完了したら次のROUND待ちへ
      if (
        gameState.constellationBarWiltTime >=
        CONSTELLATION_BAR_WILT_TIME +
        CONSTELLATION_BAR_WILT_FADE_TIME
      ) {
        gameState.constellationBarWiltTime =
          CONSTELLATION_BAR_WILT_TIME +
          CONSTELLATION_BAR_WILT_FADE_TIME;

        selectedConstellation = null;
        selectedBarType = null;

        paddleRotation = 0;
        previousPaddleRotation = 0;

        gameState.missRestartTime = 0;
        gameState.phase = "ready";
      }
    }

    // ミス後の自動再開を管理
    if (gameState.missRestartTime !== null) {

      gameState.missRestartTime += deltaTime;

      // 0.3秒経過したらROUND開始演出へ進む
      if (gameState.missRestartTime >= MISS_RESTART_DELAY) {

        gameState.missRestartTime = null;

        // ボールを自機側に再配置
        ball = createLaunchBall();

        // Rotationメーターの蓄積を禁止
        rotationChargeEnabled = false;

        // メーターを初期化
        rotationHoldElapsed = 0;
        rotationMeterCharge = 0;
        rotationFastMode = false;
        rotationBlinkElapsed = 0;
        rotationShortFlashElapsed = 0;

        // ROUND開始演出を開始
        gameState.roundIntroTime = 0;
        gameState.phase = "round-intro";

        renderGame();
      }
    }

    // クリア待ち時間・お祝い表示の時間を管理
    if (gameState.phase === "clear-wait") {
      gameState.clearWaitTime += deltaTime;

      // クリア成立から0.3秒後にファンファーレを再生
      if (
        !gameState.stageClearSoundPlayed &&
        gameState.clearWaitTime >= 0.3
      ) {
        GameSound.playStageClear();
        gameState.stageClearSoundPlayed = true;
      }

      if (
        gameState.clearWaitTime >=
        CLEAR_DELAY + CONGRATULATIONS_DELAY
      ) {
        gameState.clearWaitTime =
          CLEAR_DELAY + CONGRATULATIONS_DELAY;

        gameState.congratulationsTime = 0;

        // ボーナス加算の初期化
        gameState.clearBonusAwarded = false;
        gameState.clearBonusAdded = 0;
        gameState.clearBonusElapsed = 0;
        gameState.gameOverDelayTime = 0;

        gameState.phase = "congratulations";
      }

    } else if (gameState.phase === "congratulations") {
      gameState.congratulationsTime += deltaTime;

      // ボーナスを100点ずつ加算
      if (
        !gameState.clearBonusAwarded &&
        gameState.congratulationsTime >= BONUS_DELAY
      ) {
        gameState.clearBonusElapsed += deltaTime;

        while (
          gameState.clearBonusElapsed >= BONUS_SCORE_INTERVAL &&
          gameState.clearBonusAdded < CLEAR_BONUS
        ) {
          gameState.clearBonusElapsed -= BONUS_SCORE_INTERVAL;

          gameState.clearBonusAdded += BONUS_SCORE_STEP;
          gameState.score += BONUS_SCORE_STEP;
          checkExtraLife();

          // ボーナス加算時のコイン音
          GameSound.playBonusCoin();

          updateScoreDisplay();
        }

        // 5000点すべて加算したら完了
        if (gameState.clearBonusAdded >= CLEAR_BONUS) {
          gameState.clearBonusAwarded = true;
        }
      }

      // ボーナス加算完了後、1秒間待機
      if (gameState.clearBonusAwarded) {

        gameState.gameOverDelayTime += deltaTime;

        // 1秒経過したらGAME OVERへ移行
        if (
          gameState.gameOverDelayTime >= GAME_OVER_DELAY
        ) {

          gameState.congratulationsTime =
            CONGRATULATIONS_TIME;

          gameState.phase = "game-over";

          // GAME OVERの効果音
          GameSound.playGameOver();

          // ハイスコア更新のお祝い演出
          startHighScoreCelebration();
        }
      }
    }

    // 自機の回転アニメーションを更新
    if (
      gameState.phase === "playing" ||
      gameState.phase === "round-intro" ||
      gameState.phase === "constellation-bar-ready"
    ) {
      updatePaddleRotationAnimation(deltaTime);
    }

    // Rotationメーターの蓄積・表示を更新
    updateRotationMeter(deltaTime);

    // キーボードの左右矢印キーによるバー移動
    updateKeyboardPaddle(deltaTime, timestamp);

    // ゲーム状態を更新
    updateGame(deltaTime);

    // 流星アタックのチリを更新
    updateMeteorParticles(deltaTime);

    // 画面を描画
    renderGame();

    // 次のフレームを予約
    requestAnimationFrame(gameLoop);
  }

  // ゲーム開始
  function initializeGame() {

    gameState.running = true;
    gameState.elapsedTime = 0;
    lastFrameTime = 0;

    // ブロックを初期配置
    GameBlock.initializeBlocks(gameState.round);

    // ボールをH20中央に仮配置
    ball = createLaunchBall();

    // プレーヤー得点・ハイスコアの初期表示を更新
    updateScoreDisplay();

    renderGame();

    requestAnimationFrame(gameLoop);
  }

  // 移動スライダーの幅をマップ内側に合わせる
  const paddleTrack = document.getElementById("paddle-control-track");

  // 移動スライダーのつまみ
  const paddleThumb = document.getElementById("paddle-control-thumb");

  // スライダーの移動に合わせて仮バーを左右に動かす
  function movePaddle(clientX, eventTime) {

    // クリア演出・ROUND移行中は自機を操作できない
    if (
      gameState.phase === "round-clear-blinking" ||
      gameState.phase === "clear-wait" ||
      gameState.phase === "congratulations" ||
      gameState.phase === "round-transition-exit" ||
      gameState.phase === "round-transition-wait"
    ) {
      return;
    }

    if (!paddleTrack) return;

    const rect = paddleTrack.getBoundingClientRect();

    // スライダー上の相対位置を0～1に変換
    const ratio = Math.max(
      0,
      Math.min(1, (clientX - rect.left) / rect.width)
    );

    // バーの左右方向の外形を取得
    let paddleLeftExtent = paddle.width / 2;
    let paddleRightExtent = paddle.width / 2;

    // ============================
    // ノーマルバーの場合
    // ============================
    if (selectedBarType === "normal") {

      const rotatedSize =
        GameNormalBar.getRotatedSize(paddleRotation);

      if (rotatedSize) {
        paddleLeftExtent = rotatedSize.width / 2;
        paddleRightExtent = rotatedSize.width / 2;
      }
    }

    // ============================
    // 星座バーの場合
    // ============================
    else if (selectedConstellation) {

      const sourceWidth = constellationSourceWidth;
      const sourceHeight = constellationSourceHeight;

      if (sourceWidth > 0 && sourceHeight > 0) {

        const drawHeight =
          paddle.width * sourceHeight / sourceWidth;

        const drawX =
          paddle.x - paddle.width / 2;

        const drawY =
          paddle.y + paddle.height / 2 - drawHeight / 2;

        // 現在の回転角度で全頂点を取得
        const points =
          GameConstellationBar.getTransformedPoints(
            selectedConstellation,
            drawX,
            drawY,
            paddle.width,
            drawHeight,
            paddleRotation
          );

        if (points && points.length > 0) {

          const pointStars =
            GameConstellationBar.getPointStarData(
              selectedConstellation
            );

          let minX = Infinity;
          let maxX = -Infinity;

          const lineMargin = 4 / 2;

          for (let i = 0; i < points.length; i++) {

            const point = points[i];

            const pointStar = pointStars[i];

            let starRadius = 0;

            if (pointStar) {

              const appearance =
                GameConstellationBar.getStarAppearance(
                  pointStar.star
                );

              if (appearance) {
                starRadius = appearance.radius;
              }
            }

            const margin = Math.max(
              starRadius,
              lineMargin
            );

            minX = Math.min(minX, point.x - margin);
            maxX = Math.max(maxX, point.x + margin);
          }

          // パドル中心から左右端までの距離
          const centerX = paddle.x;

          paddleLeftExtent = centerX - minX;
          paddleRightExtent = maxX - centerX;
        }
      }
    }

    // 左右の壁に接触しない移動範囲
    const leftLimit =
      GameMap.SIDE_WALL_WIDTH + paddleLeftExtent;

    const rightLimit =
      GameMap.MAP_WIDTH -
      GameMap.SIDE_WALL_WIDTH -
      paddleRightExtent;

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

    previousPaddleMoveTime = eventTime;

    // つまみの位置を更新
    if (paddleThumb) {
      paddleThumb.style.left = `${ratio * 100}%`;
    }

    renderGame();
  }

  // 左右矢印キーを押している間、バーを一定速度で移動
  const KEYBOARD_PADDLE_SPEED = 600; // ゲーム座標px/秒
  let keyboardPaddleDirection = 0;

  function updateKeyboardPaddle(deltaTime, timestamp) {

    if (
      keyboardPaddleDirection === 0 ||
      deltaTime <= 0 ||
      !paddleTrack
    ) {
      return;
    }

    // クリア演出・ROUND移行中は移動しない
    if (
      gameState.phase === "round-clear-blinking" ||
      gameState.phase === "clear-wait" ||
      gameState.phase === "congratulations" ||
      gameState.phase === "round-transition-exit" ||
      gameState.phase === "round-transition-wait"
    ) {
      return;
    }

    const rect = paddleTrack.getBoundingClientRect();
    if (rect.width <= 0) return;

    let paddleHalfWidth = paddle.width / 2;

    // ノーマルバーは回転後の外形サイズを使用
    if (selectedBarType === "normal") {
      const rotatedSize =
        GameNormalBar.getRotatedSize(paddleRotation);

      if (rotatedSize) {
        paddleHalfWidth = rotatedSize.width / 2;
      }
    }

    const leftLimit =
      GameMap.SIDE_WALL_WIDTH + paddleHalfWidth;

    const rightLimit =
      GameMap.MAP_WIDTH -
      GameMap.SIDE_WALL_WIDTH -
      paddleHalfWidth;

    const nextX = Math.max(
      leftLimit,
      Math.min(
        rightLimit,
        paddle.x +
        keyboardPaddleDirection *
        KEYBOARD_PADDLE_SPEED *
        deltaTime
      )
    );

    const ratio =
      (nextX - leftLimit) / (rightLimit - leftLimit);

    // 既存の移動処理を利用し、つまみ・移動速度も同期
    movePaddle(
      rect.left + ratio * rect.width,
      timestamp
    );
  }

  function updatePaddleTrackWidth() {

    if (!paddleTrack) return;

    const canvasWidth = canvas.getBoundingClientRect().width - 2;

    paddleTrack.style.width =
      `${canvasWidth * 13 / 15}px`;
  }

  // ============================
  // RotationメーターのCanvas描画
  // ============================
  function drawRotationMeter(ctx) {

    const meterWidth = 360;
    const meterAreaHeight = 48; // メーターのサイズ
    const cellHeight = 16; // メーターのサイズ
    const gap = 5;

    const meterX = (canvas.width - meterWidth) / 2;
    const meterY = 1160;

    const cellWidth =
      (meterWidth - gap * (ROTATION_METER_CELLS - 1)) /
      ROTATION_METER_CELLS;

    ctx.save();

    for (let index = 0; index < ROTATION_METER_CELLS; index++) {

      const isCharged =
        index < rotationMeterCharge;

      let isLit = isCharged;

      if (rotationFastMode) {

        isLit =
          Math.floor(
            rotationBlinkElapsed / ROTATION_BLINK_INTERVAL
          ) % 2 === 0;

      } else if (
        rotationShortFlashElapsed > 0 &&
        index === 0
      ) {

        isLit = true;
      }

      const x = meterX + index * (cellWidth + gap);
      const y = meterY + (meterAreaHeight - cellHeight) / 2;

      ctx.fillStyle = isLit
        ? "rgba(195, 225, 255, 0.95)"
        : "rgba(10, 20, 40, 0.85)";

      ctx.strokeStyle = isLit
        ? "rgba(220, 240, 255, 1)"
        : "rgba(180, 205, 230, 0.5)";

      ctx.lineWidth = 1;

      if (isLit) {
        ctx.shadowColor = "rgba(160, 210, 255, 0.65)";
        ctx.shadowBlur = 5;
      } else {
        ctx.shadowBlur = 0;
      }

      ctx.fillRect(x, y, cellWidth, cellHeight);
      ctx.strokeRect(x, y, cellWidth, cellHeight);
    }

    ctx.restore();
  }

  // ============================
  // Rotationメーターの蓄積更新
  // ============================
  function updateRotationMeter(deltaTime) {

    // ROUNDクリア時のボール明滅中はメーターを更新しない
    if (gameState.phase === "round-clear-blinking") {
      return;
    }

    // 回転ボタンを押している間
    if (rotationButtonHeld) {

      // 蓄積が許可されている場合だけ蓄積時間を加算
      if (rotationChargeEnabled) {

        // 長押し時間を加算
        rotationHoldElapsed += deltaTime;

        // 2.0秒経過したら高速回転開始
        if (
          !rotationFastMode &&
          rotationHoldElapsed >= ROTATION_CHARGE_DURATION
        ) {
          rotationMeterCharge = ROTATION_METER_CELLS;
          rotationFastMode = true;
          rotationBlinkElapsed = 0;

          // 高速モード開始時に回転タイマーをリセット
          rotationRepeatElapsed = 0;
        }

        // 高速モードでなければメーターを蓄積
        if (!rotationFastMode) {

          rotationMeterCharge = Math.min(
            ROTATION_METER_CELLS,
            Math.floor(
              rotationHoldElapsed /
              ROTATION_CHARGE_DURATION *
              ROTATION_METER_CELLS
            )
          );
        }

        // 発射後だけ長押しによる連続回転を許可
        const repeatInterval =
          rotationFastMode
            ? ROTATION_FAST_INTERVAL
            : ROTATION_REPEAT_INTERVAL;

        // 連続回転の時間を計測
        rotationRepeatElapsed += deltaTime;

        if (
          rotationRepeatElapsed >= repeatInterval
        ) {
          rotationRepeatElapsed -= repeatInterval;

          if (!paddleRotationAnimating) {
            handlePaddleRotate(
              rotationButtonDirection,
              90
            );
          }
        }
      }
    }

    // 高速回転中の明滅時間を更新
    if (rotationFastMode && rotationChargeEnabled) {
      rotationBlinkElapsed += deltaTime;
    }

    // 短押し時の点灯時間を更新
    if (rotationShortFlashElapsed > 0) {

      rotationShortFlashElapsed -= deltaTime;

      if (rotationShortFlashElapsed < 0) {
        rotationShortFlashElapsed = 0;
      }
    }
  }

  // 画面サイズ変更にも対応
  const resizeObserver = new ResizeObserver(updatePaddleTrackWidth);
  resizeObserver.observe(canvas);

  updatePaddleTrackWidth();

  // スライダー操作
  if (paddleTrack) {

    // 移動レバーを操作している指のID
    let paddleActivePointerId = null;

    paddleTrack.addEventListener("pointerdown", (event) => {

      // すでに別の指で操作中なら受け付けない
      if (paddleActivePointerId !== null) return;

      paddleActivePointerId = event.pointerId;

      paddleTrack.setPointerCapture(event.pointerId);

      // 移動速度の計測を初期化
      paddleVelocityX = 0;
      previousPaddleMoveTime = event.timeStamp;

      movePaddle(event.clientX, event.timeStamp);
    });

    paddleTrack.addEventListener("pointermove", (event) => {

      // 操作を開始した指以外は無視
      if (event.pointerId !== paddleActivePointerId) return;

      movePaddle(event.clientX, event.timeStamp);
    });

    paddleTrack.addEventListener("pointerup", (event) => {

      // 別の指の終了イベントは無視
      if (event.pointerId !== paddleActivePointerId) return;

      paddleActivePointerId = null;
      paddleVelocityX = 0;
    });

    paddleTrack.addEventListener("pointercancel", (event) => {

      // 別の指のキャンセルイベントは無視
      if (event.pointerId !== paddleActivePointerId) return;

      paddleActivePointerId = null;
      paddleVelocityX = 0;
    });

    paddleTrack.addEventListener("lostpointercapture", (event) => {

      // 操作中の指のキャプチャが失われた場合のみ解除
      if (event.pointerId !== paddleActivePointerId) return;

      paddleActivePointerId = null;
      paddleVelocityX = 0;
    });
  }

  // GAME OVER後の新しいゲームを開始
  function restartGame() {

    // ブロックを初期配置に戻す
    gameState.round = 1;
    GameBlock.initializeBlocks(gameState.round);

    // 獲得ポイント表示を初期化
    blockScorePopups = [];

    // スコアと残機を初期化
    gameState.score = 0;
    gameState.lives = GameConfig.INITIAL_LIVES;
    nextExtraLifeScore = 5000;
    gameState.round = 1;

    // ゲーム進行状態を初期化
    gameState.roundIntroTime = 0;
    gameState.constellationBarEnterTime = 0;
    gameState.constellationBarHoldTime = 0;
    gameState.rouletteFadeTime = 0;
    gameState.constellationBarWiltTime = 0;
    gameState.missRestartTime = null;
    gameState.elapsedTime = 0;
    gameState.roundAccelerationTime = 0;
    gameState.autoShotElapsedTime = null;

    // クリア演出の状態を初期化
    gameState.clearWaitTime = 0;
    gameState.congratulationsTime = 0;
    gameState.clearBonusAwarded = false;
    gameState.roundClearBlinkTime = 0;
    gameState.isGameClear = false;

    // ハイスコア更新・お祝い演出の状態を初期化
    gameState.newHighScore = false;
    gameState.highScoreCelebrationPlayed = false;
    gameState.highScoreCelebrationActive = false;
    gameState.highScoreCelebrationTime = 0;

    if (highScoreValue) {
      highScoreValue.style.opacity = "1";
    }

    // バーを初期化
    selectedBarType = null;
    selectedConstellation = null;

    // 自機を初期状態に戻す
    paddle.x = GameMap.MAP_WIDTH / 2;
    paddle.width = GameMap.CELL_WIDTH * 3;
    paddleRotation = 0;
    paddleRotationStart = 0;
    paddleRotationTarget = 0;
    paddleRotationElapsed = 0;
    paddleRotationAnimating = false;

    // 自機の移動状態を初期化
    paddleVelocityX = 0;
    previousPaddleX = paddle.x;
    previousPaddleRotation = 0;
    previousPaddleMoveTime = 0;

    // リールを初期化
    rouletteIndex = Math.floor(
      Math.random() * ROULETTE_ENTRIES.length
    );
    rouletteSpinTime = 0;
    rouletteStopping = false;
    rouletteCurrentInterval = ROULETTE_SPIN_INTERVAL;
    rouletteOffsetY = 0;

    // 流星アタックの状態を初期化
    meteorActive = false;
    meteorSavedSpeed = 0;
    meteorSpeed = 0;
    meteorContactCount = 0;
    meteorOverlappingBlocks = new Set();

    // Rotationメーターの蓄積を禁止
    rotationChargeEnabled = false;

    // Rotationメーターの状態を初期化
    rotationButtonHeld = false;
    rotationHoldElapsed = 0;
    rotationMeterCharge = 0;
    rotationShortFlashElapsed = 0;
    rotationFastMode = false;
    rotationBlinkElapsed = 0;
    rotationRepeatElapsed = 0;

    // ボールを初期位置に戻す
    ball = createLaunchBall();
    GameBall.resetSpeed(ball);

    // スコア表示を更新（ハイスコアは保持）
    updateScoreDisplay();

    // 時間計測を初期化
    lastFrameTime = 0;

    // 新しいゲームのROUND開始演出へ
    gameState.phase = "round-intro";

    renderGame();
  }

  // ショットボタン：ROUND開始・リール回転・停止
  function handleShotButtonClick() {

    // ブラウザの音声再生を有効化
    if (window.GameSound) {
      GameSound.resume().catch(error => {
        console.warn("音声を有効化できませんでした。", error);
      });
    }

    // GAME OVER後は新しいゲームを開始
    if (gameState.phase === "game-over") {
      if (!constellationDataReady) {
        return;
      }

      // オープニング音を再生
      if (window.GameSound) {
        GameSound.playStartTone();
      }

      restartGame();
      return;
    }

    if (gameState.phase === "ready") {
      // ミス後の自動再開待ち中は操作を受け付けない
      if (gameState.missRestartTime !== null) {
        return;
      }

      // 48星座の読み込みが完了するまで開始しない
      if (!constellationDataReady) {
        return;
      }

      // 最初のゲーム開始時だけ起動音を再生
      if (!startTonePlayed && window.GameSound) {

        GameSound.resume()
          .then(() => {
            GameSound.playStartTone();
            startTonePlayed = true;
          })
          .catch(error => {
            console.warn("起動音を再生できませんでした。", error);
          });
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

      // リール回転開始から20秒の自動停止タイマーを開始
      gameState.autoShotElapsedTime = 0;

      return;
    }

    if (gameState.phase === "roulette-spinning") {
      rouletteStopping = true;
    }

    // 星座バー登場後、ボールを発射
    if (gameState.phase === "constellation-bar-ready") {

      // 手動・自動発射のどちらでもタイマーを解除

      // ボールが存在しない、またはミスで停止している場合
      if (!ball || !ball.active) {

        ball = createLaunchBall();
      }

      // バーの移動速度を初期化
      paddleVelocityX = 0;

      // 時間加速タイマーを初期化
      gameState.roundAccelerationTime = 0;

      // ゲーム開始
      gameState.phase = "playing";

      // Rotationメーターの蓄積を解禁
      rotationChargeEnabled = true;

      // 発射前から回転ボタンを押していた場合も
      // ここから新たに蓄積を開始
      rotationHoldElapsed = 0;
      rotationMeterCharge = 0;
      rotationFastMode = false;
      rotationBlinkElapsed = 0;
      rotationShortFlashElapsed = 0;

      // ショット音
      if (window.GameSound) {
        GameSound.playShot();
      }

      return;
    }
  }

  if (shotButton) {
    shotButton.addEventListener("click", handleShotButtonClick);
  }

  // ============================
  // 回転ボタン・Rotationメーター操作
  // ============================

  // 現在押されているポインター
  let rotationActivePointerId = null;

  // キーボードで押されている回転キー（A / F）
  let rotationKeyboardCode = null;

  // 長押し中の回転方向
  let rotationButtonDirection = 0;

  // 長押し中の回転間隔計測
  let rotationRepeatElapsed = 0;

  // 通常長押しの回転間隔（秒）
  const ROTATION_REPEAT_INTERVAL = 0.4;

  // 高速回転の間隔（秒）
  const ROTATION_FAST_INTERVAL = 0.06;

  // 星座バーを90度回転
  function handlePaddleRotate(direction, angle = 90) {

    if (selectedBarType && window.GameSound) {
      GameSound.playPaddleRotate();
    }

    if (paddleRotationAnimating) return;

    if (
      gameState.phase === "round-clear-blinking" ||
      gameState.phase === "clear-wait" ||
      gameState.phase === "congratulations"
    ) return;

    const nextRotation =
      paddleRotation + direction * angle;

    if (!canRotatePaddle(nextRotation)) {
      startPaddleShake();
      renderGame();
      return;
    }

    paddleRotationStart = paddleRotation;
    paddleRotationTarget = nextRotation;
    paddleRotationElapsed = 0;
    paddleRotationAnimating = true;
  }


  // 回転操作を開始したときの共通処理
  function beginRotationHold(direction) {

    // 長押し蓄積を初期化
    rotationButtonHeld = true;
    rotationHoldElapsed = 0;
    rotationButtonDirection = direction;
    rotationRepeatElapsed = 0;
    rotationMeterCharge = 0;
    rotationFastMode = false;
    rotationBlinkElapsed = 0;
    rotationShortFlashElapsed = 0;

    // 既存の90度回転を1回実行
    handlePaddleRotate(direction);
  }

  // 画面上の回転ボタンを押したとき
  function startRotationButtonHold(event, direction) {

    event.preventDefault();

    // ボール明滅中・クリア演出中は回転操作を受け付けない
    if (
      gameState.phase === "round-clear-blinking" ||
      gameState.phase === "clear-wait" ||
      gameState.phase === "congratulations"
    ) {
      return;
    }

    // すでに別の操作で回転中なら無視
    if (
      rotationActivePointerId !== null ||
      rotationKeyboardCode !== null
    ) return;

    rotationActivePointerId = event.pointerId;

    beginRotationHold(direction);

  }

  // 回転ボタンを離したとき
  function endRotationButtonHold(event) {

    if (
      rotationActivePointerId === null &&
      rotationKeyboardCode === null
    ) return;

    // 別のポインターからのイベントは無視
    if (
      event &&
      event.pointerId !== undefined &&
      event.pointerId !== rotationActivePointerId
    ) return;

    const shortPress =
      rotationHoldElapsed <
      ROTATION_CHARGE_DURATION / ROTATION_METER_CELLS;

    rotationActivePointerId = null;

    rotationButtonHeld = false;

    // 短押しなら左端を一瞬点灯
    if (shortPress) {
      rotationShortFlashElapsed =
        ROTATION_SHORT_FLASH_DURATION;
    }

    // メーター・高速回転・連続回転をリセット
    rotationHoldElapsed = 0;
    rotationMeterCharge = 0;
    rotationFastMode = false;
    rotationBlinkElapsed = 0;

    // 連続回転のタイマーと方向を初期化
    rotationRepeatElapsed = 0;
    rotationButtonDirection = 0;
  }


  // 左回転ボタン
  if (rotateLeftButton) {
    rotateLeftButton.addEventListener(
      "pointerdown",
      (event) => {
        startRotationButtonHold(event, -1);
      }
    );
  }


  // 右回転ボタン
  if (rotateRightButton) {
    rotateRightButton.addEventListener(
      "pointerdown",
      (event) => {
        startRotationButtonHold(event, 1);
      }
    );
  }


  // ボタンを離したとき
  window.addEventListener(
    "pointerup",
    endRotationButtonHold
  );


  // タッチ操作がキャンセルされたとき
  window.addEventListener(
    "pointercancel",
    endRotationButtonHold
  );


  // ウィンドウからフォーカスが外れたとき
  window.addEventListener("blur", () => {

    endRotationButtonHold();

    rotationKeyboardCode = null;
    keyboardPaddleDirection = 0;
    paddleVelocityX = 0;

  });


  // ============================
  // PCキーボード操作
  // ← / →：バー移動 / A：左回転 / F：右回転 / Space：ショット
  // ============================

  // 入力欄などで文字入力中はゲーム操作に使用しない
  function isTextInputTarget(target) {
    return target instanceof Element && Boolean(
      target.closest(
        'input, textarea, select, [contenteditable="true"], [contenteditable=""]'
      )
    );
  }

  window.addEventListener("keydown", (event) => {

    if (event.defaultPrevented || isTextInputTarget(event.target)) {
      return;
    }

    // 左右矢印キー：移動バー
    if (
      event.code === "ArrowLeft" ||
      event.code === "ArrowRight"
    ) {
      event.preventDefault();

      if (!event.repeat) {
        keyboardPaddleDirection =
          event.code === "ArrowLeft" ? -1 : 1;

        // キー操作開始時に移動速度の計測を初期化
        paddleVelocityX = 0;
        previousPaddleMoveTime = event.timeStamp;
      }

      return;
    }

    // 青色ボタン：スペースキーでクリックと同じ処理
    if (event.code === "Space") {
      event.preventDefault();

      // キーリピートによる連続発射を防止
      if (event.repeat) return;

      handleShotButtonClick();
      return;
    }

    // Aキー：左回転 / Fキー：右回転
    if (event.code !== "KeyA" && event.code !== "KeyF") {
      return;
    }

    event.preventDefault();

    // 押しっぱなしによるkeydownの重複を無視
    if (event.repeat || rotationKeyboardCode !== null) return;

    // マウスの回転ボタン操作中は無視
    if (rotationActivePointerId !== null) return;

    // 回転できない演出中は無視
    if (
      gameState.phase === "round-clear-blinking" ||
      gameState.phase === "clear-wait" ||
      gameState.phase === "congratulations"
    ) {
      return;
    }

    rotationKeyboardCode = event.code;

    const direction = event.code === "KeyA" ? -1 : 1;
    beginRotationHold(direction);

  });

  window.addEventListener("keyup", (event) => {

    // 左右矢印キーによるバー移動を解除
    if (
      event.code === "ArrowLeft" ||
      event.code === "ArrowRight"
    ) {
      event.preventDefault();
      keyboardPaddleDirection = 0;
      paddleVelocityX = 0;
      return;
    }

    // A/Fキーの回転操作を解除
    if (event.code === rotationKeyboardCode) {
      event.preventDefault();
      endRotationButtonHold();
      rotationKeyboardCode = null;
      return;
    }

    // Spaceキーによるページスクロールを防止
    if (event.code === "Space" && !isTextInputTarget(event.target)) {
      event.preventDefault();
    }

  });

})();