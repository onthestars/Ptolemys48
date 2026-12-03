/* ============================
   js/panel-manager.js
   パネルの重なり順を共通管理する。

   パネルを最前面に表示するための
   z-index管理機能を提供する。
   ============================ */

let highestPanelZIndex = 10000;

window.bringPanelToFront = function (panel) {
  if (!panel) return;

  highestPanelZIndex++;

  panel.style.zIndex = highestPanelZIndex;
};
