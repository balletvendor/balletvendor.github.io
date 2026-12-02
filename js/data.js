/* =========================================================
 * data.js  ― 作品・キャラクター・相関・ガチャ設定のマスターデータ
 * ---------------------------------------------------------
 * ★素材の差し替えはこのファイルと assets/ フォルダだけで完結します。
 *
 *  ■ 画像の置き場所（推奨）
 *    assets/images/common/top_bg.webp                … トップの背景（縦長 1:2 推奨。例 1080×2160）
 *    assets/images/common/header_logo.webp           … ヘッダー左上のロゴ（透過WebP・横長 5:1 推奨。例 500×100）
 *    assets/images/common/btn_gacha.webp             … トップ「ガチャを引く」ボタン画像
 *    assets/images/common/btn_works.webp             … トップ「作品／相関図 一覧」ボタン画像
 *    assets/images/works/{作品ID}/cover_{作品名}.webp … 作品イラスト（一覧のヘッダー＆ガチャ筐体の前面に使用）
 *                                                       作品名は英字・記号なし（例：cover_swanlake.webp）
 *    assets/images/works/{作品ID}/chart-bg.webp      … 相関図の背景（自作の相関図画像でもOK）
 *    assets/images/works/{作品ID}/characters/{キャラID}.webp        … キャラ立ち絵
 *    assets/images/works/{作品ID}/characters/{キャラID}_icon.webp   … 相関図用アイコン（任意）
 *
 *  ■ 画像が無い／読み込めない場合は、自動で仮表示（CSS・「New Art / Coming Soon」等）になります。
 *
 *  ■ キャラID … 各作品の characters の中の id: "…"（例：オデット＝odette）。画像のファイル名にもこのIDを使います。
 *
 *  ■ 相関図上の位置 (pos) は、相関図エリアの左上を (0,0)、右下を (100,100) とした「％」指定です。
 *    importance: "main"（主人公・キーパーソン）/ "sub"（脇役＝小さく表示）
 *
 *  ※ fetch() を使わず JS で直接データを持たせているため、
 *    index.html をダブルクリックで開いても（ローカルサーバー無しでも）動作します。
 * ========================================================= */

