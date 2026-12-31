// Every word on the screen, in four languages. Facts in the explanations: see docs/SOURCES.md.
export const LANGS = [['ko', '한국어', 'ko'], ['en', 'English', 'en'], ['zh', '中文', 'zh-Hans'], ['ja', '日本語', 'ja']];
const PREF = 'minsokchon-gwana-lang';
const guess = () => { const q = new URLSearchParams(location.search).get('lang'); let s = null; try { s = localStorage.getItem(PREF); } catch { /* private mode */ } for (const l of [q, s, ...(navigator.languages || [navigator.language || 'en'])]) { const k = String(l || '').slice(0, 2).toLowerCase(); if (T[k]) return k; } return 'en'; };
export const lang = { now: 'ko', init() { this.set(guess(), false); }, set(k, keep = true) { this.now = k; document.documentElement.lang = LANGS.find((l) => l[0] === k)[2]; document.title = T[k].title; if (keep) try { localStorage.setItem(PREF, k); } catch { /* lasts for this visit only */ } } };
export const t = () => T[lang.now];
/** Korean name and characters of each place, shown under the translated name so that it can be found on the real signs. */
export const NATIVE = { yard: ['관아 앞마당'], gate: ['용구아문', '龍駒衙門'], drum: ['큰북'], rows: ['행랑', '行廊'], inner: ['징원문', '澄源門'], yamen: ['형틀'], hall: ['동헌', '東軒'], wing: ['곁채'], arena: ['공연장'], pavilion: ['정자', '亭子'], hill: ['뒷산'] };

