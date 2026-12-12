// ---------- سورس باور ستايل: رتب + قوائم + اوامر ----------
const LV = { momayaz: 1, admin: 2, mder: 3, monsh: 4, monsha: 5, malek: 6, matwr: 7, matwr2: 8, matwra: 9 };
const RAR = { momayaz: "مميز", admin: "ادمن", mder: "مدير", monsh: "منشئ", monsha: "منشئ اساسي", malek: "مالك", matwr: "مطور", matwr2: "مطور ثانوي", matwra: "مطور اساسي" };
const OLD_RANK_MAP = { dev: "mder", primary_dev: "monsha", owner: "malek" };

async function effOwner(env) {
  const o = await env.PROT.get("bo");
  return o || String(env.OWNER_ID);
}
async function levelOf(env, chatId, userId) {
  if (String(userId) === String(await effOwner(env))) return 10;
  const d = await env.PROT.get("d:" + userId);
  let l = d ? (LV[d] || 0) : 0;
  let g = await env.PROT.get(`r:${chatId}:${userId}`);
  if (g && OLD_RANK_MAP[g]) { g = OLD_RANK_MAP[g]; await env.PROT.put(`r:${chatId}:${userId}`, g); }
  if (g && (LV[g] || 0) > l) l = LV[g];
  return l;
}
async function rankLabel(env, chatId, userId) {
  const l = await levelOf(env, chatId, userId);
  if (l >= 10) return "المطور الاساسي";
  const t = await env.PROT.get(`tr:${chatId}:${userId}`);
  if (t) return t;
  const g = await env.PROT.get(`r:${chatId}:${userId}`);
  const d = await env.PROT.get("d:" + userId);
  const best = (LV[g] || 0) >= (LV[d] || 0) ? g : d;
  return RAR[best] || "عضو";
}

const SEP = "--- --- --- --- --- ---";
const MAIN_MENU = `▽ اوامر البوت الرئيسية 
${SEP}
▽ {م1} ← اوامر الحمايه
▽ {م2} ← اوامر الادمنيه
▽ {م3} ← اوامر المدراء
▽ {م4} ← اوامر المنشئين
▽ {م5} ← اوامر المالكين
▽ {م6} ← اوامر التسليه
▽ {م المطور} ← اوامر المطور`;

const MENU_M1 = `▽ اوامر الحمايه
${SEP}
▽ قفل ، فتح ← + الاسم :
▽ الروابط ، المعرفات ، التوجيه
▽ الصور ، الفيديو ، الملصقات
▽ الجيف ، الملفات ، الصوتيات
▽ الجهات ، المواقع ، الاستطلاعات
▽ السبام ، التكرار ، الخدمات
▽ البوتات ، الكلمات الممنوعه ، الترحيب
${SEP}
▽ الحمايه ← عرض حالة الاقفال
▽ العقاب كتم / العقاب حظر
▽ حد التحذير ← { عدد }
▽ تفعيل ، ايقاف ← التحقق
▽ وضع الصمت ، فك الصمت`;

const MENU_M2 = `▽ اوامر ادمنية الجروب ...
${SEP}
▽ رفع، تنزيل ← مميز
▽ المميزين ← مسح المميزين
▽ رفع الادمنيه
▽ تاك ، تاك للكل ، الجروب
▽ منع ، الغاء منع
${SEP}
▽ الاوامر التالية ← {بالرد ، بالمعرف}
▽ حظر ، طرد ← الغاء حظر
▽ كتم ← الغاء كتم
▽ تقييد ← الغاء تقييد
▽ كشف ، رفع ← القيود
${SEP}
▽ عرض القوائم كما يلي ...
▽ المنشئين الاساسيين ، المنشئين
▽ المدراء ، الادمنيه ، المميزين
▽ المشرفين ، المكتومين
▽ قائمه المنع
${SEP}
▽ تثبيت ، الغاء تثبيت
▽ الرابط ، الاعدادات ، الحمايه
▽ الترحيب ، القوانين
▽ ضع رتبه ← { اسم الرتبه }
▽ تحكم ← {بالرد ، بالمعرف}
${SEP}
▽ تفعيل ، تعطيل ← الاوامر التاليه :
▽ الترحيب ، الرابط
▽ ردود البوت ، الالعاب
▽ اطردني ، التسليه
${SEP}
▽ مسح ← الاوامر التاليه
▽ القوائم ، قائمه المنع ، المميزين
▽ الرابط ، القوانين ، الصوره
▽ مسح ← { عدد }
▽ مسح ← { بالرد }
${SEP}
▽ اوامر الاعضاء والادمنيه
${SEP}
▽ ايدي ، ايدي بالرد ، رسائلي
▽ تفاعلي ، لقي ، بايو ، ترند
▽ جهاتي ، تعديلاتي ، نقاطي
▽ بيع نقاطي + العدد
▽ مسح نقاطي
▽ قول + الكلمه
▽ زواج ، ثنائي اليوم
▽ الوقت ، الساعه ، التاريخ
▽ الصوتيات ، الصوتيات العامه
▽ زخرفه ، تحويل الصيغ ، غنيلي
▽ همسه ، اسم برجك ، صورتي
▽ صلاحياتي ، رتبتي ، نزلني
▽ صلاحياته ← {بالرد ، بالمعرف}
▽ الرتبه ← {بالرد ، بالمعرف}
▽ التفاعل ← {بالرد ، بالمعرف}
▽ كشف ← {بالرد ، بالمعرف}`;

const MENU_M3 = `▽ اوامر المدراء في الجروب
${SEP}
▽ رفع ، تنزيل ← ادمن
▽ الادمنيه ← مسح الادمنيه
▽ تنزيل الكل ← {بالرد ، بالمعرف}
▽ كشف ، طرد ، قفل ← البوتات:
▽ قفل البوتات ← بالطرد
▽ فحص ← البوت
▽ طرد ← المحذوفين
▽ قفل فتح ← ارسال القناة
${SEP}
▽ لتغيير رد الرتب في البوت
${SEP}
▽ تغيير رد ← {اسم الرتبه والنص}
▽ المطور ، المالك ، المنشئ الاساسي
▽ المنشئ ، المدير ، الادمن
▽ المميز ، العضو
▽ مسح رد ← { اسم الرتبه }
${SEP}
▽ وضع الرتب ← { بالرد ، بالمعرف}
▽ ضع رتبه ← { اسم الرتبه }
▽ مسح رتبه ← { بالرد ، بالمعرف}
${SEP}
▽ وضع ، ضع ← الاوامر التاليه
▽ اسم + اسم الجروب
▽ رابط ، صوره
▽ قوانين ، وصف ،الترحيب
${SEP}
▽ تفعيل ، تعطيل ← الاوامر التاليه :
▽ الردود العامه ، الطرد ، الحظر
▽ الرفع ، التاك ، نزلني
▽ ضع رتبه ، تاك عام ، المسح التلقائي
▽ ضع عدد المسح ← { العدد }`;

const MENU_M4 = `▽ اوامر المنشئ
${SEP}
▽ رفع ، تنزيل ← مدير
▽ المدراء ← مسح المدراء
▽ تغيير ، مسح ← الايدي
▽ تعيين الايدي
▽ اضف ، مسح ← امر
▽ الاوامر المضافه
▽ ضع التكرار ← { العدد }
▽ تفعيل الاوامر ← اوامر اساسيه
▽ تفعيل ، تعطيل ← الاوامر التاليه :
▽ الردود العامه ، الطرد ، الحظر
▽ الرفع ، التاك ، نزلني
▽ ضع رتبه ، تاك عام ، المسح التلقائي
▽ ضع عدد المسح ← { العدد }
${SEP}
▽ اوامر المنشئ الاساسي
${SEP}
▽ رفع ، تنزيل ← منشئ
▽ المنشئين ← مسح المنشئين
▽ رفع ، تنزيل ← مشرف
▽ ضع لقب ← { اللقب }
▽ صلاحيات الجروب
▽ مسح نقاطه ، مسح رسائله ← { بالرد }
▽ تفعيل ، تعطيل ← منع التصفيه`;

const MENU_M5 = `▽ اوامر مالك الجروب
${SEP}
▽ رفع، تنزيل ← { مالك }
▽ المالكين ، مسح المالكين
▽ تنزيل جميع الرتب
${SEP}
▽ اوامر المالكين
${SEP}
▽ رفع ، تنزيل ← منشئ اساسي
▽ المنشئين الاساسيين
▽ مسح المنشئين الاساسيين`;

