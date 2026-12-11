// ============================================================
// 🛡 سورس التركي للحماية — Torky Protection Source
// سورس حماية جروبات تليجرام بالأوامر المصرية + مصنع بوتات مجاني — مفتوح
// تطوير: محمود التركي (Eltorky) — جميع الحقوق محفوظة
// يعمل على Cloudflare Workers (مجانًا للأبد — بدون سيرفر)
// Bindings المطلوبة: secret باسم BOT_TOKEN + KV namespace باسم PROT
// ============================================================

// ============ إعدادات السورس — عدّل هنا بس ============
const DEFAULT_OWNER_ID = 1722606117; // ← حط رقم الايدي بتاعك هنا (تجيبه من @userinfobot) — ده مالك المصنع
const SOURCE_NAME = "سورس التركي للحماية 🛡";
const DEV_LINE = "المطور: محمود التركي | سورس التركي للحماية — جميع الحقوق محفوظة";
const WEBHOOK_SECRET = "torky-protection-wh-2026"; // ← غيّرها لأي كلمة سر عشوائية
// ========================================================

const DEFAULT_SETTINGS = {
  locks: {
    links: false, mentions: false, forward: false,
    photos: false, videos: false, stickers: false, gifs: false,
    files: false, audio: false, contacts: false, locations: false, polls: false,
    flood: true, repeat: true, services: true, bots: true, badwords: false, welcomeOff: false
  },
  welcome: null,
  rules: null,
  warnLimit: 3,
  punishment: "mute", // mute | ban
  muteAll: false,
  captcha: false,
  badwords: []
};

const LOCK_LABELS = {
  links: "الروابط", mentions: "المعرفات", forward: "التوجيه",
  photos: "الصور", videos: "الفيديو", stickers: "الملصقات", gifs: "الجيف",
  files: "الملفات", audio: "الصوتيات", contacts: "جهات الاتصال", locations: "المواقع", polls: "الاستطلاعات",
  flood: "السبام", repeat: "التكرار", services: "الخدمات", bots: "البوتات", badwords: "الكلمات الممنوعة", welcomeOff: "الترحيب"
};

const LOCK_ALIASES = {
  "روابط": "links", "اللينكات": "links", "لينكات": "links", "لينك": "links",
  "معرفات": "mentions", "المعرف": "mentions", "معرف": "mentions",
  "توجيه": "forward", "التوجيه": "forward", "فوروارد": "forward",
  "صور": "photos", "الصور": "photos",
  "فيديو": "videos", "الفيديو": "videos", "فيديوهات": "videos",
  "ملصقات": "stickers", "الملصقات": "stickers", "ستيكرز": "stickers",
  "جيف": "gifs", "الجيف": "gifs", "متحركة": "gifs", "متحركات": "gifs",
  "ملفات": "files", "الملفات": "files", "ملف": "files",
  "صوت": "audio", "صوتيات": "audio", "الصوتيات": "audio", "اغاني": "audio", "أغاني": "audio",
  "جهات": "contacts", "جهات الاتصال": "contacts", "الجهات": "contacts",
  "مواقع": "locations", "الموقع": "locations", "موقع": "locations",
  "استطلاعات": "polls", "استطلاع": "polls", "الاستطلاعات": "polls",
  "سبام": "flood", "السبام": "flood", "فلود": "flood",
  "تكرار": "repeat", "التكرار": "repeat",
  "خدمات": "services", "الخدمات": "services", "الدخول": "services",
  "بوتات": "bots", "البوتات": "bots",
  "كلمات": "badwords", "الكلمات": "badwords", "الكلمات الممنوعة": "badwords",
  "ترحيب": "welcomeOff", "الترحيب": "welcomeOff"
};

// ---------- Telegram API ----------
const API = (token, method) => `https://api.telegram.org/bot${token}/${method}`;

async function tg(env, method, body) {
  try {
    const r = await fetch(API(env.BOT_TOKEN, method), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body || {})
    });
    return await r.json();
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}

