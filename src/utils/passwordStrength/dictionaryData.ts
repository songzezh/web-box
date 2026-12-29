/**
 * @file Self-hosted curated weak password & common word dictionary for T-42
 * Password Strength Evaluator (FEAT-T-42).
 *
 * Designed to be dynamically imported on demand (`import("./dictionaryData.ts")`)
 * so it stays strictly outside the initial main application bundle.
 * Zero external network calls; compact, deterministic, and versioned.
 */

import type { DictionarySource, WeakDictionaryEntry } from "./types.ts";

export const WEAK_DICTIONARY_VERSION = "wt-weakdict-2026-v1" as const;

/**
 * Top leaked / notoriously weak passwords ordered roughly by popularity rank.
 */
const TOP_LEAKED_PASSWORDS =
  "123456 password 123456789 12345 12345678 qwerty 1234567 111111 1234567890 123123 " +
  "abc123 1234 password1 iloveyou 1q2w3e4r 000000 qwerty123 zaq12wsx dragon sunshine " +
  "princess letmein 654321 monkey 27653 1qaz2wsx 123321 qwertyuiop superman asdfghjkl " +
  "admin admin123 root toor welcome football baseball trustno1 passw0rd p@ssword p@ssw0rd " +
  "password123 password! qwerty1 shadow master michael jennifer jordan hunter buster " +
  "soccer harley batman andrew tigger charlie robert thomas hockey ranger daniel " +
  "starwars klaster george computer michelle jessica pepper 1111 zxcvbnm 555555 " +
  "11111111 131313 freedom 777777 pass fuckmebaby maverick 123qwe 666666 888888 " +
  "999999 7777777 88888888 66666666 5201314 1314520 520520 123456a a123456 qwe123 " +
  "asd123 zxc123 qazwsx asdfgh zxcvbn 1q2w3e q1w2e3r4 1qazxsw2 zaq1xsw2 1234qwer " +
  "qwer1234 asdf1234 abcd1234 abcd123 a1b2c3d4 a1b2c3 test test123 testing guest " +
  "demo default changeme secret login access system server database network cloud " +
  "oracle cisco ubuntu debian windows apple google github amazon netflix spotify " +
  "discord steam minecraft pokemon naruto spiderman matrix hacker cyber security " +
  "passwd secret123 welcome1 welcome123 iloveyou1 monkey1 dragon1 letmein1 football1 " +
  "iloveyou2 lovely love123 killer mustang joshua maggie amanda nicole chelsea " +
  "matthew ashley justin brandon samuel anthony william joseph david james john " +
  "richard charles christopher patrick steven kevin brian edward ronald timothy " +
  "jason jeffrey ryan jacob gary nicholas eric stephen jonathan larry scott frank " +
  "raymond gregory benjamin samuel alexander jackson oliver noah liam mason logan " +
  "lucas ethan aiden sophia emma olivia ava isabella mia abigail emily charlotte " +
  "harper amelia evelyn elizabeth sofia madison avery ella scarlett grace chloe " +
  "victoria riley aria lily aubrey zoey penelope hannah layla lillian addison " +
  "forever angel babygirl sweetheart princess1 buttercup cupcake sunshine1 rainbow " +
  "butterfly flower rosebud chocolate coffee cookie peanut ginger pepper1 smokey " +
  "sparky lucky buddy rocky maxwell bailey bella molly daisy lucy sadie maggie1 " +
  "sophie chloe1 bear duke zeus apollo athena phoenix titan warrior ninja samurai " +
  "pirate viking knight wizard magic power energy force alpha beta gamma delta " +
  "omega sigma zero hero legend champion winner victor king queen prince duke " +
  "diamond emerald sapphire ruby crystal silver golden bronze platinum titanium " +
  "thunder lightning storm tornado hurricane blizzard volcano glacier ocean river " +
  "mountain forest desert island galaxy universe planet comet meteor rocket shuttle " +
  "ferrari porsche lamborghini mustang1 camaro corvette mercedes toyota honda nissan " +
  "subaru yamaha kawasaki suzuki ducati harley1 chelsea1 arsenal liverpool barcelona " +
  "madrid juventus bayern lakers yankees cowboys patriots steelers packers raiders " +
  "bulls celtics warriors dodgers redsox eagles giants seahawks broncos falcons " +
  "qwerty12 qwerty1234 qwerty12345 123456789a 123456abc abc123456 0987654321 " +
  "987654321 98765432 987654 87654321 112233 11223344 121212 12121212 102030 " +
  "123654 147258 147258369 159753 258369 369258 789456 789456123 741852 741852963 " +
  "456789 456123 321654 321321 111222 123123123 00000000 12341234 234567 2345678 " +
  "23456789 345678 567890 13579 24680 1357924680 1q2w3e4r5t 1qaz2wsx3edc qazwsxedc " +
  "rfvtgb yhnujm ikolp poiuytrewq lkjhgfdsa mnbvcxz asdfghj zxcvbnm123 pass123 " +
  "pass1234 pass12345 password01 password2 password3 password12 password2020 " +
  "password2021 password2022 password2023 password2024 password2025 password2026 " +
  "admin2023 admin2024 admin2025 admin2026 admin1234 admin12345 administrator " +
  "superuser manager operator support service helpdesk developer engineer student " +
  "teacher doctor lawyer nurse police fireman pilot captain general colonel major " +
  "private public internal external local remote global master1 slave backup " +
  "archive temp temporary draft final release prod production staging sandbox " +
  "alpha1 beta1 gamma1 prod123 dev123 test1 test2 test1234 demo123 demo1234 " +
  "user user1 user123 username account member client customer partner vendor " +
  "company office studio agency digital studio123 creative design media tech " +
  "software hardware internet website webapp mobile android iphone ipad macbook " +
  "laptop desktop monitor keyboard mouse printer router modem switch firewall " +
  "proxy tunnel vpn ssh ftp smtp http https html css json yaml xml sql mysql " +
  "postgres redis mongo nginx apache docker kubernetes linux unix bsd solaris " +
  "python java javascript typescript golang rust ruby php perl swift kotlin " +
  "scala react angular vuejs nextjs nodejs express django flask spring laravel";