window.APP_DATA = {
  /* ---------- アプリ全体設定 ---------- */
  app: {
    title: "BALLET VENDOR",                          // 主題
    subtitle: "-The Pocket Program-",               // 副題（主題の下に改行して小さく）
    /* 主題「BALLET VENDOR」の1文字ずつの調整（番号は左から 0 始まり。空白も1つと数える）
     *   B=0 A=1 L=2 L=3 E=4 T=5 （空白=6） V=7 E=8 N=9 D=10 O=11 R=12
     *   s … 大きさの倍率（1＝そのまま。1.25＝大きく、1.12＝少し大きく、0.9＝少し小さく）
     *   y … 上下位置（em。＋で下、－で上）
     *   r … 傾き（度。マイナスで左に傾く）
     *   capsule … true でその文字をガシャポンのカプセル型で表示（傾き・大きさは style.css の .logo-capsule）
     *  書いていない文字はそのまま（s=1）。トップとヘッダー左上の小さいロゴの両方に反映されます */
    titleLetters: {
      0:  { s: 1.25, y: .07 },    // B：大きく・少し下へ
      1:  { s: 0.9, y: -.07 },    // A：少し小さく・少し上へ
      2:  { s: 1.25 },            // L：大きく
      3:  { s: 1.25 },            // L：大きく
      4:  { s: 0.9 },             // E：少し小さく
      7:  { s: 1.12 },            // V：少し大きく
      8:  { s: 0.9 },             // E：少し小さく
      9:  { s: 1.25 },            // N：大きく
      11: { s: 0.9, capsule: true }, // O：カプセル型
    },
    tagline: "きみは、推しに出会えるか―",       // トップ：タイトルと「ガチャを引く」の中間に表示
    // ↓ 画像を置くと差し替わり、無い場合のみ上の文字で表示されます
    logo: "assets/images/common/header_logo.webp",   // ヘッダー左上のロゴ
    backgroundImage: "assets/images/common/top_bg.webp", // トップの背景
    topButtons: {                                    // トップのボタン画像（無ければCSSボタン）
      gacha: "assets/images/common/btn_gacha.webp",
      works: "assets/images/common/btn_works.webp",
    },
    goldFrameCount: 10,                              // 相関図のキャラカードが金枠になる所持枚数
    storageKey: "balletGacha_v2",                   // セーブデータのキー（仕様変更時は v3 等に）
  },

  /* ---------- お知らせ（ヘッダー右上のメールボタン → オーバーレイ） ----------
   *  ・新しいお知らせは配列の先頭に追加してください（上から順に表示）
   *  ・id は重複しない文字列に。まだ開いていない id があるとボタンに赤い●が付きます
   *  ・date       … 左上に表示する更新日（yyyy/mm/dd） */
  /* ---------- コンプリート報酬（自動で「お知らせ」に届くメッセージ） ----------
   *  作品の相関図のキャラを全員集めると、その日の日付でお知らせにメッセージが届きます
   *   メッセージ１（受取前）… before ＋「チケットを受け取る」ボタン
   *   メッセージ２（受取後）… after（ボタンはなくなる。日付は受け取った日に更新）
   *  {work} は作品名に置き換わります */
  completeReward: {
    tickets: 10,
    before: "「{work}」の相関図をコンプリートしました！報酬が届いています。",
    after: "報酬を受け取りました！",
    button: "チケットを受け取る",
  },

  news: [
    {
      id: "2026-11-02-sleeping-beauty",
      date: "2026/11/02",
      message: "新しい作品「眠れる森の美女」が追加されました！ガチャ画面で筐体を左右にスワイプして引いてみてください。",
    },
    {
      id: "2026-11-01-release",
      date: "2026/11/01",
      message: "BALLET VENDOR -The Pocket Program- へようこそ。キャラを集めて相関図を完成させましょう。",
    },
  ],

  /* ---------- あそびかた（初回オーバーレイ＆トップの「あそびかた」リンク） ---------- */
  howto: {
    title: "あそびかた",
    steps: [
      "ガチャを回してキャラクターをゲット！",
      "キャラを集めて相関図を埋めよう！",
      "推しキャラはハートマークで保存！",
      "相関図を完成させて、劇場で答え合わせ！",
    ],
    note: "ガチャチケットは1時間に1枚、最大10枚まで自動で回復します。",
  },

  /* ---------- ガチャ設定 ---------- */
  gacha: {
    initialTickets: 50,       // 初回アクセス時に付与するチケット
    recovery: {
      intervalMs: 60 * 60 * 1000, // 1枚回復するまでの時間（1時間）
      max: 10,                    // 自動回復の上限（この枚数未満のときだけ回復する）
    },
    costSingle: 1,            // 1回ガチャの消費チケット
    costMulti: 10,            // 10連ガチャの消費チケット
    multiCount: 10,
    multiGuarantee: "SSR",    // 「10回引く」で最低1枚確定するレアリティ（null で確定なし）
    // レアリティ定義（weight は排出比率。合計は100でなくてもOK）
    rarities: [
      { id: "SSR", label: "SSR", weight: 5,  color: "#d4a017" },
      { id: "SR",  label: "SR",  weight: 25, color: "#8e6cc9" },
      { id: "R",   label: "R",   weight: 70, color: "#5f8fb4" },
    ],
    /* ガチャ筐体の素材（パーツごとに分けて動かします）
     *  画像が無いパーツは CSS で描いた仮パーツ（作品の themeColor で着色）が表示されます。
     *  作品ごとに筐体画像を変えたい場合は、各作品の machineBody に指定してください。
     *  位置・サイズはすべて「筐体エリア（正方形）」に対する％指定。 */
    machine: {
      body:   "assets/images/common/gacha/machine_body.webp",    // 共通の筐体本体（取っ手・カプセルは描かない）
      handle: "assets/images/common/gacha/machine_handle.webp",  // 取っ手（回転する／正方形推奨）
      handlePos: { x: 50, y: 74, size: 20 },  // 取っ手の中心位置と幅
      outletPos: { x: 76, y: 86, size: 18 },  // カプセル取り出し口の位置とカプセルの幅
      // チケット挿入口（縦長・取っ手の左側）の中心位置と幅・高さ。筐体画像に挿入口を描き込む場合は showSlot: false
      //  横：色付き部分の左端（11%）〜取っ手の左端（40%）の中央（25.5%）
      //  縦：色付き部分（56〜100%）の中央（78%）。高さはその約1/2（22%）
      slotPos: { x: 25.5, y: 78, w: 4.4, h: 22 },
      showSlot: true,
      // チケット挿入の演出（ミリ秒）：1枚の挿入にかかる時間／10枚のときの1枚ごとの間隔と時間
      // チケット挿入の時間（ミリ秒）
      //  approach … 1枚目の右端が挿入口に入るまで ／ grab … 機械がつかむ一瞬
      //  windIn … 1回のとき巻き取って吸い込む時間 ／ multiFirstIn … 10回のときの1枚目が吸い込まれる時間
      //  multiInterval・multiEach … 10回のときの2枚目以降の間隔と1枚の時間
      insert: { approach: 620, grab: 90, windIn: 800, multiFirstIn: 220, multiInterval: 130, multiEach: 500 },
      // 作品イラスト（cover）をはめ込む位置＝クリアカバー中央の横長長方形
      //  ※上下にすき間を残し、中のカプセルが見えるようにしています。下部（取っ手のある台座）には被らない位置。
      //  表示比率は 約 2.1:1（横68% × 縦32%）。元画像は 16:9 推奨で、筐体では画像の上端に合わせて表示（下側が約16%トリミング）
      //  クリアカバー（縦 10〜57%）の上下中央に配置。上下のすき間からカプセルが見える
      //  筐体用に別の画像を使いたい場合は、各作品に machineIllust: "パス" を指定してください
      illustRect: { x: 16, y: 17.5, w: 68, h: 32 },
      // レアリティ別のカプセル画像（閉じた状態）
      capsules: {
        SSR: "assets/images/common/gacha/capsule_ssr.webp",
        SR:  "assets/images/common/gacha/capsule_sr.webp",
        R:   "assets/images/common/gacha/capsule_r.webp",
      },
      // 演出の長さ（ミリ秒）
      timing: { handle: 1600, drop: 900, beforeOpen: 700 },   // handle＝取っ手の「半回転→間→半回転」にかける時間
    },
  },

  /* ---------- 関係線の種類（色・線種） ---------- */
  relationTypes: {
    love:    { label: "恋愛",   color: "#e0607e", dash: "" },
    family:  { label: "家族",   color: "#e3a33b", dash: "" },
    enemy:   { label: "敵対",   color: "#5b4b8a", dash: "6 4" },
    servant: { label: "主従",   color: "#4f9d8c", dash: "2 4" },
    friend:  { label: "友人",   color: "#6aa5d8", dash: "" },
    disguise:{ label: "誘惑", color: "#999999", dash: "8 3 2 3" },
  },

  /* ---------- 作品リスト ---------- */
  works: [
    {
      id: "swan-lake",
      title: "白鳥の湖",
      titleEn: "Swan Lake",
      // 作品画像の上の英題の文字ごとの調整（大文字＝タイトルと同じ書体／小文字＝Cormorant Garamond）
      //  narrow … 細く・横幅を詰める小文字 ／ playfair … Playfair Display にする小文字
      //  letters … 文字ごとの細かい調整 { 文字: { s:大きさ, sx:横幅, sy:縦の長さ, oy:縦に伸ばす基準（%。80＝下端・30＝上のライン）, y:上下位置（em・＋で下へ） } }
      //            同じ文字が複数ある場合に1か所だけ変えるときは "#番号"（左から 0 始まり。空白も1つと数える）
      //  kern … 隣り合う2文字の間隔 { "2文字": 詰める量（em・マイナスで詰める） }
      titleStyle: { narrow: "new", playfair: "k", letters: { S: { s: .95 }, L: { s: 1.12 }, "#6": { s: .92 }, "#7": { s: .85 }, "#8": { s: .92 } }, kern: { Sw: -.05, La: -.05 } },   // #6〜8 ＝ Lake の「ake」
      composer: "チャイコフスキー",
      premiere: "1877年",
      cover: "assets/images/works/swan-lake/cover_swanlake.webp",
      chartBg: "assets/images/works/swan-lake/chart-bg.webp",
      themeColor: "#3d5a80",          // 筐体の色・作品の識別色
      machineBody: null,              // 作品専用の筐体画像（null なら共通画像 or CSS）
      chartAspect: "3 / 4",           // 相関図の縦横比（スマホ向けに縦長）
      chartWidth: 1,                  // 相関図の横幅（カードの何倍か。1より大きいと横スクロール。キャラの丸の大きさは同じ）
      // 相関図で関係線をコードで描くか（自作画像に線が描き込み済みなら false に）
      drawLines: true,
      synopsis:
        "成人を迎えたジークフリート王子は、湖で悪魔ロットバルトの呪いによって白鳥に変えられた王女オデットと出会い、恋に落ちる。しかし舞踏会に現れたのは、オデットに瓜二つの黒鳥オディールだった――。",
      characters: [
        {
          id: "odette", name: "オデット", nameEn: "Odette", rarity: "SSR",
          role: "白鳥の女王（主役）",
          image: "assets/images/works/swan-lake/characters/odette.webp",
          icon:  "assets/images/works/swan-lake/characters/odette_icon.webp",
          pos: { x: 21, y: 58 }, importance: "main",
          description: "悪魔ロットバルトの呪いで、昼は白鳥、夜だけ人間の姿に戻れる王女。真実の愛の誓いによってのみ呪いが解ける。",
          point: "オディールと同じダンサーが一人二役で踊ることが多い！白と黒の踊り分けに注目。",
        },
        {
          id: "siegfried", name: "ジークフリート王子", nameEn: "Prince Siegfried", rarity: "SR",
          role: "王子（主役）",
          image: "assets/images/works/swan-lake/characters/siegfried.webp",
          icon:  "assets/images/works/swan-lake/characters/siegfried_icon.webp",
          pos: { x: 50, y: 29 }, importance: "main",
          description: "成人を迎え、結婚相手を選ぶよう母から命じられた王子。湖でオデットに出会い、永遠の愛を誓う。",
          point: "第1幕のメランコリックなソロで、王子の心の迷いが表現される。",
        },
        {
          id: "rothbart", name: "ロットバルト", nameEn: "Von Rothbart", rarity: "SR",
          role: "悪魔",
          image: "assets/images/works/swan-lake/characters/rothbart.webp",
          icon:  "assets/images/works/swan-lake/characters/rothbart_icon.webp",
          pos: { x: 50, y: 85 }, importance: "main",
          description: "オデットたちを白鳥に変えた悪魔。娘オディールを使って王子を欺こうとする。版によっては王子の家庭教師ウォルフガングという一面も併せ持つ。",
          point: "圧倒的カリスマ性で魅せる。フクロウのような姿で表現されることも。演出によって結末が大きく変わる人物。",
        },
        {
          id: "odile", name: "オディール", nameEn: "Odile", rarity: "SSR",
          role: "黒鳥",
          image: "assets/images/works/swan-lake/characters/odile.webp",
          icon:  "assets/images/works/swan-lake/characters/odile_icon.webp",
          pos: { x: 79, y: 58 }, importance: "main",
          description: "ロットバルトの娘。オデットそっくりの姿で舞踏会に現れ、王子を誘惑する。",
          point: "第3幕「黒鳥のグラン・パ・ド・ドゥ」の32回転（グラン・フェッテ）は最大の見せ場！",
        },
        {
          id: "queen", name: "王妃", nameEn: "The Queen", rarity: "R",
          role: "王子の母",
          image: "assets/images/works/swan-lake/characters/queen.webp",
          icon:  "assets/images/works/swan-lake/characters/queen_icon.webp",
          pos: { x: 85, y: 10 }, importance: "sub",
          description: "ジークフリートの母。舞踏会で花嫁を選ぶよう王子に命じる。",
          point: "マイム（身振り）で意思を伝える場面が多い。手の動きに注目すると会話が分かる。",
        },
        {
          id: "benno", name: "ベンノ", nameEn: "Benno", rarity: "R",
          role: "王子の友人",
          image: "assets/images/works/swan-lake/characters/benno.webp",
          icon:  "assets/images/works/swan-lake/characters/benno_icon.webp",
          pos: { x: 15, y: 10 }, importance: "sub",
          description: "王子の友人。第1幕のパ・ド・トロワなどで華やかに踊る。",
          point: "版によっては登場しない（道化が代わりに活躍する）こともある。",
        },
      ],
      relations: [
        { from: "siegfried", to: "odette",    type: "love",     label: "一目惚れ・愛の誓い", labelAt: .62 },
        { from: "rothbart",  to: "odette",    type: "enemy",    label: "呪いをかける" },
        { from: "rothbart",  to: "odile",     type: "family",   label: "父娘" },
        { from: "odile",     to: "siegfried", type: "disguise", label: "オデットに化けて誘惑", labelAt: .38 },
        { from: "rothbart",  to: "siegfried", type: "enemy",    label: "陥れる" },
        { from: "queen",     to: "siegfried", type: "family",   label: "母子" },
        { from: "benno",     to: "siegfried", type: "friend",   label: "親友" },
      ],
    },

    {
      id: "nutcracker",
      title: "くるみ割り人形",
      titleEn: "The Nutcracker",
      titleStyle: { narrow: "uce", letters: { T: { sy: 1.12 }, N: { s: 1.2, sy: 1.1 }, k: { sy: 1.15 } }, kern: { he: -.055, ac: -.055, ke: -.055 } },
      composer: "チャイコフスキー",
      premiere: "1892年",
      cover: "assets/images/works/nutcracker/cover_nutcracker.webp",
      chartBg: "assets/images/works/nutcracker/chart-bg.webp",
      themeColor: "#9b2c2c",
      machineBody: null,
      chartAspect: "3 / 4",
      chartWidth: 1.3,                // 相関図の横幅（カードの1.3倍。横スクロール）
      drawLines: true,
      synopsis:
        "クリスマス・イブ、少女クララはドロッセルマイヤーからくるみ割り人形を贈られる。真夜中、ねずみの軍隊と人形たちの戦いが始まり、クララは王子となった人形とお菓子の国へ旅立つ。",
      characters: [
        {
          id: "clara", name: "クララ", nameEn: "Clara", rarity: "SSR",
          role: "主人公の少女",
          image: "assets/images/works/nutcracker/characters/clara.webp",
          icon:  "assets/images/works/nutcracker/characters/clara_icon.webp",
          pos: { x: 27, y: 47 }, importance: "main",
          description: "シュタールバウム家の娘。くるみ割り人形を大切にし、夢の世界へ旅をする。",
          point: "版によって名前が「マーシャ」になることも。子役と大人のダンサーがそれぞれ演じる版と、一貫して子役が演じる版がある。",
        },
        {
          id: "prince", name: "くるみ割り人形／王子", nameEn: "Nutcracker Prince", rarity: "SR",
          role: "人形→王子",
          image: "assets/images/works/nutcracker/characters/prince.webp",
          icon:  "assets/images/works/nutcracker/characters/prince_icon.webp",
          pos: { x: 73, y: 47 }, importance: "main",
          description: "クララが贈られたくるみ割り人形。ねずみの王様との戦いの後、王子の姿になる。",
          point: "人形→王子への変身シーンは演出の見どころ。",
        },
        {
          id: "drosselmeyer", name: "ドロッセルマイヤー", nameEn: "Drosselmeyer", rarity: "SR",
          role: "名付け親・発明家・魔術師",
          image: "assets/images/works/nutcracker/characters/drosselmeyer.webp",
          icon:  "assets/images/works/nutcracker/characters/drosselmeyer_icon.webp",
          pos: { x: 50, y: 15 }, importance: "main",
          iconFocus: { x: 42, y: 21, zoom: 1.9 },   // 丸いアイコンで顔のあたりを拡大（x・y＝立ち絵全体の中で丸の中心にしたい位置％、zoom＝拡大率）
          description: "クララの名付け親。不思議な人形を作る人物で、物語全体を操る狂言回し的存在。",
          point: "マントを翻す登場シーンに注目。物語の「魔法」の起点。",
        },
        {
          id: "mouseking", name: "ねずみの王様", nameEn: "Mouse King", rarity: "R",
          role: "敵役",
          image: "assets/images/works/nutcracker/characters/mouseking.webp",
          icon:  "assets/images/works/nutcracker/characters/mouseking_icon.webp",
          pos: { x: 73, y: 85 }, importance: "sub",
          iconFocus: { x: 67, y: 27, zoom: 2.1 },   // 丸いアイコンで顔のあたりを拡大（x・y＝立ち絵全体の中で丸の中心にしたい位置％、zoom＝拡大率）
          description: "ねずみの軍隊を率いて、くるみ割り人形と戦う。",
          point: "クララがスリッパを投げて助けるシーンは有名。",
        },
        {
          id: "sugarplum", name: "金平糖の精", nameEn: "Sugar Plum Fairy", rarity: "SSR",
          role: "お菓子の国の女王",
          image: "assets/images/works/nutcracker/characters/sugarplum.webp",
          icon:  "assets/images/works/nutcracker/characters/sugarplum_icon.webp",
          pos: { x: 27, y: 84 }, importance: "main",
          description: "お菓子の国でクララたちを迎える女王。第2幕のグラン・パ・ド・ドゥを踊る。",
          point: "クララ（マーシャ）が金平糖の精となる版と、それぞれを別人として描く版がある。",
        },
        {
          id: "fritz", name: "フリッツ", nameEn: "Fritz", rarity: "R",
          role: "クララの弟",
          image: "assets/images/works/nutcracker/characters/fritz.webp",
          icon:  "assets/images/works/nutcracker/characters/fritz_icon.webp",
          pos: { x: 12, y: 22 }, importance: "sub",
          iconFocus: { x: 50, y: 30, zoom: 1.9 },   // 丸いアイコンで顔のあたりを拡大（x・y＝立ち絵全体の中で丸の中心にしたい位置％、zoom＝拡大率）
          description: "やんちゃなクララの弟。くるみ割り人形を壊してしまう。",
          point: "第1幕のパーティーシーンで子どもたちの動きを追うと楽しい。",
        },
      ],
      relations: [
        { from: "drosselmeyer", to: "clara",     type: "family",  label: "名付け親・人形を贈る" },
        { from: "clara",        to: "prince",    type: "love",    label: "大切な人形／憧れ" },
        { from: "fritz",        to: "clara",     type: "family",  label: "姉弟" },
        { from: "mouseking",    to: "prince",    type: "enemy",   label: "戦う" },
        { from: "sugarplum",    to: "clara",     type: "servant", label: "お菓子の国へ歓迎" },
        { from: "drosselmeyer", to: "prince",    type: "servant", label: "生みの親" },
      ],
    },
    {
      id: "sleeping-beauty",
      title: "眠れる森の美女",
      titleEn: "The Sleeping Beauty",
      titleStyle: { narrow: "enu", playfair: "py", letters: { S: { s: 1.22 }, B: { s: 1.28, sx: .82, y: .05 }, p: { s: .85 }, y: { sy: 1.15, oy: 30 } }, kern: { he: -.055, le: -.055, ee: -.055, in: -.055 } },
      composer: "チャイコフスキー",
      premiere: "1890年",
      cover: "assets/images/works/sleeping-beauty/cover_sleepingbeauty.webp",
      chartBg: "assets/images/works/sleeping-beauty/chart-bg.webp",
      themeColor: "#a8577e",
      machineBody: null,
      chartAspect: "3 / 4",
      chartWidth: 1,                  // 相関図の横幅（カードの何倍か。1より大きいと横スクロール）
      drawLines: true,
      synopsis:
        "オーロラ姫の洗礼式に招かれなかった悪の妖精カラボスは「16歳の誕生日に姫は紡錘に刺されて死ぬ」と呪いをかける。リラの精はその呪いを「死ではなく100年の眠り」に和らげる。100年後、リラの精に導かれたデジレ王子の口づけで姫は目覚め、盛大な結婚式が開かれる。",
      characters: [
        {
          id: "aurora", name: "オーロラ姫", nameEn: "Princess Aurora", rarity: "SSR",
          role: "王女（主役）",
          image: "assets/images/works/sleeping-beauty/characters/aurora.webp",
          icon:  "assets/images/works/sleeping-beauty/characters/aurora_icon.webp",
          pos: { x: 27, y: 47 }, importance: "main",
          description: "王の娘。カラボスの呪いで16歳の誕生日に眠りにつき、100年後にデジレ王子の口づけで目覚める。",
          point: "第1幕「ローズ・アダージョ」は、4人の王子から薔薇を受け取りながら片足でバランスを保つ名場面！",
        },
        {
          id: "desire", name: "デジレ王子", nameEn: "Prince Désiré", rarity: "SSR",
          role: "王子（主役）",
          image: "assets/images/works/sleeping-beauty/characters/desire.webp",
          icon:  "assets/images/works/sleeping-beauty/characters/desire_icon.webp",
          pos: { x: 73, y: 47 }, importance: "main",
          description: "100年後の世界の王子。リラの精に眠るオーロラ姫の幻影を見せられて恋をし、城へ導かれる。",
          point: "第3幕の結婚式のグラン・パ・ド・ドゥで、オーロラ姫との華やかな踊りを披露する。",
        },
        {
          id: "lilac", name: "リラの精", nameEn: "Lilac Fairy", rarity: "SR",
          role: "善の妖精・姫の名付け親",
          image: "assets/images/works/sleeping-beauty/characters/lilac.webp",
          icon:  "assets/images/works/sleeping-beauty/characters/lilac_icon.webp",
          pos: { x: 50, y: 14 }, importance: "main",
          description: "オーロラ姫の名付け親となる妖精。カラボスの「死の呪い」を「100年の眠り」に和らげ、王子を姫のもとへ導く。",
          point: "物語全体を見守る“善”の象徴。カラボスとの対比に注目すると物語の構図が分かりやすい。",
        },
        {
          id: "carabosse", name: "カラボス", nameEn: "Carabosse", rarity: "SR",
          role: "悪の妖精",
          image: "assets/images/works/sleeping-beauty/characters/carabosse.webp",
          icon:  "assets/images/works/sleeping-beauty/characters/carabosse_icon.webp",
          pos: { x: 73, y: 84 }, importance: "main",
          description: "洗礼式に招かれなかったことに怒り、オーロラ姫に呪いをかける悪の妖精。",
          point: "男性ダンサーが演じることも多い役。迫力あるマイム（身振り）で怒りを表現する。",
        },
        {
          id: "bluebird", name: "青い鳥", nameEn: "Bluebird", rarity: "R",
          role: "結婚式の客（おとぎ話の登場人物）",
          image: "assets/images/works/sleeping-beauty/characters/bluebird.webp",
          icon:  "assets/images/works/sleeping-beauty/characters/bluebird_icon.webp",
          pos: { x: 10, y: 88 }, importance: "sub",
          description: "第3幕の結婚式に招かれた、おとぎ話の登場人物。フロリナ王女と踊る。",
          point: "羽ばたくような跳躍が続く「青い鳥のパ・ド・ドゥ」は男性ダンサーの見せ場！",
        },
        {
          id: "florine", name: "フロリナ王女", nameEn: "Princess Florine", rarity: "R",
          role: "結婚式の客（おとぎ話の登場人物）",
          image: "assets/images/works/sleeping-beauty/characters/florine.webp",
          icon:  "assets/images/works/sleeping-beauty/characters/florine_icon.webp",
          pos: { x: 46, y: 88 }, importance: "sub",
          description: "青い鳥とともに結婚式に登場する王女。",
          point: "青い鳥の歌声に耳を澄ます仕草など、物語性のある振付に注目。",
        },
      ],
      relations: [
        { from: "desire",    to: "aurora",    type: "love",    label: "目覚めの口づけ" },
        { from: "carabosse", to: "aurora",    type: "enemy",   label: "呪いをかける" },
        { from: "lilac",     to: "aurora",    type: "servant", label: "名付け親・守護", labelAt: .65 },
        { from: "lilac",     to: "desire",    type: "servant", label: "姫のもとへ導く", labelAt: .65 },
        { from: "bluebird",  to: "florine",   type: "love",    label: "パ・ド・ドゥ" },
      ],
    },
  ],
};
