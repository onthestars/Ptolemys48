// js/panel-manager.js

// =================================
// パネルを最前面に表示する共通機能
// =================================

let highestPanelZIndex = 10000;

window.bringPanelToFront = function (panel) {
  if (!panel) return;

  highestPanelZIndex++;

  panel.style.zIndex = highestPanelZIndex;
};