/**
 * High-frequency English dictionary words frequently used in human passwords.
 */
const COMMON_ENGLISH_WORDS =
  "about above across action active actual address admit adult after again against " +
  "agent agree ahead alarm album alert alike alive allow almost alone along already " +
  "always amazing american among amount ancient anger angle animal annual another " +
  "answer anyone anything anyway anywhere apart appeal appear apple apply approach " +
  "april area argue arise armed army around arrange arrest arrive article artist " +
  "aside asleep aspect assert assess asset assign assist assume assure attach " +
  "attack attempt attend attitude attorney attract auction audience august author " +
  "autumn avenue average avoid awake award aware away awesome awful baby back " +
  "background balance ball band bank barely barrier base basic basis basket bath " +
  "battle beach bean bear beat beautiful beauty because become bedroom beer before " +
  "begin behalf behave behind belief believe bell belong below bench bend beneath " +
  "benefit beside best better between beyond bible bicycle big bike bill billion " +
  "bind biological bird birth birthday bit bite black blade blame blanket blind " +
  "block blood blow blue board boat body bomb bond bone bonus book boom boot " +
  "border born borrow boss both bother bottle bottom boundary bowl box boy brain " +
  "branch brand brave bread break breakfast breath breathe brick bridge brief " +
  "bright brilliant bring broad broken brother brown brush budget build building " +
  "bullet bunch burden bureau burn burst bury bus bush business busy butter button " +
  "buyer cabin cabinet cable cake calculate call calm camera camp campaign campus " +
  "cancel cancer candidate candle candy cannot canvas capable capacity capital " +
  "captain capture carbon card care career careful carry case cash cast castle " +
  "casual catch category catholic cause ceiling celebrate cell center central " +
  "century ceramic certain chain chair chairman challenge chamber champion chance " +
  "change channel chapter character charge charity chart chase cheap check cheek " +
  "cheese chef chemical chest chicken chief child childhood chip chocolate choice " +
  "choose church cigarette circle circuit circumstance citizen city civil claim " +
  "class classic classroom clean clear clearly clerk click client cliff climate " +
  "climb clinic clock close closely closer clothes cloud club clue cluster coach " +
  "coal coast coat code coffee coin cold collapse collar collect college colonial " +
  "color column combination combine come comedy comfort command comment commercial " +
  "commission commit committee common communicate community company compare " +
  "compete competition complain complete complex component compose composition " +
  "compound comprehensive computer concentrate concept concern concert conclude " +
  "concrete condition conduct conference confidence confirm conflict confront " +
  "confusion congress connect connection conscious consensus consequence consider " +
  "consistent constant construct consult consumer contact contain container " +
  "content contest context continue contract contrast contribute control convert " +
  "convince cook cookie cooking cool cooperate cope copy core corn corner " +
  "corporate correct cost cotton couch could council count counter country county " +
  "couple courage course court cousin cover coverage cow crack craft crash crazy " +
  "cream create creation creative creature credit crew crime criminal crisis " +
  "criteria critic critical criticism crop cross crowd crucial crude cruel cruise " +
  "crush crystal cultural culture cup curious current curriculum curtain curve " +
  "custom customer cut cycle daily damage dance danger dangerous dare dark darkness " +
  "data database date daughter dawn day dead deal dealer dear death debate debt " +
  "decade december decent decide decision deck declare decline decorate decrease " +
  "dedicate deep deeply defeat defend defense deficit define definitely definition " +
  "degree delay deliver delivery demand democracy democrat demonstrate density " +
  "dental deny department depend dependent depending depict deploy deposit depress " +
  "depth deputy derive describe desert deserve design designer desire desk " +
  "desperate despite destroy destruction detail detect determine develop device " +
  "devil devote dialogue diamond diary dictate die diet differ difference different " +
  "difficult difficulty dig digital dimension dining dinner direct direction " +
  "directly director dirt dirty disability disagree disappear disaster discipline " +
  "discourse discover discovery discrimination discuss discussion disease dish " +
  "dismiss disorder display dispute distance distant distinct distinguish " +
  "distribute district disturb diverse diversity divide division divorce doctor " +
  "document dog domestic dominant dominate door double doubt down downtown dozen " +
  "draft drag drama dramatic draw drawer drawing dream dress drink drive driver " +
  "drop drug dry due during dust duty each eager ear early earn earth ease easily " +
  "east eastern easy eat economic economics economist economy edge edition editor " +
  "educate education educator effect effective effectively efficiency efficient " +
  "effort egg eight either elderly elect election electric electricity electronic " +
  "element elementary eliminate elite else elsewhere email embrace emerge emergency " +
  "emission emotion emotional emphasis emphasize employ employee employer " +
  "employment empty enable encounter encourage end enemy energy enforcement engage " +
  "engine engineer engineering english enhance enjoy enormous enough ensure enter " +
  "enterprise entertainment entire entirely entrance entry environment episode " +
  "equal equally equipment era error escape especially essay essential establish " +
  "estate estimate ethics ethnic european evaluate even evening event eventually " +
  "ever every everybody everyday everyone everything everywhere evidence evil " +
  "evolution evolve exact exactly exam examination examine example exceed excellent " +
  "except exception exchange exciting executive exercise exhibit exhibition exist " +
  "existence existing expand expansion expect expectation expense expensive " +
  "experience experiment expert explain explanation explode explore explosion " +
  "expose exposure express expression extend extension extensive extent external " +
  "extra extraordinary extreme extremely eye fabric face facility fact factor " +
  "factory faculty fade fail failure fair fairly faith fall false familiar family " +
  "famous fan fantasy far farm farmer fashion fast fat fate father fault favor " +
  "favorite fear feature february federal fee feed feel feeling fellow female " +
  "fence festival fewer fiber fiction field fifteen fifth fifty fight fighter " +
  "fighting figure file fill film final finally finance financial find finding " +
  "fine finger finish fire firm first fish fishing fit fitness five fix flag flame " +
  "flat flavor flee flesh flight float floor flow flower fly focus folk follow " +
  "following food foot football for force foreign forest forever forget form " +
  "formal formation former formula forth fortune forward found foundation founder " +
  "four fourth frame framework free freedom freeze french frequency frequent " +
  "frequently fresh friday friend friendly friendship from front fruit frustration " +
  "fuel full fully fun function fund fundamental funding funeral funny furniture " +
  "furthermore future gain galaxy gallery game gang gap garage garden garlic gas " +
  "gate gather gay gaze gear gender gene general generally generate generation " +
  "genetic gentleman gently genuine german gesture get ghost giant gift gifted " +
  "girl girlfriend give given glad glance glass global glove go goal god gold " +
  "golden golf good government governor grab grace grade gradually graduate grain " +
  "grand grandfather grandmother grant grass grave gray great greatest green " +
  "grocery ground group grow growing growth guarantee guard guess guest guide " +
  "guideline guilty gun guy habit habitat hair half hall hand handful handle hang " +
  "happen happy hard hardly hat hate have head headline headquarters health healthy " +
  "hear hearing heart heat heaven heavily heavy heel height helicopter hell hello " +
  "help helpful her here heritage hero herself hey hide high highlight highly " +
  "highway hill him himself hip hire his historian historic historical history hit " +
  "hold hole holiday holy home homeless honest honey honor hope horizon horror " +
  "horse hospital host hot hotel hour house household housing how however huge " +
  "human humor hundred hungry hunter hunting hurt husband hypothesis ice idea " +
  "ideal identification identify identity ignore ill illegal illness illustrate " +
  "image imagination imagine immediate immediately immigrant immigration impact " +
  "implement implication imply importance important impose impossible impress " +
  "impression impressive improve improvement incentive incident include including " +
  "income incorporate increase increased increasing increasingly incredible indeed " +
  "independence independent index indian indicate indication individual industrial " +
  "industry infant infection inflation influence inform information ingredient " +
  "initial initially initiative injury inner innocent inquiry inside insight " +
  "insist inspire install instance instead institution institutional instruction " +
  "instructor instrument insurance intellectual intelligence intend intense " +
  "intensity intention interaction interest interested interesting internal " +
  "international internet interpret interpretation intervention interview into " +
  "introduce introduction invasion invest investigate investigation investigator " +
  "investment investor invite involve involved involvement iron islamic island " +
  "issue item itself jacket jail january japanese jet jewish job join joint joke " +
  "journal journalist journey joy judge judgment juice july jump june junior jury " +
  "just justice justify keep key kick kid kill killer killing kind king kingdom " +
  "kiss kitchen knee knife knock know knowledge lab label labor laboratory lack " +
  "lady lake land landscape language lap large largely last late later latin " +
  "latter laugh launch law lawn lawsuit lawyer lay layer lead leader leadership " +
  "leading leaf league lean learn learning least leather leave left leg legacy " +
  "legal legend legislation legitimate lemon length less lesson let letter level " +
  "liberal library license lie life lifestyle lifetime lift light like likely " +
  "limit limitation limited line link lip list listen literally literary literature " +
  "little live living load loan local locate location lock long look loose lose " +
  "loss lost lot lots loud love lovely lover low lower luck lucky lunch lung " +
  "machine mad magazine magic magnetic mail main mainly maintain maintenance major " +
  "majority make maker makeup male mall man manage management manager manner " +
  "manufacturer manufacturing many map march margin marine mark market marketing " +
  "marriage married marry mask mass massive master match material math matter may " +
  "maybe mayor meal mean meaning meanwhile measure measurement meat mechanism " +
  "media medical medication medicine medium meet meeting member membership memory " +
  "mental mention menu mere merely mess message metal meter method mexican middle " +
  "might military milk million mind mine minister minor minority minute miracle " +
  "mirror miss missile mission mistake mix mixture mode model moderate modern " +
  "modest modify mom moment monday money monitor month mood moon moral more " +
  "moreover morning mortgage most mostly mother motion motivation motor mount " +
  "mountain mouse mouth move movement movie much multiple murder muscle museum " +
  "music musical musician must mutual myself mystery myth naked name narrative " +
  "narrow nation national native natural naturally nature near nearby nearly " +
  "necessarily necessary neck need negative negotiate negotiation neighbor " +
  "neighborhood neither nerve nervous net network never nevertheless new newly " +
  "news newspaper next nice night nine nobody nod noise nomination none nonetheless " +
  "nor normal normally north northern nose not note nothing notice notion novel " +
  "november now nowhere nuclear number numerous nurse nut object objective " +
  "obligation observation observe observer obtain obvious obviously occasion " +
  "occasionally occupation occupy occur ocean october odd odds off offense " +
  "offensive offer office officer official often oil okay old olympic once one " +
  "ongoing onion online only onto open opening operate operating operation " +
  "operator opinion opponent opportunity oppose opposite opposition option orange " +
  "order ordinary organic organization organize orientation origin original " +
  "originally other others otherwise ought our ourselves out outcome outside oven " +
  "over overall overcome overlook owe own owner pace pack package page pain " +
  "painful paint painter painting pair pale palestinian palm pan panel pant paper " +
  "parent park parking part participant participate participation particular " +
  "particularly partly partner partnership party pass passage passenger passion " +
  "past patch path patient pattern pause pay payment peace peak peer penalty " +
  "people pepper per perceive percentage perception perfect perfectly perform " +
  "performance perhaps period permanent permission permit person personal " +
  "personality personally personnel perspective persuade pet phase phenomenon " +
  "philosophy phone photo photograph photographer phrase physical physically " +
  "physician piano pick picture pie piece pile pilot pine pink pipe pitch place " +
  "plan plane planet planning plant plastic plate platform play player please " +
  "pleasure plenty plot plus pocket poem poet poetry point pole police policy " +
  "political politically politician politics poll pollution pool poor pop popular " +
  "population porch port portion portrait portray pose position positive possess " +
  "possibility possible possibly post pot potato potential potentially pound pour " +
  "poverty powder power powerful practical practice pray prayer precisely predict " +
  "prefer preference pregnancy pregnant preparation prepare prescription presence " +
  "present presentation preserve president presidential press pressure pretend " +
  "pretty prevent previous previously price pride priest primarily primary prime " +
  "principal principle print prior priority prison prisoner privacy private " +
  "probably problem procedure proceed process produce producer product production " +
  "profession professional professor profile profit program progress project " +
  "prominent promise promote prompt proof proper properly property proportion " +
  "proposal propose proposed prosecutor prospect protect protection protein " +
  "protest proud prove provide provider province provision psychological " +
  "psychologist psychology public publication publicly publish publisher pull " +
  "punishment purchase pure purpose pursue push put qualify quality quarter " +
  "quarterback question quick quickly quiet quietly quit quite quote race racial " +
  "radical radio rail rain raise range rank rapid rapidly rare rarely rate rather " +
  "rating ratio raw reach react reaction read reader reading ready real reality " +
  "realize really reason reasonable recall receive recent recently recipe " +
  "recognition recognize recommend recommendation record recording recover recovery " +
  "recruit red reduce reduction refer reference reflect reflection reform refugee " +
  "refuse regard regarding regardless regime region regional register regular " +
  "regularly regulate regulation reinforce reject relate relation relationship " +
  "relative relatively relax release relevant relief religion religious rely " +
  "remain remaining remarkable remember remind remote remove repeat repeatedly " +
  "replace reply report reporter represent representation representative " +
  "republican reputation request require requirement research researcher resemble " +
  "reservation resident resist resistance resolution resolve resort resource " +
  "respect respond respondent response responsibility responsible rest restaurant " +
  "restore restriction result retain retire retirement return reveal revenue " +
  "review revolution rhythm rice rich rid ride rifle right ring rise risk river " +
  "road rock role roll romantic roof room root rope rose rough roughly round " +
  "route routine row rub rule run running rural rush russian sacred sad safe " +
  "safety sake salad salary sale sales salt same sample sanction sand satellite " +
  "satisfaction satisfy saturday sauce save saving say scale scandal scared " +
  "scenario scene schedule scheme scholar scholarship school science scientific " +
  "scientist scope score scream screen script sea search season seat second secret " +
  "secretary section sector secure security see seed seek seem segment seize " +
  "select selection self sell senate senator send senior sense sensitive sentence " +
  "separate sequence series serious seriously serve service session set setting " +
  "settle settlement seven several severe sex sexual shade shadow shake shall " +
  "shape share sharp she sheet shelf shell shelter shift shine ship shirt shit " +
  "shock shoe shoot shooting shop shopping shore short shortly shot should " +
  "shoulder shout show shower shrug shut sick side sigh sight sign signal " +
  "signature significance significant significantly silence silent silver similar " +
  "similarly simple simply sin since sing singer single sink sir sister sit site " +
  "situation six size ski skill skin sky slave sleep slice slide slight slightly " +
  "slip slow slowly small smart smell smile smoke smooth snap snow soccer social " +
  "society soft software soil solar soldier solid solution solve some somebody " +
  "somehow someone something sometimes somewhat somewhere son song soon " +
  "sophisticated sorry sort soul sound soup source south southern soviet space " +
  "spanish speak speaker special specialist species specific specifically speech " +
  "speed spend spending spin spirit spiritual split spokesman sport spot spread " +
  "spring square squeeze stability stable staff stage stair stake stand standard " +
  "standing star stare start state statement station statistics status stay steady " +
  "steal steel step stick still stir stock stomach stone stop storage store storm " +
  "story straight strange stranger strategic strategy stream street strength " +
  "strengthen stress stretch strike string strip stroke strong strongly structure " +
  "struggle student studio study stuff stupid style subject submit subsequent " +
  "substance substantial succeed success successful successfully such sudden " +
  "suddenly sue suffer sufficient sugar suggest suggestion suicide suit summer " +
  "summit sun sunday super supply support supporter suppose supposed supreme sure " +
  "surely surface surgery surprise surprised surprising surprisingly surround " +
  "survey survival survive survivor suspect sustain swear sweep sweet swim swing " +
  "switch symbol symptom system table tablespoon tactic tail take tale talent talk " +
  "tall tank tap tape target task taste tax taxpayer tea teach teacher teaching " +
  "team tear teaspoon technical technique technology teen teenager telephone " +
  "telescope television tell temperature temporary ten tend tendency tennis " +
  "tension tent term terms terrible territory terror terrorism terrorist test " +
  "testify testimony testing text than thank thanks that theater their them theme " +
  "themselves then theory therapy there therefore these they thick thin thing " +
  "think thinking third thirty this those though thought thousand threat threaten " +
  "three throat through throughout throw thursday thus ticket tie tight time tiny " +
  "tip tire tired tissue title tobacco today toe together tomato tomorrow tone " +
  "tongue tonight too tool tooth top topic toss total totally touch tough tour " +
  "tourist tournament toward towards tower town toy trace track trade tradition " +
  "traditional traffic tragedy trail train training transfer transform " +
  "transformation transition translate transportation travel treat treatment treaty " +
  "tree tremendous trend trial tribe trick trip troop trouble truck true truly " +
  "trust truth try tube tuesday tunnel turn twelve twenty twice twin two type " +
  "typical typically ugly ultimate ultimately unable uncle under undergo " +
  "understand understanding unfortunately uniform union unique unit united " +
  "universal universe university unknown unless unlike unlikely until unusual up " +
  "upon upper urban urge use used useful user usual usually utility vacation " +
  "valley valuable value variable variation variety various vary vast vegetable " +
  "vehicle venture version versus very vessel veteran via victim victory video " +
  "view viewer village violate violation violence violent virtually virtue virus " +
  "visible vision visit visitor visual vital voice volume volunteer vote voter " +
  "vs vulnerable wage wait wake walk wall wander want war warm warn warning wash " +
  "waste watch water wave way weak wealth wealthy weapon wear weather wedding " +
  "wednesday week weekend weekly weigh weight welcome welfare well west western " +
  "wet whale what whatever wheel when whenever where whereas whether which while " +
  "whisper white who whole whom whose why wide widely widespread wife wild will " +
  "willing win wind window wine wing winner winter wipe wire wisdom wise wish with " +
  "withdraw within without witness woman wonder wonderful wood wooden word work " +
  "worker working works workshop world worried worry worth would wound wrap write " +
  "writer writing wrong yard yeah year yell yellow yes yesterday yet yield you " +
  "young your yours yourself youth zone";

