/* ============================
   js/data-star-special.js
   星座のSpecial Viewerで使用する写真データを管理する。

   星座ごとに、線なし・星座線入りの画像ファイル名と
   写真のキャプションを定義する。
   ファイル末尾で、各写真データを降順に並べ替える。
   ============================ */

const specialPhotos = {

  // ▼春の星座
  "Ursa-Minor": {
    noline: [
      "Ursa-Minor-noline-pic01.jpg",
      "Ursa-Minor-noline-pic02.jpg",
      "Ursa-Minor-Polaris-noline-pic01.jpg"
    ],
    lines: [
      "Ursa-Minor-lines-pic01.jpg",
      "Ursa-Minor-lines-pic02.jpg",
      "Ursa-Minor-Polaris-lines-pic01.jpg"
    ],
    caption: [
      "竹林に潜む、こぐま座と北極星（ポラリス）／2026年10月1日／大阪府茨木市山中",
      "竹林に潜む、こぐま座と北極星（ポラリス）／2026年10月1日／大阪府茨木市山中",
      "反射望遠鏡で観た北極星（ポラリス）／2025年12月6日／大阪府吹田市千里ニュータウン"
    ]
  },

  "Ursa-Major": {
    noline: [
      "Ursa-Major-noline-pic01.jpg"
    ],
    lines: [
      "Ursa-Major-lines-pic01.jpg"
    ],
    caption: [
      "北斗七星（おおぐま座の一部）／2026年3月21日／京都府亀岡市山中"
    ]
  },

  "Cancer": {
    noline: [
      "Cancer-noline-pic01.jpg"
    ],
    lines: [
      "Cancer-lines-pic01.jpg"
    ],
    caption: [
      "かに座（上、一部）とプレセペ星団、しし座（下、一部）。中央の、まるで信号機のように３つ並んだ星は、上から火星（赤）、木星（黄）、レグルス（青）／2026年10月22日未明／大阪府茨木市山中"
    ]
  },

  "Leo": {
    noline: [
      "Leo-noline-pic01.jpg",
      "Leo-noline-pic02.jpg"
    ],
    lines: [
      "Leo-lines-pic01.jpg",
      "Leo-lines-pic02.jpg"
    ],
    caption: [
      "大野山頂から望むしし座／2026年5月29日／兵庫県猪名川町",
      "谷を昇る、木星、しし座の１等星レグルス、火星／2026年12月5日未明／高槻市山中"
    ]
  },

  "Spring-Triangle": {
    noline: [
      "Spring-Triangle-noline-pic01.jpg"
    ],
    lines: [
      "Spring-Triangle-lines-pic01.jpg"
    ],
    caption: [
      "谷に浮かぶ春の大三角／2026年4月24日／大阪府高槻市山中"
    ]
  },

  // ▼夏の星座
  "Lyra": {
    noline: [
      "Lyra-noline-pic01.jpg",
      "Lyra-noline-pic02.jpg",
      "Lyra-noline-pic03.jpg"
    ],
    lines: [
      "Lyra-lines-pic01.jpg",
      "Lyra-lines-pic02.jpg",
      "Lyra-lines-pic03.jpg"
    ],
    caption: [
      "こと座（1等星のベガ＝織姫星）／2026年7月12日／兵庫県猪名川町山中",
      "こと座／2026年10月11日／大阪府高槻市山中",
      "こと座（1等星のベガ＝織姫星）／2026年7月12日／兵庫県猪名川町山中"

    ]
  },

  "Aquila": {
    noline: [
      "Aquila-noline-pic01.jpg"
    ],
    lines: [
      "Aquila-lines-pic01.jpg"
    ],
    caption: [
      "田を飛び立つわし座／2026年10月9日／大阪府高槻市山中"
    ]
  },

  "Cygnus": {
    noline: [
      "Cygnus-noline-pic01.jpg"
    ],
    lines: [
      "Cygnus-lines-pic01.jpg"
    ],
    caption: [
      "はくちょう座（上、一部）と、こと座／2026年10月11日／大阪府高槻市山中"
    ]
  },

  "Ophiuchus": {
    noline: [
      "Ophiuchus-noline-pic01.jpg"
    ],
    lines: [
      "Ophiuchus-lines-pic01.jpg"
    ],
    caption: [
      "へび座・へびつかい座(一部)／2025年8月22日／兵庫県旧青垣町"
    ]
  },

  "Sagittarius": {
    noline: [
      "Sagittarius-noline-pic01.jpg"
    ],
    lines: [
      "Sagittarius-lines-pic01.jpg"
    ],
    caption: [
      "夏の天の川といて座／2026年9月12日／紀伊半島中部"
    ]
  },

  "Corona-Borealis": {
    noline: [
      "Corona-Borealis-noline-pic01.jpg"
    ],
    lines: [
      "Corona-Borealis-lines-pic01.jpg"
    ],
    caption: [
      "かんむり座／2026年9月12日／紀伊半島中部"
    ]
  },

  "Summer-Triangle": {
    noline: [
      "Summer-Triangle-noline-pic01.jpg",
      "Summer-Triangle-noline-pic02.jpg",
      "Summer-Triangle-noline-pic03.jpg",
      "Summer-Triangle-noline-pic04.jpg"
    ],
    lines: [
      "Summer-Triangle-lines-pic01.jpg",
      "Summer-Triangle-lines-pic02.jpg",
      "Summer-Triangle-lines-pic03.jpg",
      "Summer-Triangle-lines-pic04.jpg"
    ],
    caption: [
      "夏の大三角とペルセウス座流星群／2026年8月13～14日／紀伊半島南部",
      "夏の大三角とペルセウス座流星群／2026年8月13～14日／紀伊半島南部",
      "夏の大三角／撮影日不明／大阪府吹田市千里ニュータウン",
      "夏の大三角／2026年10月11日／大阪府高槻市山中"
    ]
  },

  // ▼秋の星座
  "Pegasus": {
    noline: [
      "Pegasus-nolines-pic01.jpg"
    ],
    lines: [
      "Pegasus-lines-pic01.jpg"
    ],
    caption: [
      "秋の四辺形（ペガスス座の一部）／2026年9月12日／紀伊半島中部"
    ]
  },

  "Aquarius": {
    noline: [
      "Aquarius-noline-pic01.jpg",
      "Aquarius-Capricornus-Equuleus-noline-pic01.jpg"
    ],
    lines: [
      "Aquarius-lines-pic01.jpg",
      "Aquarius-Capricornus-Equuleus-lines-pic01.jpg"
    ],
    caption: [
      "伐採地の立木と、こうま座（上）、みずがめ座（中）、やぎ座（下）／2025年11月16日／紀伊半島南部",
      "伐採地の立木と、こうま座（上）、みずがめ座（中）、やぎ座（下）／2025年11月16日／紀伊半島南部"
    ]
  },

  "Pisces": {
    noline: [
      "Pisces-noline-pic01.jpg"
    ],
    lines: [
      "Pisces-lines-pic01.jpg"
    ],
    caption: [
      "2025年11月16日／紀伊半島南部／うお座（左）と秋の四辺形"
    ]
  },

  "Andromeda": {
    noline: [
      "Andromeda-noline-pic01.jpg",
      "Andromeda-noline-pic02.jpg",
      "Andromeda-noline-pic03.jpg"
    ],
    lines: [
      "Andromeda-lines-pic01.jpg",
      "Andromeda-lines-pic02.jpg",
      "Andromeda-lines-pic03.jpg"
    ],
    caption: [
      "地球から「肉眼で見える最も遠い天体」といわれるアンドロメダ銀河。なんと約250万年前の光／2025年11月16日／紀伊半島南部",
      "地球から「肉眼で見える最も遠い天体」といわれるアンドロメダ銀河。なんと約250万年前の光／2025年11月16日／紀伊半島南部",
      "アンドロメダ座（上）、アンドロメダ銀河（中）、カシオペヤ座（下）／2026年10月12日未明／大阪府高槻市山中"
    ]
  },

  "Capricornus": {
    noline: [
      "Capricornus-noline-pic01.jpg",
      "Aquarius-Capricornus-Equuleus-noline-pic01.jpg"
    ],
    lines: [
      "Capricornus-lines-pic01.jpg",
      "Aquarius-Capricornus-Equuleus-lines-pic01.jpg"
    ],
    caption: [
      "やぎ座／2025年11月16日／紀伊半島南部",
      "伐採地の立木と、こうま座（上）、みずがめ座（中）、やぎ座（下）／2025年11月16日／紀伊半島南部"
    ]
  },

  "Equuleus": {
    noline: [
      "Equuleus-noline-pic01.jpg",
      "Aquarius-Capricornus-Equuleus-noline-pic01.jpg"
    ],
    lines: [
      "Equuleus-lines-pic01.jpg",
      "Aquarius-Capricornus-Equuleus-lines-pic01.jpg"
    ],
    caption: [
      "こうま座／2025年11月16日／紀伊半島南部",
      "伐採地の立木と、こうま座（上）、みずがめ座（中）、やぎ座（下）／2025年11月16日／紀伊半島南部"
    ]
  },

  "Cassiopeia": {
    noline: [
      "Cassiopeia-noline-pic01.jpg",
      "Cassiopeia-noline-pic02.jpg",
      "Cassiopeia-noline-pic03.jpg",
      "Cassiopeia-noline-pic04.jpg"
    ],
    lines: [
      "Cassiopeia-lines-pic01.jpg",
      "Cassiopeia-lines-pic02.jpg",
      "Cassiopeia-lines-pic03.jpg",
      "Cassiopeia-lines-pic04.jpg"
    ],
    caption: [
      "カシオペヤ座／2025年10月28日／大阪府吹田市千里ニュータウン",
      "カシオペヤ座とアンドロメダ銀河（丸囲み）／2026年10月9日／大阪府高槻市",
      "カシオペヤ座／2026年10月9日／大阪府高槻市",
      "紅葉とカシオペヤ座（丸点線内はペルセウス座の二重星団）／2026年11月28日／大阪府高槻市"
    ]
  },

  "Cetus": {
    noline: [
      "Cetus-noline-pic01.jpg"
    ],
    lines: [
      "Cetus-lines-pic01.jpg"
    ],
    caption: [
      "郊外の星空でもなかなか見つけられない、くじら座／2026年12月4日／高槻市山中"
    ]
  },

  "Cepheus": {
    noline: [
      "Cepheus-Cassiopeia-noline-pic01.jpg",
      "Cepheus-noline-pic01.jpg"

    ],
    lines: [
      "Cepheus-Cassiopeia-lines-pic01.jpg",
      "Cepheus-lines-pic01.jpg"

    ],
    caption: [
      "ケフェウス座（王）とカシオペヤ座（妃）／2026年10月9日／大阪府高槻市山中",
      "ケフェウス座／2026年10月9日／大阪府高槻市山中"

    ]
  },

  "Perseus": {
    noline: [
      "Perseus-Taurus-noline-pic01.jpg",
      "Perseus-noline-pic01.jpg",
      "Perseus-noline-pic02.jpg",
      "Perseus-Cassiopeia-Triangulum-Aries-noline-pic01.jpg",
      "Perseus-noline-pic03.jpg"

    ],
    lines: [
      "Perseus-Taurus-lines-pic01.jpg",
      "Perseus-lines-pic01.jpg",
      "Perseus-lines-pic02.jpg",
      "Perseus-Cassiopeia-Triangulum-Aries-lines-pic01.jpg",
      "Perseus-lines-pic03.jpg"

    ],
    caption: [
      "ペルセウス座とおうし座（ふたご座流星）／2025年12月14日／紀伊半島中部",
      "ペルセウス座／2025年12月14日／紀伊半島中部",
      "ペルセウス座／2026年10月9日／大阪府高槻市",
      "（左から）カシオペヤ座、ペルセウス座、さんかく座、おひつじ座。丸囲みはプレアデス星団（すばる）／2026年10月9日／大阪府高槻市",
      "ダム湖に沈んだ里を見下ろす、ペルセウス座とカシオペヤ座（丸点線内は、左がプレアデス星団、右が二重星団）／2026年12月13日未明／大阪府茨木市"
    ]
  },

  "Triangulum": {
    noline: [
      "Triangulum-Aries-Perseus-noline-pic01.jpg",
      "Triangulum-Aries-noline-pic01.jpg"
    ],
    lines: [
      "Triangulum-Aries-Perseus-lines-pic01.jpg",
      "Triangulum-Aries-lines-pic01.jpg"
    ],
    caption: [
      "(左から）ペルセウス座、さんかく座、おひつじ座／2026年10月9日／高槻市山中",
      "さんかく座（上）とおひつじ座／2026年10月9日／高槻市山中"
    ]
  },

  "Aries": {
    noline: [
      "Triangulum-Aries-Perseus-noline-pic01.jpg",
      "Triangulum-Aries-noline-pic01.jpg"
    ],
    lines: [
      "Triangulum-Aries-Perseus-lines-pic01.jpg",
      "Triangulum-Aries-lines-pic01.jpg"
    ],
    caption: [
      "(左から）ペルセウス座、さんかく座、おひつじ座／2026年10月9日／高槻市山中",
      "さんかく座（上）とおひつじ座／2026年10月9日／高槻市山中"
    ]
  },

  // ▼冬の星座
  "Gemini": {
    noline: [
      "Gemini-noline-pic01.jpg",
      "Gemini-noline-pic02.jpg"
    ],
    lines: [
      "Gemini-lines-pic01.jpg",
      "Gemini-lines-pic02.jpg"
    ],
    caption: [
      "ふたご座と木星／2026年3月21日／京都府亀岡市山中",
      "ふたご座と電力鉄塔／2024年1月31日未明／大阪府吹田市千里ニュータウン"
    ]
  },

  "Auriga": {
    noline: [
      "Auriga-noline-pic01.jpg"
    ],
    lines: [
      "Auriga-lines-pic01.jpg"
    ],
    caption: [
      "谷を昇るぎょしゃ座／2026年10月9日／大阪府高槻市山中"
    ]
  },

  "Taurus": {
    noline: [
      "Perseus-Taurus-noline-pic01.jpg",
      "Taurus-noline-pic02.jpg"
    ],
    lines: [
      "Perseus-Taurus-lines-pic01.jpg",
      "Taurus-lines-pic02.jpg"
    ],
    caption: [
      "ペルセウス座とおうし座（ふたご座流星）／2025年12月14日／紀伊半島中部",
      "おうし座（ふたご座流星）／2025年12月14日／紀伊半島中部"
    ]
  },

  "Orion": {
    noline: [
      "Orion-noline-pic01.jpg",
      "Orion-noline-pic02.jpg",
      "Orion-noline-pic03.jpg",
      "Orion-noline-pic04.jpg",
      "Orion-noline-pic05.jpg",
      "Orion-noline-pic06.jpg"
    ],
    lines: [
      "Orion-lines-pic01.jpg",
      "Orion-lines-pic02.jpg",
      "Orion-lines-pic03.jpg",
      "Orion-lines-pic04.jpg",
      "Orion-lines-pic05.jpg",
      "Orion-lines-pic06.jpg"
    ],
    caption: [
      "吊り橋とオリオン／2025年1月26日／紀伊半島南部",
      "展望の丘から望むオリオン／2026年11月7日／茨木市山中",
      "月明かりと昇るオリオン／2026年11月28日／高槻市山中",
      "紅葉と赤い車とオリオン／2026年11月29日／千里ニュータウン",
      "メタセコイヤ並木とオリオン／2026年11月29日／千里ニュータウン",
      "トンネル入り口とオリオン／2026年12月13日未明／茨木市郊外"
    ]
  },

  "Canis-Major": {
    noline: [
      "Canis-Major-noline-pic01.jpg"
    ],
    lines: [
      "Canis-Major-lines-pic01.jpg"
    ],
    caption: [
      "ダム湖とおおいぬ座（1等星のシリウスは太陽を除き、全天で最も明るく見える恒星）／2024年2月9日／紀伊半島南部"
    ]
  },

  "Canis-Minor": {
    noline: [
      "Canis-Minor-noline-pic01.jpg",
      "Canis-Minor-noline-pic02.jpg",
      "Canis-Minor-noline-pic03.jpg"
    ],
    lines: [
      "Canis-Minor-lines-pic01.jpg",
      "Canis-Minor-lines-pic02.jpg",
      "Canis-Minor-lines-pic03.jpg"
    ],
    caption: [
      "こいぬ座（１等星プロキオン）／2026年12月4日／高槻市山中",
      "こいぬ座（１等星プロキオン）／2026年12月4日／高槻市山中",
      "こいぬ座のプロキオン（左）とおおいぬ座のシリウス／2026年12月4日／高槻市山中"
    ]
  },

  "Lepus": {
    noline: [
      "Lepus-noline-pic01.jpg"
    ],
    lines: [
      "Lepus-lines-pic01.jpg"
    ],
    caption: [
      "オリオンの足もとで跳ねる、うさぎ座／2025年1月26日／紀伊半島南部"
    ]
  },

  "Winter-Triangle": {
    noline: [
      "Winter-Triangle-noline-pic01.jpg",
      "Winter-Triangle-noline-pic02.jpg"
    ],
    lines: [
      "Winter-Triangle-lines-pic01.jpg",
      "Winter-Triangle-lines-pic02.jpg"
    ],
    caption: [
      "冬の大三角／2024年2月9日／紀伊半島南部",
      "冬のダイヤモンドと大三角／2025年1月26日／紀伊半島南部"
    ]
  }
};
// ======== ======== ======== ======== ========

// ▼ Special画像を降順表示
Object.values(specialPhotos).forEach(photo => {
  photo.noline.reverse();
  photo.lines.reverse();
  photo.caption.reverse();
});