function esc(s) {
  return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function nameOf(u) {
  const n = ((u.first_name || "") + " " + (u.last_name || "")).trim();
  return n || "مستخدم";
}
function link(u) {
  return `<a href="tg://user?id=${u.id}">${esc(nameOf(u))}</a>`;
}

async function send(env, chatId, text, extra) {
  return tg(env, "sendMessage", Object.assign({
    chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true
  }, extra || {}));
}
async function del(env, chatId, messageId) {
  return tg(env, "deleteMessage", { chat_id: chatId, message_id: messageId });
}

// ---------- Settings / KV ----------
async function getSettings(env, chatId) {
  const raw = await env.PROT.get("s:" + chatId, "json");
  const s = Object.assign({}, DEFAULT_SETTINGS, raw || {});
  s.locks = Object.assign({}, DEFAULT_SETTINGS.locks, (raw && raw.locks) || {});
  if (!Array.isArray(s.badwords)) s.badwords = [];
  return s;
}
async function saveSettings(env, chatId, s) {
  await env.PROT.put("s:" + chatId, JSON.stringify(s));
}

// ---------- Auth ----------
async function chatMember(env, chatId, userId) {
  const r = await tg(env, "getChatMember", { chat_id: chatId, user_id: userId });
  return r && r.ok ? r.result : null;
}
const RANK_LABELS = { primary_dev: "مطور اساسي", dev: "مطور", owner: "مالك" };
const RANK_LEVEL = { owner: 1, dev: 2, primary_dev: 3 };
async function rankOf(env, chatId, userId) {
  if (String(userId) === String(env.OWNER_ID)) return "basic_owner"; // المالك الاساسي
  return await env.PROT.get(`r:${chatId}:${userId}`);
}
async function rankLevel(env, chatId, userId) {
  const r = await rankOf(env, chatId, userId);
  if (r === "basic_owner") return 4;
  return RANK_LEVEL[r] || 0;
}
async function isAdmin(env, chatId, userId) {
  if (String(userId) === String(env.OWNER_ID)) return true;
  if (await env.PROT.get(`r:${chatId}:${userId}`)) return true;
  const m = await chatMember(env, chatId, userId);
  return !!m && (m.status === "creator" || m.status === "administrator");
}
async function isCreator(env, chatId, userId) {
  if (String(userId) === String(env.OWNER_ID)) return true;
  const m = await chatMember(env, chatId, userId);
  return !!m && m.status === "creator";
}

const botIdCache = new Map(); // token -> bot id
async function botId(env) {
  const tok = env.BOT_TOKEN;
  if (botIdCache.has(tok)) return botIdCache.get(tok);
  const r = await tg(env, "getMe", {});
  if (r && r.ok && r.result) { botIdCache.set(tok, r.result.id); return r.result.id; }
  return null;
}

// ---------- In-memory guards (per isolate) ----------
const floodMap = new Map(); // chat:user -> [ts]
const repeatMap = new Map(); // chat:user -> {text, count}
const joinMap = new Map();   // chat -> [ts]
const noticeMap = new Map(); // chat:user:lock -> ts

function windowHit(map, key, limit, windowMs) {
  const now = Date.now();
  const arr = (map.get(key) || []).filter((t) => now - t < windowMs);
  arr.push(now);
  map.set(key, arr);
  return arr.length > limit;
}
function noticeOk(key) {
  const now = Date.now();
  const last = noticeMap.get(key) || 0;
  if (now - last < 30000) return false;
  noticeMap.set(key, now);
  return true;
}

// ---------- Permissions ----------
const MUTE_PERMS = {
  can_send_messages: false, can_send_audios: false, can_send_documents: false,
  can_send_photos: false, can_send_videos: false, can_send_video_notes: false,
  can_send_voice_notes: false, can_send_polls: false, can_send_other_messages: false,
  can_add_web_page_previews: false
};
const UNMUTE_PERMS = {
  can_send_messages: true, can_send_audios: true, can_send_documents: true,
  can_send_photos: true, can_send_videos: true, can_send_video_notes: true,
  can_send_voice_notes: true, can_send_polls: true, can_send_other_messages: true,
  can_add_web_page_previews: true, can_invite_users: true
};

async function muteUser(env, chatId, userId) {
  await tg(env, "restrictChatMember", {
    chat_id: chatId, user_id: userId,
    permissions: MUTE_PERMS, use_independent_chat_permissions: true
  });
  await env.PROT.put(`m:${chatId}:${userId}`, "1");
}
async function unmuteUser(env, chatId, userId) {
  await tg(env, "restrictChatMember", {
    chat_id: chatId, user_id: userId,
    permissions: UNMUTE_PERMS, use_independent_chat_permissions: true
  });
  await env.PROT.delete(`m:${chatId}:${userId}`);
}
async function banUser(env, chatId, userId) {
  await tg(env, "banChatMember", { chat_id: chatId, user_id: userId });
  await env.PROT.put(`b:${chatId}:${userId}`, "1");
}
async function unbanUser(env, chatId, userId) {
  await tg(env, "unbanChatMember", { chat_id: chatId, user_id: userId, only_if_banned: true });
  await env.PROT.delete(`b:${chatId}:${userId}`);
}
async function kickUser(env, chatId, userId) {
  await tg(env, "banChatMember", { chat_id: chatId, user_id: userId });
  await tg(env, "unbanChatMember", { chat_id: chatId, user_id: userId, only_if_banned: true });
}

// ---------- Target resolution ----------
async function resolveTarget(env, msg, args) {
  if (msg.reply_to_message && msg.reply_to_message.from) return msg.reply_to_message.from;
  const a = (args || "").trim();
  if (!a) return null;
  if (/^\d+$/.test(a)) return { id: Number(a), first_name: "المستخدم" };
  const un = a.replace(/^@/, "");
  const r = await tg(env, "getChat", { chat_id: "@" + un });
  if (r && r.ok && r.result && r.result.id) return { id: r.result.id, first_name: r.result.first_name || un, username: un };
  return null;
}

// ---------- Guard engine ----------
function hasEntity(msg, types) {
  const ents = (msg.entities || []).concat(msg.caption_entities || []);
  return ents.some((e) => types.includes(e.type));
}
function textOf(msg) { return msg.text || msg.caption || ""; }

function violationOf(msg, s) {
  const L = s.locks;
  const t = textOf(msg);
  if (L.links && (hasEntity(msg, ["url", "text_link"]) || /(t\.me\/|telegram\.me\/|https?:\/\/|www\.)/i.test(t))) return "links";
  if (L.mentions && (hasEntity(msg, ["mention"]) || /(^|\s)@[\w\d_]{3,}/.test(t))) return "mentions";
  if (L.forward && (msg.forward_origin || msg.forward_from || msg.forward_from_chat)) return "forward";
  if (L.photos && msg.photo) return "photos";
  if (L.videos && (msg.video || msg.video_note)) return "videos";
  if (L.stickers && msg.sticker) return "stickers";
  if (L.gifs && msg.animation) return "gifs";
  if (L.files && msg.document) return "files";
  if (L.audio && (msg.audio || msg.voice)) return "audio";
  if (L.contacts && msg.contact) return "contacts";
  if (L.locations && (msg.location || msg.venue)) return "locations";
  if (L.polls && msg.poll) return "polls";
  if (L.badwords && t && s.badwords.some((w) => t.includes(w))) return "badwords";
  return null;
}

async function guardMessage(env, msg) {
  const chatId = msg.chat.id;
  const from = msg.from;
  if (!from || from.is_bot) return;
  if (await isAdmin(env, chatId, from.id)) return;
  const s = await getSettings(env, chatId);

  // flood
  if (s.locks.flood && msg.chat.type !== "private") {
    if (windowHit(floodMap, chatId + ":" + from.id, 6, 8000)) {
      await del(env, chatId, msg.message_id);
      await muteUser(env, chatId, from.id);
      await send(env, chatId, `🚫 ${link(from)} اتكتم بسبب السبام. أي مشرف يقدر يفك الكتم بأمر "فك الكتم" بالرد عليه.`);
      return;
    }
  }
  // repeat
  if (s.locks.repeat) {
    const t = textOf(msg);
    if (t && t.length > 3) {
      const key = chatId + ":" + from.id;
      const st = repeatMap.get(key) || { text: "", count: 0 };
      if (st.text === t) st.count += 1; else { st.text = t; st.count = 1; }
      repeatMap.set(key, st);
      if (st.count >= 3) {
        repeatMap.delete(key);
        await del(env, chatId, msg.message_id);
        await muteUser(env, chatId, from.id);
        await send(env, chatId, `🚫 ${link(from)} اتكتم بسبب تكرار نفس الرسالة.`);
        return;
      }
    }
  }
  const v = violationOf(msg, s);
  if (v) {
    await del(env, chatId, msg.message_id);
    if (noticeOk(chatId + ":" + from.id + ":" + v)) {
      await send(env, chatId, `⚠️ ${link(from)}، ممنوع ${LOCK_LABELS[v]} هنا. القفل شغال من الإدارة.`);
    }
  }
}

// ---------- Join / captcha ----------
async function handleNewMembers(env, msg) {
  const chatId = msg.chat.id;
  const s = await getSettings(env, chatId);
  if (s.locks.services) await del(env, chatId, msg.message_id);

  // anti-raid: auto-enable captcha on join spikes
  const now = Date.now();
  const joins = (joinMap.get(String(chatId)) || []).filter((t) => now - t < 60000);
  joins.push(now);
  joinMap.set(String(chatId), joins);
  if (!s.captcha && joins.length > 8) {
    s.captcha = true;
    await saveSettings(env, chatId, s);
    await send(env, chatId, "🚨 تم رصد دخول كثيف للجروب — وضع التحقق (الكابتشا) اتفعل تلقائيًا حمايةً للجروب.");
  }

  const meId = await botId(env);
  let adderAdmin = null;
  for (const member of msg.new_chat_members || []) {
    if (meId && String(member.id) === String(meId)) continue;
    if (member.is_bot) {
      if (s.locks.bots) {
        if (adderAdmin === null) adderAdmin = msg.from ? await isAdmin(env, chatId, msg.from.id) : false;
        if (!adderAdmin) {
          await kickUser(env, chatId, member.id);
          await send(env, chatId, `🤖 تم طرد البوت ${esc(nameOf(member))} — إضافة البوتات مقفولة غير للمشرفين.`);
        }
      }
      continue;
    }
    if (s.captcha) {
      await tg(env, "restrictChatMember", {
        chat_id: chatId, user_id: member.id,
        permissions: MUTE_PERMS, use_independent_chat_permissions: true
      });
      const r = await send(env, chatId,
        `👋 أهلاً ${link(member)}!\nعشان تتأكد إنك إنسان، اضغط الزر اللي تحت خلال 5 دقايق وإلا هتتطرد تلقائيًا.`,
        { reply_markup: { inline_keyboard: [[{ text: "اضغط هنا للتحقق ✅", callback_data: "cap:" + member.id }]] } });
      const msgId = r && r.ok && r.result ? r.result.message_id : null;
      await env.PROT.put(`c:${chatId}:${member.id}`, JSON.stringify({ ts: Date.now(), msgId, b: env.BOT_TAG || "" }), { expirationTtl: 3600 });
    } else if (s.welcome && !s.locks.welcomeOff) {
      await send(env, chatId, s.welcome.replace(/\{name\}/g, nameOf(member)).replace(/\{user\}/g, "@" + (member.username || member.id)));
    }
  }
}

async function handleLeftMember(env, msg) {
  const s = await getSettings(env, msg.chat.id);
  if (s.locks.services) await del(env, msg.chat.id, msg.message_id);
}

async function handleCallback(env, cq) {
  const data = cq.data || "";
  if (data.startsWith("cap:")) {
    const target = data.slice(4);
    const chatId = cq.message.chat.id;
    if (String(cq.from.id) !== target) {
      await tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text: "الزر ده مش ليك يا صاحبي 😅", show_alert: true });
      return;
    }
    await env.PROT.delete(`c:${chatId}:${target}`);
    await tg(env, "restrictChatMember", {
      chat_id: chatId, user_id: cq.from.id,
      permissions: UNMUTE_PERMS, use_independent_chat_permissions: true
    });
    await tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text: "تم التحقق ✅" });
    await tg(env, "editMessageText", {
      chat_id: chatId, message_id: cq.message.message_id,
      text: `✅ تم التحقق — أهلاً بيك ${link(cq.from)} في الجروب!`, parse_mode: "HTML"
    });
  } else {
    await tg(env, "answerCallbackQuery", { callback_query_id: cq.id });
  }
}