/**
 * Common Chinese Pinyin words, cities, and phrases frequently used in passwords.
 */
const COMMON_PINYIN_WORDS =
  "woaini mima nihao zhongguo beijing shanghai shenzhen guangzhou chengdu hangzhou " +
  "wuhan nanjing tianjin chongqing xian suzhou zhengzhou changsha qingdao dalian " +
  "ningbo xiamen fuzhou kunming harbin shenyang changchun hefei jinana foshan " +
  "dongguan wuxi zhuhai haikou sanya lhasa urumqi taipei hongkong macau xiaoming " +
  "xiaohong xiaohua xiaoli xiaowang xiaozhang zhangsan lisi wangwu zhaoliu baobao " +
  "laopo laogong mama baba yeye nainai gege jiejie didi meimei erzi nver qinai " +
  "kuaile xingfu tiantian kaixin meili jiankang pingan chenggong jiayou dajia " +
  "pengyou tongxue laoshi xuesheng xuexiao daxue zhongxue xiaoxue gongsi qiye " +
  "bangong shouji diannao wangluo anquan denglu zhanghao yonghu guanli ceshi kaifa " +
  "shuju xitong fuwu wangzhan ruanjian yingjian chengxu daima xiangmu chanpin " +
  "sheji yunying shichang xiaoshou caiwu renshi xingzheng kehu dingdan zhifu " +
  "yinhang qianbao zhifubao weixin weibo douyin taobao jingdong baidu tengxun " +
  "alibaba huawei xiaomi lenovo meituan didi bilibili zhihu wangyi souhu xinlang " +
  "chuntian xiatian qiutian dongtian jintian mingtian zuotian xianzai weilai " +
  "meitian yongyuan yibeizi qingchun mengxiang xiwang nuli fendou aixin xihuan " +
  "aini xiangni dengni peini baohu shouhu wenrou keai piaoliang shuaiqi congming " +
  "yangguang weixiao kexue jishu shijie renlei shenghuo gongzuo xuexi yundong " +
  "lvyou meishi yinyue dianying youxi dushu xiezuo huahua sheying kafei naicha " +
  "huoguo shaokao jiaozi miantiao mifan shuiguo pingguo xiangjiao caomei xigua " +
  "xiaomao xiaogou xiongmao laohu shizi daxiang konglong fenghuang qilin " +
  "xingxing yueliang taiyang tiankong dahai shanfeng senlin huayuan caoyuan";

