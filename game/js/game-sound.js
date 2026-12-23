/* ============================
   game/js/game-sound.js
   ゲーム効果音の生成・再生を管理する。
   Web Audio APIを使用する。
   ============================ */

(() => {
  "use strict";

  // オーディオコンテキスト
  let audioContext = null;

  // オーディオ初期化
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

  // 音を再生できる状態にする
  async function resume() {

    initialize();

    if (!audioContext) return;

    if (audioContext.state === "suspended") {
      await audioContext.resume();
    }
  }

  // 電子音を生成する基本関数
  function playTone(frequency, duration, volume = 0.15) {

    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    const now = audioContext.currentTime;

    oscillator.type = "square";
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

  // ショット音
  function playShot() {

    if (!audioContext) {
      initialize();
    }

    if (!audioContext) return;

    // 音声が停止中なら、再開してから再生
    if (audioContext.state !== "running") {
      resume().then(() => {
        playTone(880, 0.08, 0.10);
      });

      return;
    }

    playTone(880, 0.08, 0.10);
  }

  // 星座リールの機械音「カタッ」
  function playRouletteClick() {

    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    const now = audioContext.currentTime;

    // 短い機械的な打撃音
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = "square";

    oscillator.frequency.setValueAtTime(420, now);
    oscillator.frequency.exponentialRampToValueAtTime(
      110,
      now + 0.045
    );

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      now + 0.055
    );

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start(now);
    oscillator.stop(now + 0.055);
  }

  // 星座バー登場時の宇宙ワープ音
  function playConstellationChime() {

    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    const now = audioContext.currentTime;
    const duration = 0.65;

    // 風切り音を生成
    const bufferSize = Math.floor(
      audioContext.sampleRate * duration
    );

    const noiseBuffer = audioContext.createBuffer(
      1,
      bufferSize,
      audioContext.sampleRate
    );

    const noiseData = noiseBuffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      noiseData[i] = Math.random() * 2 - 1;
    }

    const noise = audioContext.createBufferSource();
    const filter = audioContext.createBiquadFilter();
    const noiseGain = audioContext.createGain();

    noise.buffer = noiseBuffer;

    filter.type = "bandpass";
    filter.frequency.setValueAtTime(350, now);
    filter.frequency.exponentialRampToValueAtTime(
      4200,
      now + 0.32
    );
    filter.frequency.exponentialRampToValueAtTime(
      700,
      now + duration
    );
    filter.Q.setValueAtTime(0.7, now);

    noiseGain.gain.setValueAtTime(0.001, now);
    noiseGain.gain.linearRampToValueAtTime(
      0.10,
      now + 0.12
    );
    noiseGain.gain.exponentialRampToValueAtTime(
      0.001,
      now + duration
    );

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(audioContext.destination);

    noise.start(now);
    noise.stop(now + duration);

    // ワープの低い響き
    const bass = audioContext.createOscillator();
    const bassGain = audioContext.createGain();

    bass.type = "sine";

    bass.frequency.setValueAtTime(110, now);
    bass.frequency.exponentialRampToValueAtTime(
      440,
      now + 0.32
    );
    bass.frequency.exponentialRampToValueAtTime(
      220,
      now + duration
    );

    bassGain.gain.setValueAtTime(0.001, now);
    bassGain.gain.linearRampToValueAtTime(
      0.12,
      now + 0.08
    );
    bassGain.gain.exponentialRampToValueAtTime(
      0.001,
      now + duration
    );

    bass.connect(bassGain);
    bassGain.connect(audioContext.destination);

    bass.start(now);
    bass.stop(now + duration);

    // ワープ完了時の高い星の響き
    const sparkle = audioContext.createOscillator();
    const sparkleGain = audioContext.createGain();

    sparkle.type = "sine";

    sparkle.frequency.setValueAtTime(880, now + 0.25);
    sparkle.frequency.exponentialRampToValueAtTime(
      1760,
      now + 0.42
    );

    sparkleGain.gain.setValueAtTime(0.001, now);
    sparkleGain.gain.setValueAtTime(0.001, now + 0.25);
    sparkleGain.gain.linearRampToValueAtTime(
      0.045,
      now + 0.29
    );
    sparkleGain.gain.exponentialRampToValueAtTime(
      0.001,
      now + duration
    );

    sparkle.connect(sparkleGain);
    sparkleGain.connect(audioContext.destination);

    sparkle.start(now + 0.25);
    sparkle.stop(now + duration);
  }

  // 最初のゲーム開始時のアーケード風ステージ開始音
  function playStartTone() {

    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    const now = audioContext.currentTime;

    // 短い電子音を作る
    function playNote(frequency, startTime, duration, volume, type) {

      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();

      oscillator.type = type;
      oscillator.frequency.setValueAtTime(
        frequency,
        now + startTime
      );

      // 音の立ち上がりと減衰
      gain.gain.setValueAtTime(
        0.001,
        now + startTime
      );

      gain.gain.linearRampToValueAtTime(
        volume,
        now + startTime + 0.012
      );

      gain.gain.exponentialRampToValueAtTime(
        0.001,
        now + startTime + duration
      );

      oscillator.connect(gain);
      gain.connect(audioContext.destination);

      oscillator.start(now + startTime);
      oscillator.stop(now + startTime + duration);
    }

    // 上昇する電子音のフレーズ
    const notes = [
      { frequency: 392.00, time: 0.00 },
      { frequency: 493.88, time: 0.13 },
      { frequency: 587.33, time: 0.26 },
      { frequency: 783.99, time: 0.39 },
      { frequency: 987.77, time: 0.52 },
      { frequency: 1174.66, time: 0.65 }
    ];

    notes.forEach(note => {
      playNote(
        note.frequency,
        note.time,
        0.16,
        0.075,
        "square"
      );
    });

    // 最後の音を少し長く響かせる
    playNote(
      1567.98,
      0.82,
      0.42,
      0.085,
      "square"
    );

    // 低い音を重ねてアーケードらしい厚みを加える
    playNote(
      196.00,
      0.00,
      0.32,
      0.055,
      "triangle"
    );

    playNote(
      392.00,
      0.82,
      0.38,
      0.035,
      "triangle"
    );
  }

  // ミス時の星座バーが情けなく折りたたまれる音
  function playMissTone() {

    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    const now = audioContext.currentTime;

    // 音程が急降下する「キュイッ」
    const bend = audioContext.createOscillator();
    const bendGain = audioContext.createGain();

    bend.type = "square";

    bend.frequency.setValueAtTime(1100, now);
    bend.frequency.exponentialRampToValueAtTime(
      220,
      now + 0.22
    );

    bendGain.gain.setValueAtTime(0.001, now);
    bendGain.gain.linearRampToValueAtTime(
      0.09,
      now + 0.025
    );
    bendGain.gain.exponentialRampToValueAtTime(
      0.001,
      now + 0.25
    );

    bend.connect(bendGain);
    bendGain.connect(audioContext.destination);

    bend.start(now);
    bend.stop(now + 0.25);

    // 力が抜ける「ヘニャ～」
    const wobble = audioContext.createOscillator();
    const wobbleGain = audioContext.createGain();

    wobble.type = "triangle";

    wobble.frequency.setValueAtTime(420, now + 0.18);
    wobble.frequency.exponentialRampToValueAtTime(
      95,
      now + 0.52
    );

    wobbleGain.gain.setValueAtTime(0.001, now + 0.18);
    wobbleGain.gain.linearRampToValueAtTime(
      0.12,
      now + 0.23
    );
    wobbleGain.gain.exponentialRampToValueAtTime(
      0.001,
      now + 0.58
    );

    wobble.connect(wobbleGain);
    wobbleGain.connect(audioContext.destination);

    wobble.start(now + 0.18);
    wobble.stop(now + 0.58);

    // 最後の情けない「ポヨン……」
    const plop = audioContext.createOscillator();
    const plopGain = audioContext.createGain();

    plop.type = "sine";

    plop.frequency.setValueAtTime(260, now + 0.48);
    plop.frequency.exponentialRampToValueAtTime(
      125,
      now + 0.78
    );

    plopGain.gain.setValueAtTime(0.001, now + 0.48);
    plopGain.gain.linearRampToValueAtTime(
      0.13,
      now + 0.52
    );
    plopGain.gain.exponentialRampToValueAtTime(
      0.001,
      now + 0.82
    );

    plop.connect(plopGain);
    plopGain.connect(audioContext.destination);

    plop.start(now + 0.48);
    plop.stop(now + 0.82);
  }

  // 金属ブロックの衝突音
  function playMetalHit() {

    if (!audioContext) {
      initialize();
    }

    if (!audioContext) return;

    // 音声が停止中なら、再開してから再生
    if (audioContext.state !== "running") {
      resume().then(() => {
        playMetalTone();
      });

      return;
    }

    playMetalTone();
  }

  // 壁の衝突音
  function playWallHit() {

    if (!audioContext) {
      initialize();
    }

    if (!audioContext) return;

    // 音声が停止中なら、再開してから再生
    if (audioContext.state !== "running") {
      resume().then(() => {
        playWallTone();
      });

      return;
    }

    playWallTone();
  }

  // 自機（星座バー）の反射音
  function playPaddleHit() {

    if (!audioContext) {
      initialize();
    }

    if (!audioContext) return;

    // 音声が停止中なら、再開してから再生
    if (audioContext.state !== "running") {
      resume().then(() => {
        playPaddleTone();
      });

      return;
    }

    playPaddleTone();
  }

  // 柔らかい「ポンッ！」という反射音を生成
  function playPaddleTone() {

    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    const now = audioContext.currentTime;

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = "sine";

    oscillator.frequency.setValueAtTime(520, now);
    oscillator.frequency.exponentialRampToValueAtTime(
      260,
      now + 0.09
    );

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      now + 0.11
    );

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start(now);
    oscillator.stop(now + 0.11);
  }

  // 硬い「カッ！」という壁の衝突音を生成
  function playWallTone() {

    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    const now = audioContext.currentTime;

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = "sawtooth";

    oscillator.frequency.setValueAtTime(1100, now);
    oscillator.frequency.exponentialRampToValueAtTime(
      380,
      now + 0.07
    );

    gain.gain.setValueAtTime(0.20, now);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      now + 0.08
    );

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start(now);
    oscillator.stop(now + 0.08);
  }

  // 鉄琴のような澄んだ金属音「キィィィン！」
  function playMetalTone() {

    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    const now = audioContext.currentTime;

    // 金属音を構成する共鳴音
    const tones = [
      { frequency: 2637, volume: 0.13, duration: 0.55 },
      { frequency: 3956, volume: 0.075, duration: 0.38 },
      { frequency: 5274, volume: 0.045, duration: 0.28 },
      { frequency: 6593, volume: 0.025, duration: 0.20 }
    ];

    tones.forEach(tone => {

      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();

      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(
        tone.frequency,
        now
      );

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(
        tone.volume,
        now + 0.003
      );
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        now + tone.duration
      );

      oscillator.connect(gain);
      gain.connect(audioContext.destination);

      oscillator.start(now);
      oscillator.stop(now + tone.duration);
    });
  }

  // ソフトブロック破壊音「パキッ！」
  function playSoftBreakTone() {

    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    const now = audioContext.currentTime;

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = "square";

    oscillator.frequency.setValueAtTime(1400, now);
    oscillator.frequency.exponentialRampToValueAtTime(
      500,
      now + 0.055
    );

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      now + 0.065
    );

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start(now);
    oscillator.stop(now + 0.065);
  }

  // ハードブロック破壊音
  function playHardBreakTone() {

    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    const now = audioContext.currentTime;

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = "triangle";

    oscillator.frequency.setValueAtTime(1500, now);
    oscillator.frequency.exponentialRampToValueAtTime(
      420,
      now + 0.18
    );

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      now + 0.22
    );

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start(now);
    oscillator.stop(now + 0.22);
  }

  // 不死身ブロック破壊音
  function playUnbreakableBreakTone() {

    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    const now = audioContext.currentTime;

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = "sawtooth";

    oscillator.frequency.setValueAtTime(900, now);
    oscillator.frequency.exponentialRampToValueAtTime(
      180,
      now + 0.28
    );

    gain.gain.setValueAtTime(0.20, now);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      now + 0.32
    );

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start(now);
    oscillator.stop(now + 0.32);
  }


  
  // 自機の回転操作音「びゅーん！」
  function playPaddleRotate() {

    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    const now = audioContext.currentTime;
    const duration = 0.32;

    // 高速で通り過ぎる風切り音
    const bufferSize = Math.floor(
      audioContext.sampleRate * duration
    );

    const buffer = audioContext.createBuffer(
      1,
      bufferSize,
      audioContext.sampleRate
    );

    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      const progress = i / bufferSize;
      data[i] = (Math.random() * 2 - 1) *
        Math.pow(1 - progress, 1.2);
    }

    const noise = audioContext.createBufferSource();
    noise.buffer = buffer;

    const filter = audioContext.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.setValueAtTime(700, now);
    filter.frequency.exponentialRampToValueAtTime(
      3500,
      now + 0.18
    );

    const noiseGain = audioContext.createGain();
    noiseGain.gain.setValueAtTime(0.001, now);
    noiseGain.gain.linearRampToValueAtTime(
      0.10,
      now + 0.025
    );
    noiseGain.gain.exponentialRampToValueAtTime(
      0.001,
      now + duration
    );

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(audioContext.destination);

    noise.start(now);
    noise.stop(now + duration);

    // 上昇する電子音「びゅーん！」
    const oscillator = audioContext.createOscillator();
    const toneGain = audioContext.createGain();

    oscillator.type = "sawtooth";

    oscillator.frequency.setValueAtTime(180, now);
    oscillator.frequency.exponentialRampToValueAtTime(
      1100,
      now + 0.18
    );
    oscillator.frequency.exponentialRampToValueAtTime(
      650,
      now + duration
    );

    toneGain.gain.setValueAtTime(0.001, now);
    toneGain.gain.linearRampToValueAtTime(
      0.16,
      now + 0.025
    );
    toneGain.gain.exponentialRampToValueAtTime(
      0.001,
      now + duration
    );

    oscillator.connect(toneGain);
    toneGain.connect(audioContext.destination);

    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  // GAME OVER時の残念な電子音
  function playGameOver() {

    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    const now = audioContext.currentTime;

    // 低音でゆっくり下降する「ざーんねーんでーしたー」
    const notes = [
      { frequency: 130.81, time: 0.00, duration: 0.48 },
      { frequency: 110.00, time: 0.55, duration: 0.48 },
      { frequency: 98.00, time: 1.12, duration: 0.30 },
      { frequency: 82.41, time: 1.48, duration: 0.25 },
      { frequency: 73.42, time: 1.80, duration: 0.65 },
      { frequency: 55.00, time: 2.50, duration: 0.90 }
    ];

    notes.forEach(note => {

      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();

      const startTime = now + note.time;
      const endTime = startTime + note.duration;

      oscillator.type = "triangle";
      oscillator.frequency.setValueAtTime(
        note.frequency,
        startTime
      );

      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.linearRampToValueAtTime(
        0.85, //音量
        startTime + 0.025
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

  // 公開する機能
  window.GameSound = {
    initialize,
    resume,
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
    playHardBreakTone,
    playUnbreakableBreakTone,
    playGameOver,
    playPaddleRotate
  };
})();