// ---------- Commands ----------
const HELP_TEXT = `🛡 <b>أوامر الحماية</b>

<b>العقاب (بالرد على العضو أو بمعرفه):</b>
• حظر — فك الحظر — طرد
• كتم — فك الكتم
• تحذير — تحذيرات — تصفير تحذيرات

<b>الإدارة:</b>
• تفعيل — تعطيل
• مسح / تنظيف — تثبيت — فك التثبيت
• الصمت — فك الصمت
• رفع مشرف — تنزيل مشرف — المشرفين
• المحظورين — المكتومين

<b>الرتب (بالرد على العضو):</b>
• رفع/تنزيل مطور اساسي (المالك الاساسي بس)
• رفع/تنزيل مطور — رفع/تنزيل مالك
• تنزيل من جميع الرتب — رتبتي — رتبته
• المطورين الاساسيين — المطورين — المالكين

<b>الأقفال:</b>
قفل / فتح + واحد من:
روابط، معرفات، توجيه، صور، فيديو، ملصقات، جيف، ملفات، صوت، جهات، مواقع، استطلاعات، سبام، تكرار، خدمات، بوتات، كلمات، ترحيب

<b>التحكم:</b>
• تفعيل التحقق — ايقاف التحقق (كابتشا للأعضاء الجدد)
• تعيين ترحيب + النص — حذف الترحيب — الترحيب
• تعيين قوانين + النص — القوانين — حذف القوانين
• منع + كلمة — الغاء منع + كلمة — قائمة الممنوع — مسح الممنوع
• العقاب كتم / العقاب حظر — حد التحذير + رقم

<b>عام:</b>
• الاعدادات — ايدي / معلومات — السورس — المطور

${DEV_LINE}`;

function normalize(t) {
  return (t || "").trim().replace(/^[!/]/, "").replace(/\s+/g, " ");
}

