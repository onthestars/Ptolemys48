/* ============================
   js/data-meteor.js
   流星群の基本データを管理する。

   流星群ごとの名称、活動期間、極大日、
   放射点の赤経・赤緯、関連情報へのURLを定義する。
   ============================ */

const meteorEvents = [
  {
    name: "しぶんぎ座",
    url: "https://www.nao.ac.jp/astro/basic/major-meteor-shower.html#quadrantids",
    start: "12-28",
    end: "01-12",
    peak: "01-04",
    radiantRa: 230.0,
    radiantDec: 49.0
  },

  {
    name: "こと座",
    url: "https://www.nao.ac.jp/astro/basic/major-meteor-shower.html#april-lyrids",
    start: "04-14",
    end: "04-30",
    peak: "04-22",
    radiantRa: 271.0,
    radiantDec: 34.0
  },

  {
    name: "みずがめ座η",
    url: "https://www.nao.ac.jp/astro/basic/major-meteor-shower.html#eta-aquariids",
    start: "04-19",
    end: "05-28",
    peak: "05-06",
    radiantRa: 338.0,
    radiantDec: -1.0
  },

  {
    name: "みずがめ座δ南",
    url: "https://www.nao.ac.jp/astro/basic/major-meteor-shower.html#south-delta-aquariids",
    start: "07-12",
    end: "08-23",
    peak: "07-31",
    radiantRa: 340.0,
    radiantDec: -16.0
  },

  {
    name: "ペルセウス座",
    url: "https://www.nao.ac.jp/astro/basic/major-meteor-shower.html#perseids",
    start: "07-17",
    end: "08-24",
    peak: "08-13",
    radiantRa: 48.0,
    radiantDec: 58.0
  },

  {
    name: "10月りゅう座",
    url: "https://www.nao.ac.jp/astro/basic/major-meteor-shower.html#october-draconids",
    start: "10-06",
    end: "10-10",
    peak: "10-09",
    radiantRa: 262.0,
    radiantDec: 54.0
  },

  {
    name: "オリオン座",
    start: "10-02",
    end: "11-07",
    peak: "10-21",
    radiantRa: 95.8,
    radiantDec: 16.4
  },

  {
    name: "おうし座南",
    url: "https://www.nao.ac.jp/astro/basic/major-meteor-shower.html#southern-taurids",
    start: "09-20",
    end: "11-20",
    peak: "11-05",
    radiantRa: 52.0,
    radiantDec: 13.0
  },

  {
    name: "おうし座北",
    url: "https://www.nao.ac.jp/astro/basic/major-meteor-shower.html#northern-taurids",
    start: "10-20",
    end: "12-10",
    peak: "11-12",
    radiantRa: 58.0,
    radiantDec: 22.0
  },

  {
    name: "しし座",
    url: "https://www.nao.ac.jp/astro/basic/major-meteor-shower.html#leonids",
    start: "11-06",
    end: "11-30",
    peak: "11-18",
    radiantRa: 152.0,
    radiantDec: 22.0
  },

  {
    name: "ふたご座",
    url: "https://www.nao.ac.jp/astro/basic/major-meteor-shower.html#geminids",
    start: "12-04",
    end: "12-20",
    peak: "12-14",
    radiantRa: 112.0,
    radiantDec: 33.0
  }
];