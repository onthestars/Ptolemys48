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

    oscillator.type = "triangle";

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

  // 金属的な「キンッ！」という音を生成
  function playMetalTone() {

    if (!audioContext || audioContext.state !== "running") {
      return;
    }

    const now = audioContext.currentTime;

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = "triangle";

    oscillator.frequency.setValueAtTime(1800, now);
    oscillator.frequency.exponentialRampToValueAtTime(
      700,
      now + 0.12
    );

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      now + 0.16
    );

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start(now);
    oscillator.stop(now + 0.16);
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

  // 公開する機能
  window.GameSound = {
    initialize,
    resume,
    playTone,
    playShot,
    playMetalHit,
    playPaddleHit,
    playWallHit,
    playSoftBreakTone,
    playHardBreakTone,
    playUnbreakableBreakTone
  };
})();