async function handleCommand(env, msg) {
  const chatId = msg.chat.id;
  const from = msg.from;
  const raw = normalize(msg.text);
  const isPrivate = msg.chat.type === "private";
  const isOwner = String(from.id) === String(env.OWNER_ID);

  // ---- DM / private ----
  if (isPrivate) {
    if (/^(start|البداية|ابدأ)/i.test(raw)) {
      await send(env, chatId,
        `🛡 <b>${SOURCE_NAME}</b>\n\nأهلاً بيك! أنا بوت حماية من سورس التركي — بحمي الجروبات من الروابط والسبام والاختراق، بالأوامر المصرية.\n\nضيف البوت لجروبك واديله كل صلاحيات الأدمن، وبعدين ابعت «الاوامر» جوه الجروب.\n\n${DEV_LINE}`);
      return;
    }
    if (isOwner && /^(الجروبات|جروباتي)$/.test(raw)) {
      const l = await env.PROT.list({ prefix: "g:" });
      if (!l.keys.length) { await send(env, chatId, "البوت مش متضاف لأي جروب لسه."); return; }
      const lines = [];
      for (const k of l.keys.slice(0, 50)) {
        const title = await env.PROT.get(k.name);
        lines.push("• " + esc(title || k.name.slice(2)));
      }
      await send(env, chatId, "📋 الجروبات المفعلة:\n" + lines.join("\n"));
      return;
    }
    await send(env, chatId, "الأوامر بتشتغل جوه الجروبات. ضيفني لجروبك واديني صلاحيات الأدمن ✌️");
    return;
  }

  // ---- group commands open to everyone ----
  if (/^(الاوامر|الأوامر|اوامر|مساعدة|help)$/i.test(raw)) {
    await send(env, chatId, HELP_TEXT);
    return;
  }
  if (/^(السورس|سورس|المطور|مطور)$/.test(raw)) {
    await send(env, chatId, `🛡 <b>${SOURCE_NAME}</b>\nحماية كاملة بالأوامر المصرية — متنصبة من مصنع سورس التركي.\n${DEV_LINE}`);
    return;
  }
  if (/^(القوانين|قوانين)$/.test(raw)) {
    const s = await getSettings(env, chatId);
    await send(env, chatId, s.rules ? "📜 قوانين الجروب:\n" + esc(s.rules) : "مفيش قوانين متعينة لسه.");
    return;
  }
  if (/^(الترحيب)$/.test(raw)) {
    const s = await getSettings(env, chatId);
    await send(env, chatId, s.welcome ? "👋 الترحيب الحالي:\n" + esc(s.welcome) : "مفيش ترحيب متعين لسه.");
    return;
  }
  if (/^(ايدي|الايدي|معلومات)$/.test(raw)) {
    const t = msg.reply_to_message && msg.reply_to_message.from ? msg.reply_to_message.from : from;
    const m = await chatMember(env, chatId, t.id);
    const status = m ? ({ creator: "المالك", administrator: "مشرف", member: "عضو", restricted: "مقيد", kicked: "محظور", left: "مش في الجروب" })[m.status] || m.status : "غير معروف";
    const warns = Number(await env.PROT.get(`w:${chatId}:${t.id}`)) || 0;
    await send(env, chatId,
      `👤 <b>${esc(nameOf(t))}</b>\nالايدي: <code>${t.id}</code>\nالمعرف: ${t.username ? "@" + t.username : "مفيش"}\nالحالة: ${status}\nالتحذيرات: ${warns}`);
    return;
  }
  if (/^(الاعدادات|الإعدادات|اعدادات)$/.test(raw)) {
    if (!(await isAdmin(env, chatId, from.id))) return notAdmin(env, chatId);
    const s = await getSettings(env, chatId);
    const lockLines = Object.keys(LOCK_LABELS).map((k) => `${s.locks[k] ? "🔒" : "🔓"} ${LOCK_LABELS[k]}`);
    await send(env, chatId,
      `⚙️ <b>إعدادات الجروب</b>\n\n${lockLines.join(" | ")}\n\n✅ التحقق للجدد: ${s.captcha ? "مفعل" : "مقفول"}\n⚠️ حد التحذيرات: ${s.warnLimit}\n🎯 العقاب: ${s.punishment === "ban" ? "حظر" : "كتم"}\n🤫 الصمت العام: ${s.muteAll ? "مفعل" : "مقفول"}\n🚫 كلمات ممنوعة: ${s.badwords.length}`);
    return;
  }

  // ---- admin commands ----
  const admin = await isAdmin(env, chatId, from.id);
  if (!admin) return;

  const args = raw.replace(/^\S+\s*/, "").trim();

  // locks
  let m;
  if ((m = raw.match(/^(قفل|فتح|افتح)\s+(.+)$/))) {
    const open = m[1] !== "قفل";
    const aliasKey = m[2].trim();
    const key = LOCK_ALIASES[aliasKey];
    if (!key) { await send(env, chatId, `❌ مفيش قفل بالاسم ده. الأقفال المتاحة: ${Object.keys(LOCK_ALIASES).filter((v, i, a) => a.indexOf(v) === i).join("، ")}`); return; }
    const s = await getSettings(env, chatId);
    s.locks[key] = !open;
    await saveSettings(env, chatId, s);
    await send(env, chatId, `${open ? "🔓 اتفتح" : "🔒 اتقفل"}: ${LOCK_LABELS[key]}`);
    return;
  }

  if (/^(تفعيل التحقق|تشغيل التحقق|قفل التحقق)$/.test(raw)) {
    const s = await getSettings(env, chatId); s.captcha = true; await saveSettings(env, chatId, s);
    await send(env, chatId, "✅ التحقق للأعضاء الجدد اتفعل — أي حد يدخل لازم يثبت إنه إنسان خلال 5 دقايق.");
    return;
  }
  if (/^(ايقاف التحقق|إيقاف التحقق|فتح التحقق)$/.test(raw)) {
    const s = await getSettings(env, chatId); s.captcha = false; await saveSettings(env, chatId, s);
    await send(env, chatId, "🔓 التحقق للأعضاء الجدد اتقفل.");
    return;
  }

  // punishment / warn limit
  if ((m = raw.match(/^العقاب\s+(كتم|حظر)$/))) {
    const s = await getSettings(env, chatId); s.punishment = m[1] === "حظر" ? "ban" : "mute"; await saveSettings(env, chatId, s);
    await send(env, chatId, `🎯 عقاب التحذيرات بقى: ${m[1]}`);
    return;
  }
  if ((m = raw.match(/^حد التحذير\s+(\d+)$/)) || (m = raw.match(/^حد التحذيرات\s+(\d+)$/))) {
    const n = Math.min(10, Math.max(1, Number(m[1])));
    const s = await getSettings(env, chatId); s.warnLimit = n; await saveSettings(env, chatId, s);
    await send(env, chatId, `⚠️ حد التحذيرات بقى ${n}`);
    return;
  }

  // welcome / rules
  if ((m = raw.match(/^تعيين ترحيب\s+([\s\S]+)$/))) {
    const s = await getSettings(env, chatId); s.welcome = m[1].trim(); await saveSettings(env, chatId, s);
    await send(env, chatId, "✅ الترحيب اتعين. تقدر تستخدم {name} و {user} جوه النص.");
    return;
  }
  if (/^حذف الترحيب$/.test(raw)) {
    const s = await getSettings(env, chatId); s.welcome = null; await saveSettings(env, chatId, s);
    await send(env, chatId, "🗑 الترحيب اتحذف.");
    return;
  }
  if ((m = raw.match(/^تعيين قوانين\s+([\s\S]+)$/))) {
    const s = await getSettings(env, chatId); s.rules = m[1].trim(); await saveSettings(env, chatId, s);
    await send(env, chatId, "✅ القوانين اتعينت.");
    return;
  }
  if (/^حذف القوانين$/.test(raw)) {
    const s = await getSettings(env, chatId); s.rules = null; await saveSettings(env, chatId, s);
    await send(env, chatId, "🗑 القوانين اتحذفت.");
    return;
  }

  // badwords
  if ((m = raw.match(/^منع\s+(.+)$/))) {
    const w = m[1].trim();
    const s = await getSettings(env, chatId);
    if (!s.badwords.includes(w)) s.badwords.push(w);
    s.locks.badwords = true;
    await saveSettings(env, chatId, s);
    await send(env, chatId, `🚫 الكلمة دي اتمنعت وقفل الكلمات اتفعل. عدد الكلمات الممنوعة: ${s.badwords.length}`);
    return;
  }
  if ((m = raw.match(/^(الغاء منع|إلغاء منع)\s+(.+)$/))) {
    const w = m[2].trim();
    const s = await getSettings(env, chatId);
    s.badwords = s.badwords.filter((x) => x !== w);
    await saveSettings(env, chatId, s);
    await send(env, chatId, "✅ اتلغى منع الكلمة.");
    return;
  }
  if (/^قائمة الممنوع$/.test(raw)) {
    const s = await getSettings(env, chatId);
    await send(env, chatId, s.badwords.length ? "🚫 الكلمات الممنوعة:\n" + s.badwords.map((w) => "• " + esc(w)).join("\n") : "مفيش كلمات ممنوعة.");
    return;
  }
  if (/^مسح الممنوع$/.test(raw)) {
    const s = await getSettings(env, chatId); s.badwords = []; await saveSettings(env, chatId, s);
    await send(env, chatId, "🗑 كل الكلمات الممنوعة اتمسحت.");
    return;
  }

  // mute all
  if (/^(الصمت|وضع الصمت|تفعيل الصمت)$/.test(raw)) {
    await tg(env, "setChatPermissions", { chat_id: chatId, permissions: MUTE_PERMS, use_independent_chat_permissions: true });
    const s = await getSettings(env, chatId); s.muteAll = true; await saveSettings(env, chatId, s);
    await send(env, chatId, "🤫 وضع الصمت اتفعل — محدش يقدر يكتب غير المشرفين.");
    return;
  }
  if (/^(فك الصمت|الغاء الصمت|إلغاء الصمت)$/.test(raw)) {
    await tg(env, "setChatPermissions", { chat_id: chatId, permissions: UNMUTE_PERMS, use_independent_chat_permissions: true });
    const s = await getSettings(env, chatId); s.muteAll = false; await saveSettings(env, chatId, s);
    await send(env, chatId, "🔊 وضع الصمت اتقفل — الكل يقدر يتكلم تاني.");
    return;
  }

  // moderation (target-based)
  const modMatch = raw.match(/^(حظر|فك الحظر|طرد|كتم|فك الكتم|تحذيرات|تحذير|تصفير تحذيرات|فك التحذيرات)(?:\s+(.*))?$/);
  if (modMatch) {
    const cmd = modMatch[1];
    const target = await resolveTarget(env, msg, modMatch[2] || "");
    if (!target) { await send(env, chatId, "❌ رد على رسالة العضو أو اكتب معرفه/ايديه بعد الأمر."); return; }
    if (String(target.id) === String(env.OWNER_ID)) { await send(env, chatId, "❌ مينفعش تنفذ الأمر ده على مالك البوت."); return; }
    if (await isAdmin(env, chatId, target.id)) { await send(env, chatId, "❌ مينفعش تنفذ الأمر ده على مشرف."); return; }

    if (cmd === "حظر") {
      await banUser(env, chatId, target.id);
      await send(env, chatId, `🚫 تم حظر ${link(target)} من الجروب.`);
    } else if (cmd === "فك الحظر") {
      await unbanUser(env, chatId, target.id);
      await send(env, chatId, `✅ اتفك حظر ${link(target)}.`);
    } else if (cmd === "طرد") {
      await kickUser(env, chatId, target.id);
      await send(env, chatId, `👢 تم طرد ${link(target)} — يقدر يرجع تاني بلينك الدعوة.`);
    } else if (cmd === "كتم") {
      await muteUser(env, chatId, target.id);
      await send(env, chatId, `🤐 تم كتم ${link(target)}.`);
    } else if (cmd === "فك الكتم") {
      await unmuteUser(env, chatId, target.id);
      await send(env, chatId, `🔊 اتفك كتم ${link(target)}.`);
    } else if (cmd === "تحذير") {
      const s = await getSettings(env, chatId);
      const key = `w:${chatId}:${target.id}`;
      const w = (Number(await env.PROT.get(key)) || 0) + 1;
      if (w >= s.warnLimit) {
        await env.PROT.delete(key);
        if (s.punishment === "ban") {
          await banUser(env, chatId, target.id);
          await send(env, chatId, `⛔ ${link(target)} وصل ${s.warnLimit} تحذيرات واتحظر.`);
        } else {
          await muteUser(env, chatId, target.id);
          await send(env, chatId, `⛔ ${link(target)} وصل ${s.warnLimit} تحذيرات واتكتم.`);
        }
      } else {
        await env.PROT.put(key, String(w));
        await send(env, chatId, `⚠️ تحذير رقم ${w} من ${s.warnLimit} لـ ${link(target)}.`);
      }
    } else if (cmd === "تحذيرات") {
      const w = Number(await env.PROT.get(`w:${chatId}:${target.id}`)) || 0;
      await send(env, chatId, `⚠️ تحذيرات ${link(target)}: ${w}`);
    } else if (cmd === "تصفير تحذيرات" || cmd === "فك التحذيرات") {
      await env.PROT.delete(`w:${chatId}:${target.id}`);
      await send(env, chatId, `🗑 اتصفرّت تحذيرات ${link(target)}.`);
    }
    return;
  }

  // purge
  if ((m = raw.match(/^(مسح|تنظيف)(?:\s+(\d+))?$/))) {
    const n = Math.min(20, Math.max(1, Number(m[2] || 1)));
    await del(env, chatId, msg.message_id);
    if (msg.reply_to_message) {
      const start = msg.reply_to_message.message_id;
      const jobs = [];
      for (let id = start; id > start - n && id > 0; id--) jobs.push(del(env, chatId, id));
      await Promise.allSettled(jobs);
    }
    return;
  }

  // pin
  if (/^تثبيت$/.test(raw)) {
    if (!msg.reply_to_message) { await send(env, chatId, "❌ رد على الرسالة اللي عايز تثبتها."); return; }
    await tg(env, "pinChatMessage", { chat_id: chatId, message_id: msg.reply_to_message.message_id, disable_notification: true });
    await send(env, chatId, "📌 الرسالة اتثبتت.");
    return;
  }
  if (/^فك التثبيت$/.test(raw)) {
    if (msg.reply_to_message) {
      await tg(env, "unpinChatMessage", { chat_id: chatId, message_id: msg.reply_to_message.message_id });
    } else {
      await tg(env, "unpinChatMessage", { chat_id: chatId });
    }
    await send(env, chatId, "📌 اتفك التثبيت.");
    return;
  }

  // promote / demote (creator or source owner only)
  if (/^رفع مشرف$/.test(raw)) {
    if (!(await isCreator(env, chatId, from.id))) { await send(env, chatId, "❌ الأمر ده لمالك الجروب بس."); return; }
    const target = await resolveTarget(env, msg, "");
    if (!target) { await send(env, chatId, "❌ رد على رسالة العضو."); return; }
    const r = await tg(env, "promoteChatMember", {
      chat_id: chatId, user_id: target.id,
      can_delete_messages: true, can_restrict_members: true, can_pin_messages: true,
      can_invite_users: true, can_manage_video_chats: true
    });
    await send(env, chatId, r && r.ok ? `⭐ ${link(target)} بقى مشرف.` : "❌ معرفتش أرفعه — تأكد إن البوت واخد صلاحية إضافة مشرفين.");
    return;
  }
  if (/^تنزيل مشرف$/.test(raw)) {
    if (!(await isCreator(env, chatId, from.id))) { await send(env, chatId, "❌ الأمر ده لمالك الجروب بس."); return; }
    const target = await resolveTarget(env, msg, "");
    if (!target) { await send(env, chatId, "❌ رد على رسالة العضو."); return; }
    const r = await tg(env, "promoteChatMember", {
      chat_id: chatId, user_id: target.id, is_anonymous: false,
      can_manage_chat: false, can_delete_messages: false, can_restrict_members: false,
      can_pin_messages: false, can_invite_users: false, can_promote_members: false,
      can_manage_video_chats: false
    });
    await send(env, chatId, r && r.ok ? `⬇️ ${link(target)} اتنزل من الإشراف.` : "❌ معرفتش أنزله.");
    return;
  }

  // ---- ranks (رتب السورس) ----
  const rankCmd = /^رفع مطور (اساسي|أساسي)$/.test(raw) ? ["primary_dev", 4]
    : /^تنزيل مطور (اساسي|أساسي)$/.test(raw) ? ["primary_dev", 4, true]
    : /^رفع مطور$/.test(raw) ? ["dev", 3]
    : /^تنزيل مطور$/.test(raw) ? ["dev", 3, true]
    : /^رفع مالك$/.test(raw) ? ["owner", 3]
    : /^تنزيل مالك$/.test(raw) ? ["owner", 3, true]
    : /^تنزيل من جميع الرتب$/.test(raw) ? ["all", 3, true]
    : null;
  if (rankCmd) {
    const [rank, need, demote] = rankCmd;
    if ((await rankLevel(env, chatId, from.id)) < need) { await send(env, chatId, "❌ الأمر ده لأصحاب الرتب العليا بس."); return; }
    const target = await resolveTarget(env, msg, "");
    if (!target) { await send(env, chatId, "❌ رد على رسالة العضو."); return; }
    if (String(target.id) === String(env.OWNER_ID)) { await send(env, chatId, "❌ ده المالك الاساسي، رتبته ثابتة."); return; }
    const key = `r:${chatId}:${target.id}`;
    if (demote) {
      if (rank === "all") await env.PROT.delete(key);
      else {
        const cur = await env.PROT.get(key);
        if (cur === rank) await env.PROT.delete(key);
      }
      await send(env, chatId, `⌔ العضو › ${link(target)}\n⌔ تم تنزيله من ${rank === "all" ? "جميع الرتب" : "رتبة " + RANK_LABELS[rank]} ✅`);
    } else {
      await env.PROT.put(key, rank);
      await send(env, chatId, `⌔ العضو › ${link(target)}\n⌔ تم رفعه ${RANK_LABELS[rank]} ✅`);
    }
    return;
  }
  if (/^رتبتي$/.test(raw) || /^رتبته$/.test(raw)) {
    const target = raw === "رتبته" ? await resolveTarget(env, msg, "") : from;
    if (!target) { await send(env, chatId, "❌ رد على رسالة العضو."); return; }
    const r = await rankOf(env, chatId, target.id);
    const label = r === "basic_owner" ? "المالك الاساسي" : (RANK_LABELS[r] || "عضو");
    await send(env, chatId, `⌔ العضو › ${link(target)}\n⌔ رتبته: ${label}`);
    return;
  }
  if (/^(المطورين الاساسيين|المطورين الأساسيين|المطورين|المالكين)$/.test(raw)) {
    const want = raw.startsWith("المطورين الاساسيين") || raw.startsWith("المطورين الأساسيين") ? "primary_dev" : raw === "المطورين" ? "dev" : "owner";
    const l = await env.PROT.list({ prefix: `r:${chatId}:` });
    const ids = [];
    for (const k of l.keys) {
      const v = await env.PROT.get(k.name);
      if (v === want) ids.push(k.name.split(":")[2]);
    }
    await send(env, chatId, ids.length
      ? `⌔ قائمة ${RANK_LABELS[want]} (عدد ${ids.length}):` + ids.slice(0, 40).map((i) => `\n• <a href="tg://user?id=${i}">${i}</a>`).join("")
      : `مفيش ${RANK_LABELS[want]} لسه.`);
    return;
  }
  if (/^تفعيل$/.test(raw)) {
    if (!(await isAdmin(env, chatId, from.id))) { await notAdmin(env, chatId); return; }
    const g = await env.PROT.get("g:" + chatId);
    await env.PROT.put("g:" + chatId, msg.chat.title || "جروب");
    await send(env, chatId, g ? "⌔ الجروبه مفعله بالفعل ✅" : "⌔ تم تفعيل الجروبه ✅\nابعت «الاوامر» تشوف كل الأوامر.");
    return;
  }
  if (/^تعطيل$/.test(raw)) {
    if (String(from.id) !== String(env.OWNER_ID)) { await send(env, chatId, "❌ الأمر ده للمالك الاساسي بس."); return; }
    await env.PROT.delete("g:" + chatId);
    await send(env, chatId, "⌔ تم تعطيل الجروبه — البوت مش هيتدخل فيها تاني لحد ما تتفعل من جديد.");
    return;
  }

  // lists
  if (/^المشرفين$/.test(raw)) {
    const r = await tg(env, "getChatAdministrators", { chat_id: chatId });
    if (r && r.ok) {
      const lines = r.result.filter((a) => !a.user.is_bot).map((a) => "• " + link(a.user) + (a.status === "creator" ? " 👑" : ""));
      await send(env, chatId, "👮 مشرفين الجروب:\n" + lines.join("\n"));
    }
    return;
  }
  if (/^المحظورين$/.test(raw)) {
    const l = await env.PROT.list({ prefix: `b:${chatId}:` });
    await send(env, chatId, l.keys.length ? "🚫 المحظورين (عدد " + l.keys.length + "):" + l.keys.slice(0, 30).map((k) => "\n• <code>" + k.name.split(":")[2] + "</code>").join("") : "مفيش محظورين.");
    return;
  }
  if (/^المكتومين$/.test(raw)) {
    const l = await env.PROT.list({ prefix: `m:${chatId}:` });
    await send(env, chatId, l.keys.length ? "🤐 المكتومين (عدد " + l.keys.length + "):" + l.keys.slice(0, 30).map((k) => "\n• <code>" + k.name.split(":")[2] + "</code>").join("") : "مفيش مكتومين.");
    return;
  }
}

