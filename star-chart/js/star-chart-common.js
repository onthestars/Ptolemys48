// star-chart/js/star-chart-common.js

function getChartDpr() {

  // ▼ スマホ判定
  const isMobile = window.innerWidth <= 768;

  // ▼ スマホは高精細
  if (isMobile) {
    return Math.min(window.devicePixelRatio || 1, 2);
  }

  // ▼ PCは軽量化
  return Math.min(window.devicePixelRatio || 1, 1.25);
}