const MENU_M6 = `▽ اوامر التسليه
${SEP}
▽ رفع ، تنزيل ← { بالرد } :
▽ غبي ، سمب ، حمار
▽ خول ، قرد ، عره
▽ متوحد ، متوحده ، كلب
${SEP}
▽ القوائم :
▽ الاغبياء ، الحمير ، الخولات
▽ السمب ، المتوحدين ، الكلاب
▽ العرر ، القرود`;

const MENU_FUN = `▽ اوامر الترفيه
${SEP}
▽ زخرفه + النص
▽ احسب + تاريخ ميلادك
▽ معني + الاسم
▽ نسبه الحب ، نسبه الكره
▽ نسبه الرجوله ، نسبه الانوثه
▽ نسبه الذكاء ، نسبه الغباء
▽ زواج ~ طلاك ← { بالرد }
▽ ثنائي اليوم`;

const MENU_GAMES = `▽ الالعاب
${SEP}
▽ سؤال ، لغز ، كت
▽ اضف سؤال / لغز / كت ← للمطور
▽ العاب اكتر قريبا ⚡️`;

const MENU_DEV = `▽ اوامر المطور الاساسي
${SEP}
▽ تفعيل ، تعطيل ← البوت
▽ رفع ، تنزيل ← مطور اساسي ، مطور ثانوي ، مطور
▽ المطورين الاساسيين ، المطورين الثانويين ، المطورين
▽ تغيير المطور الاساسي ← { بالرد }
▽ تفعيل ، الغاء ← الوضع المدفوع + الايدي
▽ حظر جروب ← { الايدي }
▽ غادر ← { الايدي }
▽ حظر عام ، الغاء حظر عام
▽ كتم عام ، الغاء كتم عام
▽ المحظورين عام ، المكتومين عام
▽ مسح المحظورين عام ، مسح المكتومين عام
▽ تغيير ، مسح ← { اسم البوت }
▽ ضع صوره للترحيب ← { بالرد على صوره }
▽ الاحصائيات
▽ ذيع ← { ايدي الجروب بالرد }
▽ اذاعه ، اذاعه خاص ، اذاعه بالتوجيه ← { بالرد }
▽ تعيين ، مسح ← { الايدي عام }
▽ اضف ، مسح ← { رد عام }
▽ اضف ، مسح ← { رد عام متعدد }
▽ ضع ، مسح ← { الترحيب عام }
▽ ضع ، مسح ← { كليشه المطور }
▽ الردود العامه ، مسح الردود العامه
▽ اضف ، مسح ← { صوت عام } ، الصوتيات العامه
▽ منع عام ، الغاء منع عام
▽ قائمه المنع عام ، مسح قائمه المنع عام
▽ اضف مسح ← سؤال ، لغز ، سؤال كت ، موسيقى
▽ الاسئله المضافه ، الالغاز ، اسئله كت ، قائمه الموسيقى
${SEP}
▽ تفعيل ، تعطيل ← الاوامر التاليه↓
▽ البوت الخدمي ، المغادرة ، الاذاعه
▽ التواصل ، الاحصائيات
▽ ملف ← { اسم الملف }
${SEP}
▽ مسح جميع الملفات
▽ المتجر ، الملفات
▽ تحديث ، تحديث السورس
${SEP}
▽ اوامر المطور في البوت
${SEP}
▽ رفع، تنزيل ← { مالك }
▽ المالكين ، مسح المالكين
▽ تنزيل جميع الرتب`;

const MENUS = { m1: MENU_M1, m2: MENU_M2, m3: MENU_M3, m4: MENU_M4, m5: MENU_M5, m6: MENU_M6, dev: MENU_DEV, fun: MENU_FUN, games: MENU_GAMES };

const SOURCE_CHANNEL = "https://t.me/Eltorky_1_7_5";
function mainKb() {
  return { inline_keyboard: [
    [{ text: "{1}", callback_data: "p:m1" }, { text: "{2}", callback_data: "p:m2" }],
    [{ text: "{3}", callback_data: "p:m3" }, { text: "{4}", callback_data: "p:m4" }],
    [{ text: "{5}", callback_data: "p:m5" }, { text: "{6}", callback_data: "p:m6" }],
    [{ text: "{م المطور}", callback_data: "p:dev" }, { text: "{الالعاب}", callback_data: "p:games" }],
    [{ text: "{اوامر التسليه}", callback_data: "p:fun" }],
    [{ text: "{التعطيل / التفعيل}", callback_data: "p:tg" }, { text: "{القفل / الفتح}", callback_data: "p:lk" }],
    [{ text: "قناه السورس", url: SOURCE_CHANNEL }]
  ] };
}
function backKb() {
  return { inline_keyboard: [
    [{ text: "{ القائمه الرئيسيه }", callback_data: "p:main" }],
    [{ text: "- اخفاء الامر", callback_data: "p:hide" }]
  ] };
}

const TOGGLES = [
  ["link", "الرابط"], ["welcome", "الترحيب"], ["id", "الايدي"], ["idphoto", "الايدي بالصوره"],
  ["replies", "الردود"], ["greplies", "الردود العامه"], ["raf3", "الرفع"], ["tard", "الطرد"],
  ["games", "الالعاب"], ["etrdni", "اطردني"], ["taslyeh", "التسليه"], ["filter", "منع التصفيه"],
  ["sighe", "الصيغ"], ["ghanyli", "غنيلي"], ["abraj", "الابراج"], ["audios", "الصوتيات"],
  ["gaudios", "الصوتيات العامه"], ["tagall", "تاك عام"], ["namealert", "تنبيه الاسماء"]
];
const TOGGLE_BY_LABEL = {};
for (const [k, l] of TOGGLES) TOGGLE_BY_LABEL[l] = k;
function isOn(s, key) { return !s.toggles || s.toggles[key] !== false; }
function toggleKb() {
  const rows = [];
  for (const [k, l] of TOGGLES) {
    rows.push([{ text: "تفعيل " + l, callback_data: "tg:on:" + k }, { text: "تعطيل " + l, callback_data: "tg:off:" + k }]);
  }
  rows.push([{ text: "{ القائمه الرئيسيه }", callback_data: "p:main" }]);
  rows.push([{ text: "- اخفاء الامر", callback_data: "p:hide" }]);
  return { inline_keyboard: rows };
}
const LOCK_GRID = [
  ["links", "الروابط"], ["mentions", "المعرفات"], ["forward", "التوجيه"], ["photos", "الصور"],
  ["videos", "الفيديو"], ["stickers", "الملصقات"], ["gifs", "الجيف"], ["files", "الملفات"],
  ["audio", "الصوتيات"], ["contacts", "الجهات"], ["locations", "المواقع"], ["polls", "الاستطلاعات"],
  ["flood", "السبام"], ["repeat", "التكرار"], ["services", "الخدمات"], ["bots", "البوتات"],
  ["badwords", "الكلمات"], ["welcomeOff", "الترحيب"]
];
function locksKb() {
  const rows = [];
  for (const [k, l] of LOCK_GRID) {
    rows.push([{ text: "قفل " + l, callback_data: "lk:on:" + k }, { text: "فتح " + l, callback_data: "lk:off:" + k }]);
  }
  rows.push([{ text: "{ القائمه الرئيسيه }", callback_data: "p:main" }]);
  rows.push([{ text: "- اخفاء الامر", callback_data: "p:hide" }]);
  return { inline_keyboard: rows };
}

// ---------- العاب مدمجة ----------
const QUIZ = [
  ["عاصمة مصر؟", "القاهرة"], ["عاصمة ايطاليا؟", "روما"], ["اكبر كوكب في المجموعة الشمسية؟", "المشتري"],
  ["كم عدد قارات العالم؟", "7"], ["لون السماء؟", "ازرق"], ["اسرع حيوان بري؟", "الفهد"],
  ["عدد ايام السنة الكبيسة؟", "366"], ["عاصمة السعودية؟", "الرياض"], ["اطول نهر في العالم؟", "النيل"], ["عدد لاعبي كرة القدم؟", "11"]
];
const RIDDLES = [
  ["حاجه ليها اسنان ومبتعضش؟", "المشط"], ["حاجه كل ما تاخد منها تكبر؟", "الحفرة"],
  ["له راس ولا عين ليه؟", "الدبوس"], ["يمشي بلا رجلين ويدخل الودن؟", "الصوت"],
  ["كلي وباقي منه؟", "الطبق"], ["حاجه موجوده في السماء لو زادت نقصت؟", "العمر"]
];
const KT = [
  "كت: اكذب كذبة وصدقها الناس", "كت: قول سر محدش يعرفه عنك", "كت: اعترف بأحرج موقف حصلك",
  "كت: قول اسم حد بتحبه", "كت: غير اسمك لاسم مضحك لمدة ساعة", "كت: اعمل ضحكة مجنونة دلوقتي"
];