async function notAdmin(env, chatId) {
  await send(env, chatId, "❌ الأمر ده للمشرفين بس.");
}

// ---------- my_chat_member ----------
async function handleMyChatMember(env, upd) {
  const chat = upd.chat;
  if (!chat || (chat.type !== "group" && chat.type !== "supergroup")) return;
  const st = upd.new_chat_member && upd.new_chat_member.status;
  if (st === "member" || st === "administrator") {
    await env.PROT.put("g:" + chat.id, chat.title || "جروب");
    await send(env, chat.id,
      `🛡 <b>${SOURCE_NAME}</b> اشتغل!\n\nلو لسه مادتنيش كل صلاحيات الأدمن (حذف الرسائل + حظر الأعضاء + التثبيت)، اعملها دلوقتي عشان أقدر أحمي الجروب صح.\nابعت «الاوامر» في أي وقت تشوف كل اللي أقدر أعمله.`);
  } else if (st === "kicked" || st === "left") {
    await env.PROT.delete("g:" + chat.id);
  }
}


// ---------- Factory (صانع بوتات الحماية) ----------
const FACTORY_KB = {
  keyboard: [
    [{ text: "⌔ صنع بوت" }, { text: "⌔ حذف البوت" }],
    [{ text: "⌔ الغاء" }]
  ],
  resize_keyboard: true,
  persistent: true
};
const CANCEL_KB = { keyboard: [[{ text: "⌔ الغاء" }]], resize_keyboard: true };
const MAX_BOTS = 100;
const TOKEN_RE = /^\d{6,12}:[A-Za-z0-9_-]{30,}$/;

