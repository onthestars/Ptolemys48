// ============================
// game/js/game-sound.js
// ファミコン時代をイメージした8bit効果音
// Web Audio APIによる音源生成
// ============================

(() => {
  "use strict";

  let audioContext = null;

  // ============================
  // オーディオ初期化
  // ============================

  function initialize() {
    if (audioContext) return;

    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) {
      console.warn("Web Audio APIに対応していません。");
      return;
    }

    audioContext = new AudioContextClass();
  }

  async function resume() {
    initialize();

    if (!audioContext) return;

    if (audioContext.state === "suspended") {
      await audioContext.resume();
    }
  }

  // ============================
  // 8bit電子音の基本生成
  // ============================

  function playTone(
    frequency,
    duration,
    volume = 0.15,
    type = "square"
  ) {
    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    const now = audioContext.currentTime;

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      now + duration
    );

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  // 音程変化を伴う電子音
  function playSweep(
    startFrequency,
    endFrequency,
    duration,
    volume = 0.15,
    type = "square",
    delay = 0
  ) {
    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    const now = audioContext.currentTime + delay;

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = type;

    oscillator.frequency.setValueAtTime(
      startFrequency,
      now
    );

    oscillator.frequency.exponentialRampToValueAtTime(
      endFrequency,
      now + duration
    );

    gain.gain.setValueAtTime(0.001, now);

    gain.gain.linearRampToValueAtTime(
      volume,
      now + 0.008
    );

    gain.gain.exponentialRampToValueAtTime(
      0.001,
      now + duration
    );

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  // ============================
  // ショット音
  // 短い高音の8bit電子音
  // ============================

  function playShot() {
    if (!audioContext) {
      initialize();
    }

    if (!audioContext) return;

    if (audioContext.state !== "running") {
      resume().then(() => {
        playShot();
      });

      return;
    }

    playSweep(
      1100,
      720,
      0.07,
      0.16,
      "square"
    );
  }

  // ============================
  // 星座リールの回転音
  // 「カタッ」
  // ============================

  function playRouletteClick() {
    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    playSweep(
      720,
      240,
      0.045,
      0.13,
      "square"
    );
  }

  // ============================
  // 星座バー登場音
  // 8bit宇宙ワープ
  // ============================

  function playConstellationChime() {
    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    // ワープの上昇音
    playSweep(
      180,
      880,
      0.30,
      0.13,
      "square"
    );

    // 宇宙空間を表す短い電子音
    playSweep(
      440,
      1320,
      0.22,
      0.09,
      "square",
      0.16
    );

    // 登場完了の決定音
    playTone(
      1760,
      0.10,
      0.10,
      "square"
    );
  }

  // ============================
  // ゲーム開始音
  // 8bitステージ開始ファンファーレ
  // ============================

  function playStartTone() {
    if (!audioContext) {
      initialize();
    }

    if (!audioContext) return;

    // オーディオ再生準備ができていなければ、再開を待つ
    if (audioContext.state !== "running") {
      resume().then(() => {
        if (audioContext && audioContext.state === "running") {
          playStartTone();
        }
      });

      return;
    }

    const now = audioContext.currentTime + 0.50; //ゲーム開始時のスタートメロディ遅延

    const notes = [
      { frequency: 523.25, time: 0.00 },
      { frequency: 659.25, time: 0.12 },
      { frequency: 783.99, time: 0.24 },
      { frequency: 1046.50, time: 0.36 },
      { frequency: 783.99, time: 0.48 },
      { frequency: 1046.50, time: 0.60 },
      { frequency: 1318.51, time: 0.72 },
      { frequency: 1567.98, time: 0.84 }
    ];

    // 上昇するファンファーレ
    notes.forEach(note => {
      const startTime = now + note.time;
      const duration = note.time === 0.84 ? 0.22 : 0.12;

      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();

      oscillator.type = "square";

      oscillator.frequency.setValueAtTime(
        note.frequency,
        startTime
      );

      gain.gain.setValueAtTime(0.0867, startTime);
      gain.gain.setValueAtTime(0.0867, startTime + duration);

      oscillator.connect(gain);
      gain.connect(audioContext.destination);

      oscillator.start(startTime);
      oscillator.stop(startTime + duration);
    });
  }

  // ============================
  // ミス音
  // 8bitコミカル下降音
  // ============================

  function playMissTone() {
    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    playSweep(
      1100,
      220,
      0.22,
      0.15,
      "square"
    );

    playSweep(
      440,
      165,
      0.32,
      0.12,
      "triangle",
      0.18
    );

    playSweep(
      330,
      110,
      0.28,
      0.13,
      "square",
      0.45
    );
  }

  // ============================
  // 金属ブロック衝突音
  // ハード：「キン！」
  // 不死身：「キィン！」
  // ============================

  function playMetalHit(blockType) {
    if (!audioContext) {
      initialize();
    }

    if (!audioContext) return;

    if (audioContext.state !== "running") {
      resume().then(() => {
        playMetalHit(blockType);
      });

      return;
    }

    if (blockType === "hard") {
      // ハードブロック：短く鋭い金属音
      playMetalTone(
        1760,
        1480,
        0.15,
        0.16
      );

    } else if (blockType === "unbreakable") {
      // 不死身ブロック：少し高い金属音
      playMetalTone(
        2093,
        1760,
        0.18,
        0.16
      );
    }
  }

  function playMetalTone(
    startFrequency,
    endFrequency,
    duration,
    volume
  ) {
    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    const now = audioContext.currentTime;

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = "square";

    oscillator.frequency.setValueAtTime(
      startFrequency,
      now
    );

    oscillator.frequency.exponentialRampToValueAtTime(
      endFrequency,
      now + duration
    );

    gain.gain.setValueAtTime(volume, now);

    gain.gain.exponentialRampToValueAtTime(
      0.001,
      now + duration
    );

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  // ============================
  // 壁衝突音
  // ============================

  function playWallHit() {
    if (!audioContext) {
      initialize();
    }

    if (!audioContext) return;

    if (audioContext.state !== "running") {
      resume().then(() => {
        playWallHit();
      });

      return;
    }

    playWallTone();
  }

  function playWallTone() {
    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    playSweep(
      950,
      420,
      0.055,
      0.12,
      "square"
    );
  }

  // ============================
  // 星座バー反射音
  // ============================

  function playPaddleHit() {
    if (!audioContext) {
      initialize();
    }

    if (!audioContext) return;

    if (audioContext.state !== "running") {
      resume().then(() => {
        playPaddleHit();
      });

      return;
    }

    playPaddleTone();
  }

  function playPaddleTone() {
    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    playSweep(
      620,
      300,
      0.08,
      0.14,
      "square"
    );
  }

  // ============================
  // 通常ブロック破壊音
  // ============================

  function playSoftBreakTone() {
    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    playSweep(
      1500,
      650,
      0.055,
      0.14,
      "square"
    );
  }

  // ============================
  // 星座バー回転音
  // 8bit上昇電子音
  // ============================

  function playPaddleRotate() {
    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    playSweep(
      220,
      1320,
      0.16,
      0.13,
      "square"
    );

    playSweep(
      660,
      1760,
      0.10,
      0.08,
      "square",
      0.10
    );
  }

  // ============================
  // 流星アタック発動音
  // 「ヒュイーーーーーーン！」
  // 約2秒の長い上昇音
  // ============================

  function playMeteorAttack() {
    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    // メインの滑らかな上昇音
    playSweep(
      100,
      2200,
      2.0,
      0.18,
      "triangle"
    );

    // 高速感を加える高音
    playSweep(
      300,
      3000,
      1.8,
      0.07,
      "square",
      0.08
    );

    // 最後に高音の余韻
    playSweep(
      2200,
      1800,
      0.35,
      0.06,
      "triangle",
      1.75
    );
  }

  // ============================
  // ステージクリア音
  // 明るく元気な8bitファンファーレ
  // 「やったー！やりましたー！」
  // ============================

  function playStageClear() {
    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    const now = audioContext.currentTime;

    const notes = [
      { frequency: 523.25, time: 0.00, duration: 0.12 },
      { frequency: 659.25, time: 0.13, duration: 0.12 },
      { frequency: 783.99, time: 0.26, duration: 0.16 },
      { frequency: 1046.50, time: 0.44, duration: 0.22 },

      { frequency: 783.99, time: 0.72, duration: 0.12 },
      { frequency: 1046.50, time: 0.86, duration: 0.12 },
      { frequency: 1318.51, time: 1.00, duration: 0.16 },
      { frequency: 1567.98, time: 1.18, duration: 0.42 }
    ];

    notes.forEach(note => {
      const startTime = now + note.time;
      const endTime = startTime + note.duration;

      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();

      oscillator.type = "square";

      oscillator.frequency.setValueAtTime(
        note.frequency,
        startTime
      );

      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.linearRampToValueAtTime(
        0.16,
        startTime + 0.008
      );
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        endTime
      );

      oscillator.connect(gain);
      gain.connect(audioContext.destination);

      oscillator.start(startTime);
      oscillator.stop(endTime);
    });
  }

  // ============================
  // クリアボーナス加算音
  // コインが入るような「チリン♪」
  // ============================

  function playBonusCoin() {
    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    // コインの高い金属音
    playSweep(
      1320,
      1760,
      0.07,
      0.12,
      "square"
    );

    // 澄んだ余韻
    playSweep(
      1760,
      2200,
      0.09,
      0.08,
      "square",
      0.035
    );
  }

  // ============================
  // GAME OVER音
  // ファミコン風の下降メロディー
  // ============================

  function playGameOver() {
    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    const now = audioContext.currentTime;

    const notes = [
      { frequency: 392.00, time: 0.00, duration: 0.30 },
      { frequency: 349.23, time: 0.34, duration: 0.30 },
      { frequency: 293.66, time: 0.68, duration: 0.32 },
      { frequency: 261.63, time: 1.04, duration: 0.32 },
      { frequency: 196.00, time: 1.40, duration: 0.42 },
      { frequency: 130.81, time: 1.88, duration: 0.60 }
    ];

    notes.forEach(note => {
      const startTime = now + note.time;
      const endTime = startTime + note.duration;

      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();

      oscillator.type = "square";
      oscillator.frequency.setValueAtTime(
        note.frequency,
        startTime
      );

      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.linearRampToValueAtTime(
        0.24,
        startTime + 0.012
      );
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        endTime
      );

      oscillator.connect(gain);
      gain.connect(audioContext.destination);

      oscillator.start(startTime);
      oscillator.stop(endTime);
    });

    // 最後の低音
    const bass = audioContext.createOscillator();
    const bassGain = audioContext.createGain();

    bass.type = "triangle";

    bass.frequency.setValueAtTime(
      65.41,
      now + 2.50
    );

    bassGain.gain.setValueAtTime(
      0.001,
      now + 2.50
    );

    bassGain.gain.linearRampToValueAtTime(
      0.24,
      now + 2.53
    );

    bassGain.gain.exponentialRampToValueAtTime(
      0.001,
      now + 3.30
    );

    bass.connect(bassGain);
    bassGain.connect(audioContext.destination);

    bass.start(now + 2.50);
    bass.stop(now + 3.30);
  }


  // ============================
  // ハイスコア更新ファンファーレ
  // 「ハイスコアおめでとう！」
  // 明るく華やかな8bit祝福メロディー
  // ============================

  function playHighScoreFanfare() {
    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    const now = audioContext.currentTime;

    // 「ハイ・スコア・お・め・で・と・う！」
    const notes = [
      { frequency: 783.99, time: 0.00, duration: 0.13 },
      { frequency: 1046.50, time: 0.16, duration: 0.13 },
      { frequency: 1318.51, time: 0.34, duration: 0.13 },
      { frequency: 1567.98, time: 0.52, duration: 0.18 },
      { frequency: 1318.51, time: 0.74, duration: 0.13 },
      { frequency: 1567.98, time: 0.91, duration: 0.13 },
      { frequency: 2093.00, time: 1.08, duration: 0.28 },

      // 最後に祝福の上昇音
      { frequency: 1567.98, time: 1.48, duration: 0.13 },
      { frequency: 2093.00, time: 1.64, duration: 0.13 },
      { frequency: 2637.02, time: 1.80, duration: 0.42 }
    ];

    notes.forEach(note => {
      const startTime = now + note.time;
      const endTime = startTime + note.duration;

      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();

      oscillator.type = "square";

      oscillator.frequency.setValueAtTime(
        note.frequency,
        startTime
      );

      gain.gain.setValueAtTime(0.001, startTime);

      gain.gain.linearRampToValueAtTime(
        0.17,
        startTime + 0.008
      );

      gain.gain.exponentialRampToValueAtTime(
        0.001,
        endTime
      );

      oscillator.connect(gain);
      gain.connect(audioContext.destination);

      oscillator.start(startTime);
      oscillator.stop(endTime);
    });

    // 最後に低音を重ねて祝福感を出す
    const bass = audioContext.createOscillator();
    const bassGain = audioContext.createGain();

    bass.type = "triangle";

    bass.frequency.setValueAtTime(
      523.25,
      now + 1.80
    );

    bassGain.gain.setValueAtTime(
      0.001,
      now + 1.80
    );

    bassGain.gain.linearRampToValueAtTime(
      0.12,
      now + 1.83
    );

    bassGain.gain.exponentialRampToValueAtTime(
      0.001,
      now + 2.22
    );

    bass.connect(bassGain);
    bassGain.connect(audioContext.destination);

    bass.start(now + 1.80);
    bass.stop(now + 2.22);
  }



  // ============================
  // 1UPファンファーレ
  // 残機増加時の短い明るい8bit音
  // ============================

  function playOneUpFanfare() {
    if (!audioContext) {
      initialize();
    }

    if (!audioContext) return;

    if (audioContext.state !== "running") {
      resume().then(() => {
        if (audioContext && audioContext.state === "running") {
          playOneUpFanfare();
        }
      });

      return;
    }

    const now = audioContext.currentTime;
    // 「ちろりろりろりーん！」をイメージした、上昇して華やかに伸びる7音
    const notes = [
      { frequency: 1174.66, time: 0.00, duration: 0.09 },
      { frequency: 1396.91, time: 0.10, duration: 0.09 },
      { frequency: 1567.98, time: 0.20, duration: 0.09 },
      { frequency: 1760.00, time: 0.30, duration: 0.09 },
      { frequency: 1567.98, time: 0.40, duration: 0.09 },
      { frequency: 1760.00, time: 0.50, duration: 0.09 },
      { frequency: 2093.00, time: 0.60, duration: 0.34 }
    ];

    notes.forEach(note => {
      const startTime = now + note.time;
      const endTime = startTime + note.duration;
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();

      oscillator.type = "square";
      oscillator.frequency.setValueAtTime(note.frequency, startTime);

      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.linearRampToValueAtTime(0.12, startTime + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, endTime);

      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(startTime);
      oscillator.stop(endTime);
    });
  }

  // ============================
  // 公開する機能
  // ============================

  window.GameSound = {
    initialize,
    resume,
    playHighScoreFanfare,
    playOneUpFanfare,
    playTone,
    playMissTone,
    playShot,
    playRouletteClick,
    playConstellationChime,
    playStartTone,
    playMetalHit,
    playPaddleHit,
    playWallHit,
    playSoftBreakTone,
    playGameOver,
    playStageClear,
    playPaddleRotate,
    playMeteorAttack,
    playBonusCoin
  };

})();