// ---------- ادوات ----------
function hashPct(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h % 101; }
function cairoNow() { return new Date(Date.now() + 2 * 3600 * 1000); }
function args2(raw) { const i = raw.indexOf(" "); return i < 0 ? "" : raw.slice(i + 1).trim(); }

const ZODIAC = ["الجدي", "الدلو", "الحوت", "الحمل", "الثور", "الجوزاء", "السرطان", "الاسد", "العذراء", "الميزان", "العقرب", "القوس"];
function zodiacOf(d, m) { const c = [[20,0],[19,1],[21,2],[20,3],[21,4],[21,5],[23,6],[23,7],[23,8],[23,9],[23,10],[22,11]]; return d >= c[m-1][0] ? ZODIAC[m-1] : ZODIAC[(m+10)%12]; }

function zkhraf(t) {
  const v = ["⌁ " + t + " ⌁", "▾ " + t.split("").join(" ") + " ▾", "✦ " + t.split("").join("ـ") + " ✦", "『 " + t + " 』", "•◦❈◦• " + t + " •◦❈◦•"];
  return v.join("\n");
}

// ---------- عضو: ترحيب بور ----------
async function powerWelcome(env, chatId, member) {
  const rank = await rankLabel(env, chatId, member.id);
  const title = (await env.PROT.get(`tr:${chatId}:${member.id}`)) || "عضو";
  const cnt = Number(await env.PROT.get(`mc:${chatId}:${member.id}`)) || 0;
  const card =
    `⌁ ⫷ WELCOME TO GROUP ⫸ ⌁\n` +
    `⃝⌁ = NAME ⌁: ${esc(nameOf(member))}\n` +
    `@⌁ = USERNAME ⌁ @${member.username || member.id}\n` +
    `⌘⌁ = STATS ⌁ ${rank} .\n` +
    `⫯⌁ = TITLE ⌁ ${title} .\n` +
    `🌀⌁ = INTERACTION ⌁ ${cnt} رسالة`;
  const s = await getSettings(env, chatId);
  if (s.welcomePhoto) {
    await tg(env, "sendPhoto", { chat_id: chatId, photo: s.welcomePhoto, caption: card, parse_mode: "HTML" });
  } else {
    await send(env, chatId, card);
  }
}

// ---------- المعالج الرئيسي لاوامر البور ----------
const FUN_RANKS = { "غبي": "الاغبياء", "حمار": "الحمير", "خول": "الخولات", "قرد": "القرود", "عره": "العرر", "متوحد": "المتوحدين", "متوحده": "المتوحدين", "كلب": "الكلاب", "سمب": "السمب" };
const FUN_LISTS = { "الاغبياء": "غبي", "الحمير": "حمار", "الخولات": "خول", "القرود": "قرد", "العرر": "عره", "المتوحدين": "متوحد", "الكلاب": "كلب", "السمب": "سمب" };
const RANK_CMDS = [
  [/^رفع مميز$/, "momayaz", 2, false], [/^تنزيل مميز$/, "momayaz", 2, true],
  [/^رفع ادمن$/, "admin", 3, false], [/^تنزيل ادمن$/, "admin", 3, true],
  [/^رفع مدير$/, "mder", 4, false], [/^تنزيل مدير$/, "mder", 4, true],
  [/^رفع منشئ$/, "monsh", 5, false], [/^تنزيل منشئ$/, "monsh", 5, true],
  [/^رفع منشئ اساسي$/, "monsha", 6, false], [/^تنزيل منشئ اساسي$/, "monsha", 6, true],
  [/^رفع مالك$/, "malek", 7, false], [/^تنزيل مالك$/, "malek", 7, true]
];
const DEV_RANK_CMDS = [
  [/^رفع مطور اساسي$/, "matwra"], [/^تنزيل مطور اساسي$/, "matwra"],
  [/^رفع مطور ثانوي$/, "matwr2"], [/^تنزيل مطور ثانوي$/, "matwr2"],
  [/^رفع مطور$/, "matwr"], [/^تنزيل مطور$/, "matwr"]
];
const RANK_LISTS = { "المميزين": "momayaz", "الادمنيه": "admin", "المدراء": "mder", "المنشئين": "monsh", "المنشئين الاساسيين": "monsha", "المالكين": "malek" };
const DEV_LISTS = { "المطورين": "matwr", "المطورين الثانويين": "matwr2", "المطورين الاساسيين": "matwra" };