/**
 * Common surnames, months, days, and seasonal terms.
 */
const COMMON_NAMES_AND_DATES =
  "smith johnson williams brown jones garcia miller davis rodriguez martinez " +
  "hernandez lopez gonzalez wilson anderson thomas taylor moore jackson martin " +
  "lee perez thompson white harris sanchez clark ramirez lewis robinson walker " +
  "young allen king wright scott torres nguyen hill flores green adams nelson " +
  "baker hall rivera campbell mitchell carter roberts zhang wang chen yang huang " +
  "zhou wu xu sun hu zhu gao lin guo luo liang song zheng xie han tang feng yu " +
  "dong xiao cheng cao yuan deng xu fu shen zeng peng lu su jiang cai jia ding wei " +
  "xue ye yan pan du dai xia zhong tian ren fan fang shi yao tan sheng zou xiong " +
  "jin qiu hou shao meng long wan duan lei qian tang yin liu qin " +
  "january february march april may june july august september october november december " +
  "jan feb mar apr jun jul aug sep sept oct nov dec " +
  "monday tuesday wednesday thursday friday saturday sunday mon tue wed thu fri sat sun";

function insertList(
  map: Map<string, WeakDictionaryEntry>,
  raw: string,
  source: DictionarySource,
  rankOffset: number,
): void {
  const words = raw.split(/\s+/);
  let rank = rankOffset;
  for (let i = 0; i < words.length; i++) {
    const w = words[i].trim().toLowerCase();
    if (w.length < 3) continue;
    rank++;
    const existing = map.get(w);
    if (!existing || rank < existing.rank) {
      map.set(w, { rank, source });
    }
  }
}

export function buildWeakDictionaryMap(): ReadonlyMap<
  string,
  WeakDictionaryEntry
> {
  const map = new Map<string, WeakDictionaryEntry>();
  insertList(map, TOP_LEAKED_PASSWORDS, "leaked", 0);
  insertList(map, COMMON_PINYIN_WORDS, "pinyin", 500);
  insertList(map, COMMON_NAMES_AND_DATES, "name-date", 800);
  insertList(map, COMMON_ENGLISH_WORDS, "english", 1200);
  return map;
}