async function sendKB(env, chatId, text, kb) {
  return send(env, chatId, text, { reply_markup: kb || FACTORY_KB });
}

async function tenantCount(env) {
  let n = 0, cursor;
  do {
    const l = await env.PROT.list({ prefix: "t:", limit: 1000, cursor });
    n += l.keys.length;
    cursor = l.list_complete ? undefined : l.cursor;
  } while (cursor);
  return n;
}

async function installTenant(env, uid, chatId, token) {
  let me = null;
  try { me = await (await fetch(API(token, "getMe"), { method: "POST" })).json(); } catch (e) {}
  if (!me || !me.ok || !me.result || !me.result.is_bot) {
    await sendKB(env, chatId, "⌔ التوكن غير صحيح تأكد منه", CANCEL_KB);
    return;
  }
  const bot = me.result;
  if (await env.PROT.get("t:" + bot.id)) {
    await env.PROT.delete("st:" + uid);
    await sendKB(env, chatId, "⌔ البوت ده متنصب قبل كده على المصنع.");
    return;
  }
  if ((await tenantCount(env)) >= MAX_BOTS) {
    await env.PROT.delete("st:" + uid);
    await sendKB(env, chatId, "⌔ عذرًا، المصنع وصل للحد الأقصى من البوتات حاليًا — جرب تاني بعدين.");
    return;
  }
  let wh = null;
  try {
    wh = await (await fetch(
      API(token, "setWebhook") +
        `?url=${encodeURIComponent(env.ORIGIN + "/t/" + bot.id)}` +
        `&secret_token=${encodeURIComponent(WEBHOOK_SECRET)}` +
        `&allowed_updates=${encodeURIComponent(JSON.stringify(["message", "edited_message", "callback_query", "my_chat_member", "chat_member"]))}`
    )).json();
  } catch (e) {}
  if (!wh || !wh.ok) {
    await sendKB(env, chatId, "⌔ حصل خطأ أثناء التنصيب — جرب تاني كمان شوية.", CANCEL_KB);
    return;
  }
  await env.PROT.put("t:" + bot.id, JSON.stringify({ token, owner: uid, username: bot.username || "", ts: Date.now() }));
  await env.PROT.put("u:" + uid, String(bot.id));
  await env.PROT.delete("st:" + uid);
  await sendKB(env, chatId,
    `✅ تم تنصيب بوتك بنجاح: @${bot.username}\n\n` +
    `شغّله في جروبك كده:\n` +
    `1️⃣ ضيف البوت للجروب واديله صلاحيات الأدمن كاملة\n` +
    `2️⃣ مهم جدًا: افتح @BotFather وابعت /setprivacy واختار بوتك واضغط Disable — وبعدها شيل البوت من الجروب وضيفه من جديد (من غير الخطوة دي البوت مش هيسمع الأوامر جوه الجروب)\n` +
    `3️⃣ ابعت «الاوامر» جوه الجروب وجرب 🛡\n\n` +
    `⋆ بوتك شغال بسورس التركي — حقوقك محفوظة بدون إعلانات ✅`);
}

