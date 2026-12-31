/* ============================
   js/data-moon-special.js
   月のSpecial Viewerで使用する写真データを管理する。

   月写真の画像パスと、キャプション・撮影日・
   撮影場所・撮影者の情報を定義する。
   ============================ */

// ▼ 月写真データ（昇順管理）
// カンマ（,）忘れに注意
const moonData = [
  {
    image: "image/moon/Special/Moon-pic001.jpg",
    caption: "皆既月食と、みずがめ座81番星（6.23等星、右下の白い点）",
    date: "2025年9月8日未明",
    location: "大阪府",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic002.jpg",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic003.jpg",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic004.jpg",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic005.jpg",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic006.jpg",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic007.jpg",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic008.jpg",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic009.jpg",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic010.jpg",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic011.jpg",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic012.jpg",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic013.jpg",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic014.jpg",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic015.jpg",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic016.jpg",
    caption: "中秋の名月",
    date: "2020年10月1日",
    location: "大阪府吹田市千里ニュータウン",
    photographer: "K-A-Z",
  },
  {
    image: "image/moon/Special/Moon-pic017.jpg",
    caption:
      "大人が子どもの頭を両手で優しくなでているように見えたフラワームーン",
    date: "2025年5月13日",
    location: "大阪府吹田市千里ニュータウン",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic019.jpg",
    caption: "太陽の塔と、皆既食を終えた月",
    date: "2025年9月8日",
    location: "大阪府吹田市千里万博公園",
    photographer: "K-A-Z",
  },
  {
    image: "image/moon/Special/Moon-pic018.jpg",
    caption: "太陽の塔と皆既月食",
    date: "2025年9月8日",
    location: "大阪府吹田市千里万博公園",
    photographer: "K-A-Z",
  },
  {
    image: "image/moon/Special/Moon-pic020.jpg",
    caption: "部分月食と箕面の町",
    date: "2021年11月19日",
    location: "大阪府箕面市",
    photographer: "K-A-Z",
  },
  {
    image: "image/moon/Special/Moon-pic021.jpg",
    caption: "概ね皆既月食",
    date: "2021年11月19日",
    location: "大阪府箕面市",
    photographer: "K-A-Z",
  },
  {
    image: "image/moon/Special/Moon-pic022.jpg",
    caption: "中秋の名月",
    date: "2021年9月22日",
    location: "大阪府吹田市千里ニュータウン",
    photographer: "K-A-Z",
  },
  {
    image: "image/moon/Special/Moon-pic023.jpg",
    caption: "冷めない夜に、狂った月光",
    date: "2020年8月24日",
    location: "大阪府吹田市千里ニュータウン",
    photographer: "K-A-Z",
  },
  {
    image: "image/moon/Special/Moon-pic024.jpg",
    caption: "この形のお月さんが、アザラシにしか見えなくて。",
    date: "2024年8月17日頃",
    location: "大阪府",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic025.jpg",
    caption: "今夜、月にクマさんがいました。",
    date: "2025年6月6日",
    location: "大阪府",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic026.jpg",
    caption: "中秋の名月",
    date: "2025年10月6日",
    location: "大阪府摂津市",
    photographer: "K-A-Z",
  },
  {
    image: "image/moon/Special/Moon-pic027.jpg",
    caption: "中秋の名月（上）と翌日の姿",
    date: "2020年10月2日、3日",
    location: "大阪府吹田市千里ニュータウン",
    photographer: "K-A-Z",
  },
  {
    image: "image/moon/Special/Moon-pic028.jpg",
    caption:
      "撮影翌年に解体が始まった旧公団UR千里津雲台団地の電灯と、沈みゆく月（月齢15.2）",
    date: "2024年2月25日深夜",
    location: "大阪府吹田市津雲台2丁目",
    photographer: "K-A-Z",
  },
  {
    image: "image/moon/Special/Moon-pic029.jpg",
    caption:
      "翌年には解体が始まるという旧公団UR千里津雲台団地の電灯と、沈みゆく月（月齢15.2）",
    date: "2024年2月25日深夜",
    location: "大阪府吹田市津雲台2丁目",
    photographer: "K-A-Z",
  },
  {
    image: "image/moon/Special/Moon-pic030.jpg",
    caption:
      "翌年には解体が始まるという旧公団UR千里津雲台団地の電灯と、沈みゆく月（月齢15.2）",
    date: "2024年2月25日深夜",
    location: "大阪府吹田市津雲台2丁目",
    photographer: "K-A-Z",
  },

  {
    image: "image/moon/Special/Moon-pic031.jpg",
    caption: "‘ゴースト’も月のうち",
    date: "2025年3月23日",
    location: "紀伊半島南部",
    photographer: "K-A-Z",
  },
  {
    image: "image/moon/Special/Moon-pic032.jpg",
    caption: "月齢3.8",
    date: "2026年11月13日",
    location: "大阪府",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic033.jpg",
    caption: "月齢3.8",
    date: "2026年11月13日",
    location: "大阪府",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic034.jpg",
    caption: "月齢3.8",
    date: "2026年11月13日",
    location: "大阪府",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic035.jpg",
    caption: "月齢3.8",
    date: "2026年11月13日",
    location: "大阪府",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic036.jpg",
    caption: "月齢3.8",
    date: "2026年11月13日",
    location: "大阪府",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic037.jpg",
    caption: "月齢8.8",
    date: "2026年11月18日",
    location: "大阪府",
    photographer: "塚本たかしさん",
  },
  {
    image: "image/moon/Special/Moon-pic038.jpg",
    caption: "月齢9.8（半月の翌々日）",
    date: "2026年11月19日",
    location: "大阪府",
    photographer: "塚本たかしさん",
  },
  {
    image: "image/moon/Special/Moon-pic039.jpg",
    caption: "右を向いたアザラシにしか見えない",
    date: "2026年11月19日",
    location: "摂津市市場池公園じゃぶじゃぶ池",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic040.jpg",
    caption: "何に見える？",
    date: "2026年11月19日",
    location: "大阪府",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic041.jpg",
    caption: "天体観察会にて",
    date: "2026年11月19日",
    location: "摂津市市場池公園じゃぶじゃぶ池",
    photographer: "ちひろさん",
  },
  {
    image: "image/moon/Special/Moon-pic042.jpg",
    caption: "「月面ス」を探せ",
    date: "2026年11月19日",
    location: "摂津市市場池公園じゃぶじゃぶ池",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic043.jpg",
    caption: "下弦の月の、前の月",
    date: "2026年12月1日未明",
    location: "",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic044.jpg",
    caption: "下弦の月",
    date: "2026年12月2日未明",
    location: "",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic045.jpg",
    caption: "三日月",
    date: "2026年12月12日",
    location: "",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic046.jpg",
    caption: "地球照",
    date: "2026年12月12日",
    location: "",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic047.jpg",
    caption: "危難の海",
    date: "2026年12月12日",
    location: "",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic048.jpg",
    caption: "「月の涙、月の雫（しずく）」。月の下の先、クレーターの山だけが光る現象。",
    date: "2026年12月12日",
    location: "",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic049.jpg",
    caption: "「ファーストライト」。初めてのマイ望遠鏡撮影（月齢5.1）",
    date: "2026年12月14日",
    location: "摂津市",
    photographer: "ちひろさん",
  },
  {
    image: "image/moon/Special/Moon-pic050.jpg",
    caption: "月齢6.1",
    date: "2026年12月15日",
    location: "",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic051.jpg",
    caption: "ファーストライトの雪辱（月齢6.1）",
    date: "2026年12月15日",
    location: "摂津市",
    photographer: "ちひろさん",
  },
  {
    image: "image/moon/Special/Moon-pic052.jpg",
    caption: "アレキサンダーの王冠もバッチリ（月齢6.1）",
    date: "2026年12月15日",
    location: "",
    photographer: "筏 正明さん",
  },
  {
    image: "image/moon/Special/Moon-pic053.jpg",
    caption: "上弦の月（月齢8.1）",
    date: "2026年12月17日",
    location: "",
    photographer: "ちひろさん",
  },
    {
    image: "image/moon/Special/Moon-pic054.jpg",
    caption: "スマート天体望遠鏡 Seestar S30 で撮影（月齢19.1）",
    date: "2026年12月28日",
    location: "",
    photographer: "塚本たかしさん",
  },
    {
    image: "image/moon/Special/Moon-pic055.jpg",
    caption: "スーパームーンと大観覧車（月齢15.1）",
    date: "2026年12月24日",
    location: "大阪府吹田市",
    photographer: "ちひろさん",
  },
    {
    image: "image/moon/Special/Moon-pic056.jpg",
    caption: "スーパームーン（月齢15.1）",
    date: "2026年12月24日",
    location: "",
    photographer: "筏 正明さん",
  }
];
