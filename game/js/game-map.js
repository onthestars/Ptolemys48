
/* ============================
   game/js/game-map.js
   ゲームマップの座標・領域・描画を管理する。
   ============================ */

(() => {
  "use strict";

  // マップ基本設定
  const MAP_COLS = 15;
  const MAP_ROWS = 30;

  // 各領域の寸法
  const CELL_HEIGHT = 40;
  const CELL_WIDTH = 80;
  const SIDE_WALL_WIDTH = 40;
  const TOP_WALL_HEIGHT = 60;

  // 旧CELL_SIZEとの互換用
  const CELL_SIZE = CELL_HEIGHT;

  // 夜景の壁画像を読み込む
  const wallImage = new Image();
  wallImage.src = "image/city-night-wall.jpg";

  // 壁画像のパターン（初回生成後に再利用）
  let wallPattern = null;
  let wallPatternContext = null;

  // マップ全体の寸法
  const MAP_WIDTH =
    SIDE_WALL_WIDTH * 2 +
    CELL_WIDTH * (MAP_COLS - 2);

  const MAP_HEIGHT =
    TOP_WALL_HEIGHT +
    CELL_HEIGHT * (MAP_ROWS - 1);

  // 列番号（A=0 ～ O=14）
  const COL = {
    A: 0,
    B: 1,
    D: 3,
    H: 7,
    L: 11,
    N: 13,
    O: 14
  };

  // 開口部
  const OPENINGS = {
    enemy: [COL.D, COL.L],
    ally: COL.H
  };

  // ブロック配置範囲
  const BLOCK_AREA = {
    left: COL.B,
    right: COL.N,
    top: 2,
    bottom: 19
  };

  // 星座バー移動範囲
  const PADDLE_AREA = {
    left: COL.B,
    right: COL.N,
    row: 27
  };

  // マス目の座標と寸法を取得
  function getCellRect(col, row) {

    let x;
    let width;

    if (col === 0) {
      x = 0;
      width = SIDE_WALL_WIDTH;
    } else if (col === MAP_COLS - 1) {
      x = MAP_WIDTH - SIDE_WALL_WIDTH;
      width = SIDE_WALL_WIDTH;
    } else {
      x = SIDE_WALL_WIDTH + (col - 1) * CELL_WIDTH;
      width = CELL_WIDTH;
    }

    const y = row === 0
      ? 0
      : TOP_WALL_HEIGHT + (row - 1) * CELL_HEIGHT;

    const height = row === 0
      ? TOP_WALL_HEIGHT
      : CELL_HEIGHT;

    return { x, y, width, height };
  }

  // マップ描画
  function drawMap(ctx) {

    // 壁画像のパターンを初回だけ生成
    if (
      wallImage.complete &&
      wallImage.naturalWidth > 0 &&
      (!wallPattern || wallPatternContext !== ctx)
    ) {
      wallPattern = ctx.createPattern(wallImage, "repeat");
      wallPatternContext = wallPattern ? ctx : null;
    }

    ctx.clearRect(0, 0, MAP_WIDTH, MAP_HEIGHT);

    // 背景
    ctx.fillStyle = "#050914";
    ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);

    // ブロック配置可能領域
    const blockTop = getCellRect(
      BLOCK_AREA.left,
      BLOCK_AREA.top
    );

    const blockBottom = getCellRect(
      BLOCK_AREA.right,
      BLOCK_AREA.bottom
    );

    ctx.fillStyle = "#050914";
    ctx.fillRect(
      blockTop.x,
      blockTop.y,
      blockBottom.x + blockBottom.width - blockTop.x,
      blockBottom.y + blockBottom.height - blockTop.y
    );

    // 星座バー移動領域
    const paddleLeft = getCellRect(
      PADDLE_AREA.left,
      PADDLE_AREA.row
    );

    const paddleRight = getCellRect(
      PADDLE_AREA.right,
      PADDLE_AREA.row
    );

    ctx.fillStyle = "#050914";
    ctx.fillRect(
      paddleLeft.x,
      paddleLeft.y,
      paddleRight.x + paddleRight.width - paddleLeft.x,
      paddleLeft.height
    );

    // マス目の縦線
    ctx.strokeStyle = "rgba(100, 130, 170, 0.10)";
    ctx.lineWidth = 1;

    const verticalLines = [0, SIDE_WALL_WIDTH];

    for (let i = 1; i <= MAP_COLS - 2; i++) {
      verticalLines.push(
        SIDE_WALL_WIDTH + i * CELL_WIDTH
      );
    }

    verticalLines.push(MAP_WIDTH);

    verticalLines.forEach(x => {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, MAP_HEIGHT);
      ctx.stroke();
    });

    // マス目の横線
    for (let row = 0; row <= MAP_ROWS; row++) {

      const y = row === 0
        ? 0
        : TOP_WALL_HEIGHT + (row - 1) * CELL_HEIGHT;

      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(MAP_WIDTH, y);
      ctx.stroke();
    }

    // 上部外壁
    for (let col = 0; col < MAP_COLS; col++) {

      if (
        OPENINGS.enemy.includes(col) ||
        OPENINGS.ally === col
      ) {
        continue;
      }

      drawWall(ctx, col, 0);
    }

    // 左右の外壁
    for (let row = 1; row < MAP_ROWS; row++) {
      drawWall(ctx, 0, row);
      drawWall(ctx, MAP_COLS - 1, row);
    }

    // 開口部の目印
    drawOpening(ctx, COL.D, "rgba(255, 100, 100, 0.8)");
    drawOpening(ctx, COL.H, "rgba(100, 220, 255, 0.8)");
    drawOpening(ctx, COL.L, "rgba(255, 100, 100, 0.8)");
  }

  // 外壁の描画
  function drawWall(ctx, col, row) {

    const rect = getCellRect(col, row);

    ctx.fillStyle = "#26364C";
    ctx.fillRect(
      rect.x,
      rect.y,
      rect.width,
      rect.height
    );

    // 夜景画像を壁にタイル状に描画
    if (wallPattern) {
      ctx.fillStyle = wallPattern;
      ctx.fillRect(
        rect.x,
        rect.y,
        rect.width,
        rect.height
      );
    } else {
      // 画像読み込み前の仮表示
      ctx.fillStyle = "#26364C";
      ctx.fillRect(
        rect.x,
        rect.y,
        rect.width,
        rect.height
      );
    }

    // 壁面の枠線
    // ctx.strokeStyle = "#61758D";
    // ctx.lineWidth = 2;
    // ctx.strokeRect(
    //   rect.x + 1,
    //   rect.y + 1,
    //   rect.width - 2,
    //   rect.height - 2
    // );
  }

  // 開口部の描画
  function drawOpening(ctx, col, color) {

    const rect = getCellRect(col, 0);

    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(
      rect.x + 3,
      rect.y + 3,
      rect.width - 6,
      rect.height - 6
    );
  }

  // 他のゲーム処理から参照できるように公開
  window.GameMap = {
    MAP_COLS,
    MAP_ROWS,
    CELL_SIZE,
    CELL_WIDTH,
    CELL_HEIGHT,
    SIDE_WALL_WIDTH,
    TOP_WALL_HEIGHT,
    MAP_WIDTH,
    MAP_HEIGHT,
    COL,
    OPENINGS,
    BLOCK_AREA,
    PADDLE_AREA,
    getCellRect,
    drawMap
  };

})();