async function factoryMessage(env, msg) {
  const chatId = msg.chat.id;
  const uid = msg.from.id;
  const raw = (msg.text || "").trim();
  const clean = raw.replace(/^⌔\s*/, "");

  if (clean === "الغاء" || clean === "إلغاء") {
    await env.PROT.delete("st:" + uid);
    await sendKB(env, chatId, "⌔ تم الغاء امر صناعه البوت");
    return;
  }

  const state = await env.PROT.get("st:" + uid);
  if (state === "await_token") {
    if (!TOKEN_RE.test(raw)) {
      await sendKB(env, chatId, "⌔ ارسل التوكن الصحيح من @BotFather، او اضغط «⌔ الغاء»", CANCEL_KB);
      return;
    }
    await installTenant(env, uid, chatId, raw);
    return;
  }

  if (/^\/start/.test(raw) || clean === "البداية") {
    await sendKB(env, chatId,
      "⋆ مرحبا بك في صانع بوتات حمايه لسورس التركي المجاني💡.\n⋆ قم بتنصيب بوت مجاني الان وبحقوقك انت وقناتك ✅.");
    return;
  }
  if (clean === "صنع بوت") {
    const existing = await env.PROT.get("u:" + uid);
    if (existing) {
      const t = await env.PROT.get("t:" + existing, "json");
      await sendKB(env, chatId,
        `⌔ عندك بوت متنصب بالفعل${t && t.username ? " (@" + t.username + ")" : ""} — احذفه الأول من زرار «⌔ حذف البوت».`);
      return;
    }
    await env.PROT.put("st:" + uid, "await_token", { expirationTtl: 900 });
    await sendKB(env, chatId, "⌔ ارسل توكن بوتك الان", CANCEL_KB);
    return;
  }
  if (clean === "حذف البوت") {
    const bid = await env.PROT.get("u:" + uid);
    if (!bid) { await sendKB(env, chatId, "⌔ ماعندكش بوت متنصب عندنا."); return; }
    const t = await env.PROT.get("t:" + bid, "json");
    if (t && t.token) {
      try {
        await fetch(API(t.token, "deleteWebhook"), {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ drop_pending_updates: true })
        });
      } catch (e) {}
    }
    await env.PROT.delete("t:" + bid);
    await env.PROT.delete("u:" + uid);
    await sendKB(env, chatId, "⌔ تم حذف بوتك بنجاح ✅");
    return;
  }
  if ((clean === "الجروبات" || clean === "جروباتي") && String(uid) === String(env.OWNER_ID)) {
    const l = await env.PROT.list({ prefix: "g:" });
    if (!l.keys.length) { await sendKB(env, chatId, "مفيش جروبات مفعلة لسه."); return; }
    const lines = [];
    for (const k of l.keys.slice(0, 50)) {
      const title = await env.PROT.get(k.name);
      lines.push("• " + esc(title || k.name.slice(2)));
    }
    await sendKB(env, chatId, "📋 الجروبات المفعلة:\n" + lines.join("\n"));
    return;
  }
  if (clean === "احصائيات" && String(uid) === String(env.OWNER_ID)) {
    await sendKB(env, chatId, `📊 البوتات المتنصبة على المصنع: ${await tenantCount(env)}`);
    return;
  }
  await sendKB(env, chatId, "⌔ اختار من الازرار اللي تحت 👇");
}