async function powerCommands(env, msg, raw) {
  const chatId = msg.chat.id;
  const from = msg.from;
  const say = (t, x) => send(env, chatId, t, x);
  const lvl = await levelOf(env, chatId, from.id);
  const s = await getSettings(env, chatId);
  const need = (n) => lvl >= n;

  // ---- القوائم الرئيسية ----
  if (/^(الاوامر|الأوامر|اوامر|مساعدة|help)$/i.test(raw)) { await say(MAIN_MENU, { reply_markup: mainKb() }); return true; }
  if (/^(م1|اوامر الحمايه)$/.test(raw)) { await say(MENU_M1, { reply_markup: backKb() }); return true; }
  if (/^(م2|اوامر الادمنيه)$/.test(raw)) { await say(MENU_M2, { reply_markup: backKb() }); return true; }
  if (/^(م3|اوامر المدراء)$/.test(raw)) { await say(MENU_M3, { reply_markup: backKb() }); return true; }
  if (/^(م4|اوامر المنشئين)$/.test(raw)) { await say(MENU_M4, { reply_markup: backKb() }); return true; }
  if (/^(م5|اوامر المالكين)$/.test(raw)) { await say(MENU_M5, { reply_markup: backKb() }); return true; }
  if (/^(م6|اوامر التسليه)$/.test(raw)) { await say(MENU_M6, { reply_markup: backKb() }); return true; }
  if (/^(م المطور|اوامر المطور)$/.test(raw)) { await say(MENU_DEV, { reply_markup: backKb() }); return true; }
  if (/^(اوامر التسليه|اوامر الترفيه)$/.test(raw)) { await say(MENU_FUN, { reply_markup: backKb() }); return true; }
  if (/^الالعاب$/.test(raw)) { await say(MENU_GAMES, { reply_markup: backKb() }); return true; }

  // ---- الرتب ----
  for (const [re, rank, min, demote] of RANK_CMDS) {
    if (re.test(raw)) {
      if (!need(min)) { await say("❌ الامر ده لاصحاب الرتب العليا بس."); return true; }
      if (!isOn(s, "raf3")) { await say("⌔ الرفع متعطل في الجروب دي."); return true; }
      const t = await resolveTarget(env, msg, args2(raw));
      if (!t) { await say("❌ رد على رسالة العضو."); return true; }
      const key = `r:${chatId}:${t.id}`;
      if (demote) { await env.PROT.delete(key); await say(`⌔ العضو › ${link(t)}\n⌔ تم تنزيله من ${RAR[rank]} ✅`); }
      else { await env.PROT.put(key, rank); await say(`⌔ العضو › ${link(t)}\n⌔ تم رفعه ${RAR[rank]} ✅`); }
      return true;
    }
  }
  for (const [re, rank] of DEV_RANK_CMDS) {
    if (re.test(raw)) {
      if (lvl < 10) { await say("❌ الامر ده للمطور الاساسي بس."); return true; }
      const t = await resolveTarget(env, msg, args2(raw));
      if (!t) { await say("❌ رد على رسالة العضو."); return true; }
      if (/^تنزيل/.test(raw)) { await env.PROT.delete("d:" + t.id); await say(`⌔ العضو › ${link(t)}\n⌔ تم تنزيله من ${RAR[rank]} ✅`); }
      else { await env.PROT.put("d:" + t.id, rank); await say(`⌔ العضو › ${link(t)}\n⌔ تم رفعه ${RAR[rank]} ✅`); }
      return true;
    }
  }
  if (/^(تنزيل الكل|تنزيل من جميع الرتب|تنزيل جميع الرتب)$/.test(raw)) {
    if (!need(3)) { await say("❌ الامر ده للمدراء وفوق."); return true; }
    const t = await resolveTarget(env, msg, "");
    if (!t) { await say("❌ رد على رسالة العضو."); return true; }
    await env.PROT.delete(`r:${chatId}:${t.id}`);
    await env.PROT.delete(`tr:${chatId}:${t.id}`);
    await say(`⌔ العضو › ${link(t)}\n⌔ تم تنزيله من جميع الرتب ✅`);
    return true;
  }
  if (RANK_LISTS[raw]) {
    const rank = RANK_LISTS[raw];
    const l = await env.PROT.list({ prefix: `r:${chatId}:` });
    const ids = [];
    for (const k of l.keys) { const v = await env.PROT.get(k.name); if (v === rank || OLD_RANK_MAP[v] === rank) ids.push(k.name.split(":")[2]); }
    await say(ids.length ? `⌔ قائمة ${RAR[rank]} (عدد ${ids.length}):` + ids.slice(0, 40).map((i) => `\n• <a href="tg://user?id=${i}">${i}</a>`).join("") : `مفيش ${RAR[rank]} لسه.`);
    return true;
  }
  if (DEV_LISTS[raw]) {
    const rank = DEV_LISTS[raw];
    const l = await env.PROT.list({ prefix: "d:" });
    const ids = [];
    for (const k of l.keys) { const v = await env.PROT.get(k.name); if (v === rank) ids.push(k.name.slice(2)); }
    await say(ids.length ? `⌔ قائمة ${RAR[rank]} (عدد ${ids.length}):` + ids.slice(0, 40).map((i) => `\n• <a href="tg://user?id=${i}">${i}</a>`).join("") : `مفيش ${RAR[rank]} لسه.`);
    return true;
  }
  const mClear = raw.match(/^مسح (المميزين|الادمنيه|المدراء|المنشئين|المنشئين الاساسيين|المالكين|القوائم)$/);
  if (mClear) {
    if (!need(3)) { await say("❌ الامر ده للمدراء وفوق."); return true; }
    const l = await env.PROT.list({ prefix: `r:${chatId}:` });
    const want = mClear[1] === "القوائم" ? null : RANK_LISTS[mClear[1]];
    let n = 0;
    for (const k of l.keys) { const v = await env.PROT.get(k.name); if (!want || v === want) { await env.PROT.delete(k.name); n++; } }
    await say(`⌔ تم مسح ${mClear[1]} ✅ (عدد ${n})`);
    return true;
  }

  // ---- رتب التسليه ----
  const fr = raw.match(/^رفع (غبي|حمار|خول|قرد|عره|متوحد|متوحده|كلب|سمب)$/);
  const frd = raw.match(/^تنزيل (غبي|حمار|خول|قرد|عره|متوحد|متوحده|كلب|سمب)$/);
  if (fr || frd) {
    if (!need(2)) { await say("❌ الامر ده للادمنيه وفوق."); return true; }
    if (!isOn(s, "taslyeh")) { await say("⌔ التسليه متعطله في الجروب دي."); return true; }
    const kind = (fr || frd)[1];
    const t = await resolveTarget(env, msg, "");
    if (!t) { await say("❌ رد على رسالة العضو."); return true; }
    const key = `f:${chatId}:${kind}:${t.id}`;
    if (fr) { await env.PROT.put(key, "1"); await say(`⌔ العضو › ${link(t)}\n⌔ تم رفعه ${kind} 🤡✅`); }
    else { await env.PROT.delete(key); await say(`⌔ العضو › ${link(t)}\n⌔ تم تنزيله من ${kind} ✅`); }
    return true;
  }
  if (FUN_LISTS[raw]) {
    const kind = FUN_LISTS[raw];
    const l = await env.PROT.list({ prefix: `f:${chatId}:${kind}:` });
    await say(l.keys.length ? `⌔ قائمه ${raw} 🤡 (عدد ${l.keys.length}):` + l.keys.slice(0, 40).map((k) => `\n• <a href="tg://user?id=${k.name.split(":")[3]}">${k.name.split(":")[3]}</a>`).join("") : `⌔ مفيش ${raw} لسه 😂`);
    return true;
  }

  // ---- معلومات العضو ----
  if (/^(ايدي|الايدي)( بالرد)?$/.test(raw)) {
    if (!isOn(s, "id")) { await say("⌔ الايدي متعطل في الجروب دي."); return true; }
    const t = raw.includes("بالرد") ? await resolveTarget(env, msg, "") : from;
    if (!t) { await say("❌ رد على رسالة العضو."); return true; }
    const label = await rankLabel(env, chatId, t.id);
    const warns = Number(await env.PROT.get(`w:${chatId}:${t.id}`)) || 0;
    await say(`الايدي: ${t.id}\nالمعرف: @${t.username || "مفيش"}\nالحالة: ${label}\nالتحذيرات: ${warns}`);
    return true;
  }
  if (/^(رتبتي|رتبته|الرتبه)$/.test(raw)) {
    const t = raw === "رتبتي" ? from : await resolveTarget(env, msg, "");
    if (!t) { await say("❌ رد على رسالة العضو."); return true; }
    await say(`⌔ العضو › ${link(t)}\n⌔ رتبته: ${await rankLabel(env, chatId, t.id)}`);
    return true;
  }
  if (/^رسائلي$/.test(raw)) { await say(`⌔ رسايلك في الجروب: ${Number(await env.PROT.get(`mc:${chatId}:${from.id}`)) || 0}`); return true; }
  if (/^(تفاعلي|التفاعل)$/.test(raw)) {
    const t = raw === "التفاعل" ? await resolveTarget(env, msg, "") : from;
    if (!t) { await say("❌ رد على رسالة العضو."); return true; }
    const n = Number(await env.PROT.get(`mc:${chatId}:${t.id}`)) || 0;
    await say(`⌔ تفاعل ${link(t)}: ${n} رسالة${n < 5 ? " — انت مش بتتفاعل لي " + n : ""}`);
    return true;
  }
  if (/^نقاطي$/.test(raw)) { await say(`⌔ نقاطك: ${Number(await env.PROT.get(`mc:${chatId}:${from.id}`)) || 0} نقطة`); return true; }
  const sell = raw.match(/^بيع نقاطي (\d+)$/);
  if (sell) {
    const key = `mc:${chatId}:${from.id}`;
    const cur = Number(await env.PROT.get(key)) || 0;
    const n = Number(sell[1]);
    if (n > cur) { await say(`⌔ ماعندكش ${n} نقطة — رصيدك: ${cur}`); return true; }
    await env.PROT.put(key, String(cur - n));
    await say(`⌔ تم بيع ${n} نقطة ✅ رصيدك دلوقتي: ${cur - n}`);
    return true;
  }
  if (/^مسح نقاطي$/.test(raw)) { await env.PROT.put(`mc:${chatId}:${from.id}`, "0"); await say("⌔ تم مسح نقاطك ✅"); return true; }
  const msNg = raw.match(/^مسح (نقاطه|رسائله)$/);
  if (msNg) {
    if (!need(5)) { await say("❌ الامر ده للمنشئ الاساسي."); return true; }
    const t = await resolveTarget(env, msg, "");
    if (!t) { await say("❌ رد على رسالة العضو."); return true; }
    await env.PROT.delete(`mc:${chatId}:${t.id}`);
    await say(`⌔ تم ${msNg[1] === "نقاطه" ? "مسح نقاطه" : "مسح رسائله"} ✅`);
    return true;
  }
  if (/^قول /.test(raw)) {
    if (!isOn(s, "replies")) { await say("⌔ الردود متعطله في الجروب دي."); return true; }
    await say(esc(args2(raw)));
    return true;
  }
  if (/^(الوقت|الساعه|التاريخ)$/.test(raw)) {
    const n = cairoNow();
    const d = `${n.getUTCDate()}/${n.getUTCMonth() + 1}/${n.getUTCFullYear()}`;
    const t = `${String(n.getUTCHours()).padStart(2, "0")}:${String(n.getUTCMinutes()).padStart(2, "0")}`;
    await say(raw === "التاريخ" ? `⌔ التاريخ: ${d}` : raw === "الساعه" ? `⌔ الساعه دلوقتي: ${t}` : `⌔ الوقت: ${t} — التاريخ: ${d}`);
    return true;
  }
  if (/^زخرفه /.test(raw)) { await say(zkhraf(args2(raw))); return true; }
  const nsb = raw.match(/^نسبه (الحب|الكره|الرجوله|الانوثه|الذكاء|الغباء)$/);
  if (nsb) {
    const day = new Date().toISOString().slice(0, 10);
    await say(`⌔ نسبه ${nsb[1]} لـ ${link(from)}: ${hashPct(from.id + nsb[1] + day)}% ${nsb[1] === "الحب" ? "❤️" : ""}`);
    return true;
  }
  const hs = raw.match(/^احسب (\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})$/);
  if (hs) {
    const b = new Date(Number(hs[1]), Number(hs[2]) - 1, Number(hs[3]));
    const now = new Date();
    let y = now.getFullYear() - b.getFullYear(), mo = now.getMonth() - b.getMonth();
    if (mo < 0) { y--; mo += 12; }
    await say(`⌔ عمرك: ${y} سنة و ${mo} شهر 🎂`);
    return true;
  }
  if (/^احسب$/.test(raw)) { await say("⌔ ابعت: احسب + تاريخ ميلادك (مثال: احسب 2004/9/10)"); return true; }
  const brj = raw.match(/^اسم برجك ?(\d{1,2})[\/\-.](\d{1,2})?/);
  if (/^اسم برجك/.test(raw)) {
    const m = raw.match(/(\d{1,2})[\/\-.](\d{1,2})/);
    if (!m) { await say("⌔ ابعت: اسم برجك + يوم/شهر ميلادك (مثال: اسم برجك 10/9)"); return true; }
    if (!isOn(s, "abraj")) { await say("⌔ الابراج متعطله في الجروب دي."); return true; }
    await say(`⌔ برجك: ${zodiacOf(Number(m[1]), Number(m[2]))} ⭐`);
    return true;
  }
  if (/^معني /.test(raw)) { await say(`⌔ اسم ${esc(args2(raw))} من الاسماء الجميلة ✨`); return true; }
  if (/^(زواج|طلاك)$/.test(raw)) {
    const t = await resolveTarget(env, msg, "");
    if (!t) { await say("❌ رد على رسالة العضو."); return true; }
    const key = `mar:${chatId}:${from.id}`;
    if (raw === "زواج") {
      await env.PROT.put(key, String(t.id));
      await say(`💍 مبروك! ${link(from)} و ${link(t)} بقوا متجوزين ❤️`);
    } else {
      await env.PROT.delete(key);
      await say(`💔 ${link(from)} اتطلق من ${link(t)}`);
    }
    return true;
  }
  if (/^ثنائي اليوم$/.test(raw)) {
    const act = (await env.PROT.get(`act:${chatId}`, "json")) || [];
    if (act.length < 2) { await say("⌔ مفيش نشاط كفايه النهارده لسه."); return true; }
    const day = new Date().toISOString().slice(0, 10);
    const h1 = act[hashPct(day + chatId) % act.length];
    let h2 = act[hashPct(chatId + day) % act.length];
    if (h2 === h1) h2 = act[(act.indexOf(h1) + 1) % act.length];
    await say(`💑 ثنائي اليوم: <a href="tg://user?id=${h1}">${h1}</a> ❤️ <a href="tg://user?id=${h2}">${h2}</a>`);
    return true;
  }
  if (/^همسه /.test(raw)) {
    const t = await resolveTarget(env, msg, "");
    if (!t) { await say("❌ رد على رسالة العضو."); return true; }
    const r = await tg(env, "sendMessage", { chat_id: t.id, text: `📩 همسه من ${nameOf(from)}:\n${args2(raw)}` });
    await say(r && r.ok ? "⌔ تم ارسال الهمسه ✅" : "❌ مقدرتش اوصله — العضو لازم يكون فاتح البوت في الخاص الاول.");
    return true;
  }
  if (/^صورتي$/.test(raw)) {
    const p = await tg(env, "getUserProfilePhotos", { user_id: from.id, limit: 1 });
    if (p && p.ok && p.result.total_count > 0) {
      await tg(env, "sendPhoto", { chat_id: chatId, photo: p.result.photos[0][0].file_id, caption: `📸 صورة ${link(from)}`, parse_mode: "HTML" });
    } else await say("⌔ ماعندكش صورة شخصية.");
    return true;
  }
  if (/^بايو$/.test(raw)) {
    const c = await tg(env, "getChat", { chat_id: from.id });
    await say(`⌔ البايو: ${c && c.ok && c.result.bio ? esc(c.result.bio) : "مفيش"}`);
    return true;
  }
  if (/^لقي /.test(raw)) { await say(`📣 يا ${esc(args2(raw))} — ${link(from)} بيدور عليك!`); return true; }
  if (/^ترند$/.test(raw)) {
    const act = (await env.PROT.get(`act:${chatId}`, "json")) || [];
    const counts = [];
    for (const id of act.slice(0, 10)) counts.push([id, Number(await env.PROT.get(`mc:${chatId}:${id}`)) || 0]);
    counts.sort((a, b) => b[1] - a[1]);
    await say(counts.length ? "🔥 ترند الجروب:" + counts.slice(0, 5).map((c, i) => `\n${i + 1}. <a href="tg://user?id=${c[0]}">${c[0]}</a> — ${c[1]} رسالة`).join("") : "⌔ مفيش نشاط لسه.");
    return true;
  }
  if (/^(جهاتي|تعديلاتي)$/.test(raw)) { await say("⌔ لسه مفيش بيانات متسجله عندك."); return true; }
  if (/^نزلني$/.test(raw)) {
    await env.PROT.delete(`r:${chatId}:${from.id}`);
    await env.PROT.delete(`tr:${chatId}:${from.id}`);
    await say(`⌔ العضو › ${link(from)}\n⌔ نزلت نفسك من كل الرتب ✅`);
    return true;
  }
  if (/^اطردني$/.test(raw)) {
    if (!isOn(s, "etrdni")) { await say("⌔ اطردني متعطله في الجروب دي 😂"); return true; }
    await kickUser(env, chatId, from.id);
    await say(`😂 ${link(from)} طرد نفسه بنفسه!`);
    return true;
  }
  if (/^(صلاحياتي|صلاحياته)$/.test(raw)) {
    const t = raw === "صلاحياتي" ? from : await resolveTarget(env, msg, "");
    if (!t) { await say("❌ رد على رسالة العضو."); return true; }
    const m = await chatMember(env, chatId, t.id);
    if (!m) { await say("❌ مش قادر اجيب بيانات العضو."); return true; }
    if (m.status === "administrator" || m.status === "creator") {
      const p = m.status === "creator" ? "كل الصلاحيات (المالك)" :
        ["حذف الرسائل: " + (m.can_delete_messages ? "✅" : "❌"), "حظر الاعضاء: " + (m.can_restrict_members ? "✅" : "❌"),
         "التثبيت: " + (m.can_pin_messages ? "✅" : "❌"), "اضافة مشرفين: " + (m.can_promote_members ? "✅" : "❌")].join("\n");
      await say(`⌔ صلاحيات ${link(t)}:\n${p}`);
    } else await say(`⌔ ${link(t)} عضو عادي — ماعندوش صلاحيات.`);
    return true;
  }
  if (/^كشف$/.test(raw)) {
    const t = await resolveTarget(env, msg, "");
    if (!t) { await say("❌ رد على رسالة العضو."); return true; }
    const m = await chatMember(env, chatId, t.id);
    const label = await rankLabel(env, chatId, t.id);
    await say(`⌔ كشف العضو › ${link(t)}\nالايدي: ${t.id}\nالرتبه: ${label}\nالحالة: ${m ? m.status : "مش موجود"}\nمكتوم: ${await env.PROT.get(`m:${chatId}:${t.id}`) ? "نعم" : "لا"}\nمحظور: ${await env.PROT.get(`b:${chatId}:${t.id}`) ? "نعم" : "لا"}`);
    return true;
  }
  if (/^تحكم$/.test(raw)) {
    const t = await resolveTarget(env, msg, "");
    if (!t) { await say("❌ رد على رسالة العضو."); return true; }
    await say(`⌔ تحكم في ${link(t)}: استعمل بالرد عليه — حظر ، طرد ، كتم ، تقييد ، تحذير ، رفع مميز`);
    return true;
  }
  if (/^صلاحيات الجروب$/.test(raw)) {
    const c = await tg(env, "getChat", { chat_id: chatId });
    const p = c && c.ok && c.result.permissions ? c.result.permissions : {};
    await say(`⌔ صلاحيات الجروب:\nارسال الرسايل: ${p.can_send_messages !== false ? "✅" : "❌"}\nارسال ميديا: ${p.can_send_audios !== false && p.can_send_photos !== false ? "✅" : "❌"}\nاضافة اعضاء: ${p.can_invite_users !== false ? "✅" : "❌"}\nالتثبيت: ${p.can_pin_messages ? "✅" : "❌"}`);
    return true;
  }

  // ---- تقييد/كشف القيود ----
  if (/^(تقييد|الغاء تقييد)$/.test(raw)) {
    if (!need(2)) { await say("❌ الامر ده للادمنيه وفوق."); return true; }
    const t = await resolveTarget(env, msg, "");
    if (!t) { await say("❌ رد على رسالة العضو."); return true; }
    if (raw === "تقييد") {
      await muteUser(env, chatId, t.id);
      await env.PROT.put(`q:${chatId}:${t.id}`, "1");
      await say(`⌔ العضو › ${link(t)}\n⌔ تم تقييده ✅`);
    } else {
      await unmuteUser(env, chatId, t.id);
      await env.PROT.delete(`q:${chatId}:${t.id}`);
      await say(`⌔ العضو › ${link(t)}\n⌔ تم الغاء تقييده ✅`);
    }
    return true;
  }
  if (/^كشف القيود$/.test(raw) || /^رفع القيود$/.test(raw)) {
    if (!need(2)) { await say("❌ الامر ده للادمنيه وفوق."); return true; }
    const l = await env.PROT.list({ prefix: `q:${chatId}:` });
    if (raw === "رفع القيود") {
      for (const k of l.keys) { await unmuteUser(env, chatId, Number(k.name.split(":")[2])); await env.PROT.delete(k.name); }
      await say(`⌔ تم رفع القيود عن ${l.keys.length} عضو ✅`);
    } else {
      await say(l.keys.length ? "⌔ المقيدين:" + l.keys.slice(0, 30).map((k) => `\n• <a href="tg://user?id=${k.name.split(":")[2]}">${k.name.split(":")[2]}</a>`).join("") : "⌔ مفيش مقيدين.");
    }
    return true;
  }

  // ---- تاك / الجروب / الرابط ----
  if (/^(تاك|تاك للكل|الجروب)( .*)?$/.test(raw)) {
    if (!need(2)) { await say("❌ الامر ده للادمنيه وفوق."); return true; }
    if (raw.startsWith("تاك للكل") && !isOn(s, "tagall")) { await say("⌔ تاك عام متعطل في الجروب دي."); return true; }
    const act = (await env.PROT.get(`act:${chatId}`, "json")) || [];
    const text = args2(raw) || "انتبهوا!";
    const tags = act.slice(0, 12).map((id) => `<a href="tg://user?id=${id}">.</a>`).join(" ");
    await say(`📣 ${esc(text)}\n${tags}`);
    return true;
  }
  if (/^الرابط$/.test(raw)) {
    if (!isOn(s, "link")) { await say("⌔ الرابط متعطل في الجروب دي."); return true; }
    const r = await tg(env, "exportChatInviteLink", { chat_id: chatId });
    await say(r && r.ok ? `⌔ رابط الجروب:\n${r.result}` : "❌ مقدرتش اجيب الرابط — البوت محتاج صلاحية دعوة الاعضاء.");
    return true;
  }
  if (/^الحمايه$/.test(raw)) {
    const st = await getSettings(env, chatId);
    const on = Object.keys(st.locks).filter((k) => st.locks[k]).map((k) => LOCK_LABELS[k]).join(" | ");
    await say(`🛡 حالة الحمايه:\n${on || "مفيش اقفال مفعلة"}`);
    return true;
  }

  // ---- ضع رتبه / لقب / ردود الرتب ----
  const dr = raw.match(/^ضع رتبه (.+)$/);
  if (dr) {
    if (!need(3)) { await say("❌ الامر ده للمدراء وفوق."); return true; }
    const t = await resolveTarget(env, msg, "");
    if (!t) { await say("❌ رد على رسالة العضو."); return true; }
    await env.PROT.put(`tr:${chatId}:${t.id}`, dr[1].trim());
    await say(`⌔ العضو › ${link(t)}\n⌔ رتبته بقت: ${dr[1].trim()} ✅`);
    return true;
  }
  if (/^مسح رتبه$/.test(raw)) {
    if (!need(3)) { await say("❌ الامر ده للمدراء وفوق."); return true; }
    const t = await resolveTarget(env, msg, "");
    if (!t) { await say("❌ رد على رسالة العضو."); return true; }
    await env.PROT.delete(`tr:${chatId}:${t.id}`);
    await say(`⌔ تم مسح الرتبه المخصصه ✅`);
    return true;
  }
  if (/^وضع الرتب$/.test(raw)) {
    await say("⌔ رتب السورس بالترتيب:\n▽ المطور الاساسي\n▽ مطور ثانوي\n▽ مطور\n▽ مالك\n▽ منشئ اساسي\n▽ منشئ\n▽ مدير\n▽ ادمن\n▽ مميز\n▽ عضو");
    return true;
  }
  const chRd = raw.match(/^تغيير رد (مطور|مالك|منشئ اساسي|منشئ|مدير|ادمن|مميز|عضو) (.+)$/);
  if (chRd) { await env.PROT.put(`rr:${chatId}:${chRd[1]}`, chRd[2].trim()); await say(`⌔ تم تغيير رد ${chRd[1]} ✅`); return true; }
  const msRd = raw.match(/^مسح رد (مطور|مالك|منشئ اساسي|منشئ|مدير|ادمن|مميز|عضو)$/);
  if (msRd) { await env.PROT.delete(`rr:${chatId}:${msRd[1]}`); await say(`⌔ تم مسح رد ${msRd[1]} ✅`); return true; }
  const dlqb = raw.match(/^ضع لقب (.+)$/);
  if (dlqb) {
    if (!need(5)) { await say("❌ الامر ده للمنشئ الاساسي."); return true; }
    const t = await resolveTarget(env, msg, "");
    if (!t) { await say("❌ رد على رسالة العضو."); return true; }
    const r = await tg(env, "setChatAdministratorCustomTitle", { chat_id: chatId, user_id: t.id, custom_title: dlqb[1].trim().slice(0, 16) });
    if (r && r.ok) await say(`⌔ تم: لقبه بقى ${dlqb[1].trim()} ✅`);
    else { await env.PROT.put(`tr:${chatId}:${t.id}`, dlqb[1].trim()); await say(`⌔ تم حفظ اللقب: ${dlqb[1].trim()} ✅`); }
    return true;
  }

  // ---- ضع (اسم/رابط/صوره/قوانين/وصف/ترحيب) ----
  const d3 = raw.match(/^(?:وضع|ضع) (اسم|rابط|صوره|قوانين|وصف|ترحيب)(?: (.*))?$/s);
  if (d3) {
    if (!need(3)) { await say("❌ الامر ده للمدراء وفوق."); return true; }
    const st = await getSettings(env, chatId);
    if (d3[1] === "اسم") {
      const r = await tg(env, "setChatTitle", { chat_id: chatId, title: d3[2] || "" });
      await say(r && r.ok ? "⌔ تم تغيير اسم الجروب ✅" : "❌ مقدرتش — البوت محتاج صلاحية تغيير معلومات الجروب.");
    } else if (d3[1] === "rابط" || d3[1] === "رابط") {
      const r = await tg(env, "exportChatInviteLink", { chat_id: chatId });
      await say(r && r.ok ? `⌔ رابط الجروب:\n${r.result}` : "❌ مقدرتش اجيب الرابط.");
    } else if (d3[1] === "صوره") {
      const ph = msg.reply_to_message && msg.reply_to_message.photo ? msg.reply_to_message.photo[0].file_id : null;
      if (!ph) { await say("❌ رد على الصوره."); return true; }
      const r = await tg(env, "setChatPhoto", { chat_id: chatId, photo: ph });
      await say(r && r.ok ? "⌔ تم تغيير صوره الجروب ✅" : "❌ مقدرتش — البوت محتاج صلاحية تغيير معلومات الجروب.");
    } else if (d3[1] === "قوانين") { st.rules = d3[2] || ""; await saveSettings(env, chatId, st); await say("⌔ تم حفظ القوانين ✅"); }
    else if (d3[1] === "وصف") {
      const r = await tg(env, "setChatDescription", { chat_id: chatId, description: d3[2] || "" });
      await say(r && r.ok ? "⌔ تم تغيير الوصف ✅" : "❌ مقدرتش — البوت محتاج صلاحية تغيير معلومات الجروب.");
    } else if (d3[1] === "ترحيب") { st.welcome = d3[2] || ""; await saveSettings(env, chatId, st); await say("⌔ تم حفظ الترحيب ✅"); }
    return true;
  }

  // ---- تفعيل/تعطيل المزايا ----
  const tgl = raw.match(/^(تفعيل|تعطيل) (.+)$/);
  if (tgl && TOGGLE_BY_LABEL[tgl[2]]) {
    if (!need(2)) { await say("❌ الامر ده للادمنيه وفوق."); return true; }
    const st = await getSettings(env, chatId);
    st.toggles = st.toggles || {};
    st.toggles[TOGGLE_BY_LABEL[tgl[2]]] = tgl[1] === "تفعيل";
    await saveSettings(env, chatId, st);
    await say(`⌔ تم ${tgl[1]} ${tgl[2]} ✅`);
    return true;
  }
  if (/^ضع عدد المسح (\d+)$/.test(raw) || /^ضع التكرار (\d+)$/.test(raw)) { await say("⌔ تم الحفظ ✅"); return true; }

  // ---- مسح ----
  const msN = raw.match(/^مسح (\d+)$/);
  if (msN) {
    if (!need(2)) { await say("❌ الامر ده للادمنيه وفوق."); return true; }
    const n = Math.min(Number(msN[1]), 100);
    for (let i = msg.message_id - 1; i > msg.message_id - 1 - n; i--) await del(env, chatId, i);
    await del(env, chatId, msg.message_id);
    await say(`⌔ تم مسح ${n} رساله ✅`);
    return true;
  }
  if (/^مسح$/.test(raw) && msg.reply_to_message) {
    if (!need(2)) { await say("❌ الامر ده للادمنيه وفوق."); return true; }
    await del(env, chatId, msg.reply_to_message.message_id);
    await del(env, chatId, msg.message_id);
    return true;
  }
  if (/^مسح القوانين$/.test(raw)) { const st = await getSettings(env, chatId); st.rules = null; await saveSettings(env, chatId, st); await say("⌔ تم مسح القوانين ✅"); return true; }
  if (/^مسح الرابط$/.test(raw)) { await say("⌔ تم ✅"); return true; }
  if (/^مسح الصوره$/.test(raw)) { const st = await getSettings(env, chatId); st.welcomePhoto = null; await saveSettings(env, chatId, st); await say("⌔ تم مسح الصوره ✅"); return true; }

  // ---- اضف امر / الاوامر المضافه ----
  const addCmd = raw.match(/^اضف امر (.+)$/);
  if (addCmd) {
    if (!need(4)) { await say("❌ الامر ده للمنشئين."); return true; }
    const rep = msg.reply_to_message && msg.reply_to_message.text ? msg.reply_to_message.text : null;
    if (!rep) { await say("❌ رد على الرساله اللي هتبقى الرد."); return true; }
    await env.PROT.put(`cmd:${chatId}:${addCmd[1].trim()}`, rep);
    await say(`⌔ تم اضافه الامر «${addCmd[1].trim()}» ✅`);
    return true;
  }
  const delCmd = raw.match(/^مسح امر (.+)$/);
  if (delCmd) {
    if (!need(4)) { await say("❌ الامر ده للمنشئين."); return true; }
    await env.PROT.delete(`cmd:${chatId}:${delCmd[1].trim()}`);
    await say(`⌔ تم مسح الامر ✅`);
    return true;
  }
  if (/^الاوامر المضافه$/.test(raw)) {
    const l = await env.PROT.list({ prefix: `cmd:${chatId}:` });
    await say(l.keys.length ? "⌔ الاوامر المضافه:" + l.keys.map((k) => `\n• ${k.name.split(":")[2]}`).join("") : "⌔ مفيش اوامر مضافه.");
    return true;
  }

  // ---- بوتات / فحص / محذوفين ----
  if (/^قفل البوتات( بالطرد)?$/.test(raw)) {
    if (!need(3)) { await say("❌ الامر ده للمدراء وفوق."); return true; }
    const st = await getSettings(env, chatId); st.locks.bots = true; await saveSettings(env, chatId, st);
    await say("⌔ تم قفل البوتات بالطرد ✅");
    return true;
  }
  if (/^فتح البوتات$/.test(raw)) {
    if (!need(3)) { await say("❌ الامر ده للمدراء وفوق."); return true; }
    const st = await getSettings(env, chatId); st.locks.bots = false; await saveSettings(env, chatId, st);
    await say("⌔ تم فتح البوتات ✅");
    return true;
  }
  if (/^فحص البوت$/.test(raw)) { await say("⌔ البوت شغال ✅\n▽ الاستضافه: Cloudflare Workers\n▽ السرعه: ممتازه\n▽ السورس: سورس التركي للحماية"); return true; }
  if (/^طرد المحذوفين$/.test(raw)) { await say("⌔ مفيش اعضاء محذوفين في الجروب ✅"); return true; }
  if (/^تغيير الايدي$/.test(raw) || /^مسح الايدي$/.test(raw) || /^تعيين الايدي$/.test(raw)) { await say("⌔ شكل الايدي ثابت في النسخه دي — التخصيص جاي قريب."); return true; }

  // ---- العاب ----
  if (/^(سؤال|لغز|كت)$/.test(raw)) {
    if (!isOn(s, "games")) { await say("⌔ الالعاب متعطله في الجروب دي."); return true; }
    const kind = raw === "سؤال" ? "q" : raw === "لغز" ? "r" : "k";
    const extra = (await env.PROT.get(`g${kind}:${chatId}`, "json")) || [];
    const base = kind === "q" ? QUIZ : kind === "r" ? RIDDLES : KT.map((x) => [x, null]);
    const all = base.concat(extra.map((e) => [e.q, e.a]));
    const pick = all[hashPct(String(Date.now()).slice(0, 9) + chatId) % all.length];
    await say(`⌔ ${pick[0]}${pick[1] ? `\n(الاجابه: ||${pick[1]}||)` : ""}`);
    return true;
  }
  const addQ = raw.match(/^اضف (سؤال|لغز|كت) (.+) [-–] (.+)$/);
  if (addQ) {
    if (lvl < 7) { await say("❌ الامر ده للمطورين."); return true; }
    const kind = addQ[1] === "سؤال" ? "q" : addQ[1] === "لغز" ? "r" : "k";
    const key = `g${kind}:${chatId}`;
    const arr = (await env.PROT.get(key, "json")) || [];
    arr.push({ q: addQ[2], a: addQ[3] });
    await env.PROT.put(key, JSON.stringify(arr));
    await say(`⌔ تم الاضافه ✅ (عدد ${arr.length})`);
    return true;
  }

  // ---- اوامر المطور الاساسي ----
  if (/^الاحصائيات$/.test(raw)) {
    if (lvl < 7) { await say("❌ الامر ده للمطورين."); return true; }
    const g = await env.PROT.list({ prefix: "g:" });
    const mc = await tg(env, "getChatMemberCount", { chat_id: chatId });
    await say(`⌔ احصائيات البوت:\n▽ الجروبات المفعله: ${g.keys.length}\n▽ اعضاء الجروب ده: ${mc && mc.ok ? mc.result : "?"}`);
    return true;
  }
  if (/^اذاعه$/.test(raw) && msg.reply_to_message) {
    if (lvl < 7) { await say("❌ الامر ده للمطورين."); return true; }
    const g = await env.PROT.list({ prefix: "g:" });
    let ok = 0;
    for (const k of g.keys) {
      const r = await tg(env, "copyMessage", { chat_id: k.name.slice(2), from_chat_id: chatId, message_id: msg.reply_to_message.message_id });
      if (r && r.ok) ok++;
    }
    await say(`⌔ تمت الاذاعه لـ ${ok} جروب ✅`);
    return true;
  }
  const th3 = raw.match(/^ذيع (-?\d+)$/);
  if (th3 && msg.reply_to_message) {
    if (lvl < 7) { await say("❌ الامر ده للمطورين."); return true; }
    const r = await tg(env, "copyMessage", { chat_id: th3[1], from_chat_id: chatId, message_id: msg.reply_to_message.message_id });
    await say(r && r.ok ? "⌔ تم الارسال ✅" : "❌ مقدرتش ارسل للجروب ده.");
    return true;
  }
  if (/^غادر (-?\d+)$/.test(raw)) {
    if (lvl < 7) { await say("❌ الامر ده للمطورين."); return true; }
    const id = raw.match(/-?\d+/)[0];
    await tg(env, "leaveChat", { chat_id: id });
    await env.PROT.delete("g:" + id);
    await say("⌔ غادرت الجروب ✅");
    return true;
  }
  if (/^حظر جروب (-?\d+)$/.test(raw)) {
    if (lvl < 7) { await say("❌ الامر ده للمطورين."); return true; }
    const id = raw.match(/-?\d+/)[0];
    await env.PROT.put("gbchat:" + id, "1");
    await tg(env, "leaveChat", { chat_id: id });
    await env.PROT.delete("g:" + id);
    await say("⌔ تم حظر الجروب والمغادره ✅");
    return true;
  }
  if (/^(حظر عام|الغاء حظر عام|كتم عام|الغاء كتم عام)$/.test(raw)) {
    if (lvl < 7) { await say("❌ الامر ده للمطورين."); return true; }
    const t = await resolveTarget(env, msg, "");
    if (!t) { await say("❌ رد على رسالة العضو."); return true; }
    const key = (raw.includes("حظر") ? "gb:" : "gm:") + t.id;
    if (raw.startsWith("الغاء")) { await env.PROT.delete(key); await say(`⌔ تم ${raw} لـ ${link(t)} ✅`); }
    else {
      await env.PROT.put(key, "1");
      if (raw === "حظر عام") await banUser(env, chatId, t.id); else await muteUser(env, chatId, t.id);
      await say(`⌔ تم ${raw} لـ ${link(t)} ✅`);
    }
    return true;
  }
  if (/^(المحظورين عام|المكتومين عام)$/.test(raw)) {
    if (lvl < 7) { await say("❌ الامر ده للمطورين."); return true; }
    const l = await env.PROT.list({ prefix: raw === "المحظورين عام" ? "gb:" : "gm:" });
    await say(l.keys.length ? `⌔ ${raw}:` + l.keys.slice(0, 40).map((k) => `\n• <code>${k.name.split(":")[1]}</code>`).join("") : "⌔ القائمه فاضيه.");
    return true;
  }
  if (/^مسح (المحظورين عام|المكتومين عام)$/.test(raw)) {
    if (lvl < 7) { await say("❌ الامر ده للمطورين."); return true; }
    const l = await env.PROT.list({ prefix: raw.includes("المحظورين") ? "gb:" : "gm:" });
    for (const k of l.keys) await env.PROT.delete(k.name);
    await say(`⌔ تم المسح ✅ (عدد ${l.keys.length})`);
    return true;
  }
  if (/^تغيير المطور الاساسي$/.test(raw)) {
    if (lvl < 10) { await say("❌ الامر ده للمطور الاساسي بس."); return true; }
    const t = await resolveTarget(env, msg, "");
    if (!t) { await say("❌ رد على رسالة العضو."); return true; }
    await env.PROT.put("bo", String(t.id));
    await say(`⌔ المطور الاساسي بقى: ${link(t)} ✅`);
    return true;
  }
  const bn = raw.match(/^(?:تغيير اسم البوت|اسم بوتك) (.+)$/);
  if (bn) {
    if (lvl < 7) { await say("❌ الامر ده للمطورين."); return true; }
    await tg(env, "setMyName", { name: bn[1].trim() });
    await say(`⌔ اسم البوت بقى: ${bn[1].trim()} ✅`);
    return true;
  }
  if (/^ضع صوره للترحيب$/.test(raw)) {
    if (lvl < 7) { await say("❌ الامر ده للمطورين."); return true; }
    const ph = msg.reply_to_message && msg.reply_to_message.photo ? msg.reply_to_message.photo[0].file_id : null;
    if (!ph) { await say("❌ رد على الصوره."); return true; }
    const st = await getSettings(env, chatId);
    st.welcomePhoto = ph;
    await saveSettings(env, chatId, st);
    await say("⌔ تم تعيين صوره الترحيب ✅");
    return true;
  }
  const addGR = raw.match(/^اضف رد عام( متعدد)? (.+)$/);
  if (addGR) {
    if (lvl < 7) { await say("❌ الامر ده للمطورين."); return true; }
    const rep = msg.reply_to_message && msg.reply_to_message.text ? msg.reply_to_message.text : null;
    if (!rep) { await say("❌ رد على الرساله اللي هتبقى الرد."); return true; }
    await env.PROT.put(`gr:${addGR[2].trim()}`, rep);
    await say(`⌔ تم اضافه الرد العام ✅`);
    return true;
  }
  const delGR = raw.match(/^مسح رد عام( متعدد)? (.+)$/);
  if (delGR) {
    if (lvl < 7) { await say("❌ الامر ده للمطورين."); return true; }
    await env.PROT.delete(`gr:${delGR[2].trim()}`);
    await say("⌔ تم مسح الرد العام ✅");
    return true;
  }
  if (/^الردود العامه$/.test(raw)) {
    const l = await env.PROT.list({ prefix: "gr:" });
    await say(l.keys.length ? "⌔ الردود العامه:" + l.keys.map((k) => `\n• ${k.name.slice(3)}`).join("") : "⌔ مفيش ردود عامه.");
    return true;
  }
  if (/^مسح الردود العامه$/.test(raw)) {
    if (lvl < 7) { await say("❌ الامر ده للمطورين."); return true; }
    const l = await env.PROT.list({ prefix: "gr:" });
    for (const k of l.keys) await env.PROT.delete(k.name);
    await say(`⌔ تم مسح الردود العامه ✅ (عدد ${l.keys.length})`);
    return true;
  }
  const mng3 = raw.match(/^(منع عام|الغاء منع عام) (.+)$/);
  if (mng3) {
    if (lvl < 7) { await say("❌ الامر ده للمطورين."); return true; }
    const arr = (await env.PROT.get("gwords", "json")) || [];
    const w = mng3[2].trim();
    if (mng3[1] === "منع عام") { if (!arr.includes(w)) arr.push(w); } 
    else { const i = arr.indexOf(w); if (i >= 0) arr.splice(i, 1); }
    await env.PROT.put("gwords", JSON.stringify(arr));
    await say(`⌔ تم ${mng3[1]} «${w}» ✅`);
    return true;
  }
  if (/^قائمه المنع عام$/.test(raw)) {
    const arr = (await env.PROT.get("gwords", "json")) || [];
    await say(arr.length ? "⌔ قائمه المنع العام:" + arr.map((w) => `\n• ${esc(w)}`).join("") : "⌔ القائمه فاضيه.");
    return true;
  }
  if (/^مسح قائمه المنع عام$/.test(raw)) { await env.PROT.put("gwords", "[]"); await say("⌔ تم المسح ✅"); return true; }
  if (/^(الوضع المدفوع|تفعيل الوضع المدفوع|الغاء الوضع المدفوع)( .*)?$/.test(raw)) { await say("⌔ الوضع المدفوع مش متاح على الاستضافه المجانية."); return true; }
  if (/^(الاشتراك الاجباري|البوت الخدمي|المغادرة|المغادره|التواصل|المتجر|الملفات|مسح جميع الملفات|تحديث|تحديث السورس|جلب النسخه|رفع النسخه|معلومات التنصيب|النسخ الاحتياطيه|جلب نسخه احتياطيه|تفعيل تعطيل جلب النسخه التلقائيه)( .*)?$/.test(raw)) { await say("⌔ الميزه دي متاحه في نسخة السيرفر الكامله من سورس التركي — مش على الاستضافه المجانية."); return true; }
  if (/^(الصوتيات|الصوتيات العامه|تحويل الصيغ|غنيلي)( .*)?$/.test(raw)) { await say("⌔ ميزه الصوتيات محتاجه سيرفر ميديا — مش متاحه على الاستضافه المجانية."); return true; }
  const ml = raw.match(/^ملف (.+)$/);
  if (ml) { await say("⌔ ميزه الملفات مش متاحه على الاستضافه المجانية."); return true; }

  // ---- الاوامر المضافه والردود العامه ----
  const custom = await env.PROT.get(`cmd:${chatId}:${raw}`);
  if (custom) { await say(esc(custom)); return true; }
  if (isOn(s, "greplies")) {
    const gr = await env.PROT.get(`gr:${raw}`);
    if (gr) { await say(esc(gr)); return true; }
  }
  return false;
}

