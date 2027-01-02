/* ============================
   js/star-guide.js

   星空ガイド全体の処理を管理する。

   日付・月齢・月と太陽の出入り・観測条件の計算、
   星空ガイドのHTML生成、イベント処理、パネル管理を担当。

   各機能は相互に変数や関数を共有しているため、
   現時点ではファイルを分割せず、ひとつのIIFE内で管理する。

   行数を減らすことよりも、機能間の依存関係と
   保守のしやすさを優先し、現在の構成を維持する。
   ============================ */

(function () {
  "use strict";

  const SYNODIC_MONTH = 29.530588853;

  // 月の出・月の入りの表示対象期間
  // この期間外では時刻を表示せず、月齢・月相画像などは通常どおり表示する。
  const MOON_DATA_START = "1900-01-01";
  const MOON_DATA_END = "2100-12-31";

  function getDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function isMoonDataOutOfRange(date) {
    const key = getDateKey(date);
    return key < MOON_DATA_START || key > MOON_DATA_END;
  }

  function getMoonDataRangeMessage(date) {
    const key = getDateKey(date);
    if (key < MOON_DATA_START) {
      return "1900年1月1日以前の月の出・月の入りの時刻データはありません";
    }
    return "2100年12月31日以降の月の出・月の入りの時刻データはありません";
  }

  // 月相画像16枚（満月から始まる順番）
  const MOON_IMAGES = [
    "moon-phase-01.png", // 満月
    "moon-phase-02.png", // 欠け始め
    "moon-phase-03.png", // 欠けていく月
    "moon-phase-04.png", // 下弦に近づく
    "moon-phase-05.png", // 下弦の半月
    "moon-phase-06.png", // 欠けていく三日月
    "moon-phase-07.png", // 細い三日月
    "moon-phase-08.png", // 新月に近づく
    "moon-phase-09.png", // 新月
    "moon-phase-10.png", // 満ち始め
    "moon-phase-11.png", // 満ちていく月
    "moon-phase-12.png", // 上弦に近づく
    "moon-phase-13.png", // 上弦の半月
    "moon-phase-14.png", // 満ちていく凸月
    "moon-phase-15.png", // 満月に近づく
    "moon-phase-16.png", // 満月直前
  ];

  // 現在表示している観察対象日
  let selectedDate = null;

  // =================================
  // 選択日の一時保存（同じタブ内）
  // =================================

  const STAR_GUIDE_DATE_SESSION_KEY = "starGuideSelectedDate";

  // 保存された選択日を復元
  function restoreSelectedDate() {
    if (selectedDate !== null) return;

    try {
      let savedDate = localStorage.getItem(STAR_GUIDE_DATE_SESSION_KEY);

      // 以前の保存データがsessionStorageに残っていれば引き継ぐ
      if (!savedDate) {
        savedDate = sessionStorage.getItem(STAR_GUIDE_DATE_SESSION_KEY);
      }

      if (savedDate && /^\d{4}-\d{2}-\d{2}$/.test(savedDate)) {
        const [year, month, day] = savedDate.split("-").map(Number);

        const targetDate = new Date(year, month - 1, day, 12, 0, 0, 0);

        if (
          targetDate.getFullYear() === year &&
          targetDate.getMonth() === month - 1 &&
          targetDate.getDate() === day &&
          !isMoonDataOutOfRange(targetDate)
        ) {
          selectedDate = targetDate;
        }
      }
    } catch (error) {
      console.warn("選択日の復元ができませんでした。", error);
    }

    // 保存日がなければ今夜の日付を使用
    if (selectedDate === null) {
      selectedDate = getObservationDate();
    }
  }

  // 現在の選択日を保存
  function saveSelectedDate() {
    if (selectedDate === null) return;

    // 共有URLによる一時的な日付は保存しない
    if (window.starGuideSharedState?.active) return;

    try {
      localStorage.setItem(
        STAR_GUIDE_DATE_SESSION_KEY,
        getDateKey(selectedDate),
      );
    } catch (error) {
      console.warn("選択日の保存ができませんでした。", error);
    }
  }

  // 星空ガイドで選択中の観測日時を取得する
  window.getStarGuideObservationTimestamp = function () {
    // 初回表示で日付が未設定の場合
    restoreSelectedDate();

    // 選択中の日付を複製
    const observationDate = new Date(selectedDate);

    // 観測時刻を20時に設定
    observationDate.setHours(20, 0, 0, 0);

    return observationDate.getTime();
  };

  // 月齢を計算する基準時刻（日本時間の正午）
  function getReferenceDate(date) {
    return new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
      12,
      0,
      0,
      0,
    );
  }

  // 直前の新月を取得
  function getPreviousNewMoon(date) {
    const referenceDate = getReferenceDate(date);
    const searchStart = Astronomy.MakeTime(referenceDate);

    const newMoon = Astronomy.SearchMoonPhase(
      0,
      searchStart,
      -SYNODIC_MONTH - 2,
    );

    return newMoon.date;
  }

  // 月齢を取得
  function getMoonAge(date) {
    const referenceDate = getReferenceDate(date);
    const newMoonDate = getPreviousNewMoon(referenceDate);

    return (
      (referenceDate.getTime() - newMoonDate.getTime()) / (1000 * 60 * 60 * 24)
    );
  }

  // 月相角から16種類の月画像を判定（満月始まり）
  function getMoonPhaseIndex(date) {
    const time = Astronomy.MakeTime(getReferenceDate(date));
    const phaseAngle = Astronomy.MoonPhase(time);

    return Math.round((phaseAngle + 180) / 22.5) % 16;
  }

  // 主要な月相イベントが発生した日かを判定
  function getExactPhaseName(date) {
    const phaseEvents = [
      { angle: 0, name: "新月" },
      { angle: 90, name: "上弦の月" },
      { angle: 180, name: "満月" },
      { angle: 270, name: "下弦の月" },
    ];

    const nextMidnight = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate() + 1,
      0,
      0,
      0,
      0,
    );

    const searchStart = Astronomy.MakeTime(nextMidnight);

    for (const event of phaseEvents) {
      const phaseTime = Astronomy.SearchMoonPhase(event.angle, searchStart, -2);

      if (!phaseTime) {
        continue;
      }

      const eventDate = phaseTime.date;

      if (
        eventDate.getFullYear() === date.getFullYear() &&
        eventDate.getMonth() === date.getMonth() &&
        eventDate.getDate() === date.getDate()
      ) {
        return event.name;
      }
    }

    return null;
  }

  // 月の名称を判定
  function getPhaseName(date) {
    const exactName = getExactPhaseName(date);

    if (exactName) {
      return exactName;
    }

    const time = Astronomy.MakeTime(getReferenceDate(date));
    const phaseAngle = Astronomy.MoonPhase(time);

    return phaseAngle < 180 ? "満ちていく月" : "欠けていく月";
  }

  // 観測地点
  let MOON_OBSERVER = new Astronomy.Observer(34.6937, 135.5023, 0);

  // 観測地点の変更
  window.setStarGuideObserver = function (latitude, longitude) {
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return;
    }

    MOON_OBSERVER = new Astronomy.Observer(latitude, longitude, 0);

    // 月の出入り・日の出入りなどを再計算
    renderMoonObservation();
  };

  // ▼ 指定した天体の地平線からの高度を取得
  function getBodyAltitude(body, date) {
    const time = Astronomy.MakeTime(date);

    const equ = Astronomy.Equator(body, time, MOON_OBSERVER, true, true);

    const horizontal = Astronomy.Horizon(
      time,
      MOON_OBSERVER,
      equ.ra,
      equ.dec,
      "normal",
    );

    return horizontal.altitude;
  }

  // direction: 1 = 月の出、-1 = 月の入り
  // 観察対象日の正午から翌日の正午直前までを検索対象にする。
  function getMoonRiseSet(date, direction) {
    if (isMoonDataOutOfRange(date)) {
      return null;
    }

    const startOfObservation = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
      12,
      0,
      0,
      0,
    );

    const endOfObservation = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate() + 1,
      12,
      0,
      0,
      0,
    );

    const event = Astronomy.SearchRiseSet(
      Astronomy.Body.Moon,
      MOON_OBSERVER,
      direction,
      Astronomy.MakeTime(startOfObservation),
      2,
    );

    if (!event || !event.date) {
      return null;
    }

    // 隣り合う観察日の表示範囲が重ならないようにする。
    const actualDate = event.date;

    if (
      actualDate.getTime() < startOfObservation.getTime() ||
      actualDate.getTime() >= endOfObservation.getTime()
    ) {
      return null;
    }

    // 秒以下を最も近い1分に丸める（10分単位には丸めない）。
    const eventDate = new Date(
      Math.round(actualDate.getTime() / 60000) * 60000,
    );

    return {
      date: eventDate,
      isNextDay:
        eventDate.getDate() !== startOfObservation.getDate() ||
        eventDate.getMonth() !== startOfObservation.getMonth() ||
        eventDate.getFullYear() !== startOfObservation.getFullYear(),
    };
  }

  // 計算した月の出・月の入りを分単位で表示
  function formatMoonEvent(event) {
    if (!event) {
      return null;
    }

    const d = event.date;
    const hour = d.getHours();
    const minute = d.getMinutes();

    const timeText = `${hour}:${String(minute).padStart(2, "0")}`;

    return (event.isNextDay ? "翌" : "") + timeText;
  }

  // ▼ 月の出入り表示生成
  function buildMoonTimeMessage(today) {
    if (isMoonDataOutOfRange(today)) {
      return getMoonDataRangeMessage(today);
    }

    const riseText = formatMoonEvent(getMoonRiseSet(today, 1));
    const setText = formatMoonEvent(getMoonRiseSet(today, -1));

    if (!riseText && !setText) {
      return `
        <div>出入り時刻データなし</div>
      `;
    }

    return `
      <div>出 ${riseText || "なし"}</div>
      <div>入 ${setText || "なし"}</div>
    `;
  }

  // ▼ 日の出・日の入り表示生成
  function buildSunTimeMessage(today) {
    const sunriseText = formatSunEvent(getSunRiseSet(today, 1));
    const sunsetText = formatSunEvent(getSunRiseSet(today, -1));

    // 日の出・日の入りが両方ない場合
    if (!sunriseText && !sunsetText) {
      const noon = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate(),
        12,
        0,
        0,
        0,
      );

      const altitude = getBodyAltitude(Astronomy.Body.Sun, noon);

      if (altitude > 0) {
        return `
          <div>白夜</div>
          <div>一日中、地平線の上</div>
        `;
      }

      if (altitude < 0) {
        return `
          <div>極夜</div>
          <div>一日中、地平線の下</div>
        `;
      }

      return `
        <div>時刻を取得できません</div>
      `;
    }

    return `
      <div>出 ${sunriseText || "なし"}</div>
      <div>入 ${sunsetText || "なし"}</div>
    `;
  }

  // ▼ 日の出・日の入り取得
  function getSunRiseSet(date, direction) {
    const startOfDay = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
      0,
      0,
      0,
      0,
    );

    const endOfDay = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate() + 1,
      0,
      0,
      0,
      0,
    );

    const event = Astronomy.SearchRiseSet(
      Astronomy.Body.Sun,
      MOON_OBSERVER,
      direction,
      Astronomy.MakeTime(startOfDay),
      1,
    );

    if (!event || !event.date) {
      return null;
    }

    // 当日以外の時刻は表示しない
    if (
      event.date.getTime() < startOfDay.getTime() ||
      event.date.getTime() >= endOfDay.getTime()
    ) {
      return null;
    }

    return {
      date: new Date(Math.round(event.date.getTime() / 60000) * 60000),
    };
  }

  // ▼ 日の出・日の入り表示整形
  function formatSunEvent(event) {
    if (!event) {
      return null;
    }

    const d = event.date;

    return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  // ▼ おすすめ時間帯を取得
  function getObservationWindow(date) {
    const phaseAngle = Astronomy.MoonPhase(
      Astronomy.MakeTime(getReferenceDate(date)),
    );

    const moonrise = getMoonRiseSet(date, 1);
    const moonset = getMoonRiseSet(date, -1);

    const twilight = getAstronomicalTwilight(date);

    // 天文薄明の開始・終了が取得できなければ判定できない
    if (!twilight || !twilight.dusk || !twilight.dawn) {
      return null;
    }

    let startTime;
    let endTime;

    // ▼ 新月～満月（満ちていく月）
    if (phaseAngle < 180) {
      if (moonset) {
        // 通常：月の入りから夜明けまで
        startTime =
          moonset.date.getTime() > twilight.dusk.getTime()
            ? moonset.date
            : twilight.dusk;

        endTime = twilight.dawn;
      } else if (moonrise) {
        // 極地など：月の出しか取得できない場合
        startTime = twilight.dusk;

        endTime =
          moonrise.date.getTime() < twilight.dawn.getTime()
            ? moonrise.date
            : twilight.dawn;
      } else {
        // 月の出・月の入りが両方取得できない場合
        const middleDate = new Date(
          (twilight.dusk.getTime() + twilight.dawn.getTime()) / 2,
        );

        const moonAltitude = getBodyAltitude(Astronomy.Body.Moon, middleDate);

        // 夜間ずっと月が地平線の下にあると判断
        if (moonAltitude < 0) {
          startTime = twilight.dusk;
          endTime = twilight.dawn;
        } else {
          return null;
        }
      }

      // ▼ 満月～新月（欠けていく月）
    } else {
      if (moonrise) {
        // 通常：日暮れから月の出まで
        startTime = twilight.dusk;

        endTime =
          moonrise.date.getTime() < twilight.dawn.getTime()
            ? moonrise.date
            : twilight.dawn;
      } else if (moonset) {
        // 極地など：月の入りしか取得できない場合
        startTime =
          moonset.date.getTime() > twilight.dusk.getTime()
            ? moonset.date
            : twilight.dusk;

        endTime = twilight.dawn;
      } else {
        // 月の出・月の入りが両方取得できない場合
        const middleDate = new Date(
          (twilight.dusk.getTime() + twilight.dawn.getTime()) / 2,
        );

        const moonAltitude = getBodyAltitude(Astronomy.Body.Moon, middleDate);

        if (moonAltitude < 0) {
          startTime = twilight.dusk;
          endTime = twilight.dawn;
        } else {
          return null;
        }
      }
    }

    // 時間帯が成立しているか確認
    if (endTime.getTime() <= startTime.getTime()) {
      return null;
    }

    return {
      start: startTime,
      end: endTime,
    };
  }

  // ▼ 星空期待値を算出
  function getSkyExpectation(window) {
    if (!window) {
      return {
        stars: "☆☆☆☆☆",
      };
    }

    const hours =
      (window.end.getTime() - window.start.getTime()) / (1000 * 60 * 60);

    let stars;

    if (hours >= 8) {
      stars = 5;
    } else if (hours >= 6) {
      stars = 4;
    } else if (hours >= 4) {
      stars = 3;
    } else if (hours >= 2) {
      stars = 2;
    } else if (hours >= 1) {
      stars = 1;
    } else {
      stars = 0;
    }

    return {
      stars: "★".repeat(stars) + "☆".repeat(5 - stars),
    };
  }

  // ▼ 時刻を10分単位で切り捨て
  function floorTo10Minutes(date) {
    const rounded = new Date(date);

    rounded.setMinutes(Math.floor(rounded.getMinutes() / 10) * 10, 0, 0);

    return rounded;
  }

  // ▼ おすすめ時間帯を表示用に整形
  function formatObservationWindow(window) {
    if (!window) {
      return "ありません";
    }

    const startDate = floorTo10Minutes(window.start);

    const endDate = floorTo10Minutes(window.end);

    const startHour = startDate.getHours();

    const startMinute = String(startDate.getMinutes()).padStart(2, "0");

    const endHour = endDate.getHours();

    const endMinute = String(endDate.getMinutes()).padStart(2, "0");

    const startText = `${startHour}:${startMinute}`;

    const endText = `${endHour}:${endMinute}`;

    // ▼ 終了時刻が翌日か判定
    const isNextDay =
      endDate.getFullYear() !== startDate.getFullYear() ||
      endDate.getMonth() !== startDate.getMonth() ||
      endDate.getDate() !== startDate.getDate();

    return isNextDay
      ? `${startText}～<span style="font-size:0.8em;">翌</span>${endText}`
      : `${startText}～${endText}`;
  }

  // ▼ 天文薄明時刻取得
  function getAstronomicalTwilight(date) {
    const startDate = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
      12,
      0,
      0,
      0,
    );

    const endDate = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate() + 1,
      12,
      0,
      0,
      0,
    );

    const startTime = Astronomy.MakeTime(startDate);
    const endTime = Astronomy.MakeTime(endDate);

    try {
      // 太陽が -18°まで下がる時刻
      const dusk = Astronomy.SearchAltitude(
        Astronomy.Body.Sun,
        MOON_OBSERVER,
        -1,
        startTime,
        1,
        -18,
      );

      // 太陽が -18°まで上がる時刻
      const dawn = Astronomy.SearchAltitude(
        Astronomy.Body.Sun,
        MOON_OBSERVER,
        1,
        Astronomy.MakeTime(
          new Date(
            date.getFullYear(),
            date.getMonth(),
            date.getDate() + 1,
            0,
            0,
            0,
            0,
          ),
        ),
        1,
        -18,
      );

      // 観察対象日の範囲内にある時刻だけを採用
      const duskDate =
        dusk && dusk.date >= startDate && dusk.date < endDate
          ? dusk.date
          : null;

      const dawnDate =
        dawn && dawn.date >= startDate && dawn.date < endDate
          ? dawn.date
          : null;

      // 両方の時刻が取得できない場合は極地の可能性を確認
      if (!duskDate && !dawnDate) {
        const middleDate = new Date(
          (startDate.getTime() + endDate.getTime()) / 2,
        );

        const sunAltitude = getBodyAltitude(Astronomy.Body.Sun, middleDate);

        // 一日中、太陽が -18°より下なら終日天文的な夜
        if (sunAltitude < -18) {
          return {
            dusk: startDate,
            dawn: endDate,
          };
        }

        // 一日中、天文的な夜にならない
        return {
          dusk: null,
          dawn: null,
        };
      }

      return {
        dusk: duskDate,
        dawn: dawnDate,
      };
    } catch (error) {
      console.error("天文薄明時刻取得エラー:", error);
      return null;
    }
  }

  // ▼ 曜日を取得
  function getWeekdayText(date) {
    const weekdays = ["日", "月", "火", "水", "木", "金", "土"];

    return weekdays[date.getDay()];
  }

  // 今夜の観察対象日を取得（午前5時までは前日扱い）
  function getObservationDate() {
    const now = new Date();

    if (now.getHours() < 5) {
      now.setDate(now.getDate() - 1);
    }

    return now;
  }

  // =================================
  // 星空ガイドの日付取得・設定（共有機能用）
  // =================================

  // 現在選択中の日付を取得
  window.getStarGuideObservationDate = function () {
    restoreSelectedDate();

    return getDateKey(selectedDate);
  };

  // 指定された日付を設定
  window.setStarGuideObservationDate = function (dateString) {
    // YYYY-MM-DD 形式を確認
    if (
      typeof dateString !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(dateString)
    ) {
      return false;
    }

    const [year, month, day] = dateString.split("-").map(Number);

    const targetDate = new Date(year, month - 1, day, 12, 0, 0, 0);

    // 実在する日付か確認
    if (
      targetDate.getFullYear() !== year ||
      targetDate.getMonth() !== month - 1 ||
      targetDate.getDate() !== day
    ) {
      return false;
    }

    // 月のデータ期間外は受け付けない
    const targetKey = getDateKey(targetDate);

    if (targetKey < MOON_DATA_START || targetKey > MOON_DATA_END) {
      return false;
    }

    selectedDate = targetDate;

    renderMoonObservation();

    return true;
  };

  // =================================
  // 星空ガイドHTML生成
  // =================================
  function buildStarGuideHtml(data) {
    const {
      today,
      age,
      phaseName,
      imagePath,
      glowBlur,
      glowOpacity,
      rating,
      observationWindowText,
      moonTimeMessage,
      sunTimeMessage,
      meteorMessage,
    } = data;

    // 雲予想ボタンの日付判定
    const observationDate = getObservationDate();

    const selectedDay = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate()
    );

    const currentDay = new Date(
      observationDate.getFullYear(),
      observationDate.getMonth(),
      observationDate.getDate()
    );

    const dayDifference = Math.round(
      (selectedDay - currentDay) / 86400000
    );

    const isToday = dayDifference === 0;

    // 今日から10日後まで予報対象
    const isFutureCloudAvailable =
      dayDifference >= 0 && dayDifference <= 10;

    // 月相SVG用の照明率
    const illumination = Math.max(
      0,
      Math.min(1, glowOpacity / 0.8)
    );

    // 月相SVGの影の位置
    const moonShadowX =
      age < SYNODIC_MONTH / 2
        ? 12 + (1 - illumination) * 10
        : 12 - (1 - illumination) * 10;

    // 月相の表示名
    const moonPhaseLabel =
      phaseName === "新月"
        ? "新　月"
        : phaseName === "満月"
          ? "満　月"
          : phaseName === "満ちていく月"
            ? "満ちる月"
            : phaseName === "欠けていく月"
              ? "欠ける月"
              : phaseName;

    // 日付表示
    const dateText =
      `${today.getFullYear()}<span class="date-unit">年</span>` +
      `${today.getMonth() + 1}<span class="date-unit">月</span>` +
      `${today.getDate()}<span class="date-unit">日</span>` +
      `<span class="date-weekday">(${["日", "月", "火", "水", "木", "金", "土"][today.getDay()]})</span>`;

    return `

<div class="star-guide-layout">

<!-- A〜D：スクロール領域と下向き矢印 -->
<div class="star-guide-scroll-wrapper">

  <div class="star-guide-scroll-area">

    <!-- ========================= -->
    <!-- A：共有・文字サイズ -->
    <!-- ========================= -->

    <div class="star-guide-group-a star-guide-share-row">

        <button
          type="button"
          id="star-guide-share-visible-button"
          class="app-share-button"
          aria-label="星空ガイドを共有"
          title="星空ガイドを共有"
        >
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <circle cx="18" cy="5" r="3" />
            <circle cx="6" cy="12" r="3" />
            <circle cx="18" cy="19" r="3" />
            <path d="M8.6 10.5 15.4 6.5" />
            <path d="M8.6 13.5 15.4 17.5" />
          </svg>
        </button>

        <button
          type="button"
          id="guide-text-size-button"
          data-text-size="medium"
          aria-label="文字サイズを変更"
          title="文字サイズを変更"
        >中</button>

      </div>

      <!-- ========================= -->
      <!-- B：星空情報 -->
      <!-- ========================= -->

      <section class="star-guide-group star-guide-group-b guide-zoom-target">

        <!-- 星空期待値 -->
        <div class="star-guide-info-card">

          <div class="star-guide-rating-title">
            星空期待値
          </div>

          <div class="star-guide-rating-value">
            ${rating.stars}
          </div>

          <div class="star-guide-rating-note">
            ※晴れていることが条件
          </div>

        </div>


        <!-- 星空おすすめ時間帯 -->
        <div class="star-guide-info-card">

          <div class="star-guide-observation-title">
            おすすめ時間帯
          </div>

          <div class="star-guide-observation-value">
            ${observationWindowText}
          </div>

        </div>



        <!-- 太陽・月の出入り -->
        <div class="star-guide-info-card star-guide-sun-moon-card">

          <div class="sun-moon-times">

            <!-- 太陽 -->
            <div class="sun-time">

              <svg
                class="sun-moon-icon"
                viewBox="0 0 48 48"
                aria-hidden="true"
              >
                <g
                  stroke="#FFD700"
                  stroke-width="2.5"
                  stroke-linecap="round"
                >
                  <path d="
                    M24 3V9
                    M24 39V45
                    M3 24H9
                    M39 24H45
                    M9.15 9.15L13.4 13.4
                    M34.6 34.6L38.85 38.85
                    M38.85 9.15L34.6 13.4
                    M13.4 34.6L9.15 38.85
                  "/>
                </g>
                <circle cx="24" cy="24" r="9" fill="#FFD700"/>
              </svg>

              <div class="sun-moon-time-text">
                ${sunTimeMessage}
              </div>

            </div>

            <!-- 月 -->
            <div class="moon-time">

              <svg
                class="sun-moon-icon"
                viewBox="0 0 48 48"
                aria-hidden="true"
              >
                <path
                  d="M33.5 5.5 A19 19 0 1 0 42.5 38 A17 17 0 0 1 33.5 5.5Z"
                  fill="#DCE5EF"
                />
              </svg>

              <div class="sun-moon-time-text">
                ${moonTimeMessage}
              </div>

            </div>

          </div>

        </div>


      </section>


      <!-- ========================= -->
      <!-- C：雲情報 -->
      <!-- ========================= -->

      <section class="star-guide-group star-guide-group-c guide-zoom-target">

        <button
          type="button"
          id="star-guide-cloud-recent-button"
          class="star-guide-action-button"
          ${isToday ? "" : "disabled"}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="
              M5.2 19
              C2.9 19 1.5 17.3 1.5 15.2
              C1.5 13.1 3.1 11.5 5.2 11.3
              C5.4 7.8 8.1 5.2 11.5 5.2
              C14.1 5.2 16.3 6.8 17.2 9.2
              C20.2 9 22.5 11.2 22.5 14.1
              C22.5 16.8 20.5 19 17.8 19
              Z
            "/>
          </svg>
          状況：直近の雲
        </button>


        <button
          type="button"
          id="star-guide-cloud-future-button"
          class="star-guide-action-button"
          ${isFutureCloudAvailable ? "" : "disabled"}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="
              M5.2 19
              C2.9 19 1.5 17.3 1.5 15.2
              C1.5 13.1 3.1 11.5 5.2 11.3
              C5.4 7.8 8.1 5.2 11.5 5.2
              C14.1 5.2 16.3 6.8 17.2 9.2
              C20.2 9 22.5 11.2 22.5 14.1
              C22.5 16.8 20.5 19 17.8 19
              Z
            "/>
          </svg>
          予想：今後の雲
        </button>

      </section>


      <!-- ========================= -->
      <!-- D：流星群情報 -->
      <!-- ========================= -->

      ${meteorMessage
        ? `
          <section class="star-guide-group star-guide-group-d guide-zoom-target">

            <div
              id="meteorMessagePanel"
              class="star-guide-meteor-card"
            >
              ${meteorMessage}
            </div>

          </section>
        `
        : ""
      }

  </div><!-- star-guide-scroll-area -->

  <!-- 下に続きがあることを示す矢印 -->
  <div class="star-guide-scroll-arrow" aria-hidden="true">▼</div>

</div><!-- star-guide-scroll-wrapper -->


      <!-- ========================= -->
      <!-- E：月・日付・観測地点 -->
      <!-- ========================= -->

      <section class="star-guide-group star-guide-group-e">


                <!-- 月相・月齢・月の名称 -->
        <button
          type="button"
          id="star-guide-moon-button"
          class="star-guide-moon-button"
          aria-label="月相の詳細を見る"
          title="月相の詳細を見る"
        >

          <div class="star-guide-moon-content">

            <div class="star-guide-moon-image-area">

              <img
                id="starGuideMoonImage"
                src="${imagePath}"
                alt="${moonPhaseLabel}"
                width="42"
                height="42"
                aria-hidden="true"
                style="
                  filter: drop-shadow(
                    0 0 ${glowBlur}px
                    rgba(255,255,240,${glowOpacity})
                  );
                "
              >

            </div>

            <div class="star-guide-moon-text-area">

            <span class="star-guide-moon-age guide-zoom-target">
              月齢 ${age.toFixed(1)}
            </span>

            <span class="star-guide-moon-phase guide-zoom-target">
              ${moonPhaseLabel}
            </span>

            </div>

          </div>

        </button>


        <!-- 日付変更 -->
        <div class="star-guide-date-control">

          <button
            type="button"
            id="moon-date-back"
            class="star-guide-date-arrow"
            data-direction="-1"
            aria-label="前の日"
            title="前の日"
          >
            <svg
              viewBox="0 0 24 24"
              width="24"
              height="24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M15 18 9 12l6-6"/>
            </svg>
          </button>


          <div
  id="star-guide-selected-date"
  class="star-guide-selected-date guide-zoom-target"
>
            ${dateText}
          </div>


          <button
            type="button"
            id="moon-date-next"
            class="star-guide-date-arrow"
            data-direction="1"
            aria-label="次の日"
            title="次の日"
          >
            <svg
              viewBox="0 0 24 24"
              width="24"
              height="24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="m9 18 6-6-6-6"/>
            </svg>
          </button>

        </div>


<!-- 観測地点・今日に設定 -->
<div class="star-guide-location-control">

  <button
    type="button"
    id="star-guide-location-button"
    class="star-guide-action-button"
  >
    <span class="guide-zoom-target">観測地選択</span>
  </button>

  <button
    type="button"
    id="moon-date-today"
    class="star-guide-action-button"
  >
    <span class="guide-zoom-target">今日に設定</span>
  </button>

</div><!-- star-guide-layout -->

    `;
  }

  // =================================
  // 星空ガイド：選択日付の文字幅自動調整
  // =================================

  function adjustSelectedDateFontSize() {
    const dateElement = document.getElementById(
      "star-guide-selected-date"
    );

    const dateControl = document.querySelector(
      "#star-guide-content .star-guide-date-control"
    );

    const backButton = document.getElementById("moon-date-back");
    const nextButton = document.getElementById("moon-date-next");

    if (!dateElement || !dateControl || !backButton || !nextButton) {
      return;
    }

    // 表示されていない場合は計測しない
    if (dateControl.clientWidth <= 0) {
      return;
    }

    // ボタンと日付の間に確保する余白
    const margin = 8;

    // 左右のボタンを除いた日付の表示可能幅
    const availableWidth =
      dateControl.clientWidth -
      backButton.getBoundingClientRect().width -
      nextButton.getBoundingClientRect().width -
      margin * 2;

    if (availableWidth <= 0) {
      return;
    }

    // 文字サイズを元に戻してから実際の幅を測定
    dateElement.style.fontSize = "";

    const actualWidth = dateElement.scrollWidth;

    // 表示可能幅を超えた場合だけ縮小
    if (actualWidth > availableWidth) {
      const scale = availableWidth / actualWidth;

      const baseFontSize = parseFloat(
        getComputedStyle(dateElement).fontSize
      );

      dateElement.style.fontSize =
        `${baseFontSize * scale}px`;
    }
  }

  // =================================
  // 星空ガイド：選択日付の文字幅自動調整
  // =================================

  function adjustSelectedDateFontSize() {
    const dateElement = document.getElementById(
      "star-guide-selected-date"
    );

    const dateControl = document.querySelector(
      "#star-guide-content .star-guide-date-control"
    );

    const backButton = document.getElementById("moon-date-back");
    const nextButton = document.getElementById("moon-date-next");

    if (!dateElement || !dateControl || !backButton || !nextButton) {
      return;
    }

    const controlRect = dateControl.getBoundingClientRect();

    if (controlRect.width <= 0) {
      return;
    }

    // 左右のボタンとの間に確保する余白
    const margin = 8;

    // 日付文字に使用できる幅
    const availableWidth =
      controlRect.width -
      backButton.getBoundingClientRect().width -
      nextButton.getBoundingClientRect().width -
      margin * 2;

    if (availableWidth <= 0) {
      return;
    }

    // 基本の文字サイズに戻す
    dateElement.style.fontSize = "";

    // 一時的に日付文字本来の幅にして測定
    const originalWidth = dateElement.style.width;
    const originalMaxWidth = dateElement.style.maxWidth;

    dateElement.style.width = "max-content";
    dateElement.style.maxWidth = "none";

    // zoom適用後の実際の表示幅を取得
    const actualWidth =
      dateElement.getBoundingClientRect().width;

    // 元の幅設定に戻す
    dateElement.style.width = originalWidth;
    dateElement.style.maxWidth = originalMaxWidth;

    // 表示可能幅を超えた場合だけ文字を縮小
    if (actualWidth > availableWidth) {
      const baseFontSize = parseFloat(
        getComputedStyle(dateElement).fontSize
      );

      const scale = availableWidth / actualWidth;

      dateElement.style.fontSize =
        `${baseFontSize * scale}px`;
    }
  }

  // =================================
  // 日付ボタンの文字幅自動調整
  // =================================

  function adjustDateButtonFontSize() {

    const button = document.getElementById("showSelectedDateBtn");
    if (!button) return;

    const label = button.querySelector(".guide-button-label");
    if (!label) return;

    // ボタンが非表示の場合は計測しない
    if (button.clientWidth <= 0) return;

    // 文字サイズを初期状態に戻す
    label.style.fontSize = "";

    // ボタン幅の95%を上限にする
    const availableWidth = button.clientWidth * 0.95;

    // 文字の実際の横幅を取得
    const actualWidth = label.scrollWidth;

    // 95%を超える場合だけ文字サイズを縮小
    if (actualWidth > availableWidth) {

      const scale = availableWidth / actualWidth;

      label.style.fontSize = `${scale * 100}%`;
    }
  }

  // 画面幅変更時にも文字サイズを再調整
  window.addEventListener("resize", function () {
    requestAnimationFrame(adjustDateButtonFontSize);
  });

  // ▼ 上部の日付ボタンをフラッシュ

  function flashSelectedDateButton() {
    const button = document.querySelector("#showSelectedDateBtn");

    if (!button) return;

    button.classList.remove("is-date-flash");

    // 連続操作でもアニメーションを最初から再生
    void button.offsetWidth;

    button.classList.add("is-date-flash");
  }

  // =================================
  // 月相の日付ボタン・長押し連続変更
  // =================================

  let moonDateRepeatTimer = null;
  let moonDateRepeatInterval = null;

  // 連続変更を停止
  function stopMoonDateRepeat() {
    if (moonDateRepeatTimer !== null) {
      clearTimeout(moonDateRepeatTimer);
      moonDateRepeatTimer = null;
    }

    if (moonDateRepeatInterval !== null) {
      clearInterval(moonDateRepeatInterval);
      moonDateRepeatInterval = null;
    }
  }

  // 日付を変更
  function changeMoonDate(days) {
    const targetDate = new Date(selectedDate);

    targetDate.setDate(targetDate.getDate() + days);

    const targetKey = getDateKey(targetDate);

    // データ期間外なら変更しない
    if (targetKey < MOON_DATA_START || targetKey > MOON_DATA_END) {
      return false;
    }

    selectedDate.setDate(selectedDate.getDate() + days);

    renderMoonObservation();

    flashSelectedDateButton();

    return true;
  }

  // 月・年単位で日付を変更
  function changeMoonDateByUnit(direction, unit) {
    const targetDate = new Date(selectedDate);
    const originalDay = targetDate.getDate();

    if (unit === "month") {
      // 月末への移動に対応
      targetDate.setDate(1);
      targetDate.setMonth(targetDate.getMonth() + direction);

      const lastDay = new Date(
        targetDate.getFullYear(),
        targetDate.getMonth() + 1,
        0
      ).getDate();

      targetDate.setDate(Math.min(originalDay, lastDay));

    } else if (unit === "year") {
      // 閏年への移動に対応
      targetDate.setDate(1);
      targetDate.setFullYear(
        targetDate.getFullYear() + direction
      );

      const lastDay = new Date(
        targetDate.getFullYear(),
        targetDate.getMonth() + 1,
        0
      ).getDate();

      targetDate.setDate(Math.min(originalDay, lastDay));
    }

    const targetKey = getDateKey(targetDate);

    // データ期間外なら変更しない
    if (
      targetKey < MOON_DATA_START ||
      targetKey > MOON_DATA_END
    ) {
      return false;
    }

    selectedDate = targetDate;

    renderMoonObservation();

    flashSelectedDateButton();

    return true;
  }

  // 長押し開始
  function startMoonDateRepeat(direction) {
    if (
      moonDateRepeatTimer !== null ||
      moonDateRepeatInterval !== null
    ) {
      return;
    }

    const startTime = Date.now();
    let lastRepeatTime = startTime;

    // 最初の1回はすぐに1日変更
    if (!changeMoonDate(direction)) {
      return;
    }

    // 300ミリ秒後から連続変更
    moonDateRepeatTimer = setTimeout(() => {
      moonDateRepeatTimer = null;

      moonDateRepeatInterval = setInterval(() => {
        const elapsed = Date.now() - startTime;

        // 長押し時間によって移動単位を切り替える
        let unit;
        let repeatInterval;

        if (elapsed >= 10000) {
          unit = "year";
          repeatInterval = 1000;
        } else if (elapsed >= 5000) {
          unit = "month";
          repeatInterval = 500;
        } else {
          unit = "day";
          repeatInterval = 150;
        }

        const now = Date.now();

        if (now - lastRepeatTime < repeatInterval) {
          return;
        }

        let changed;

        if (unit === "day") {
          changed = changeMoonDate(direction);
        } else {
          changed = changeMoonDateByUnit(direction, unit);
        }

        if (!changed) {
          stopMoonDateRepeat();
          return;
        }

        lastRepeatTime = now;

      }, 150);

    }, 300);
  }

  // 指やマウスを離したら停止
  window.addEventListener("pointerup", stopMoonDateRepeat);

  // 操作キャンセル時も停止
  window.addEventListener("pointercancel", stopMoonDateRepeat);

  // ウィンドウからフォーカスが外れたら停止
  window.addEventListener("blur", stopMoonDateRepeat);

  // =================================
  // 星空ガイド：共有URLコピー完了通知
  // =================================

  let starGuideCopyNoticeTimer = null;

  // 通知を閉じる
  function hideStarGuideCopyNotice() {
    const notice = document.getElementById("star-guide-copy-notice");

    if (notice) {
      notice.hidden = true;
    }

    if (starGuideCopyNoticeTimer !== null) {
      clearTimeout(starGuideCopyNoticeTimer);
      starGuideCopyNoticeTimer = null;
    }
  }

  // 通知を表示する
  function showStarGuideCopyNotice() {
    const notice = document.getElementById("star-guide-copy-notice");

    if (!notice) return;

    if (starGuideCopyNoticeTimer !== null) {
      clearTimeout(starGuideCopyNoticeTimer);
    }

    notice.hidden = false;

    starGuideCopyNoticeTimer = setTimeout(() => {
      hideStarGuideCopyNotice();
    }, 6000);
  }

  // ▼ 星空ガイドイベント初期化
  function initializeStarGuideEvents(content, today) {

        // ▼ スクロール可能領域の下向き矢印
    const scrollArea = content.querySelector(
      ".star-guide-scroll-area"
    );

    const scrollWrapper = content.querySelector(
      ".star-guide-scroll-wrapper"
    );

    const scrollArrow = content.querySelector(
      ".star-guide-scroll-arrow"
    );

    function updateStarGuideScrollArrow() {
      if (!scrollArea || !scrollWrapper || !scrollArrow) {
        return;
      }

      // 下にスクロールできるか判定
      const hasMoreContent =
        scrollArea.scrollHeight > scrollArea.clientHeight + 1 &&
        scrollArea.scrollTop + scrollArea.clientHeight <
          scrollArea.scrollHeight - 2;

      scrollWrapper.classList.toggle(
        "has-more-content",
        hasMoreContent
      );
    }

    if (scrollArea && scrollWrapper && scrollArrow) {
      // スクロール時に表示状態を更新
      scrollArea.addEventListener(
        "scroll",
        updateStarGuideScrollArrow,
        { passive: true }
      );

      // 初期表示時に判定
      requestAnimationFrame(updateStarGuideScrollArrow);
    }

    // ▼ 星空ガイド文字サイズ切り替え
    const GUIDE_TEXT_SIZE_KEY = "guideTextSize";

    const GUIDE_TEXT_SIZES = {
      small: 0.9,
      medium: 1.0,
      large: 1.2,
    };

    const guideTextSizeOrder = ["medium", "large", "small"];

    const guideTextSizeLabels = {
      small: "小",
      medium: "中",
      large: "大",
    };

    const guideTextSizeButton = content.querySelector(
      "#guide-text-size-button",
    );

    if (guideTextSizeButton) {
      // 前回の設定を復元（未設定・不正値なら中）
      let guideTextSize =
        localStorage.getItem(GUIDE_TEXT_SIZE_KEY) || "medium";

      if (!GUIDE_TEXT_SIZES.hasOwnProperty(guideTextSize)) {
        guideTextSize = "medium";
      }

      // 文字サイズを反映
      function applyGuideTextSize() {
        const zoom = GUIDE_TEXT_SIZES[guideTextSize];

        content.style.setProperty("--guide-zoom", zoom);

        // Fグループの文字サイズも変更
        const planetariumLabel = document.querySelector(
          "#showPlanetariumFromGuideBtn .guide-button-label"
        );

        if (planetariumLabel) {
          planetariumLabel.style.zoom = zoom;
        }

        guideTextSizeButton.dataset.textSize = guideTextSize;
        guideTextSizeButton.textContent =
          guideTextSizeLabels[guideTextSize];
        requestAnimationFrame(() => {
  adjustSelectedDateFontSize();
  updateStarGuideScrollArrow();
});
      }

      applyGuideTextSize();

      // 押すたびに 中 → 大 → 小 → 中
      guideTextSizeButton.addEventListener("click", function () {
        const currentIndex = guideTextSizeOrder.indexOf(guideTextSize);

        guideTextSize =
          guideTextSizeOrder[
          (currentIndex + 1) % guideTextSizeOrder.length
          ];

        localStorage.setItem(GUIDE_TEXT_SIZE_KEY, guideTextSize);

        applyGuideTextSize();
      });
    }

    // ▼ 観測地点設定ボタン
    const locationButton = content.querySelector(
      "#star-guide-location-button",
    );

    if (locationButton) {
      locationButton.addEventListener("click", function () {
        window.openSettingPanel();
      });
    }



    // ▼ 直近の雲予想ボタン
    const recentCloudButton = content.querySelector(
      "#star-guide-cloud-recent-button",
    );

    if (recentCloudButton) {
      recentCloudButton.addEventListener("click", function () {
        const location = window.getEffectiveObservationLocation();

        if (
          !location ||
          !Number.isFinite(location.latitude) ||
          !Number.isFinite(location.longitude)
        ) {
          return;
        }

        // SCWのURLを生成（時刻指定なし）
        const url = new URL("https://supercweather.com/");

        url.searchParams.set("lat", location.latitude);
        url.searchParams.set("lng", location.longitude);
        url.searchParams.set("model", "lfm");
        url.searchParams.set("element", "cp");
        url.searchParams.set("zl", "9");

        window.location.href = url.toString();
      });
    }

    // ▼ 今後の雲の予想ボタン
    const futureCloudButton = content.querySelector(
      "#star-guide-cloud-future-button",
    );

    if (futureCloudButton) {
      futureCloudButton.addEventListener("click", function () {
        if (futureCloudButton.disabled) {
          return;
        }

        const location = window.getEffectiveObservationLocation();

        if (
          !location ||
          !Number.isFinite(location.latitude) ||
          !Number.isFinite(location.longitude)
        ) {
          return;
        }

        // 選択日と今夜の観測対象日の差を計算
        const observationDate = getObservationDate();

        const selectedDay = new Date(
          today.getFullYear(),
          today.getMonth(),
          today.getDate(),
        );

        const currentDay = new Date(
          observationDate.getFullYear(),
          observationDate.getMonth(),
          observationDate.getDate(),
        );

        const dayDifference = Math.round(
          (selectedDay - currentDay) / 86400000,
        );

        // 日付に応じて予報モデルを切り替える
        let model;
        let zoom;

        if (dayDifference <= 0) {
          // 今日：詳細
          model = "msm";
          zoom = "8";
        } else if (dayDifference === 1) {
          // 翌日：詳細78（20:00の予報を表示するため）
          model = "msm78";
          zoom = "8";
        } else if (dayDifference === 2) {
          // 2日後：詳細78
          model = "msm78";
          zoom = "8";
        } else if (dayDifference <= 4) {
          // 3～4日後：広域予報
          model = "gsm";
          zoom = "7";
        } else {
          // 5日後以降：広域264
          model = "gsm2";
          zoom = "7";
        }

        // SCWのURLを生成
        let url =
          `https://supercweather.com/` +
          `?lat=${location.latitude}` +
          `&lng=${location.longitude}` +
          `&model=${model}` +
          `&element=cp` +
          `&zl=${zoom}`;

        // 当日以外は選択日の20:00を指定
        if (dayDifference !== 0) {
          const dateKey = getDateKey(today);
          url += `&abstimejst=${dateKey}T20:00`;
        }

        window.location.href = url;
      });
    }

    // ▼ 星空ガイド共有ボタン
    const guideShareButton = content.querySelector(
      "#star-guide-share-visible-button",
    );

    if (guideShareButton) {
      // コピー完了通知の×ボタン
      const copyNoticeClose = document.getElementById(
        "star-guide-copy-notice-close",
      );

      if (copyNoticeClose && !copyNoticeClose.dataset.initialized) {
        copyNoticeClose.addEventListener("click", hideStarGuideCopyNotice);
        copyNoticeClose.dataset.initialized = "true";
      }

      guideShareButton.addEventListener("click", async function () {
        // 現在有効な観測地点IDと選択日を取得
        const locationId = window.getEffectiveObservationLocationId();

        const observationDate = window.getStarGuideObservationDate();

        if (!locationId || !observationDate) {
          console.error("共有情報を取得できませんでした。");
          return;
        }

        // 星空ガイド専用の共有URLを作成
        const shareURL = new URL(window.location.origin + window.location.pathname);

        shareURL.searchParams.set("guideLocation", locationId);
        shareURL.searchParams.set("guideDate", observationDate);

        // クリップボードにコピー
        try {
          await navigator.clipboard.writeText(shareURL.toString());

          console.log("星空ガイド共有URL:", shareURL.toString());

          // コピー完了通知を表示
          showStarGuideCopyNotice();
        } catch (error) {
          console.error("星空ガイド共有URLのコピーに失敗しました:", error);
        }
      });
    }

    // ▼ 今日に戻るボタン
    const todayButton = content.querySelector("#moon-date-today");

    if (todayButton) {
      todayButton.addEventListener("click", function () {
        selectedDate = getObservationDate();

        renderMoonObservation();

        flashSelectedDateButton();
      });
    }

    // ▼ 新しい日付移動ボタン
    [
      ["#moon-date-back", -1],
      ["#moon-date-next", 1],
    ].forEach(function ([selector, direction]) {
      const button = content.querySelector(selector);

      if (!button) {
        return;
      }

      // 画像の長押しメニューを抑止
      button.addEventListener("contextmenu", function (event) {
        event.preventDefault();
      });

      // 長押し・連続変更
      button.addEventListener("pointerdown", function (event) {
        if (event.button !== 0 || button.disabled) {
          return;
        }

        event.preventDefault();

        startMoonDateRepeat(direction);
      });
    });

    const showSelectedDateBtn = content.querySelector("#showSelectedDateBtn");

    if (showSelectedDateBtn) {
      showSelectedDateBtn.addEventListener("click", function () {
        // 選択中の日付を複製
        const observationDate = new Date(selectedDate);

        // 観測時刻を20:00に設定
        observationDate.setHours(20, 0, 0, 0);

        // 指定日時でプラネタリウムを開く
        if (typeof window.openPlanetariumAtDate === "function") {
          window.openPlanetariumAtDate(observationDate.getTime());
        }
      });
    }

    const meteorPeakCard = content.querySelector(".meteor-peak-card");

    if (meteorPeakCard) {
      meteorPeakCard.style.cursor = "pointer";

      meteorPeakCard.addEventListener("click", function (event) {
        // 流星群名のリンクを押した場合は既存の処理に任せる
        if (event.target.closest(".meteor-shower-link")) {
          return;
        }

        const meteorLink = meteorPeakCard.querySelector(".meteor-shower-link");

        if (!meteorLink) {
          return;
        }

        const meteorName = meteorLink.dataset.meteorName;

        if (
          meteorName &&
          typeof window.openIndependentChartForMeteorName === "function"
        ) {
          window.openIndependentChartForMeteorName(meteorName);
        }
      });
    }

    // ▼ 月相画像の長押しで月相・日付操作ブロックを移動
    const moonImage = content.querySelector("#starGuideMoonImage");
    const moonControlGroup = content.querySelector(".moon-control-group");
    const guidePanel = document.getElementById("star-guide-panel");

    if (moonImage && moonControlGroup && guidePanel) {
      const dragPositionKey = "starGuideMoonControlDragPosition";

      let holdTimer = null;
      let isDragging = false;
      let suppressMoonClick = false;

      let startPointerX = 0;
      let startGroupLeft = 0;

      // パネル内で移動できる最大の横幅
      function getMaxMoonControlLeft() {
        return Math.max(
          0,
          guidePanel.clientWidth - moonControlGroup.offsetWidth
        );
      }

      // パネル左端からの位置を指定して反映
      function applyMoonControlLeft(left) {
        const panelRect = guidePanel.getBoundingClientRect();

        const offsetParent =
          moonControlGroup.offsetParent || guidePanel;

        const parentRect = offsetParent.getBoundingClientRect();

        const desiredViewportLeft =
          panelRect.left + guidePanel.clientLeft + left;

        const parentOrigin =
          parentRect.left + offsetParent.clientLeft;

        const cssLeft =
          desiredViewportLeft -
          parentOrigin +
          offsetParent.scrollLeft;

        moonControlGroup.style.left = `${cssLeft}px`;
        moonControlGroup.style.right = "auto";
      }

      // 保存位置を復元
      const savedDragPosition = localStorage.getItem(dragPositionKey);

      if (savedDragPosition !== null) {
        const savedRatio = Number(savedDragPosition);

        if (Number.isFinite(savedRatio)) {
          const ratio = Math.max(0, Math.min(1, savedRatio));

          applyMoonControlLeft(
            getMaxMoonControlLeft() * ratio
          );
        }
      }

      // ドラッグ終了時の位置を保存
      function saveMoonControlLeft() {
        const panelRect = guidePanel.getBoundingClientRect();
        const groupRect = moonControlGroup.getBoundingClientRect();

        const currentLeft =
          groupRect.left -
          panelRect.left -
          guidePanel.clientLeft;

        const maxLeft = getMaxMoonControlLeft();

        const ratio =
          maxLeft > 0
            ? Math.max(0, Math.min(1, currentLeft / maxLeft))
            : 0;

        localStorage.setItem(dragPositionKey, String(ratio));
      }

      // ドラッグ開始
      function startMoonControlDrag() {
        isDragging = true;
        suppressMoonClick = true;

        moonImage.style.cursor = "grabbing";
      }

      // ドラッグ中の移動
      moonImage.addEventListener("pointermove", function (event) {
        // 長押し判定前に大きく動いた場合はドラッグしない
        if (!isDragging) {
          if (
            Math.abs(event.clientX - startPointerX) > 8 &&
            holdTimer !== null
          ) {
            clearTimeout(holdTimer);
            holdTimer = null;
          }

          return;
        }

        event.preventDefault();

        const deltaX = event.clientX - startPointerX;

        const newLeft = Math.max(
          0,
          Math.min(
            getMaxMoonControlLeft(),
            startGroupLeft + deltaX
          )
        );

        applyMoonControlLeft(newLeft);
      });

      // 押し始め
      moonImage.addEventListener("pointerdown", function (event) {
        if (!event.isPrimary || event.button !== 0) {
          return;
        }

        startPointerX = event.clientX;

        const panelRect = guidePanel.getBoundingClientRect();
        const groupRect = moonControlGroup.getBoundingClientRect();

        startGroupLeft =
          groupRect.left -
          panelRect.left -
          guidePanel.clientLeft;

        // ポインターを画像上に保持
        try {
          moonImage.setPointerCapture(event.pointerId);
        } catch (error) { }

        // 約200msの長押しでドラッグ開始
        holdTimer = setTimeout(function () {
          holdTimer = null;
          startMoonControlDrag();
        }, 200);
      });

      // 指・マウスを離したとき
      function finishMoonControlDrag() {
        if (holdTimer !== null) {
          clearTimeout(holdTimer);
          holdTimer = null;
        }

        if (isDragging) {
          // 自由配置として保存
          saveMoonControlLeft();

          localStorage.setItem(
            "starGuideMoonControlPosition",
            "free"
          );

          // 左右の配置クラスを解除
          guidePanel.classList.remove(
            "moon-controls-left",
            "moon-controls-right"
          );

          // 設定パネルの左右選択を両方OFF
          document.querySelectorAll(
            'input[name="moon-control-position"]'
          ).forEach(function (radio) {
            radio.checked = false;
          });
        }

        isDragging = false;
        moonImage.style.cursor = "grab";

        // ドラッグ後のクリックを抑止
        if (suppressMoonClick) {
          setTimeout(function () {
            suppressMoonClick = false;
          }, 0);
        }
      }

      moonImage.addEventListener("pointerup", finishMoonControlDrag);

      moonImage.addEventListener("pointercancel", finishMoonControlDrag);

      // ドラッグ後に月Special Viewerが開くのを防ぐ
      moonImage.addEventListener(
        "click",
        function (event) {
          if (suppressMoonClick) {
            event.preventDefault();
            event.stopImmediatePropagation();
            suppressMoonClick = false;
          }
        },
        true
      );

      // 画像の長押しメニューを抑止
      moonImage.addEventListener("contextmenu", function (event) {
        event.preventDefault();
      });
    }

    // ▼ 月相ボタンで月Special Viewer起動
    const moonButton = content.querySelector(
      "#star-guide-moon-button"
    );

    if (moonButton && typeof openMoonSpecialViewer === "function") {
      moonButton.addEventListener(
        "click",
        openMoonSpecialViewer
      );
    }
    // ▼ 選択した日付の今の空を見るボタン
    const showPlanetariumBtn = document.getElementById(
      "showPlanetariumFromGuideBtn",
    );

    if (showPlanetariumBtn && !showPlanetariumBtn.dataset.initialized) {
      showPlanetariumBtn.addEventListener("click", function () {
        if (typeof window.openPlanetariumAtDate !== "function") {
          return;
        }

        // Eで選択されている年月日を取得
        restoreSelectedDate();

        // 現実の現在時刻を取得
        const now = new Date();

        // 選択日と現在時刻を合成
        const observationDate = new Date(selectedDate);

        observationDate.setHours(
          now.getHours(),
          now.getMinutes(),
          now.getSeconds(),
          now.getMilliseconds(),
        );

        // 指定日時のプラネタリウムを開く
        window.openPlanetariumAtDate(observationDate.getTime());
      });

      showPlanetariumBtn.dataset.initialized = "true";
    }
  }

  function renderMoonObservation() {
    const content = document.getElementById("star-guide-content");

    if (!content) {
      return;
    }

    if (typeof Astronomy === "undefined") {
      content.textContent = "月の情報を読み込めませんでした。";
      return;
    }

    try {
      // 選択日を復元（初回は今夜の日付）
      restoreSelectedDate();

      // 選択日を保存
      saveSelectedDate();

      // 選択中の日付を使用
      const today = new Date(selectedDate);

      console.log("星空ガイドの選択日時:", today.toString());

      // テストする場合は上の行をコメントアウトし、次の行を有効にする
      // 例）2026年10月11日 → 2026,9,11 ※月は-1とする
      // const today = new Date(2027, 7, 22);

      const age = getMoonAge(today);
      const phaseIndex = getMoonPhaseIndex(today);
      const phaseName = getPhaseName(today);

      // 月の照明率（0～100%）
      const phaseAngle = Astronomy.MoonPhase(
        Astronomy.MakeTime(getReferenceDate(today)),
      );

      const illumination = (1 - Math.cos((phaseAngle * Math.PI) / 180)) / 2;

      // 照明率に応じたグローの強さ
      const glowOpacity = illumination * 0.8;
      const glowBlur = illumination * 8;

      const observationWindow = getObservationWindow(today);

      const rating = getSkyExpectation(observationWindow);

      const observationWindowText = formatObservationWindow(observationWindow);

      // 月の出・月の入りの時刻表示（Astronomy Engineで直接計算）
      const moonTimeMessage = buildMoonTimeMessage(today);

      const sunTimeMessage = buildSunTimeMessage(today);

      // ▼ 流星群メッセージ取得
      const meteorMessage = getMeteorMessage(today);

      const imagePath = "image/common/" + MOON_IMAGES[phaseIndex];

      content.innerHTML = buildStarGuideHtml({
        today,
        age,
        phaseName,
        imagePath,
        glowBlur,
        glowOpacity,
        rating,
        observationWindowText,
        moonTimeMessage,
        sunTimeMessage,
        meteorMessage,
      });

      // 日付文字の幅を自動調整
      requestAnimationFrame(adjustSelectedDateFontSize);

      // 既存の日付ボタンの文字幅調整
      adjustDateButtonFontSize();

      initializeStarGuideEvents(content, today);
    } catch (error) {
      console.error("月の情報の取得に失敗しました:", error);
      content.textContent = "月の情報を取得できませんでした。";
    }
  }

  function initMoonObservationPanel() {
    const panel = document.getElementById("star-guide-panel");
    const closeButton = document.getElementById("starGuideCloseBtn");
    const showButton = document.getElementById("showStarGuideBtn");

    // 再表示ボタンの状態を更新
    function updateShowButtonState() {
      if (!panel || !showButton) {
        return;
      }

      const isVisible = getComputedStyle(panel).display !== "none";

      showButton.style.opacity = isVisible ? 0.4 : 1;
      showButton.style.pointerEvents = isVisible ? "none" : "auto";
      showButton.setAttribute("aria-disabled", String(isVisible));
    }

    // 初回表示時に共通アニメーション
    if (panel) {
      panel.classList.add("panel-fade-in");
    }

    // 閉じるボタンの初期化
    if (closeButton && panel && !closeButton.dataset.initialized) {
      closeButton.addEventListener("click", function () {
        panel.style.display = "none";
        updateShowButtonState();

        // 星空ガイド共有状態の解除・復元を確認
        if (typeof window.restoreStarGuideSharedState === "function") {
          window.restoreStarGuideSharedState();
        }
      });

      closeButton.dataset.initialized = "true";
    }

    // Escapeキーでも閉じる
    if (!panel.dataset.escapeInitialized) {
      document.addEventListener("keydown", function (event) {
        if (
          event.key === "Escape" &&
          getComputedStyle(panel).display !== "none"
        ) {
          panel.style.display = "none";
          updateShowButtonState();

          if (typeof window.restoreStarGuideSharedState === "function") {
            window.restoreStarGuideSharedState();
          }
        }
      });

      panel.dataset.escapeInitialized = "true";
    }

    // 星空ガイドパネル再表示ボタンの初期化
    if (showButton && panel && !showButton.dataset.initialized) {
      showButton.addEventListener("click", function () {
        panel.style.display = "flex";
        window.bringPanelToFront(panel);
        updateShowButtonState();
      });

      showButton.dataset.initialized = "true";
    }

    // 初期状態を反映
    updateShowButtonState();

    // 外部から星空ガイドを開けるようにする
    window.openStarGuide = function () {
      if (!panel) return;

      panel.style.display = "flex";

      window.bringPanelToFront(panel);

      // 共通アニメーションを再実行

      // パネル表示後に日付ボタンの文字幅を再調整
      requestAnimationFrame(adjustDateButtonFontSize);

      panel.classList.remove("panel-fade-in");
      void panel.offsetWidth;
      panel.classList.add("panel-fade-in");

      updateShowButtonState();
    };
  }

  // 星空ガイドの月情報機能を外部から呼び出せるようにする
  window.updateMoonObservation = renderMoonObservation;
  window.initMoonObservationPanel = initMoonObservationPanel;

  document.addEventListener("DOMContentLoaded", function () {
    renderMoonObservation();
    initMoonObservationPanel();
  });
})();