// ---------- Webhook ----------
async function handleUpdate(env, update, ctx) {
  try {
    if (update.my_chat_member) await handleMyChatMember(env, update.my_chat_member);
    if (update.callback_query) await handleCallback(env, update.callback_query);
    const msg = update.message || update.edited_message;
    if (!msg || !msg.chat) return;
    if (msg.new_chat_members) { await handleNewMembers(env, msg); return; }
    if (msg.left_chat_member) { await handleLeftMember(env, msg); return; }
    if (msg.text && msg.chat.type !== "private") {
      const t = normalize(msg.text);
      const isCmd = /^(الاوامر|الأوامر|اوامر|مساعدة|help|السورس|سورس|المطور|مطور|القوانين|قوانين|الترحيب|ايدي|الايدي|معلومات|الاعدادات|الإعدادات|اعدادات|قفل|فتح|فك|افتح|تفعيل|ايقاف|إيقاف|العقاب|حد التحذير|تعيين|حذف|منع|الغاء|إلغاء|قائمة|مسح|تنظيف|تصفير|الصمت|وضع الصمت|حظر|طرد|كتم|تحذير|تثبيت|رفع|تنزيل|المشرفين|المحظورين|المكتومين|تفعيل|تعطيل|رتبتي|رتبته|المطورين|المالكين)/.test(t);
      if (isCmd) { await handleCommand(env, msg); return; }
    } else if (msg.text && msg.chat.type === "private") {
      if (env.IS_FACTORY) { await factoryMessage(env, msg); return; }
      await handleCommand(env, msg);
      return;
    }
    await guardMessage(env, msg);
  } catch (e) {
    // never let one update kill the webhook
  }
}

const COMMANDS = [
  { command: "start", description: "تشغيل البوت" },
  { command: "help", description: "عرض الأوامر" }
];

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/setup") {
      const target = `${url.origin}/`;
      const r = await fetch(
        API(env.BOT_TOKEN, "setWebhook") +
          `?url=${encodeURIComponent(target)}` +
          `&secret_token=${encodeURIComponent(WEBHOOK_SECRET)}` +
          `&allowed_updates=${encodeURIComponent(JSON.stringify(["message", "edited_message", "callback_query", "my_chat_member", "chat_member"]))}`
      );
      const j = await r.json();
      await tg(env, "setMyCommands", { commands: COMMANDS });
      return new Response(JSON.stringify(j), { headers: { "content-type": "application/json" } });
    }

    if (url.pathname === "/status") {
      const me = await tg(env, "getMe", {});
      const wh = await tg(env, "getWebhookInfo", {});
      return new Response(JSON.stringify({ me: me && me.result, webhook: wh && wh.result }), { headers: { "content-type": "application/json" } });
    }

    if (url.pathname === "/") {
      if (request.method === "GET") return new Response("Torky protection factory is running");
      const secret = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
      if (secret !== WEBHOOK_SECRET) return new Response("forbidden", { status: 403 });
      const fenv = {
        BOT_TOKEN: env.BOT_TOKEN, PROT: env.PROT,
        OWNER_ID: DEFAULT_OWNER_ID, ORIGIN: url.origin,
        IS_FACTORY: true, BOT_TAG: ""
      };
      const update = await request.json();
      ctx.waitUntil(handleUpdate(fenv, update, ctx));
      return new Response("ok");
    }

    // tenant bots installed through the factory: /t/<botId>
    const tm = url.pathname.match(/^\/t\/(\d+)$/);
    if (tm) {
      if (request.method !== "POST") return new Response("not found", { status: 404 });
      const secret = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
      if (secret !== WEBHOOK_SECRET) return new Response("forbidden", { status: 403 });
      const t = await env.PROT.get("t:" + tm[1], "json");
      if (!t || !t.token) return new Response("ok"); // uninstalled bot: swallow updates
      const tenv = {
        BOT_TOKEN: t.token, PROT: env.PROT,
        OWNER_ID: t.owner, ORIGIN: url.origin,
        IS_FACTORY: false, BOT_TAG: tm[1]
      };
      const update = await request.json();
      ctx.waitUntil(handleUpdate(tenv, update, ctx));
      return new Response("ok");
    }

    return new Response("not found", { status: 404 });
  },

  async scheduled(event, env, ctx) {
    // captcha expiry: kick unverified members after 5 minutes
    const l = await env.PROT.list({ prefix: "c:" });
    const now = Date.now();
    for (const k of l.keys) {
      const v = await env.PROT.get(k.name, "json");
      if (!v || !v.ts) { await env.PROT.delete(k.name); continue; }
      if (now - v.ts > 5 * 60 * 1000) {
        const parts = k.name.split(":"); // c:chat:user
        const chatId = parts[1], userId = Number(parts[2]);
        // resolve the bot that owns this group (factory bot by default)
        let benv = { BOT_TOKEN: env.BOT_TOKEN, PROT: env.PROT, OWNER_ID: DEFAULT_OWNER_ID, IS_FACTORY: true, BOT_TAG: "" };
        if (v.b) {
          const t = await env.PROT.get("t:" + v.b, "json");
          if (!t || !t.token) { await env.PROT.delete(k.name); continue; }
          benv = { BOT_TOKEN: t.token, PROT: env.PROT, OWNER_ID: t.owner, IS_FACTORY: false, BOT_TAG: v.b };
        }
        await kickUser(benv, chatId, userId);
        if (v.msgId) await del(benv, chatId, v.msgId);
        await env.PROT.delete(k.name);
        await send(benv, chatId, `⏰ عضو ما أكدش التحقق في الوقت المحدد واتطرد تلقائيًا.`);
      }
    }
  }
};