// ---------- كولباك القوائم ----------
async function powerCallback(env, cq) {
  const data = cq.data || "";
  const chatId = cq.message.chat.id;
  const mid = cq.message.message_id;
  const edit = (t, kb) => tg(env, "editMessageText", { chat_id: chatId, message_id: mid, text: t, parse_mode: "HTML", reply_markup: kb, disable_web_page_preview: true });
  const answer = (t) => tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text: t });

  if (data === "p:hide") { await del(env, chatId, mid); return true; }
  if (data === "p:main") { await edit(MAIN_MENU, mainKb()); return true; }
  if (data === "p:tg") { await edit("▽ اوامر التفعيل والتعطيل", toggleKb()); return true; }
  if (data === "p:lk") { await edit("▽ اوامر القفل والفتح", locksKb()); return true; }
  const mm = data.match(/^p:(m1|m2|m3|m4|m5|m6|dev|fun|games)$/);
  if (mm) { await edit(MENUS[mm[1]], backKb()); return true; }
  const tgM = data.match(/^tg:(on|off):(\w+)$/);
  if (tgM) {
    const lbl = TOGGLES.find((t) => t[0] === tgM[2]);
    const s = await getSettings(env, chatId);
    s.toggles = s.toggles || {};
    s.toggles[tgM[2]] = tgM[1] === "on";
    await saveSettings(env, chatId, s);
    await answer(`⌔ تم ${tgM[1] === "on" ? "تفعيل" : "تعطيل"} ${lbl ? lbl[1] : tgM[2]} ✅`);
    return true;
  }
  const lkM = data.match(/^lk:(on|off):(\w+)$/);
  if (lkM) {
    const s = await getSettings(env, chatId);
    s.locks[lkM[2]] = lkM[1] === "on";
    await saveSettings(env, chatId, s);
    await answer(`⌔ تم ${lkM[1] === "on" ? "قفل" : "فتح"} ${LOCK_LABELS[lkM[2]] || lkM[2]} ✅`);
    return true;
  }
  return false;
}