const T = {
  ko: {
    title: '눈 그친 저녁, 용구아문', start: 'WebGPU 준비 중', build: (n) => `${n} 만드는 중`, light0: '빛을 계산할 준비 중', light: (a, b) => `빛을 추적하는 중  ${a} / ${b} 샘플`, noGpu: '이 장면은 WebGPU가 필요합니다. 최신 Chrome, Edge 또는 Safari에서 열어 주세요.', error: (m) => `장면을 열지 못했습니다. 새로 고침해 주세요. (${m})`,
    parts: { env: '하늘과 능선', ground: '눈과 마당', roof: '기와지붕과 담장', front: '용구아문과 행랑', inner: '징원문과 곁채', hall: '동헌', around: '공연장과 정자', trees: '나무와 뒷산' },
    music: '음악', on: '켜짐', off: '꺼짐', help: '도움말', panel: '조작 도움말', language: '언어', walk: '걷기', look: '시점 돌리기', run: '누르는 동안 빨리 걷기', turn: '왼쪽, 오른쪽 돌아보기', mouse: '마우스', mouseDo: '화면을 클릭하면 시점이 따라옴', esc: '마우스 되찾기', info: '가까운 곳의 설명 보기',
    KeyT: '노을 / 블루아워', KeyN: '눈 내리기 / 그치기', KeyG: '간접광 켜고 끄기', KeyI: '성능 정보', KeyJ: '다음 곡 듣기', now: '지금 곡', volume: '음악 크기', place: '주변 소리', open: (n) => `${n} 설명 보기`, close: '설명 닫기',
    about: '한국민속촌의 실제 관아 구역입니다. 배치와 크기는 위성사진과 360도 사진을 재서 맞췄고, 눈과 저녁빛, 청사초롱은 연출입니다.', terrain: (a) => `산의 높이: ${a}, SRTM(미국 지질조사국)`, credit: (a) => `음악: ${a}의 ‘국악기 디지털 음원’(공공누리 제1유형)을 이어 엮었습니다.`, gugak: '국립국악원',
    said: { KeyT: ['노을. 해가 막 넘어가 하늘 아래쪽이 붉습니다.', '블루아워. 노을이 지고 하늘과 눈이 푸르게 가라앉습니다.'], KeyN: ['눈이 그칩니다. 지붕과 가지에서 날리는 눈발만 남습니다.', '눈이 내리기 시작합니다.'], KeyG: ['간접광 꺼짐. 벽과 눈에 되비치는 빛을 뺀 모습입니다.', '간접광 켜짐. 벽과 눈에 되비치는 빛까지 계산한 모습입니다.'], KeyI: ['성능 정보를 숨겼습니다.', '왼쪽 위에 초당 화면 수와 빛 계산량이 나옵니다.'], KeyM: ['음악 꺼짐. 바람과 발소리만 들립니다.', '음악 켜짐. 가야금, 거문고, 대금 연주가 차례로 나옵니다.'] },
    pieces: { 'gayageum-jinyang': ['가야금 산조', '열두 줄 가야금의 느린 첫 악장입니다. 왼손으로 줄을 눌러 음을 떨고 꺾습니다.'], 'cheongseong': ['청성곡', '대금 독주곡입니다. 맑고 높은 음을 길게 뻗습니다.'], 'geomungo-jinyang': ['거문고 산조', '대나무 술대로 줄을 내리치는 낮고 묵직한 소리입니다.'], 'daegeum-jinyang': ['대금 산조', '대금에 붙인 갈대 속청이 떨리며 칼칼한 소리가 섞입니다.'], 'gayageum-jungmori': ['가야금 산조 중모리', '열두 박 장단으로 조금 빨라진 악장입니다.'], 'geomungo-jungmori': ['거문고 산조 중모리', '여섯 줄 거문고가 열두 박 장단을 탑니다.'] },
    spots: {
      yard: ['관아 앞마당', '관아 문 앞의 너른 마당입니다. 한국민속촌은 1974년 용인에 문을 열었고, 조선 시대의 집과 관청 약 270채를 옮겨 짓거나 되살려 놓았습니다.'],
      gate: ['용구아문', '관아로 들어가는 이층 문루입니다. 현판의 ‘용구’는 이 고장의 옛 이름입니다. 조선 초인 15세기 초에 이웃 고을 처인과 합쳐지면서 ‘용인’이 되었습니다.'],
      drum: ['문루의 큰북', '옛 고을에서는 문루에 북을 달아 시각을 알리고, 급한 일이 생기면 울려 사람을 모았습니다. 북면의 소용돌이무늬는 태극입니다.'],
      rows: ['행랑', '문 양쪽으로 길게 이어진 건물입니다. 창고와 마구간, 아랫사람이 묵는 방으로 쓰던 자리라 마당 쪽이 트인 칸이 많습니다.'],
      inner: ['징원문', '동헌 마당으로 들어가는 안쪽 문입니다. 이름은 ‘근원을 맑게 하는 문’이라는 뜻입니다. 고을을 다스리는 일이 맑은 마음에서 시작된다는 말로 읽을 수 있습니다.'],
      yamen: ['형틀이 놓인 마당', '고을 수령은 이런 마당에서 재판도 했습니다. 죄인을 묶던 형틀과 의자는 그 모습을 보여 주는 재현품입니다.'],
      hall: ['동헌', '고을 수령이 행정과 재판을 보던 관아의 중심 건물입니다. 정면 일곱 칸 가운데 세 칸을 마루로 틔웠습니다. 이 관아는 원주 선화당과 과천 현아 등을 고증해 지었습니다.'],
      wing: ['곁채', '동헌 마당 양옆의 건물로, 실무를 맡은 아전들이 일하던 자리입니다. 문살에 바른 한지는 낮에는 햇빛을 부드럽게 들이고, 밤에는 등처럼 환해집니다.'],
      arena: ['공연장', '돌 객석이 둥글게 둘러싼 야외 공연장입니다. 낮에는 꽹과리와 장구를 치며 노는 농악 공연이 열립니다. 농악은 2014년 유네스코 인류무형문화유산에 올랐습니다.'],
      pavilion: ['정자', '벽 없이 기둥만 세우고 마루를 높인 쉼터입니다. 더운 날에는 사방으로 바람이 통합니다. 기둥 아래 자연석은 나무가 젖지 않게 받친 주춧돌입니다.'],
      hill: ['관아 뒷산', '옛 고을은 산을 등지고 앞이 트인 자리에 관아를 두는 일이 많았습니다. 이 산의 높이와 모양은 실제 지형 자료로 만들었습니다.'],
    },
  },
  en: {
    title: 'After the Snow at Yongguamun', start: 'Starting WebGPU', build: (n) => `Building ${n}`, light0: 'Getting ready to trace light', light: (a, b) => `Tracing light  ${a} / ${b} samples`, noGpu: 'This scene needs WebGPU. Please open it in a current version of Chrome, Edge or Safari.', error: (m) => `The scene could not be opened. Please reload the page. (${m})`,
    parts: { env: 'the sky and hills', ground: 'the snow and yards', roof: 'the tiled roofs and walls', front: 'the gate tower', inner: 'the inner gate', hall: 'the main hall', around: 'the performance ground', trees: 'the trees' },
    music: 'Music', on: 'on', off: 'off', help: 'Help', panel: 'Controls', language: 'Language', walk: 'Walk', look: 'Look around', run: 'Hold to walk faster', turn: 'Turn left, turn right', mouse: 'Mouse', mouseDo: 'Click the scene to look with the mouse', esc: 'Release the mouse', info: 'About the place nearby',
    KeyT: 'Sunset / blue hour', KeyN: 'Start / stop the snow', KeyG: 'Bounced light on / off', KeyI: 'Performance', KeyJ: 'Next piece of music', now: 'Playing', volume: 'Music volume', place: 'Wind and steps', open: (n) => `About ${n}`, close: 'Close',
    about: 'This is the real government office quarter of the Korean Folk Village in Yongin. Its layout and sizes were measured from satellite and 360° photos. The snow, the evening light and the silk lanterns are our addition.', terrain: (a) => `Height of the hills: ${a}, SRTM (US Geological Survey)`, credit: (a) => `Music: edited from recordings by the ${a} (KOGL Type 1)`, gugak: 'National Gugak Center',
    said: { KeyT: ['Sunset. The sun has just gone down and the low sky is red.', 'Blue hour. The glow has faded; sky and snow turn blue.'], KeyN: ['The snow stops. Only a few flakes blow off roofs and branches.', 'It starts to snow.'], KeyG: ['Bounced light off. The same scene without light reflected by walls and snow.', 'Bounced light on. Light reflected by walls and snow is calculated too.'], KeyI: ['Performance figures hidden.', 'Frames per second and light samples are shown at the top left.'], KeyM: ['Music off. Only the wind and your footsteps remain.', 'Music on. Gayageum, geomungo and daegeum take turns.'] },
    pieces: { 'gayageum-jinyang': ['Gayageum sanjo', 'The slow first movement for the twelve-string zither. The left hand presses the strings to bend and shake the notes.'], 'cheongseong': ['Cheongseonggok', 'A solo for the daegeum, a large bamboo flute, with long, clear high notes.'], 'geomungo-jinyang': ['Geomungo sanjo', 'A low, weighty zither, struck with a bamboo stick.'], 'daegeum-jinyang': ['Daegeum sanjo', 'A thin reed membrane on the flute buzzes along with the notes.'], 'gayageum-jungmori': ['Gayageum sanjo, jungmori', 'A slightly faster movement in a rhythm of twelve beats.'], 'geomungo-jungmori': ['Geomungo sanjo, jungmori', 'The six-string geomungo in a rhythm of twelve beats.'] },
    spots: {
      yard: ['the front yard', 'The open ground before the government office. The Korean Folk Village opened in Yongin in 1974. About 270 houses and offices of the Joseon period (1392–1910) were moved here or rebuilt.'],
      gate: ['Yongguamun Gate', 'The two-storey gate tower of the government office. “Yonggu” on the name board is the old name of this district. In the early 15th century it was joined with its neighbour Cheoin, and the two names became “Yongin”.'],
      drum: ['the great drum', 'Towns hung a drum in the gate tower to announce the hours and to call people together in an emergency. The swirl painted on the skin is the taegeuk, the same sign as on the Korean flag.'],
      rows: ['the gate rows', 'Long buildings run out from both sides of the gate. They held stores, stables and rooms for servants, which is why many bays are open towards the yard.'],
      inner: ['Jingwonmun Gate', 'The inner gate to the yard of the main hall. Its name means “gate that clears the source”. It can be read as a reminder that good government begins with a clean mind.'],
      yamen: ['the court yard', 'The magistrate also held trials in a yard like this. The bench and chairs to which the accused were tied are replicas that show how it looked.'],
      hall: ['Dongheon, the main hall', 'Here the magistrate governed the county and judged its cases. Three of the seven bays are an open wooden floor. The office was rebuilt after a study of surviving ones, among them Seonhwadang in Wonju and the county office of Gwacheon.'],
      wing: ['the side wings', 'The buildings beside the yard are where the clerks did the daily work. The doors are covered with hanji, mulberry paper: by day it softens the sun, by night the whole door glows like a lantern.'],
      arena: ['the performance ground', 'An open-air ring with stone seats. By day it hosts nongak, the music and dance of village bands with gongs and drums. Nongak has been on UNESCO’s list of intangible cultural heritage since 2014.'],
      pavilion: ['the pavilion', 'A place to rest, with pillars, a raised floor and no walls, so that air moves through on hot days. The stones under the pillars keep the wood dry.'],
      hill: ['the hill behind', 'Government offices were often placed with a hill at their back and open land in front. The height and shape of this hill come from real elevation data.'],
    },
  },
  zh: {
    title: '雪后傍晚，龙驹衙门', start: '正在启动 WebGPU', build: (n) => `正在搭建${n}`, light0: '正在准备光线计算', light: (a, b) => `正在追踪光线  ${a} / ${b} 次采样`, noGpu: '此场景需要 WebGPU。请使用最新版 Chrome、Edge 或 Safari 打开。', error: (m) => `场景无法打开，请刷新页面。（${m}）`,
    parts: { env: '天空与山脊', ground: '积雪与院落', roof: '瓦顶与围墙', front: '龙驹衙门门楼', inner: '澄源门', hall: '东轩', around: '演出场与亭子', trees: '树木与后山' },
    music: '音乐', on: '开', off: '关', help: '帮助', panel: '操作说明', language: '语言', walk: '行走', look: '转动视角', run: '按住可快走', turn: '向左、向右转', mouse: '鼠标', mouseDo: '点击画面后用鼠标环顾', esc: '释放鼠标', info: '查看附近景点的介绍',
    KeyT: '晚霞 / 蓝调时刻', KeyN: '下雪 / 停雪', KeyG: '开关反射光', KeyI: '性能信息', KeyJ: '播放下一曲', now: '当前乐曲', volume: '音乐音量', place: '环境声音', open: (n) => `查看${n}介绍`, close: '关闭介绍',
    about: '这里是韩国民俗村中真实的官衙区。布局和尺寸根据卫星照片与360度照片测量而来，雪景、暮色和青纱灯笼是我们加上的。', terrain: (a) => `山体高度：${a}，SRTM（美国地质调查局）`, credit: (a) => `音乐：由${a}公开的传统乐器录音编成（KOGL第1类，注明出处即可使用）`, gugak: '韩国国立国乐院',
    said: { KeyT: ['晚霞。太阳刚刚落下，天边泛红。', '蓝调时刻。霞光褪去，天空和积雪渐渐变蓝。'], KeyN: ['雪停了，只有屋顶和枝头飘落的零星雪花。', '开始下雪了。'], KeyG: ['反射光已关闭。这是去掉墙面与积雪反射光的画面。', '反射光已开启。墙面与积雪反射的光线也会计算在内。'], KeyI: ['已隐藏性能信息。', '左上角显示每秒帧数和光线采样数。'], KeyM: ['音乐已关闭，只剩风声和脚步声。', '音乐已开启。伽倻琴、玄鹤琴和大笒依次演奏。'] },
    pieces: { 'gayageum-jinyang': ['伽倻琴散调', '十二弦伽倻琴的慢板首章，左手按弦，使音颤动、滑落。'], 'cheongseong': ['清声曲', '大笒独奏曲，清亮的高音悠长舒展。'], 'geomungo-jinyang': ['玄鹤琴散调', '用竹拨击弦，声音低沉厚重。'], 'daegeum-jinyang': ['大笒散调', '笛上的芦苇薄膜随之振动，音色略带沙哑。'], 'gayageum-jungmori': ['伽倻琴散调 中板', '十二拍的节奏，比首章稍快。'], 'geomungo-jungmori': ['玄鹤琴散调 中板', '六弦玄鹤琴奏出十二拍的节奏。'] },
    spots: {
      yard: ['官衙前院', '官衙大门前的开阔空地。韩国民俗村于1974年在龙仁开放，园内约有270栋朝鲜时代的民居和官署，有的从原址迁来，有的按原样重建。'],
      gate: ['龙驹衙门', '通往官衙的两层门楼。匾额上的“龙驹”是此地的旧称。15世纪初，龙驹与邻县处仁合并，各取一字，成为今天的“龙仁”。'],
      drum: ['门楼大鼓', '旧时县城在门楼上悬鼓，用来报时，遇到急事也击鼓召集众人。鼓面上的旋涡图案是太极，与韩国国旗上的图案相同。'],
      rows: ['行廊', '从大门两侧延伸出去的长屋，用作仓库、马厩和仆役的住处，所以许多开间朝院子敞开。'],
      inner: ['澄源门', '通往东轩院落的内门。“澄源”意为使源头清澈，可以理解为：治理一方，先要心地清明。'],
      yamen: ['陈列刑具的院子', '县官也在这样的院子里审案。用来绑缚犯人的刑架和椅子都是复制品，用以展示当时的情景。'],
      hall: ['东轩', '县官处理政务和审案的主殿。正面七间，中间三间敞开，铺设木地板。这座官衙参考了原州宣化堂、果川县衙等现存建筑重建而成。'],
      wing: ['厢房', '位于院落两侧，是书吏处理日常公务的地方。门窗糊着韩纸，白天让阳光变得柔和，夜里点灯后整扇门像灯笼一样发亮。'],
      arena: ['演出场', '石砌看台围成一圈的露天演出场。白天在这里表演农乐，人们敲锣打鼓，边奏边舞。农乐于2014年列入联合国教科文组织非物质文化遗产名录。'],
      pavilion: ['亭子', '只有柱子和抬高的木地板，没有墙壁，炎热时四面通风，供人歇脚。柱子下的石头用来防止木材受潮。'],
      hill: ['官衙后山', '古时的官衙多选在背靠山、前方开阔的地方。这座山的高度和形状来自真实的地形数据。'],
    },
  },
  ja: {
    title: '雪あがりの夕べ、龍駒衙門', start: 'WebGPUを準備しています', build: (n) => `${n}を作っています`, light0: '光の計算を準備しています', light: (a, b) => `光を追跡しています  ${a} / ${b} サンプル`, noGpu: 'このシーンにはWebGPUが必要です。最新のChrome、Edge、Safariで開いてください。', error: (m) => `シーンを開けませんでした。ページを再読み込みしてください。（${m}）`,
    parts: { env: '空と山並み', ground: '雪と庭', roof: '瓦屋根と塀', front: '龍駒衙門', inner: '澄源門', hall: '東軒', around: '公演場と東屋', trees: '木々と裏山' },
    music: '音楽', on: 'オン', off: 'オフ', help: 'ヘルプ', panel: '操作の説明', language: '言語', walk: '歩く', look: '見まわす', run: '押している間は早歩き', turn: '左を向く、右を向く', mouse: 'マウス', mouseDo: '画面をクリックするとマウスで見まわせます', esc: 'マウスを解放する', info: '近くの場所の説明を見る',
    KeyT: '夕焼け / ブルーアワー', KeyN: '雪を降らせる / やませる', KeyG: '間接光のオン / オフ', KeyI: '性能情報', KeyJ: '次の曲を聴く', now: '再生中', volume: '音楽の音量', place: 'まわりの音', open: (n) => `${n}の説明を見る`, close: '説明を閉じる',
    about: '韓国民俗村に実在する官衙の一角です。配置と大きさは衛星写真と360度写真から測りました。雪、夕暮れの光、青紗の提灯は演出です。', terrain: (a) => `山の高さ：${a}、SRTM（米国地質調査所）`, credit: (a) => `音楽：${a}が公開する伝統楽器の録音をつなぎました（KOGL第1類型、出典表示）`, gugak: '韓国国立国楽院',
    said: { KeyT: ['夕焼け。日が沈んだばかりで、空の低いところが赤く染まっています。', 'ブルーアワー。夕焼けが消え、空と雪が青く沈みます。'], KeyN: ['雪がやみます。屋根や枝から舞う雪だけが残ります。', '雪が降りはじめます。'], KeyG: ['間接光オフ。壁や雪からの照り返しを除いた見え方です。', '間接光オン。壁や雪からの照り返しまで計算した見え方です。'], KeyI: ['性能情報を隠しました。', '左上に毎秒のフレーム数と光のサンプル数を表示します。'], KeyM: ['音楽オフ。風と足音だけが聞こえます。', '音楽オン。伽耶琴、コムンゴ、大笒の演奏が順に流れます。'] },
    pieces: { 'gayageum-jinyang': ['伽耶琴散調', '十二弦の伽耶琴による、ゆったりとした最初の楽章です。左手で弦を押し、音を揺らします。'], 'cheongseong': ['清声曲', '竹の横笛、大笒の独奏曲です。澄んだ高い音を長く伸ばします。'], 'geomungo-jinyang': ['コムンゴ散調', '竹のばちで弦を打つ、低く重い音です。'], 'daegeum-jinyang': ['大笒散調', '笛に張った葦の薄膜が震え、かすれた響きが混じります。'], 'gayageum-jungmori': ['伽耶琴散調 チュンモリ', '十二拍のリズムで、少し速くなる楽章です。'], 'geomungo-jungmori': ['コムンゴ散調 チュンモリ', '六弦のコムンゴが十二拍のリズムを奏でます。'] },
    spots: {
      yard: ['官衙の前庭', '官衙の門の前に広がる庭です。韓国民俗村は1974年に龍仁で開園し、朝鮮時代の民家や役所およそ270棟を移築、復元しています。'],
      gate: ['龍駒衙門', '官衙に入る二階建ての門楼です。扁額の「龍駒」はこの地方の古い名前です。15世紀の初めに隣の処仁と合わさり、一字ずつ取って「龍仁」になりました。'],
      drum: ['門楼の大太鼓', '昔の町では門楼に太鼓を吊るして時を知らせ、急な出来事のときも打ち鳴らして人を集めました。皮に描かれた渦の模様は太極で、韓国の国旗と同じ印です。'],
      rows: ['行廊', '門の両側に長く続く建物です。倉や馬小屋、使用人の部屋に使われたため、庭に向かって開いた間が多くあります。'],
      inner: ['澄源門', '東軒の庭に入る内側の門です。名前は「源を澄ませる門」という意味です。よい政治は澄んだ心から始まる、という教えとも読めます。'],
      yamen: ['刑具の置かれた庭', '地方官はこのような庭で裁判も行いました。罪人を縛った台や椅子は、当時のようすを伝える複製です。'],
      hall: ['東軒', '地方官が政務と裁判を行った、官衙の中心となる建物です。正面七間のうち中央の三間が板の間として開いています。原州の宣化堂や果川の県衙などを調べて復元されました。'],
      wing: ['脇の棟', '庭の両側にあり、実務を担う役人が働いた場所にあたります。戸に張った韓紙は、昼は日ざしをやわらげ、夜は明かりを受けて行灯のように光ります。'],
      arena: ['公演場', '石の客席が丸く囲む野外の公演場です。昼は鉦や太鼓を鳴らして踊る農楽が披露されます。農楽は2014年にユネスコの無形文化遺産に登録されました。'],
      pavilion: ['東屋', '壁がなく、柱と高い床だけの休み場所です。暑い日には四方から風が通ります。柱の下の石は、木が湿らないように据えた礎石です。'],
      hill: ['官衙の裏山', '昔の役所は、山を背にして前が開けた土地に置かれることが多くありました。この山の高さと形は実際の地形データから作りました。'],
    },
  },
};
lang.init();
