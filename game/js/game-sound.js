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

  // 公開する機能
  window.GameSound = {
    initialize,
    resume,
    playTone,
    playShot
  };

})();
