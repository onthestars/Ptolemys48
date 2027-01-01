/* ============================
   game/js/game-block.js
   ブロックの配置・耐久力・破壊状態・描画を管理する。
   ============================ */

(() => {
  "use strict";

  // ブロックの種類別設定
  const BLOCK_TYPES = {
    normalWhite: {
      label: "白",
      durability: 1,
      score: 50,
      color: "#FFFFFF"
    },
    normalOrange: {
      label: "オレンジ",
      durability: 1,
      score: 60,
      color: "#ff9900"
    },
    normalCyan: {
      label: "シアン",
      durability: 1,
      score: 70,
      color: "#00ccff"
    },
    normalGreen: {
      label: "緑",
      durability: 1,
      score: 80,
      color: "#00cc00"
    },
    normalRed: {
      label: "赤",
      durability: 1,
      score: 90,
      color: "#ff0000"
    },
    normalBlue: {
      label: "青",
      durability: 1,
      score: 100,
      color: "#0066ff"
    },
    normalMagenta: {
      label: "マゼンタ",
      durability: 1,
      score: 110,
      color: "#ff33ff"
    },
    normalYellow: {
      label: "黄色",
      durability: 1,
      score: 120,
      color: "#ffff00"
    },
    hard: {
      label: "ハード",
      durability: 2,
      score: 50,
      color: "#999999"
    },
    unbreakable: {
      label: "不死身",
      durability: 256,
      score: 1000,
      color: "#cc9900"
    }
  };

  // ブロック一覧
  let blocks = [];

  // ランダム配置用のブロック抽選リスト
  // 通常8色・ハード2枠・不死身1枠
  const RANDOM_BLOCK_TYPES = [
    "normalWhite",
    "normalOrange",
    "normalCyan",
    "normalGreen",
    "normalRed",
    "normalBlue",
    "normalMagenta",
    "normalYellow",
    "hard",
    "hard",
    "unbreakable"
  ];

  // =====================================
  // 全ROUND共通：ブロック記号とタイプの対応表
  // =====================================

  const BLOCK_TYPE_MAP = {
    W: "normalWhite",
    O: "normalOrange",
    C: "normalCyan",
    G: "normalGreen",
    R: "normalRed",
    B: "normalBlue",
    M: "normalMagenta",
    Y: "normalYellow",
    H: "hard",
    U: "unbreakable"
  };

  // ブロック種類をランダムに抽選
  function getRandomBlockType() {

    const index = Math.floor(
      Math.random() * RANDOM_BLOCK_TYPES.length
    );

    return RANDOM_BLOCK_TYPES[index];
  }

  // 不死身ブロックによって破壊可能なブロックが
  // 閉じ込められていないか検査する
  function hasNoTrappedBreakableBlocks(layout) {

    const rows = layout.length;
    const cols = layout[0].length;

    // 到達済みマス
    const visited = Array.from(
      { length: rows },
      () => Array(cols).fill(false)
    );

    const queue = [];

    // 最下段の破壊可能なブロックを出発点にする
    for (let col = 0; col < cols; col++) {

      if (layout[rows - 1][col] !== "unbreakable") {

        visited[rows - 1][col] = true;

        queue.push({
          row: rows - 1,
          col
        });
      }
    }

    // 上下左右の移動方向
    const directions = [
      { row: -1, col: 0 },
      { row: 1, col: 0 },
      { row: 0, col: -1 },
      { row: 0, col: 1 }
    ];

    // 幅優先探索
    let index = 0;

    while (index < queue.length) {

      const current = queue[index++];

      for (const direction of directions) {

        const nextRow =
          current.row + direction.row;

        const nextCol =
          current.col + direction.col;

        // 配置範囲外は無視
        if (
          nextRow < 0 ||
          nextRow >= rows ||
          nextCol < 0 ||
          nextCol >= cols
        ) {
          continue;
        }

        // すでに到達したマスは無視
        if (visited[nextRow][nextCol]) {
          continue;
        }

        // 不死身ブロックは通過できない
        if (layout[nextRow][nextCol] === "unbreakable") {
          continue;
        }

        visited[nextRow][nextCol] = true;

        queue.push({
          row: nextRow,
          col: nextCol
        });
      }
    }

    // すべての破壊可能なブロックに到達できるか確認
    for (let row = 0; row < rows; row++) {

      for (let col = 0; col < cols; col++) {

        if (
          layout[row][col] !== "unbreakable" &&
          !visited[row][col]
        ) {
          return false;
        }
      }
    }

    return true;
  }

  // ブロックを生成する
  function createBlock(col, row, type) {

    const settings = BLOCK_TYPES[type];

    if (!settings) {
      console.error("不明なブロックタイプです:", type);
      return null;
    }

    const rect = GameMap.getCellRect(col, row);

    return {
      col,
      row,
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      type,
      label: settings.label,
      durability: settings.durability,
      maxDurability: settings.durability,
      score: settings.score,
      color: settings.color,
      active: true,
      flashStartTime: null
    };
  }

  // ブロックを初期配置する
  function initializeBlocks(round = 1) {

    blocks = [];

    // ROUND番号から配置IDを取得
    const roundId = GameConfig.ROUND_ORDER[round - 1];

    // =====================================
    // ROUNDごとの配置データ
    // ※ROUND管理→ game-config.js
    // =====================================

    let layout = [];

    if (roundId === "round-1") {

      layout = [
        ".............",
        ".............",
        ".............",
        ".......G.....",
        "......G......",
        ".....OOO.....",
        "....OOOOO....",
        "....OOOOO....",
        "....OOOOO....",
        "....OOOOO....",
        ".....OOO.....",
        ".............",
        ".............",
        ".............",
        ".............",
        ".............",
        ".............",
        "............."

      ];

    }

    else if (roundId === "round-2") {

      layout = [
        ".............",
        "..Y..........",
        "..YY.........",
        "..YY.........",
        "..YYY....WWW.",
        "..YYY...WWH..",
        "..YYYY.HHH...",
        "..YYYYY......",
        "..YYYYY......",
        "..YYYYYY.....",
        "..YYYYYYY....",
        "...YYYYYY....",
        "...YYYYYYYY..",
        "WW.YYYYYYYY..",
        "WWW.YYYYYY...",
        ".HWWWWYYY....",
        "..HHH........",
        "............."

      ];

    }

    else if (roundId === "round-3") {

      layout = [
        ".............",
        ".............",
        "..DDDDDDDDD..",
        "..DDDDDDDDD..",
        "..DDDDDDDDD..",
        "..DDDDDDDDD..",
        ".............",
        ".............",
        ".............",
        ".............",
        ".............",
        ".............",
        ".............",
        ".............",
        ".............",
        ".............",
        ".............",
        "............."

      ];

    }

    else if (roundId === "round-4") {

      layout = [
        ".............",
        ".............",
        "...Y.....Y...",
        "...Y.....Y...",
        "....Y...Y....",
        "....Y...Y....",
        "...HHHHHHH...",
        "...H.....H...",
        "..HU.....UH..",
        "..H.R...R.H..",
        ".H...RGR...H.",
        ".H....G....H.",
        ".H....G....H.",
        ".H....B....H.",
        ".H.........H.",
        ".H.........H.",
        "....H...H....",
        "....HH.HH...."
      ];

    }

    else if (roundId === "round-5") {

      layout = [
        ".............",
        "...UUUUUUU...",
        "......U......",
        ".....U.......",
        "....U.OUU....",
        "....U...U....",
        "....UOOOU....",
        "....U...U....",
        "....U...U....",
        "....UUUUU....",
        ".............",
        ".......U.....",
        ".....U.U.....",
        ".....U.U.....",
        "....U...U....",
        "....U...U....",
        "...U.....U...",
        "..U.......U.."

      ];

    }

    else if (roundId === "round-6") {

      layout = [
        ".............",
        "..HHHH.......",
        ".OWWWWO......",
        "OOWWWWOOHH...",
        "OOWHHWOOWWHH.",
        "OWHWWHWOWWWWH",
        "HWWWWWWHWWWWW",
        "HWRWWWRWHWWWH",
        "HWRWWWRWHWWW.",
        "WWRWHWRWWWWH.",
        "WWWWWWWWWWWH.",
        "WHHWWHHWWWWH.",
        "WWWHHWWWWWWH.",
        "HWWWWWWWWWWH.",
        ".HWWWWWWWWWH.",
        "..HWWH.HHHWH.",
        "..H..H....H.."
      ];

    }

    // 未登録ROUND
    else {

      console.error(
        "ROUNDの配置データが登録されていません:",
        round,
        roundId
      );

      return;
    }

    // =====================================
    // 配置位置の設定
    // =====================================

    let startCol = 1;
    let startRow = 1;

    // =====================================
    // ランダム配置
    // =====================================

    // ROUND 1は従来どおり閉じ込め防止を行う
    if (roundId === "round-1") {

      const MAX_ATTEMPTS = 1000;

      let resolvedLayout = null;

      for (
        let attempt = 0;
        attempt < MAX_ATTEMPTS;
        attempt++
      ) {

        const candidate = layout.map(row =>

          Array.from(row, symbol =>

            symbol === "D"
              ? getRandomBlockType()
              : BLOCK_TYPE_MAP[symbol]

          )

        );

        if (hasNoTrappedBreakableBlocks(candidate)) {

          resolvedLayout = candidate;
          break;

        }

      }

      // 安全な配置を生成できなかった場合
      if (!resolvedLayout) {

        console.warn(
          "安全なランダム配置を生成できなかったため、通常ブロックのみ配置します。"
        );

        resolvedLayout = layout.map(row =>
          Array.from(row, () => "normalWhite")
        );

      }

      // ブロック生成
      for (
        let row = 0;
        row < resolvedLayout.length;
        row++
      ) {

        for (
          let col = 0;
          col < resolvedLayout[row].length;
          col++
        ) {

          const block = createBlock(
            startCol + col,
            startRow + row,
            resolvedLayout[row][col]
          );

          if (block) {
            blocks.push(block);
          }

        }

      }

    }

    // =====================================
    // ROUND 2以降：固定配置
    // =====================================

    else {

      for (let row = 0; row < layout.length; row++) {

        for (let col = 0; col < layout[row].length; col++) {

          const symbol = layout[row][col];

          // 空白
          if (symbol === ".") {
            continue;
          }

          // ランダム抽選
          let type;

          if (symbol === "D") {

            type = getRandomBlockType();

          }

          // 固定タイプ
          else {

            type = BLOCK_TYPE_MAP[symbol];

          }

          // 不明な記号
          if (!type) {

            console.error(
              "不明な配置記号です:",
              symbol,
              "ROUND:",
              round
            );

            continue;

          }

          const block = createBlock(
            startCol + col,
            startRow + row,
            type
          );

          if (block) {
            blocks.push(block);
          }

        }

      }

    }

    console.log(
      "ROUND配置完了:",
      roundId,
      blocks.length,
      "個"
    );

  }

  // 角をわずかに丸めたブロックの輪郭を描く
  function drawRoundedRectPath(ctx, x, y, width, height, radius) {

    ctx.beginPath();

    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);

    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(
      x + width, y + height,
      x + width - radius, y + height
    );

    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(
      x, y + height,
      x, y + height - radius
    );

    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);

    ctx.closePath();
  }

  // 金属製ブロックをシンプルなエンボス加工で描く
  function drawMetalBlock(ctx, block) {

    const x = block.x + 2;
    const y = block.y + 2;
    const width = block.width - 4;
    const height = block.height - 4;
    const radius = 3;

    const isGold = block.type === "unbreakable";

    // 表面色
    ctx.fillStyle = isGold ? "#D6B43F" : "#B8BEC6";

    drawRoundedRectPath(ctx, x, y, width, height, radius);
    ctx.fill();

    // 周囲の黒い輪郭
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 3;
    ctx.stroke();

    // 左上の明るい縁
    ctx.beginPath();
    ctx.moveTo(x + radius, y + 2);
    ctx.lineTo(x + width - radius, y + 2);
    ctx.moveTo(x + 2, y + radius);
    ctx.lineTo(x + 2, y + height - radius);

    ctx.strokeStyle = isGold ? "#FFF2B5" : "#FFFFFF";
    ctx.lineWidth = 5; // 高さ表現
    ctx.stroke();

    // 右下の暗い縁
    ctx.beginPath();
    ctx.moveTo(x + 3, y + height - 3);
    ctx.lineTo(x + width - radius, y + height - 3);
    ctx.moveTo(x + width - 3, y + radius);
    ctx.lineTo(x + width - 3, y + height - radius);

    ctx.strokeStyle = isGold ? "#765315" : "#59636F";
    ctx.lineWidth = 5; // 高さ表現
    ctx.stroke();
  }

  // ハード・不死身ブロックのキラン演出を描く
  function drawBlockFlash(ctx, block) {

    if (block.flashStartTime === null) {
      return;
    }

    const elapsed = performance.now() - block.flashStartTime;

    // 5コマ目：通常表示に戻る
    if (elapsed >= 200) {
      block.flashStartTime = null;
      return;
    }

    // 1コマ50ミリ秒、全4コマ
    const frame = Math.floor(elapsed / 50);

    const x = block.x + 2;
    const y = block.y + 2;
    const width = block.width - 4;
    const height = block.height - 4;

    ctx.save();

    // ブロックの内側だけに光を表示
    drawRoundedRectPath(ctx, x, y, width, height, 3);
    ctx.clip();

    if (frame === 0) {

      // 1コマ目：右下に白い光
      const gradient = ctx.createRadialGradient(
        x + width * 0.85,
        y + height * 0.8,
        1,
        x + width * 0.85,
        y + height * 0.8,
        width * 0.4
      );

      gradient.addColorStop(0, "rgba(255,255,255,0.95)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");

      ctx.fillStyle = gradient;
      ctx.fillRect(x, y, width, height);

    } else if (frame === 1) {

      // 2コマ目：白い光が広がる
      const gradient = ctx.createRadialGradient(
        x + width * 0.5,
        y + height * 0.5,
        2,
        x + width * 0.5,
        y + height * 0.5,
        width * 0.8
      );

      gradient.addColorStop(0, "rgba(255,255,255,0.9)");
      gradient.addColorStop(1, "rgba(255,255,255,0.15)");

      ctx.fillStyle = gradient;
      ctx.fillRect(x, y, width, height);

    } else if (frame === 2) {

      // 3コマ目：ブロック全体が白く光る
      ctx.fillStyle = "rgba(255,255,255,0.95)";
      ctx.fillRect(x, y, width, height);

    } else if (frame === 3) {

      // 4コマ目：左上に白い光
      const gradient = ctx.createRadialGradient(
        x + width * 0.15,
        y + height * 0.2,
        1,
        x + width * 0.15,
        y + height * 0.2,
        width * 0.4
      );

      gradient.addColorStop(0, "rgba(255,255,255,0.95)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");

      ctx.fillStyle = gradient;
      ctx.fillRect(x, y, width, height);
    }

    ctx.restore();
  }

  // ブロックを描画する
  function drawBlocks(ctx) {

    blocks.forEach(block => {

      if (!block.active) {
        return;
      }

      // ブロックのドロップシャドー
      const rightWallX = GameMap.getCellRect(14, 2).x;
      const shadowX = block.x + 25; // 影のX位置
      const shadowWidth = Math.max(
        0,
        Math.min(
          block.width - 4,
          rightWallX - shadowX
        )
      );

      ctx.fillStyle = "rgba(0, 0, 0, 0.5)"; // 影の色
      ctx.fillRect(
        shadowX,
        block.y + 30, // 影のY位置
        shadowWidth,
        block.height - 4
      );

      if (block.type === "hard" || block.type === "unbreakable") {

        // ハード・不死身ブロックは金属的な立体表現
        drawMetalBlock(ctx, block);

      } else {

        // ノーマルブロックは従来どおりの単色表示
        ctx.fillStyle = block.color;
        ctx.fillRect(
          block.x + 2,
          block.y + 2,
          block.width - 4,
          block.height - 4
        );

        // 従来の枠線
        ctx.strokeStyle = "#000000";
        ctx.lineWidth = 2;
        ctx.strokeRect(
          block.x + 2,
          block.y + 2,
          block.width - 4,
          block.height - 4
        );
      }

      // ハード・不死身ブロックのキラン演出
      if (block.type === "hard" || block.type === "unbreakable") {
        drawBlockFlash(ctx, block);
      }

    });
  }

  // ブロック一覧を取得する
  function getBlocks() {
    return blocks;
  }

  // ブロックにダメージを与える
  function damageBlock(block, round = 1, damage = 1) {

    if (!block || !block.active) {
      return {
        damaged: false,
        destroyed: false,
        score: 0
      };
    }

    // ダメージ量を耐久力から減算
    block.durability -= damage;

    // まだ耐久力が残っている場合
    if (block.durability > 0) {

      // ハード・不死身ブロックだけキラン演出を開始
      if (block.type === "hard" || block.type === "unbreakable") {
        block.flashStartTime = performance.now();
      }

      return {
        damaged: true,
        destroyed: false,
        score: 0
      };
    }

    // 耐久力が0以下になったら破壊
    block.durability = 0;
    block.active = false;

    return {
      damaged: true,
      destroyed: true,
      score: block.type === "hard"
        ? round * 50
        : block.score
    };
  }

  // 外部に公開
  window.GameBlock = {
    BLOCK_TYPES,
    initializeBlocks,
    drawBlocks,
    getBlocks,
    damageBlock
  };

})();