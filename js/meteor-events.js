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

    if (meteor.peak === mmdd) {
      messages.push(
        `<div class="meteor-peak-card" style="
    display:inline-block;
    text-align:center;

    padding:5px 12px;

    border:1px solid #b8860b;
    border-radius:6px;

    background:linear-gradient(
      145deg,
      #fff7c5 0%,
      #ffd84a 45%,
      #e5b900 100%
    );

    color:rgb(6,7,64);

    font-weight:800;
    line-height:1.2;

    box-shadow:
      inset 1px 1px 2px rgba(255,255,255,0.9),
      inset -1px -1px 3px rgba(120,90,0,0.35),
      0 1px 3px rgba(0,0,0,0.25);

    text-shadow:
      0 1px 1px rgba(255,255,255,0.8);

    margin:8px 0;
  ">
    <div style="font-size:0.8em;margin-bottom:4px;">《本日極大》</div>
    <div>
  <a
    href="#"
    class="meteor-shower-link"
    data-meteor-name="${meteor.name}"
    style="
      color:rgb(6,7,64);
      font-weight:bold;
      text-decoration:underline;
    "
  >${meteor.name}</a>
</div>
<div style="font-size:0.85em;">
  流星群
</div>
  </div>`,
      );

      continue;
    }

    if (meteor.peak) {
      const [peakMonth, peakDay] = meteor.peak.split("-");

      const [startMonth, startDay] = meteor.start.split("-");

      const [endMonth, endDay] = meteor.end.split("-");

      activeMessages.push(
        `<div style="line-height:1.2; margin-bottom:0.3em;padding-top:0.5em;">
    <div>
      ${createMeteorShowerLink(meteor)}流星群
    </div>
    <div style="font-size:0.85em;">
      期間: ${Number(startMonth)}/${Number(startDay)}～${Number(endMonth)}/${Number(endDay)}
    </div>
    <div style="font-size:0.85em;">
      ${Number(peakMonth)}/${Number(peakDay)}頃極大
    </div>
  </div>`,
      );

      continue;
    }

    messages.push(`☄ ${createMeteorShowerLink(meteor)}活動中`);
  }

  // ▼ 活動中流星群一覧
  if (activeMessages.length > 0) {
    messages.push(
      `<div style="font-weight:normal;line-height:1.8em;">
${activeMessages.join("")}
    </div>`,
    );
  }

  return messages.join("<br>");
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

  const link = target.closest(".meteor-shower-link");
  if (!link) return;

  event.preventDefault();

  if (typeof window.openIndependentChartForMeteorName !== "function") {
    console.error("星図カードの連携処理が初期化されていません。");
    return;
  }

  window.openIndependentChartForMeteorName(link.dataset.meteorName);
});