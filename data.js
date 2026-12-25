// 拜科努尔 (BAIKONUR 1979–1991) 静态游戏数据定义
// 依据 timeline&endings.txt 与 BKNR科技树.html 全面重构（156个月 · 4门类39科技 · 7结局）

window.BAIKONUR_DATA = {
  TOTAL_MONTHS: 156, // 1979.01 -> 1991.12 (每月一回合，共13年)

  TECH_CATEGORIES: [
    { id: "base", name: "基础技术（工艺 / 动力 / 飞船 / 空间站 / 登月 / 火星 / 星阶）", short: "基础技术" },
    { id: "biz", name: "太空商业（墨晶 / 材料 / 舞蹈 / 旅游 / 贝洛伯格）", short: "太空商业" },
    { id: "deep", name: "深空探索（金星 / 核电池测控网 / 海燕光帆）", short: "深空探索" },
    { id: "mil", name: "军事航天（侦察 / 反卫星 / 极地 / 渔夫 / 剑龙）", short: "军事航天" }
  ],

  // 4门类 × 39个科技节点（含 mapCol/mapRow 供研发部 2D 科技树地图排布）
  TECHS: {
    // ================= 一、基础技术 (21节点, mapCol 1..3) =================
    B_CRAFT1: {
      id: "B_CRAFT1", cat: "base", tier: 1, mapCol: 1, mapRow: 1, name: "工艺改良 1",
      months: 3, upkeepPerM: 0.7, prereqs: [],
      effect: "合金燃料技术改进：全系发射成本 -20 万卢布，发射成功率 +2%。"
    },
    B_SOYUZ_T: {
      id: "B_SOYUZ_T", cat: "base", tier: 1, mapCol: 2, mapRow: 1, name: "联盟飞船换代（联盟-T）",
      months: 4, upkeepPerM: 0.9, prereqs: [],
      effect: "载人乘组从 2 人升至 3 人，载人飞行成功率 +3%、对接容错提高。"
    },
    B_PROTON_K: {
      id: "B_PROTON_K", cat: "base", tier: 2, mapCol: 1, mapRow: 2, name: "质子-K 深空升级",
      months: 4, upkeepPerM: 1.0, prereqs: ["B_CRAFT1"],
      effect: "解锁重型深空探测与大型舱段发射能力，是商业“墨晶”与空间站的前置。"
    },
    B_ENG1: {
      id: "B_ENG1", cat: "base", tier: 2, mapCol: 2, mapRow: 2, name: "发动机设计 1",
      months: 4, upkeepPerM: 1.0, prereqs: ["B_CRAFT1", "B_SOYUZ_T"],
      effect: "主发动机优化：全系发射成本 -20 万卢布，发射成功率 +3%。"
    },
    B_SALYUT7: {
      id: "B_SALYUT7", cat: "base", tier: 3, mapCol: 1, mapRow: 3, name: "多对接口核心舱（礼炮 7 号级）",
      months: 5, upkeepPerM: 1.3, prereqs: ["B_PROTON_K"],
      effect: "解锁部署“礼炮7号”、6个月+长期驻留奖励与商业材料实验。"
    },
    B_CRAFT2: {
      id: "B_CRAFT2", cat: "base", tier: 3, mapCol: 2, mapRow: 3, name: "工艺改良 2",
      months: 4, upkeepPerM: 1.1, prereqs: ["B_PROTON_K", "B_ENG1"],
      effect: "推进剂储箱与结构减重：全系发射成本 -30 万卢布，发射成功率 +3%。"
    },
    B_ENERGIA: {
      id: "B_ENERGIA", cat: "base", tier: 4, mapCol: 2, mapRow: 4, name: "能源号（Energia）原型验证",
      months: 6, upkeepPerM: 2.2, prereqs: ["B_CRAFT2"],
      effect: "超重型运载验证：200号重型发射成本 -50 万卢布、成功率 +4%（在研期间开销较高）。"
    },
    B_ENG2: {
      id: "B_ENG2", cat: "base", tier: 5, mapCol: 2, mapRow: 5, name: "发动机设计 2",
      months: 5, upkeepPerM: 1.3, prereqs: ["B_ENERGIA"],
      effect: "大推力液氧煤油/氢氧循环优化：全系发射成本 -30 万卢布，成功率 +3%。"
    },
    B_MIR: {
      id: "B_MIR", cat: "base", tier: 5, mapCol: 1, mapRow: 5, name: "大型轨道组装平台（和平号）",
      months: 6, upkeepPerM: 1.7, prereqs: ["B_SALYUT7", "B_ENERGIA"],
      effect: "解锁部署“和平号”空间站，驻留收益延长并解锁“舞蹈”商业轨道驻留。"
    },
    B_BURAN: {
      id: "B_BURAN", cat: "base", tier: 6, mapCol: 1, mapRow: 6, name: "暴风雪航天飞机原型验证",
      months: 6, upkeepPerM: 2.6, prereqs: ["B_ENG2"],
      effect: "解锁“暴风雪联合系统试飞”（高风险高成本）；试飞成功后载人容量升至 4 人、成功率 +4%！"
    },
    B_NR: {
      id: "B_NR", cat: "base", tier: 6, mapCol: 2, mapRow: 6, name: "NR 火箭原型验证",
      months: 6, upkeepPerM: 2.0, prereqs: ["B_ENG2", "B_MIR"],
      effect: "新一代超重型火箭：重型发射成本 -60 万卢布，成功率 +4%。"
    },
    B_MOON: {
      id: "B_MOON", cat: "base", tier: 7, mapCol: 3, mapRow: 7, name: "载人登月计划",
      months: 6, upkeepPerM: 2.2, prereqs: ["B_NR"],
      effect: "解锁“载人登月行动”（高风险大成本，成功后获巨额声望并解锁绕火飞船前置）。"
    },
    B_CRAFT3: {
      id: "B_CRAFT3", cat: "base", tier: 7, mapCol: 2, mapRow: 7, name: "工艺改良 3",
      months: 5, upkeepPerM: 1.4, prereqs: ["B_NR"],
      effect: "高比冲推进与热防护改进：全系发射成本 -30 万卢布，成功率 +3%。"
    },
    B_BURAN2: {
      id: "B_BURAN2", cat: "base", tier: 8, mapCol: 1, mapRow: 8, name: "暴风雪航天飞机改进",
      months: 5, upkeepPerM: 1.8, prereqs: ["B_BURAN", "B_CRAFT3"], reqMission: "buranFlown",
      effect: "（前置：需完成暴风雪联合试飞）载人飞行成功率再 +5%，解锁实验性太空旅游前置。"
    },
    B_ENG3: {
      id: "B_ENG3", cat: "base", tier: 8, mapCol: 2, mapRow: 8, name: "发动机设计 3",
      months: 5, upkeepPerM: 1.6, prereqs: ["B_CRAFT3"],
      effect: "闭式循环终极推进调校：全系发射成本 -40 万卢布，成功率 +4%。"
    },
    B_SIGMA: {
      id: "B_SIGMA", cat: "base", tier: 9, mapCol: 2, mapRow: 9, name: "西格玛号火箭原型验证",
      months: 7, upkeepPerM: 2.4, prereqs: ["B_ENG3"],
      effect: "重型百吨级运载平台：重型发射成本 -80 万卢布，成功率 +5%。"
    },
    B_MARS_SHIP: {
      id: "B_MARS_SHIP", cat: "base", tier: 10, mapCol: 1, mapRow: 10, name: "绕火飞船研究",
      months: 6, upkeepPerM: 2.2, prereqs: ["B_SIGMA", "B_MOON"], reqMission: "deepProbeDone",
      effect: "（前置：需完成火星轨道器/绕日探针发射）解锁“载人绕火飞行”，成功后获大量声望。"
    },
    B_VICTORY: {
      id: "B_VICTORY", cat: "base", tier: 10, mapCol: 3, mapRow: 10, name: "新一代空间站（胜利号）",
      months: 7, upkeepPerM: 2.2, prereqs: ["B_SIGMA"],
      effect: "解锁部署“胜利号”巨型空间站，驻留收益大增（同时是星阶与剑龙前置）。"
    },
    B_CRAFT_ULT: {
      id: "B_CRAFT_ULT", cat: "base", tier: 10, mapCol: 2, mapRow: 10, name: "终极工艺改良",
      months: 7, upkeepPerM: 2.0, prereqs: ["B_SIGMA"],
      effect: "新型复合材料与高能燃料：全系发射成本 -100 万卢布，成功率大幅 +6%！"
    },
    B_MARS_LAND: {
      id: "B_MARS_LAND", cat: "base", tier: 11, mapCol: 1, mapRow: 11, name: "载人登陆火星“新边疆”计划",
      months: 8, upkeepPerM: 3.0, prereqs: ["B_MARS_SHIP", "B_CRAFT_ULT"], reqMission: "marsOrbitDone",
      effect: "（前置：需完成绕火飞行）解锁终极行动：载人登陆火星！成功后达成 ED4《人类的又一大步》。"
    },
    B_ELEVATOR: {
      id: "B_ELEVATOR", cat: "base", tier: 11, mapCol: 3, mapRow: 11, name: "建造太空电梯“星阶”计划",
      months: 9, upkeepPerM: 3.2, prereqs: ["B_VICTORY", "B_CRAFT_ULT"],
      effect: "解锁终极工程：建造太空电梯“星阶”！无发射炸毁风险但建造成本极大，成功后达成 ED5《让巴别塔不再遗憾》。"
    },

    // ================= 二、太空商业 (6节点, mapCol 0) =================
    C_MOJING: {
      id: "C_MOJING", cat: "biz", tier: 3, mapCol: 0, mapRow: 3, name: "“墨晶”计划",
      months: 4, upkeepPerM: 0.8, prereqs: ["B_PROTON_K"],
      effect: "解锁 200 号工位“质子商业重型卫星代工”，是后期最稳定的高额创汇来源。"
    },
    C_MAT_EXP: {
      id: "C_MAT_EXP", cat: "biz", tier: 4, mapCol: 0, mapRow: 4, name: "轨道商业材料实验计划",
      months: 4, upkeepPerM: 1.0, prereqs: ["C_MOJING", "B_SALYUT7"],
      effect: "空间站载人驻留附带微重力商业制药/晶体实验，商业代工与驻留外汇收益 +25%。"
    },
    C_DANCE: {
      id: "C_DANCE", cat: "biz", tier: 6, mapCol: 0, mapRow: 6, name: "“舞蹈”计划（商业轨道驻留）",
      months: 5, upkeepPerM: 1.2, prereqs: ["C_MAT_EXP", "B_MIR"],
      effect: "解锁商业轨道驻留：其他国家可付费将航天员送入和平号/胜利号，大幅增加载人外汇收入。"
    },
    C_SHUTTLE_BIZ: {
      id: "C_SHUTTLE_BIZ", cat: "biz", tier: 7, mapCol: 0, mapRow: 7, name: "航天飞机商业载荷",
      months: 5, upkeepPerM: 1.3, prereqs: ["B_BURAN"],
      effect: "解锁 1 号工位“航天飞机商业载荷”发射，大幅提高国际商业代工外汇收益。"
    },
    C_TOURISM: {
      id: "C_TOURISM", cat: "biz", tier: 9, mapCol: 0, mapRow: 9, name: "实验性太空旅游",
      months: 5, upkeepPerM: 1.4, prereqs: ["C_DANCE", "B_BURAN2"],
      effect: "向西方富豪与机构开放轨道观光席位，每次商业轨道驻留外汇收益再次暴涨！"
    },
    C_BELOBOG: {
      id: "C_BELOBOG", cat: "biz", tier: 11, mapCol: 0, mapRow: 11, name: "终极商业项目“贝洛伯格”空天飞机",
      months: 8, upkeepPerM: 2.8, prereqs: ["C_TOURISM", "B_CRAFT_ULT"],
      effect: "解锁“贝洛伯格”号商业空天飞机首航！成功后达成 ED3《星星与黄金》。"
    },

    // ================= 三、深空探索 (6节点, mapCol 4) =================
    D_VENERA: {
      id: "D_VENERA", cat: "deep", tier: 2, mapCol: 4, mapRow: 2, name: "金星大气与耐高温着陆器",
      months: 4, upkeepPerM: 0.9, prereqs: ["B_CRAFT1"],
      effect: "解锁“金星-13/14 全景传图”发射任务，成功后声望提升且科研拨款 +40 万卢布/月。"
    },
    D_NUCLEAR1: {
      id: "D_NUCLEAR1", cat: "deep", tier: 3, mapCol: 4, mapRow: 3, name: "深空核电池与测控网升级 1",
      months: 5, upkeepPerM: 1.2, prereqs: ["B_PROTON_K", "B_ENG1", "D_VENERA"],
      effect: "解锁“火星轨道器与绕日太阳探测器”发射，减少深空失联风险，成功后科研拨款 +40 万卢布/月。"
    },
    D_NUCLEAR2: {
      id: "D_NUCLEAR2", cat: "deep", tier: 5, mapCol: 4, mapRow: 5, name: "深空核电池与测控网升级 2",
      months: 5, upkeepPerM: 1.4, prereqs: ["D_NUCLEAR1", "B_ENERGIA"],
      effect: "解锁“土星探测器”发射，进一步降低深空失联率，成功后科研拨款 +40 万卢布/月。"
    },
    D_NUCLEAR3: {
      id: "D_NUCLEAR3", cat: "deep", tier: 7, mapCol: 4, mapRow: 7, name: "深空核电池与测控网升级 3",
      months: 6, upkeepPerM: 1.6, prereqs: ["D_NUCLEAR2", "B_NR"],
      effect: "解锁“天王星探测器”远日点探测发射，成功后声望大涨且科研拨款 +50 万卢布/月。"
    },
    D_NUCLEAR4: {
      id: "D_NUCLEAR4", cat: "deep", tier: 10, mapCol: 4, mapRow: 10, name: "深空核电池与测控网升级 4",
      months: 6, upkeepPerM: 1.8, prereqs: ["D_NUCLEAR3", "B_SIGMA"],
      effect: "解锁“海王星探测器”发射，减少太阳系边缘失联风险，成功后科研拨款 +50 万卢布/月。"
    },
    D_PETREL: {
      id: "D_PETREL", cat: "deep", tier: 11, mapCol: 4, mapRow: 11, name: "终极深空探索计划“海燕”",
      months: 8, upkeepPerM: 2.6, prereqs: ["D_NUCLEAR4", "B_CRAFT_ULT"], reqMission: "deepProbeDone",
      effect: "（前置：需完成发射火星/绕日太阳探测器）解锁太阳光帆探测器“海燕”发射！成功后达成 ED6《探索有始无终》。"
    },

    // ================= 四、军事航天 (6节点, mapCol 5) =================
    M_RECON: {
      id: "M_RECON", cat: "mil", tier: 3, mapCol: 5, mapRow: 3, name: "新一代军用侦察/通信卫星",
      months: 4, upkeepPerM: 0.9, prereqs: ["B_ENG1"],
      effect: "增加国防部每月固定军工补贴 +90 万卢布（1989 撤军后补贴会减半）。"
    },
    M_ASAT: {
      id: "M_ASAT", cat: "mil", tier: 4, mapCol: 5, mapRow: 4, name: "反卫星拦截器测试（冷战响应）",
      months: 5, upkeepPerM: 1.2, prereqs: ["M_RECON", "B_CRAFT2"],
      effect: "解锁反卫星实弹测试，大幅讨好军方；但加剧西方制裁导致商业外汇收益下降。"
    },
    M_POLYUS1: {
      id: "M_POLYUS1", cat: "mil", tier: 6, mapCol: 5, mapRow: 6, name: "“极地一号”军事武装卫星研发",
      months: 6, upkeepPerM: 1.5, prereqs: ["M_ASAT", "B_MIR"],
      effect: "军方好感 +12、补贴 +100 万卢布/月；但西方严厉制裁导致商业外汇收益进一步暴跌。"
    },
    M_POLYUS5: {
      id: "M_POLYUS5", cat: "mil", tier: 7, mapCol: 5, mapRow: 7, name: "“极地五号”军事武装卫星研发",
      months: 6, upkeepPerM: 1.8, prereqs: ["M_POLYUS1", "B_NR"],
      effect: "军方好感 +14、补贴 +120 万卢布/月；警告：将彻底激怒西方，导致所有商业运载项目彻底停摆！"
    },
    M_FISHER: {
      id: "M_FISHER", cat: "mil", tier: 9, mapCol: 5, mapRow: 9, name: "“渔夫”军事武装卫星研发",
      months: 6, upkeepPerM: 2.0, prereqs: ["M_POLYUS5", "B_ENG3"],
      effect: "军方好感 +15、补贴 +150 万卢布/月；警告：将招致全面金融封锁，导致外汇兑换与进口完全不可用！"
    },
    M_STEGOSAUR: {
      id: "M_STEGOSAUR", cat: "mil", tier: 11, mapCol: 5, mapRow: 11, name: "终极军事项目“剑龙”天基武器系统",
      months: 8, upkeepPerM: 2.8, prereqs: ["M_FISHER", "B_VICTORY"],
      effect: "解锁“剑龙”天基武器系统在轨部署！成功后达成 ED7《赤色天穹》。"
    }
  },

  // 4类航天员职能池
  COSMONAUT_ROLES: [
    {
      id: "veteran",
      name: "老派试飞员 / 指挥官",
      poolLabel: "军方背景 · 精锐 2 组",
      cost: 0.3,
      summary: "手动对接与突发危机处置成功率 +8%（礼炮救险核心）；危机时有概率手动挽回乘组。"
    },
    {
      id: "engineer",
      name: "总设计师局工程师",
      poolLabel: "ОКБ-1 技术骨干",
      cost: 0.3,
      summary: "空间站维修（恢复轨道状态 +15%）与在轨科研收益加成；延长空间站寿命核心。"
    },
    {
      id: "interkosmos",
      name: "国际合作宇航员（外交牌）",
      poolLabel: "东欧/古巴/越南/印度/商业客座",
      cost: 0,
      summary: "合作国分摊经费：任务成功额外获声望 +2 与外汇 +80 万美元（“舞蹈”与旅游后大幅提高）；失败丢大脸！"
    },
    {
      id: "reserve",
      name: "新生代预备役 / 医学科研员",
      poolLabel: "青年梯队 · 培养成本极低",
      cost: 0,
      summary: "无额外津贴支出，耐受长期驻留消耗，保证基础编队顺畅（1982审计裁员时可裁撤省钱）。"
    }
  ],

  // 1号工位（加加林发射台）可选任务
  PAD1_MISSIONS: [
    {
      id: "p1_standby",
      name: "工位常规值班待命",
      tag: "待命", tagClass: "tag-mnt",
      cost: 0.4, manned: false,
      desc: "本月不安排发射，支付最低值守能耗，1号工位可靠度微弱恢复 +1%。"
    },
    {
      id: "p1_maint",
      name: "工位停飞大修与检修",
      tag: "维护", tagClass: "tag-mnt",
      cost: 1.4, manned: false,
      desc: "彻底排查联盟火箭管路阀门与逃逸塔，1号工位可靠度恢复 +10%。"
    },
    {
      id: "p1_soyuz_station",
      name: "空间站载人驻留 / 商业客座",
      tag: "政绩", tagClass: "tag-pol",
      cost: 2.4, manned: true,
      desc: "向在轨空间站运送乘组。巩固声望并防止停飞问责；解锁“舞蹈/太空旅游”后可赚取高额商业外汇！"
    },
    {
      id: "p1_progress",
      name: "进步号无人货运补给",
      tag: "维稳", tagClass: "tag-mnt",
      cost: 1.8, manned: false,
      desc: "自动向空间站补给燃料、氧气与胶片，空间站健康度 +22%，可靠度较高。"
    },
    {
      id: "p1_mil_sat",
      name: "军用战术侦察卫星发射",
      tag: "军令", tagClass: "tag-mil",
      cost: 2.0, manned: false,
      desc: "完成国防部本年度侦察/通信指标，提升军方好感并获军工奖补。"
    },
    {
      id: "p1_biz_light",
      name: "商业气象 / 轻型通信代工",
      tag: "挣钱", tagClass: "tag-biz",
      cost: 2.0, manned: false, isCommercial: true,
      desc: "承接外部轻型卫星载荷。赚取外汇；若失败将赔付 300 万美元违约金并停飞（“极地五号”后停摆）。"
    },
    {
      id: "p1_shuttle_biz",
      name: "暴风雪商业载荷专列",
      tag: "商业", tagClass: "tag-biz",
      cost: 3.0, manned: false, reqTech: "C_SHUTTLE_BIZ", isCommercial: true,
      desc: "用航天飞机承运高附加值商业载荷，单次可获较高外汇收益（“极地五号”后停摆）。"
    }
  ],

  // 200号重型工位（质子 / 能源 / NR / 西格玛综合体）可选任务
  PAD2_MISSIONS: [
    {
      id: "p2_standby",
      name: "重型工位常规待命",
      tag: "待命", tagClass: "tag-mnt",
      cost: 0.5, manned: false,
      desc: "支付塔架恒温除湿基本值守费，维持重型工位待命状态，可靠度 +1%。"
    },
    {
      id: "p2_maint",
      name: "重型发射台大修与试车",
      tag: "维护", tagClass: "tag-mnt",
      cost: 1.8, manned: false,
      desc: "对200号工位推进剂加注塔深度检修，可靠度恢复 +12%。"
    },
    {
      id: "p2_biz_heavy",
      name: "质子号重型商业卫星代工",
      tag: "挣钱", tagClass: "tag-biz",
      cost: 3.6, manned: false, reqTech: "C_MOJING", isCommercial: true,
      desc: "【墨晶计划】高额商业外汇单（磨损工位 -6%）；失败赔付 500 万美元违约金并停飞 3 月（“极地五号”后停摆）。"
    },
    {
      id: "p2_salyut7",
      name: "发射“礼炮 7 号”核心舱",
      tag: "政绩", tagClass: "tag-pol",
      cost: 5.0, manned: false, reqTech: "B_SALYUT7", uniqueFlag: "salyut7Deployed",
      desc: "【里程碑】替换礼炮6号，解锁6个月+长驻奖励与轨道材料实验。"
    },
    {
      id: "p2_mir",
      name: "发射“和平号”轨道组装平台",
      tag: "政绩", tagClass: "tag-pol",
      cost: 7.5, manned: false, reqTech: "B_MIR", uniqueFlag: "mirDeployed",
      desc: "【里程碑】大型模块化空间站入轨！大幅提升驻留声望并开启商业轨道驻留。"
    },
    {
      id: "p2_victory",
      name: "发射“胜利号”新一代空间站",
      tag: "里程碑", tagClass: "tag-pol",
      cost: 10.5, manned: false, reqTech: "B_VICTORY", uniqueFlag: "victoryDeployed",
      desc: "【里程碑】巨型空间站入轨，声望暴涨 +18，在轨商业与科研收益再上台阶。"
    },
    {
      id: "p2_buran_test",
      name: "暴风雪号联合系统首飞验证",
      tag: "里程碑", tagClass: "tag-pol",
      cost: 8.5, manned: false, reqTech: "B_BURAN", uniqueFlag: "buranFlown",
      desc: "【高风险】骑在能源号背上试飞暴风雪号！成功后载人容量升至 4 人、声望 +18，解锁后续改进。"
    },
    {
      id: "p2_venera",
      name: "金星-13/14 全景着陆探测器",
      tag: "深空", tagClass: "tag-sci",
      cost: 3.8, manned: false, reqTech: "D_VENERA", uniqueFlag: "veneraDone",
      desc: "【深空里程碑】传回460℃金星彩色全景图，声望 +10 且科研拨款 +0.4/月。"
    },
    {
      id: "p2_mars_sun",
      name: "火星轨道器 & 绕日太阳探测器",
      tag: "深空", tagClass: "tag-sci",
      cost: 4.8, manned: false, reqTech: "D_NUCLEAR1", uniqueFlag: "deepProbeDone",
      desc: "【深空里程碑】向火星与近日点进发！声望 +12，解锁“绕火飞船”与“海燕”终极前置。"
    },
    {
      id: "p2_saturn",
      name: "“土星”巨行星深空探测器",
      tag: "深空", tagClass: "tag-sci",
      cost: 5.5, manned: false, reqTech: "D_NUCLEAR2", uniqueFlag: "saturnDone",
      desc: "【深空里程碑】穿越小行星带直抵土星环，声望 +12，科研拨款 +0.4/月。"
    },
    {
      id: "p2_uranus",
      name: "“天王星”冰巨星探测器",
      tag: "深空", tagClass: "tag-sci",
      cost: 6.2, manned: false, reqTech: "D_NUCLEAR3", uniqueFlag: "uranusDone",
      desc: "【深空里程碑】造访冰冷侧卧的天王星，声望 +14，科研拨款 +0.5/月。"
    },
    {
      id: "p2_neptune",
      name: "“海王星”太阳系边缘探测器",
      tag: "深空", tagClass: "tag-sci",
      cost: 7.0, manned: false, reqTech: "D_NUCLEAR4", uniqueFlag: "neptuneDone",
      desc: "【深空里程碑】抵达太阳系已知最远巨行星，声望 +16，科研拨款 +0.5/月。"
    },
    {
      id: "p2_moon",
      name: "载人登月行动（重拾红色月面）",
      tag: "壮举", tagClass: "tag-pol",
      cost: 9.5, manned: false, reqTech: "B_MOON", uniqueFlag: "moonDone",
      desc: "【高风险大成本】将苏联宇航员送上月球！成功后声望 +20、获巨额历史威望。"
    },
    {
      id: "p2_mars_orbit",
      name: "载人绕火星轨道飞行",
      tag: "壮举", tagClass: "tag-sci",
      cost: 11.0, manned: false, reqTech: "B_MARS_SHIP", uniqueFlag: "marsOrbitDone",
      desc: "【高风险大成本】人类首次载人飞抵火星轨道！声望 +22，并解锁载人登陆火星前置。"
    },
    {
      id: "p2_asat",
      name: "反卫星拦截器轨道实弹测试",
      tag: "军令", tagClass: "tag-mil",
      cost: 3.0, manned: false, reqTech: "M_ASAT",
      desc: "回应“星球大战”与军方高压。军方好感 +10、补贴 +2.0，但会进一步招致西方制裁。"
    }
  ],

  // 0号终极工程专属发射槽（5大终极结局工程单开一槽）
  ULT_MISSIONS: [
    {
      id: "ult_none",
      name: "暂不启动终极工程（待命）",
      tag: "待命", tagClass: "tag-mnt",
      cost: 0.0, manned: false,
      desc: "本月不调度任何终极工程发射或建造（0 卢布支出），保留预算推进常规项目与科技研发。"
    },
    {
      id: "p2_ult_belobog",
      name: "“贝洛伯格”空天飞机商业首航",
      tag: "ED3 商业", tagClass: "tag-biz",
      cost: 13.0, manned: false, reqTech: "C_BELOBOG", isCommercial: true,
      desc: "商业路线终极工程！成功起降并完成商业首航即可达成 ED3《星星与黄金》。"
    },
    {
      id: "p2_ult_mars_land",
      name: "“新边疆”载人登陆火星行动",
      tag: "ED4 征服", tagClass: "tag-sci",
      cost: 16.0, manned: false, reqTech: "B_MARS_LAND",
      desc: "征服路线终极工程！高风险高成本，成功踏上红色星球即可达成 ED4《人类的又一大步》。"
    },
    {
      id: "p2_ult_elevator",
      name: "“星阶”太空电梯主体合龙",
      tag: "ED5 最好", tagClass: "tag-pol",
      cost: 28.0, manned: false, reqTech: "B_ELEVATOR", guaranteedSuccess: true,
      desc: "最好路线终极工程！无发射爆炸风险，但耗资极巨（2800 万卢布），建成即达成 ED5《让巴别塔不再遗憾》。"
    },
    {
      id: "p2_ult_petrel",
      name: "“海燕”太阳光帆恒星际探测",
      tag: "ED6 探索", tagClass: "tag-sci",
      cost: 14.0, manned: false, reqTech: "D_PETREL",
      desc: "探索路线终极工程！飞出日球层顶奔向深空星海，成功即达成 ED6《探索有始无终》。"
    },
    {
      id: "p2_ult_stegosaur",
      name: "“剑龙”天基武器系统部署",
      tag: "ED7 军事", tagClass: "tag-mil",
      cost: 15.0, manned: false, reqTech: "M_STEGOSAUR",
      desc: "军事路线终极工程！重塑轨道力量天平，成功部署即达成 ED7《赤色天穹》。"
    }
  ],

  // 7个结局印章档案元数据（ED1–ED7）
  ENDINGS: {
    ed1_collapse: {
      id: "ed1_collapse",
      code: "ED1",
      order: "ED1 · 最坏结局",
      title: "《直到大厦崩塌》",
      seal: "✖ 大厦崩塌",
      sealClass: "seal-audit",
      subtitle: "破产清算 / 审计落马 / 支持率崩盘",
      image: "picture/ED/ED1.jpg",
      imageCaption: "档案影像附件 · ED1 直到大厦崩塌",
      source: "【俄罗斯红星电视台：人物访谈记录 2011-3-9】",
      prose:
        "记者：所以，你认为是什么因素阻止了您这样的优秀航天员重返太空呢？\n" +
        "谢尔盖（功勋航天员）：嗯，这个问题不太好回答。我印象里飞行任务从80年代才开始减少，任务配置也越来越简陋。我觉得财政部门对航天项目资源倾斜的减少是主要因素吧，当然有不少发射台都被军事卫星和代工项目占据了，嗯，也是个原因。\n" +
        "记者：您认为，上世纪末发射场频繁的管理层人员调整是否是一个原因呢？\n" +
        "谢尔盖：唔，我记得，那10年间发射场至少换了5个总负责人。这个问题我不好回答，他们中的某些人还是很有才干的，仅仅因为一些小错误，财务状况不好看，或者有些发射任务出了问题。但说实话，拜科努尔不是什么敛财或者镀金的好地方，就是冲这一点我才离开莫斯科来这里工作。哼，相比克里姆林宫里的那些人，发射场的人犯的错根本不算什么。更何况……\n" +
        "记者：（关闭摄像机）",
      eval: "评语：一次平凡的人事罢免。"
    },
    ed2_end_history: {
      id: "ed2_end_history",
      code: "ED2",
      order: "ED2 · 一般结局",
      title: "《历史终结论？》",
      seal: "◐ 历史终结",
      sealClass: "seal-dusk",
      subtitle: "平庸守成至 1991 年解体",
      image: "picture/ED/ED2.jpg",
      imageCaption: "档案影像附件 · ED2 历史终结论？",
      source: "【俄罗斯中学历史课本 第五册 46页】",
      prose:
        "……苏联解体使得各部门经历了一段短暂的混乱时期。各部门的增减，加盟国的独立等更是加剧了这一情况……不过混乱并不是这一时期的唯一旋律，各部门和平的过渡景象还是令人欣喜。\n" +
        "拜科努尔发射场位于今哈萨克斯坦共和国境内，曾是苏联最重要的航天工业基地和发射中心。《阿拉木图宣言》签署后，原加盟国哈萨克斯坦获得独立，而原来庞大的苏联航天系统组成了独联体航空工业委员会。在委员会和哈萨克斯坦的共同努力下，拜科努尔发射场和平安稳的过渡为独联体航天联盟的主要发射场，为俄罗斯和哈萨克斯坦等国发射了大量的军用、民用、科学航天器。这离不开全体航天工作者的努力。如今，这座发射场已经正式退休……",
      eval: "评语：使命会终结，历史会永存。"
    },
    ed3_stars_gold: {
      id: "ed3_stars_gold",
      code: "ED3",
      order: "ED3 · 商业结局",
      title: "《星星与黄金》",
      seal: "✦ 星星与黄金",
      sealClass: "seal-gold",
      subtitle: "太空商业路线｜“贝洛伯格”号空天飞机首航",
      image: "picture/ED/ED3.jpg",
      imageCaption: "档案影像附件 · ED3 星星与黄金",
      source: "【经济学人：商业航天——21世纪的豪华游艇】",
      prose:
        "……出人意料的是，当前世界最成功的商业航天项目，竟脱胎于苏联的航天部门。“贝洛伯格”号空天飞机，看起来就像是波音737或者A320这种客机机体配上航天飞机的三角翼。这款产品不同于之前所有的苏联工业产品，它没有夸张的参数，没有大推力发动机，没有最快的速度，没有夸张的运载能力。\n" +
        "它有什么？它是世界上性价比最高的航天器，其进行一次经典观光项目“飞跃卡门线”所需的综合燃油成本仅仅相当于波音747客机进行一次莫斯科-纽约的往返飞行。它的内部观光仓即使芝加哥最好的酒店看到也感到相形见绌，融合了古典主义和构成主义的奢华设计辅以慷慨的材料构成，完美戳中新贵人士的喜好。更不必提太空景观本身的震撼……主导这个项目的航天负责人绝对是一个经商天才。",
      eval: "评语：卢布的胜利，不错。"
    },
    ed4_giant_leap: {
      id: "ed4_giant_leap",
      code: "ED4",
      order: "ED4 · 征服结局",
      title: "《人类的又一大步》",
      seal: "★ 又一大步",
      sealClass: "seal-mars",
      subtitle: "载人征服路线｜“新边疆”载人登陆火星",
      image: "picture/ED/ED4.jpg",
      imageCaption: "档案影像附件 · ED4 人类的又一大步",
      source: "【地火连线 拜科努尔-火星登陆仓】",
      prose:
        "地面控制站：瓦利娅同志，收到请回复。\n" +
        "瓦利娅（登陆火星宇航员）：塔台，我已做好火星表面降落准备。\n" +
        "地面控制站：瓦利娅同志，请再次检查减速伞释放系统，登陆仓燃料储备。\n" +
        "瓦利娅：塔台，我已检查，一切正常。\n" +
        "地面控制站：收到，瓦利娅同志，请待命。\n" +
        "地面控制站：瓦利娅同志，作为第一个登陆火星的人类，你想好踩到火星地表的那一刻要说什么了吗。\n" +
        "瓦利娅：（笑）嗯，我想想，“这是人类的又一大步”，这句怎么样？\n" +
        "地面控制站：收到，瓦利娅同志，有点缺乏新意，但也不错。",
      eval: "评语：她的一小步，人类的又一大步"
    },
    ed5_babel: {
      id: "ed5_babel",
      code: "ED5",
      order: "ED5 · 最好结局",
      title: "《让巴别塔不再遗憾》",
      seal: "♛ 巴别星阶",
      sealClass: "seal-star",
      subtitle: "人类基建巅峰｜“星阶”太空电梯建成",
      image: "picture/ED/ED5.jpg",
      imageCaption: "档案影像附件 · ED5 让巴别塔不再遗憾",
      source: "【圣经 创世纪 11】",
      prose:
        "那时，全地只有一种语言，都说一样的话。他们向东迁移的时候，在示拿地找到一片平原，就住在那里。他们彼此商量说：“来，让我们来做砖，把砖烧透了。”他们就拿砖当石头，又拿柏油当泥浆。他们说：“来，让我们建造一座城和一座塔，塔顶通天。我们要为自己立名，免得我们分散在全地面上。”\n" +
        "耶和华降临，要看世人所建造的城和塔。耶和华说：“看哪，他们成了同一个民族，都有一样的语言。这只是他们开始做的事，现在他们想要做的任何事，就没有什么可拦阻他们了。来，我们下去，在那里变乱他们的语言，使他们彼此语言不通。”于是耶和华使他们从那里分散在全地面上；他们就停止建造那城了。因为耶和华在那里变乱了全地的语言，把人从那里分散在全地面上，所以那城名叫巴别。",
      eval: "评语：通天巨塔的第一块砖叫勇气，最后一块叫团结。"
    },
    ed6_exploration: {
      id: "ed6_exploration",
      code: "ED6",
      order: "ED6 · 探索结局",
      title: "《探索有始无终》",
      seal: "☄ 探索无终",
      sealClass: "seal-deep",
      subtitle: "深空科学路线｜“海燕”太阳光帆远征",
      image: "picture/ED/ED6.jpg",
      imageCaption: "档案影像附件 · ED6 探索有始无终",
      source: "【海燕 高尔基】",
      prose:
        "一堆堆乌云，像青色的火焰，在无底的大海上燃烧。大海抓住闪电的箭光，把它们熄灭在自己的深渊里。这些闪电的影子，活像一条条火蛇，在大海里蜿蜒游动，一晃就消失了。\n" +
        "——暴风雨！暴风雨就要来啦！\n" +
        "这是勇敢的海燕，在怒吼的大海上，在闪电中间，高傲地飞翔；这是胜利的预言家在叫喊：\n" +
        "——让暴风雨来得更猛烈些吧！",
      eval: "评语：当光成为海燕的翅膀，你的旅途便可有始无终。"
    },
    ed7_red_sky: {
      id: "ed7_red_sky",
      code: "ED7",
      order: "ED7 · 军事结局",
      title: "《赤色天穹》",
      seal: "⚔ 赤色天穹",
      sealClass: "seal-shield",
      subtitle: "军事航天路线｜“剑龙”天基武器系统部署",
      image: "picture/ED/ED7.jpg",
      imageCaption: "档案影像附件 · ED7 赤色天穹",
      source: "【内部报告 1995-01-BAIKONUR 绝密】",
      prose:
        "拜科努尔对国防事业的贡献超出了我们所有人的预期。侦察卫星网络和“格洛纳斯”全球定位系统的建立为我们的信息化指挥和精准的弹道导弹打击能力。”极地“系列卫星的部署使得我们有能力直接从太空发起对敌人航天器的打击。而更强大的”渔夫“卫星则允许我们把热核炸弹部署到太空中，这是任何防空武器都难以触及的地方。当然，最强大的还是我们的太空守护神”剑龙“系统，来自太空的激光武器可以直接将敌人的弹道导弹在大气层里气化。这些装备彻底奠定了我们在太空的绝对军事优势。\n" +
        "经组织讨论，我们决定将原拜科努尔的太空武器研发部门和总负责人编入新成立的集体安全组织空天军太空武器部门。",
      eval: "评语：让群星成为我们的盟友。"
    }
  },

  // D:\ai\BKNr\radio 音乐台曲目列表（按随机队列播放）
  RADIO_TRACKS: [
    "Die Internationale - Hannes Wader.mp3",
    "Hotel California (1999 Remaster) - Eagles.mp3",
    "L'hymne national Russe - 俄罗斯军队模范亚历山德罗夫红旗歌舞团.mp3",
    "More Than I Can Say (Remastered) - Leo Sayer.mp3",
    "Rising Tide - Jack Wall.mp3",
    "Song of the Plains - Various Artists.mp3",
    "The Red Army Is the Strongest - 俄罗斯军队模范亚历山德罗夫红旗歌舞团.mp3",
    "Всё идёт по плану - Егор Летов.mp3",
    "Группа крови - Кино.mp3",
    "Клетка - Molchat Doma.mp3",
    "Коммерсанты - Molchat Doma.mp3",
    "Мы Ждём Перемен - Кино.mp3",
    "Прекрасное далеко - Группа Малыши.mp3",
    "Прогноз - Molchat Doma.mp3",
    "Судно (Борис Рыжий) - Molchat Doma.mp3",
    "Тоска - Molchat Doma.mp3",
    "Трава у дома - Земляне、Сергей Скачков.mp3",
    "Туманность Андромеды - небо над головой.mp3",
    "Я хотел быть космонавтом - небо над головой.mp3",
    "加州梦 (1965) - The Mamas & Papas.mp3",
    "开启新征程2 - 阿鲲.mp3",
    "太空电梯 - 阿鲲.mp3"
  ]
};
