
/* ============================
   js/meteor-events.js

   流星群の情報表示と星図カードとの連携を管理する。

   流星群の活動期間・極大日の判定、
   星空ガイドに表示する流星群メッセージの生成、
   流星群リンクから星図カードを開く処理を担当する。

   ============================ */

// ▼ 流星群活動中判定
function isMeteorActive(mmdd, meteor) {
  // ▼ 通常期間
  if (meteor.start <= meteor.end) {
    return mmdd >= meteor.start && mmdd <= meteor.end;
  }

  // ▼ 年またぎ期間
  return mmdd >= meteor.start || mmdd <= meteor.end;
}

// ▼ Soleil表示用の流星群リンク
function createMeteorShowerLink(meteor) {
  return `<a href="#" class="meteor-shower-link"
    data-meteor-name="${meteor.name}"
    style="color:#ffd700; text-decoration:underline;">${meteor.name}</a>`;
}

// ▼ 流星群レベル取得
function getMeteorActivityLevel(date = new Date()) {
  const mmdd =
    String(date.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(date.getDate()).padStart(2, "0");

  let active = false;

  for (const meteor of meteorEvents) {
    // ▼ 極大日
    if (meteor.peak === mmdd) {
      return "peak";
    }

    // ▼ 活動期間
    if (isMeteorActive(mmdd, meteor)) {
      active = true;
    }
  }

  return active ? "active" : "normal";
}

// ▼ 流星群メッセージ取得
function getMeteorMessage(date) {
  const mmdd =
    String(date.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(date.getDate()).padStart(2, "0");

  const messages = [];
  const activeMessages = [];

  for (const meteor of meteorEvents) {
    if (!isMeteorActive(mmdd, meteor)) {
      continue;
    }

    // ▼ 活動期間を表示用に変換
    const [startMonth, startDay] = meteor.start.split("-");
    const [endMonth, endDay] = meteor.end.split("-");

    const periodText =
      `${Number(startMonth)}/${Number(startDay)}～${Number(endMonth)}/${Number(endDay)}`;

    // ▼ 極大日を表示用に変換
    let peakText = "";

    if (meteor.peak) {
      const [peakMonth, peakDay] = meteor.peak.split("-");

      peakText =
        `${Number(peakMonth)}/${Number(peakDay)}頃極大`;
    }

    // ▼ 本日極大
    if (meteor.peak === mmdd) {
      messages.push(`
        <button
          type="button"
          class="meteor-peak-card"
          data-meteor-name="${meteor.name}"
        >
          <span class="meteor-peak-title">【本日極大】</span>

          <span class="meteor-peak-name">
            ${meteor.name}流星群
          </span>

          <span class="meteor-peak-period">
            期間：${periodText}
          </span>

          <span class="meteor-peak-date">
            ${peakText}
          </span>
        </button>
      `);

      continue;
    }

    // ▼ 極大日が設定されている活動中の流星群
    if (meteor.peak) {
      activeMessages.push(`
        <button
          type="button"
          class="meteor-active-item"
          data-meteor-name="${meteor.name}"
        >
          <span class="meteor-active-name">${meteor.name}流星群</span>

          <span class="meteor-active-period">
            期間: ${periodText}
          </span>

          <span class="meteor-active-peak">
            ${peakText}
          </span>
        </button>
      `);

      continue;
    }

    // ▼ 極大日が設定されていない活動中の流星群
    messages.push(`
      <button
        type="button"
        class="meteor-active-simple"
        data-meteor-name="${meteor.name}"
      >
        <span class="meteor-active-icon">☄</span>
        ${meteor.name}流星群・活動中
      </button>
    `);
  }

  // ▼ 活動中流星群一覧
  if (activeMessages.length > 0) {
    messages.push(`
      <div class="meteor-active-list">
        ${activeMessages.join("")}
      </div>
    `);
  }

  return messages.join("");
}

// 流星群名からデータを検索し、星図カードを開く
window.openIndependentChartForMeteorName = function (meteorName) {
  const meteor = meteorEvents.find(function (item) {
    return item.name === meteorName;
  });

  if (!meteor) {
    console.error("流星群データが見つかりません。", meteorName);
    return;
  }

  if (typeof window.openIndependentChart !== "function") {
    console.error("星図カードオーバーレイが初期化されていません。");
    return;
  }

  // 星空ガイドの選択日と現在時刻を組み合わせる
  const now = new Date();

  const timestamp = new Date(
    window.getStarGuideObservationDate() +
    "T" +
    String(now.getHours()).padStart(2, "0") +
    ":" +
    String(now.getMinutes()).padStart(2, "0") +
    ":00",
  ).getTime();

  window.openIndependentChart(meteor, timestamp);
};


document.addEventListener("click", function (event) {
  const target = event.target;
  if (!(target instanceof Element)) return;

  // ▼ 流星群ボタン全体のクリック
  const meteorButton = target.closest(
    ".meteor-peak-card, .meteor-active-item, .meteor-active-simple"
  );

  if (meteorButton) {
    event.preventDefault();

    const meteorName = meteorButton.dataset.meteorName;

    if (!meteorName) return;

    if (typeof window.openIndependentChartForMeteorName !== "function") {
      console.error("星図カードの連携処理が初期化されていません。");
      return;
    }

    window.openIndependentChartForMeteorName(meteorName);
    return;
  }

  // ▼ 従来の流星群リンクとの互換性を維持
  const link = target.closest(".meteor-shower-link");
  if (!link) return;

  event.preventDefault();

  if (typeof window.openIndependentChartForMeteorName !== "function") {
    console.error("星図カードの連携処理が初期化されていません。");
    return;
  }

  window.openIndependentChartForMeteorName(link.dataset.meteorName);
});
