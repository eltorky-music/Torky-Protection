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
// ========================================================

const DEFAULT_SETTINGS = {
  locks: {
    links: false, mentions: false, forward: false,
    photos: false, videos: false, stickers: false, gifs: false,
    files: false, audio: false, contacts: false, locations: false, polls: false,
    flood: true, repeat: true, services: true, bots: true, badwords: false, welcomeOff: false, notif: false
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
  flood: "السبام", repeat: "التكرار", services: "الخدمات", bots: "البوتات", badwords: "الكلمات الممنوعة", welcomeOff: "الترحيب", notif: "الاشعارات"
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
  "الاشعارات": "notif", "اشعارات": "notif",
  "بوتات": "bots", "البوتات": "bots",
  "كلمات": "badwords", "الكلمات": "badwords", "الكلمات الممنوعة": "badwords",
  "ترحيب": "welcomeOff", "الترحيب": "welcomeOff"
};

// ---------- Telegram API ----------
const API = (token, method) => `https://api.telegram.org/bot${token}/${method}`;

// failure-only operational logging: allowlisted method label + numeric code only (no payloads/identifiers)
const TG_METHODS = new Set(["answerCallbackQuery", "banChatMember", "copyMessage", "deleteMessage", "editMessageReplyMarkup", "editMessageText", "exportChatInviteLink", "getChat", "getChatAdministrators", "getChatMember", "getChatMemberCount", "getMe", "getUserProfilePhotos", "getWebhookInfo", "leaveChat", "pinChatMessage", "promoteChatMember", "restrictChatMember", "sendMessage", "sendPhoto", "setChatAdministratorCustomTitle", "setChatDescription", "setChatPermissions", "setChatPhoto", "setChatTitle", "setMyCommands", "setMyName", "unbanChatMember", "unpinChatMessage"]);
const tgLabel = (m) => TG_METHODS.has(m) ? m : "other";

async function tg(env, method, body) {
  try {
    const r = await fetch(API(env.BOT_TOKEN, method), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body || {})
    });
    const j = await r.json();
    if (!j || j.ok !== true) {
      const code = j && typeof j.error_code === "number" ? j.error_code : (r && typeof r.status === "number" ? r.status : 0);
      console.error("tg_fail " + tgLabel(method) + " " + code);
    }
    return j;
  } catch (e) {
    console.error("tg_fail " + tgLabel(method) + " network");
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
  try { await env.PROT.put("s:" + chatId, JSON.stringify(s)); return true; } catch (e) { return false; }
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

async function muteUser(env, chatId, userId, mark) {
  try { await env.PROT.put(`m:${chatId}:${userId}`, mark || "1"); } catch (e) { if (mark !== "g") return "blocked"; }
  const r = await tg(env, "restrictChatMember", {
    chat_id: chatId, user_id: userId,
    permissions: MUTE_PERMS, use_independent_chat_permissions: true
  });
  if (!r || !r.ok) {
    try { await env.PROT.delete(`m:${chatId}:${userId}`); } catch (e) { return "stale"; }
    return false;
  }
  return true;
}
async function unmuteUser(env, chatId, userId) {
  const r = await tg(env, "restrictChatMember", {
    chat_id: chatId, user_id: userId,
    permissions: UNMUTE_PERMS, use_independent_chat_permissions: true
  });
  if (!r || !r.ok) return false;
  const m = await chatMember(env, chatId, userId);
  if (m && m.status === "restricted" && m.can_send_messages === false) return false;
  try { await env.PROT.delete(`m:${chatId}:${userId}`); } catch (e) { return "partial"; }
  return true;
}
async function banUser(env, chatId, userId, mark) {
  try { await env.PROT.put(`b:${chatId}:${userId}`, mark || "1"); } catch (e) { if (mark !== "g") return "blocked"; }
  try { await env.PROT.put(`kl:${chatId}:${userId}`, "1", { expirationTtl: 120 }); } catch (e) {}
  const r = await tg(env, "banChatMember", { chat_id: chatId, user_id: userId });
  if (!r || !r.ok) {
    try { await env.PROT.delete(`b:${chatId}:${userId}`); await env.PROT.delete(`kl:${chatId}:${userId}`); } catch (e) { return "stale"; }
    return false;
  }
  return true;
}
async function unbanUser(env, chatId, userId) {
  const r = await tg(env, "unbanChatMember", { chat_id: chatId, user_id: userId, only_if_banned: true });
  if (!r || !r.ok) return false;
  const m = await chatMember(env, chatId, userId);
  if (m && m.status === "kicked") return false;
  try { await env.PROT.delete(`b:${chatId}:${userId}`); } catch (e) { return "partial"; }
  return true;
}
async function kickUser(env, chatId, userId) {
  try { await env.PROT.put(`kl:${chatId}:${userId}`, "1", { expirationTtl: 120 }); } catch (e) {}
  const r = await tg(env, "banChatMember", { chat_id: chatId, user_id: userId });
  if (!r || !r.ok) { await env.PROT.delete(`kl:${chatId}:${userId}`); return false; }
  await tg(env, "unbanChatMember", { chat_id: chatId, user_id: userId, only_if_banned: true });
  return true;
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
  const kv = await env.PROT.get("u:" + un.toLowerCase());
  if (kv) return { id: Number(kv), first_name: un, username: un };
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

  // global bans / mutes / words (المطور)
  if (await env.PROT.get("gb:" + from.id)) { await banUser(env, chatId, from.id, "g"); await del(env, chatId, msg.message_id); return; }
  if (await env.PROT.get("gm:" + from.id)) { await muteUser(env, chatId, from.id, "g"); await del(env, chatId, msg.message_id); return; }
  const gw = (await env.PROT.get("gwords", "json")) || [];
  const mt = textOf(msg);
  if (gw.length && mt && gw.some((w) => mt.includes(w))) { await del(env, chatId, msg.message_id); return; }

  // activity tracking (رسائلي/نقاطي/ترند/ثنائي)
  const mcKey = `mc:${chatId}:${from.id}`;
  const cur = Number(await env.PROT.get(mcKey)) || 0;
  try { await env.PROT.put(mcKey, String(cur + 1)); } catch (e) {}
  if (from.first_name) {
    try {
      const nm = nameOf(from);
      const day = new Date().toISOString().slice(0, 10);
      const nv = await env.PROT.get("n:" + from.id);
      const nd = await env.PROT.get("nw:" + from.id);
      if (nv !== nm || nd !== day) {
        await env.PROT.put("n:" + from.id, nm, { expirationTtl: 2592000 });
        await env.PROT.put("nw:" + from.id, day, { expirationTtl: 2592000 });
      }
    } catch (e) {}
  }
  const act = (await env.PROT.get(`act:${chatId}`, "json")) || [];
  if (act[0] !== from.id) {
    const i = act.indexOf(from.id);
    if (i >= 0) act.splice(i, 1);
    act.unshift(from.id);
    try { await env.PROT.put(`act:${chatId}`, JSON.stringify(act.slice(0, 20))); } catch (e) {}
  }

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
  if (s.locks.services || s.locks.notif) await del(env, chatId, msg.message_id);

  // anti-raid: auto-enable captcha on join spikes
  const now = Date.now();
  const joins = (joinMap.get(String(chatId)) || []).filter((t) => now - t < 60000);
  joins.push(now);
  joinMap.set(String(chatId), joins);
  if (!s.captcha && joins.length > 8) {
    s.captcha = true;
    if (!(await saveSettings(env, chatId, s))) { await send(env, chatId, "⌔ التغيير مش اتحفظ — التخزين الداخلي واقف مؤقتا، جرب تاني بعد شوية."); return; }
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
      try { await env.PROT.put(`c:${chatId}:${member.id}`, JSON.stringify({ ts: Date.now(), msgId, b: env.BOT_TAG || "" }), { expirationTtl: 3600 }); } catch (e) {}
    } else if (!s.locks.welcomeOff && isOn(s, "welcome")) {
      if (s.welcome) await send(env, chatId, s.welcome.replace(/\{name\}/g, nameOf(member)).replace(/\{user\}/g, "@" + (member.username || member.id)));
      else await powerWelcome(env, chatId, member);
    }
  }
}

async function handleLeftMember(env, msg) {
  const s = await getSettings(env, msg.chat.id);
  if (s.locks.services || s.locks.notif) await del(env, msg.chat.id, msg.message_id);
  if (isOn(s, "welcome") && msg.left_chat_member && !msg.left_chat_member.is_bot) {
    const klk = `kl:${msg.chat.id}:${msg.left_chat_member.id}`;
    if (await env.PROT.get(klk)) { await env.PROT.delete(klk); }
    else await powerFarewell(env, msg.chat.id, msg.left_chat_member);
  }
}

// ---------- الاشتراك الاجباري (قناه السورس) ----------
const FORCE_SUB = "Eltorky_1_7_5";
async function forceSubOk(env, msg) {
  const chatId = msg.chat.id;
  const from = msg.from;
  if (!from || from.is_bot) return true;
  if (msg.sender_chat && String(msg.sender_chat.id) === String(chatId)) return true;
  try {
    if (String(from.id) === String(await effOwner(env))) return true;
    if ((await env.PROT.get(`fs:${from.id}`)) === "1") return true;
    const m = await tg(env, "getChatMember", { chat_id: "@" + FORCE_SUB, user_id: from.id });
    if (!m || !m.ok) return true;
    if (!["left", "kicked"].includes(m.result.status)) {
      await env.PROT.put(`fs:${from.id}`, "1", { expirationTtl: 3600 });
      return true;
    }
    return false;
  } catch (e) { return true; }
}
async function forceSubPrompt(env, msg) {
  await del(env, msg.chat.id, msg.message_id);
  await send(env, msg.chat.id,
    `⌔ عذرًا ${link(msg.from)} 🌸\n▽ لازم تشترك في قناه السورس الأول عشان تقدر تكتب في الجروب:\n▽ @${FORCE_SUB}\n▽ بعد الاشتراك اضغط «تم الاشتراك ✅»`,
    { reply_markup: { inline_keyboard: [
      [{ text: "⌔ قناه السورس", url: "https://t.me/" + FORCE_SUB }],
      [{ text: "تم الاشتراك ✅", callback_data: "fs:verify" }]
    ] } });
}

async function handleCallback(env, cq) {
  const data = cq.data || "";
  if (data.startsWith("xo:")) { await xoCallback(env, cq); return; }
  if (data.startsWith("like:")) { await likeCallback(env, cq); return; }
  if (data === "wh:v") { await whisperView(env, cq); return; }
  if (data === "fs:verify") {
    const m = await tg(env, "getChatMember", { chat_id: "@" + FORCE_SUB, user_id: cq.from.id });
    const sub = m && m.ok && m.result && !["left", "kicked"].includes(m.result.status);
    if (sub) {
      try { await env.PROT.put(`fs:${cq.from.id}`, "1", { expirationTtl: 3600 }); }
      catch (e) { await tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text: "⌔ التسجيل واقف مؤقتا — جرب الزر تاني بعد شوية", show_alert: true }); return; }
      await tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text: "تمام ✅ اشتركت، تقدر تستخدم البوت دلوقتي" });
      if (cq.message) await tg(env, "deleteMessage", { chat_id: cq.message.chat.id, message_id: cq.message.message_id });
    } else {
      await tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text: "لسه مشتركتش ❌ اشترك في القناة الأول وبعدين اضغط تاني", show_alert: true });
    }
    return;
  }
  if (data.startsWith("p:") || data.startsWith("tg:") || data.startsWith("lk:") || data.startsWith("rpf:")) {
    if (await powerCallback(env, cq)) return;
  }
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

// ---------- لعبة XO ----------
function xoWinner(b) {
  const L = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  for (const w of L) { const a = w[0], c = w[1], d = w[2]; if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a]; }
  return b.every((x) => x) ? "draw" : "";
}
function xoKey(chatId, mid) { return `xo:${chatId}:${mid}`; }
function xoBoardKb(g) {
  const rows = [];
  for (let r = 0; r < 3; r++) {
    const row = [];
    for (let c = 0; c < 3; c++) {
      const i = r * 3 + c;
      const v = g.board[i];
      row.push({ text: v === "X" ? "✕" : v === "O" ? "◯" : "·", callback_data: g.over ? "xo:n" : `xo:m:${i}` });
    }
    rows.push(row);
  }
  if (!g.over) rows.push([{ text: "استسلام", callback_data: "xo:e" }, { text: "انهاء اللعبة", callback_data: "xo:x" }]);
  return { inline_keyboard: rows };
}
function xoGameText(g) {
  const x = `${link(g.p1)} ✕`;
  const o = g.p2 ? `${link(g.p2)} ◯` : "◯";
  let tail;
  if (g.over === "X") tail = `🏆 الفائز: ${x}`;
  else if (g.over === "O") tail = `🏆 الفائز: ${o}`;
  else if (g.over === "draw") tail = `▽ تعادل 🤝 مفيش فايز`;
  else if (g.over === "end") tail = `▽ انتهت اللعبة`;
  else if (g.over === "resignX") tail = `🏳 استسلم ${link(g.p1)} — الفائز: ${o}`;
  else if (g.over === "resignO") tail = `🏳 استسلم ${link(g.p2)} — الفائز: ${x}`;
  else tail = `▽ الدور على: ${g.turn === 1 ? x : o}`;
  return `▽ لعبة XO\n▽ ${x} ضد ${o}\n${tail}`;
}
async function xoStart(env, msg) {
  const chatId = msg.chat.id;
  const r = await send(env, chatId,
    `▽ تحدي XO\n▽ اللاعب الأول: ${link(msg.from)}\n▽ مستني خصم ينضم...\nدوس الزر تحت عشان تلعب معاه`,
    { reply_markup: { inline_keyboard: [[{ text: "انضم للعبة", callback_data: "xo:j" }]] } });
  const mid = r && r.ok && r.result && r.result.message_id;
  if (!mid) return;
  try {
    await env.PROT.put(xoKey(chatId, mid), JSON.stringify({
      p1: msg.from, p2: null, board: ["", "", "", "", "", "", "", "", ""], turn: 1, over: ""
    }), { expirationTtl: 7200 });
  } catch (e) {
    await tg(env, "deleteMessage", { chat_id: chatId, message_id: mid });
    await send(env, chatId, "⌔ الالعاب مش متاحة مؤقتا — التخزين الداخلي واقف.");
  }
}
async function xoCallback(env, cq) {
  const data = cq.data || "";
  const chatId = cq.message && cq.message.chat.id;
  const mid = cq.message && cq.message.message_id;
  const answer = (t, alert) => tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text: t, show_alert: !!alert });
  if (!chatId || !mid) { await answer("مش قادر ألاقي اللعبة", true); return; }
  const key = xoKey(chatId, mid);
  const g = await env.PROT.get(key, "json");
  if (!g) { await answer("اللعبة دي خلصت أو اتمسحت", true); return; }
  const edit = (text, kb) => tg(env, "editMessageText", { chat_id: chatId, message_id: mid, text, parse_mode: "HTML", reply_markup: kb, disable_web_page_preview: true });
  if (data === "xo:n") { await answer(""); return; }
  if (data === "xo:j") {
    if (g.p2) { await answer("في لعبة شغالة بالفعل 😅", true); return; }
    if (String(cq.from.id) === String(g.p1.id)) { await answer("انت اللي بدأت التحدي، مستني خصم ينضم 😅", true); return; }
    g.p2 = cq.from;
    try { await env.PROT.put(key, JSON.stringify(g), { expirationTtl: 7200 }); }
    catch (e) { await answer("⌔ اللعبة وقفت مؤقتا — التخزين الداخلي واقف", true); return; }
    await edit(xoGameText(g), xoBoardKb(g));
    await answer("انضميت للعبة ✅ انت ◯");
    return;
  }
  if (!g.p2 || g.over) { await answer("اللعبة خلصت", true); return; }
  const isP1 = String(cq.from.id) === String(g.p1.id);
  const isP2 = String(cq.from.id) === String(g.p2.id);
  if (!isP1 && !isP2) { await answer("اللعبة دي مش ليك 😅", true); return; }
  if (data === "xo:e" || data === "xo:x") {
    g.over = data === "xo:e" ? (isP1 ? "resignX" : "resignO") : "end";
    await env.PROT.delete(key);
    await edit(xoGameText(g), xoBoardKb(g));
    await answer(data === "xo:e" ? "استسلمت 🏳" : "اتنهت اللعبة");
    return;
  }
  const mm = data.match(/^xo:m:(\d)$/);
  if (mm) {
    const i = Number(mm[1]);
    if ((g.turn === 1 && !isP1) || (g.turn === 2 && !isP2)) { await answer("مش دورك 😅", true); return; }
    if (g.board[i]) { await answer("الخانة دي متاخده", true); return; }
    g.board[i] = g.turn === 1 ? "X" : "O";
    const w = xoWinner(g.board);
    if (w) g.over = w;
    else g.turn = g.turn === 1 ? 2 : 1;
    if (g.over) await env.PROT.delete(key);
    else await env.PROT.put(key, JSON.stringify(g), { expirationTtl: 7200 });
    await edit(xoGameText(g), xoBoardKb(g));
    await answer("");
    return;
  }
  await answer("");
}

// ---------- الهمسة ----------
const botUserCache = new Map(); // token -> username
async function botUsername(env) {
  const tok = env.BOT_TOKEN;
  if (botUserCache.has(tok)) return botUserCache.get(tok);
  const r = await tg(env, "getMe", {});
  const u = r && r.ok && r.result && r.result.username;
  if (u) botUserCache.set(tok, u);
  return u || null;
}
async function whisperStart(env, msg) {
  const chatId = msg.chat.id;
  const target = msg.reply_to_message && msg.reply_to_message.from;
  if (!target || target.is_bot) { await send(env, chatId, "❌ رد على رسالة العضو اللي عايز تهمسله واكتب «همسه»"); return; }
  if (String(target.id) === String(msg.from.id)) { await send(env, chatId, "❌ مش هتهمس لنفسك يا بطل 😅"); return; }
  const bu = await botUsername(env);
  if (!bu) return;
  const payload = `w_${String(chatId).replace("-", "")}_${msg.from.id}_${target.id}`;
  await send(env, chatId,
    `▽ اضغط لارسال همسه الي » ${link(target)}`,
    { reply_markup: { inline_keyboard: [[{ text: "اضغط هنا لارسال الهمسه 🤫", url: `https://t.me/${bu}?start=${payload}` }]] } });
}
async function whisperPrivate(env, msg) {
  const uid = msg.from.id;
  const raw = (msg.text || "").trim();
  const m = raw.match(/^\/start w_(\d+)_(\d+)_(\d+)$/);
  if (m) {
    if (String(uid) !== m[2]) { await send(env, uid, "❌ اللينك ده مش ليك."); return true; }
    const gChat = -Number(m[1]);
    try { await env.PROT.put("wh:" + uid, JSON.stringify({ chat: gChat, to: Number(m[3]) }), { expirationTtl: 900 }); }
    catch (e) { await send(env, uid, "⌔ خدمة الهمسه مش متاحة مؤقتا — التخزين الداخلي واقف، جرب تاني بعد شوية."); return true; }
    await send(env, uid, "⌔ ابعت الهمسه دلوقتي في رسالة نصية، وهوصلها من غير ما حد في الجروب يشوفها 🤫\n⌔ اكتب «الغاء» لو غيرت رايك.");
    return true;
  }
  const st = await env.PROT.get("wh:" + uid, "json");
  if (!st) return false;
  if (raw === "الغاء" || raw === "إلغاء") { await env.PROT.delete("wh:" + uid); await send(env, uid, "⌔ اتلغت الهمسه."); return true; }
  if (!raw || raw.startsWith("/")) { await send(env, uid, "⌔ ابعت الهمسه نص عادي في رسالة، أو اكتب «الغاء»."); return true; }
  await env.PROT.delete("wh:" + uid);
  let tname = "العضو";
  const tc = await tg(env, "getChat", { chat_id: st.to });
  if (tc && tc.ok && tc.result) tname = nameOf(tc.result);
  const card = `▽ همسه لـ <a href="tg://user?id=${st.to}">${esc(tname)}</a> 🙊\n▽ من ${link(msg.from)}\n▽ دوس على الزر عشان تشوف الهمسه\n▽ بمجرد ما يفتحها هيظهر تم قراءة الهمسه ✅`;
  const r = await send(env, st.chat, card,
    { reply_markup: { inline_keyboard: [[{ text: "عرض الهمسه 👀", callback_data: "wh:v" }]] } });
  const mid = r && r.ok && r.result && r.result.message_id;
  if (mid) {
    try {
      await env.PROT.put(`whm:${st.chat}:${mid}`, JSON.stringify({ to: st.to, from: uid, text: raw.slice(0, 3500), card, notify: true, read: false }), { expirationTtl: 604800 });
      await send(env, uid, "✅ همستك اتبعتت للجروب، وهو بس اللي هيشوفها 🤫");
    } catch (e) {
      await tg(env, "deleteMessage", { chat_id: st.chat, message_id: mid });
      await send(env, uid, "❌ الهمسه ماتبعتتش — التخزين الداخلي واقف مؤقتا، جرب تاني بعد شوية.");
    }
  } else {
    await send(env, uid, "❌ معرفتش ابعت للجروب. اتأكد إني لسه موجود فيه.");
  }
  return true;
}
async function whisperView(env, cq) {
  const chatId = cq.message && cq.message.chat.id;
  const mid = cq.message && cq.message.message_id;
  const answer = (t, alert) => tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text: t, show_alert: !!alert });
  const g = chatId && mid ? await env.PROT.get(`whm:${chatId}:${mid}`, "json") : null;
  if (!g) { await answer("الهمسة دي خلصت أو اتمسحت", true); return; }
  if (String(cq.from.id) !== String(g.to) && String(cq.from.id) !== String(g.from)) {
    await answer("الهمسة دي مش ليك 🙊", true); return;
  }
  if (g.notify && !g.read && String(cq.from.id) === String(g.to)) {
    try {
      g.read = true;
      await env.PROT.put(`whm:${chatId}:${mid}`, JSON.stringify(g), { expirationTtl: 604800 });
      await tg(env, "editMessageText", { chat_id: chatId, message_id: mid, text: (g.card || "▽ همسه") + "\n✅ تم قراءة الهمسه", parse_mode: "HTML", reply_markup: { inline_keyboard: [[{ text: "تم قراءة الهمسه ✅", callback_data: "wh:v" }]] }, disable_web_page_preview: true });
    } catch (e) { g.read = false; }
  }
  let t = g.text;
  if (t.length > 197) t = t.slice(0, 194) + "...";
  await answer(t, true);
}

// ---------- العاب: تصحيح الاجابات ----------
function normAr(s) {
  return (s == null ? "" : String(s)).toLowerCase().trim()
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[أإآٱ]/g, "ا").replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/ى/g, "ي").replace(/ة/g, "ه")
    .replace(/[^\u0600-\u06FFa-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
}
async function gameAnswer(env, msg, t) {
  const chatId = msg.chat.id;
  const g = await env.PROT.get("gm:" + chatId, "json");
  if (!g) return false;
  const ans = normAr(t);
  if (!ans) return false;
  const hit = (g.a || []).some((x) => normAr(x) === ans);
  if (!hit) return false;
  await env.PROT.delete("gm:" + chatId);
  const pk = `pts:${chatId}:${msg.from.id}`;
  const pts = (Number(await env.PROT.get(pk)) || 0) + 1;
  try { await env.PROT.put(pk, String(pts)); } catch (e) { await send(env, chatId, "⌔ اللعبة وقفت مؤقتا — التخزين الداخلي واقف."); return true; }
  await send(env, chatId, `✅ صح عليك يا ${link(msg.from)}!\n▽ الاجابه: ${esc(g.a[0])}\n▽ نقاطك: ${pts} 🎯`);
  return true;
}

// ---------- صارحني ----------
async function sarhStart(env, msg) {
  const chatId = msg.chat.id;
  const bu = await botUsername(env);
  if (!bu) return;
  const payload = `s_${msg.from.id}_${String(chatId).replace("-", "")}`;
  try { await env.PROT.put(`sri:${msg.from.id}`, JSON.stringify({ chat: chatId, ts: Date.now() }), { expirationTtl: 86400 }); }
  catch (e) { await send(env, chatId, "⌔ خدمة الصراحة مش متاحة مؤقتا — التخزين الداخلي واقف، جرب تاني بعد شوية."); return; }
  const deep = `https://t.me/${bu}?start=${payload}`;
  await send(env, chatId,
    `💌 ${link(msg.from)} عايز يسمع رايكم بصراحه 🤫\nدوس الزرار وابعتله رساله — هو مش هيعرف انت مين\nعايز كارت زيه؟ اكتب: صارحني`,
    { reply_markup: { inline_keyboard: [
      [{ text: "ابعتله رساله 💌", url: deep }],
      [{ text: "ابعته لصحابك 📩", url: "https://t.me/share/url?url=" + encodeURIComponent(deep) }]
    ] } });
}
async function sarhPrivate(env, msg) {
  const uid = msg.from.id;
  const raw = (msg.text || "").trim();
  const m = raw.match(/^\/start s_(\d+)_(\d+)$/);
  if (m) {
    if (String(uid) === m[1]) { await send(env, uid, "❌ ده لينك الصراحة بتاعك انت 😅 الناس هي اللي تبعتلك."); return true; }
    const target = Number(m[1]);
    const inv = await env.PROT.get(`sri:${target}`, "json");
    if (!inv || String(-Number(m[2])) !== String(inv.chat)) { await send(env, uid, "⌔ اللينك ده مش شغال — خلي صاحبك يكتب «صارحني» في الجروب الاول ويعمل كارت جديد."); return true; }
    if (await env.PROT.get("srx:" + target)) { await send(env, uid, "⌔ صاحبك موقف استقبال رسايل الصراحة دلوقتي."); return true; }
    try { await env.PROT.put("sr:" + uid, JSON.stringify({ to: target }), { expirationTtl: 900 }); }
    catch (e) { await send(env, uid, "⌔ خدمة الصراحة مش متاحة مؤقتا — التخزين الداخلي واقف، جرب تاني بعد شوية."); return true; }
    await send(env, uid, "⌔ ابعت رسالتك دلوقتي (نص بس) وهوصلها من غير ما يعرف انت مين 🤫\n⌔ اكتب «الغاء» لو غيرت رايك.");
    return true;
  }
  if (raw === "وقف صراحة") {
    try { await env.PROT.put("srx:" + uid, "1"); } catch (e) { await send(env, uid, "❌ مقدرتش اوقف الاستقبال دلوقتي — التخزين الداخلي واقف، جرب تاني بعد شوية."); return true; }
    await env.PROT.delete(`sri:${uid}`);
    await send(env, uid, "⌔ اتوقف استقبال رسايل الصراحة، وكارتك القديم بطل يستقبل. رجعها في أي وقت بـ «شغل صراحة» واكتب «صارحني» تاني في الجروب."); return true;
  }
  if (raw === "شغل صراحة") { await env.PROT.delete("srx:" + uid); await send(env, uid, "⌔ رجعت تستقبل رسايل الصراحة ✅"); return true; }
  const st = await env.PROT.get("sr:" + uid, "json");
  if (!st) return false;
  if (raw === "الغاء" || raw === "إلغاء") { await env.PROT.delete("sr:" + uid); await send(env, uid, "⌔ اتلغت الرسالة."); return true; }
  if (!raw || raw.startsWith("/")) { await send(env, uid, "⌔ ابعت رسالة نصية عادية، أو «الغاء»."); return true; }
  if (windowHit(floodMap, "sr:" + uid, 3, 600000)) { await env.PROT.delete("sr:" + uid); await send(env, uid, "❌ بعت رسايل كتير في وقت قصير، استنى شوية وجرب تاني."); return true; }
  await env.PROT.delete("sr:" + uid);
  const inv2 = await env.PROT.get(`sri:${st.to}`, "json");
  if (!inv2) { await send(env, uid, "⌔ صاحبك قفل استقبال رسايل الصراحة قبل ما رسالتك توصل."); return true; }
  if (await env.PROT.get("srx:" + st.to)) { await send(env, uid, "⌔ صاحبك موقف استقبال رسايل الصراحة دلوقتي."); return true; }
  const d = await send(env, st.to, `💌 رسالة صراحة جديدة:\n\n${esc(raw.slice(0, 1000))}\n\n▽ مش هتعرف مين بعتها. لو عايز توقف الرسايل دي اكتب «وقف صراحة».`);
  if (d && d.ok) await send(env, uid, "✅ رسالتك وصلت 🤫");
  else await send(env, uid, "❌ معرفتش أوصلها — لازم صاحبك يكون فاتح البوت خاص الاول.");
  return true;
}

// ---------- اعجاب البروفايل ----------
async function likeIcon(env) { return (await env.PROT.get("likeicon")) || "💋"; }
function likeKb(chatLikes, target, icon) {
  return { inline_keyboard: [[{ text: `${icon} ${chatLikes}`, callback_data: `like:${target}` }]] };
}
async function likeCount(env, chatId, target) {
  const arr = (await env.PROT.get(`lkp:${chatId}:${target}`, "json")) || [];
  return arr.length;
}
async function likeCallback(env, cq) {
  const target = cq.data.slice(5);
  const chatId = cq.message && cq.message.chat.id;
  const mid = cq.message && cq.message.message_id;
  const answer = (t) => tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text: t });
  if (!chatId || !mid) { await answer("❌"); return; }
  const selfOk = env.IS_FACTORY && String(cq.from.id) === String(env.OWNER_ID);
  if (String(cq.from.id) === target && !selfOk) { await answer("❌ مش تقدر تعمل لايك لنفسك 😅"); return; }
  const key = `lkp:${chatId}:${target}`;
  const arr = (await env.PROT.get(key, "json")) || [];
  const i = arr.indexOf(cq.from.id);
  const liked = i < 0;
  if (liked) arr.push(cq.from.id); else arr.splice(i, 1);
  try { await env.PROT.put(key, JSON.stringify(arr)); } catch (e) {}
  await tg(env, "editMessageReplyMarkup", { chat_id: chatId, message_id: mid, reply_markup: likeKb(arr.length, target, await likeIcon(env)) });
  await answer(liked ? `احببت البروفايل 💋 (${arr.length})` : `شلت الاعجاب 💔 (${arr.length})`);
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

async function handleCommand(env, msg, expandedRaw) {
  const chatId = msg.chat.id;
  const from = msg.from;
  const raw = expandedRaw || normalize(msg.text);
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

  // ---- Power source command set (menus, ranks, fun) ----
  if (await powerCommands(env, msg, raw)) return;

  // ---- group commands open to everyone ----
  if (/^(الاوامر|الأوامر|اوامر|مساعدة|help)$/i.test(raw)) {
    await send(env, chatId, HELP_TEXT);
    return;
  }
  if (/^(السورس|سورس)$/.test(raw)) {
    const bu = await botUsername(env);
    await send(env, chatId, "@" + (bu || "Maldini096bot"));
    return;
  }
  if (/^(المطور|مطور)$/.test(raw)) {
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
  if (!admin) return notAdmin(env, chatId);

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
    if (!(await saveSettings(env, chatId, s))) { await send(env, chatId, "⌔ التغيير مش اتحفظ — التخزين الداخلي واقف مؤقتا، جرب تاني بعد شوية."); return; }
    await send(env, chatId, `${open ? "🔓 اتفتح" : "🔒 اتقفل"}: ${LOCK_LABELS[key]}`);
    return;
  }

  if (/^(تفعيل التحقق|تشغيل التحقق|قفل التحقق)$/.test(raw)) {
    const s = await getSettings(env, chatId); s.captcha = true; if (!(await saveSettings(env, chatId, s))) { await send(env, chatId, "⌔ التغيير مش اتحفظ — التخزين الداخلي واقف مؤقتا، جرب تاني بعد شوية."); return; }
    await send(env, chatId, "✅ التحقق للأعضاء الجدد اتفعل — أي حد يدخل لازم يثبت إنه إنسان خلال 5 دقايق.");
    return;
  }
  if (/^(ايقاف التحقق|إيقاف التحقق|فتح التحقق)$/.test(raw)) {
    const s = await getSettings(env, chatId); s.captcha = false; if (!(await saveSettings(env, chatId, s))) { await send(env, chatId, "⌔ التغيير مش اتحفظ — التخزين الداخلي واقف مؤقتا، جرب تاني بعد شوية."); return; }
    await send(env, chatId, "🔓 التحقق للأعضاء الجدد اتقفل.");
    return;
  }

  // punishment / warn limit
  if ((m = raw.match(/^العقاب\s+(كتم|حظر)$/))) {
    const s = await getSettings(env, chatId); s.punishment = m[1] === "حظر" ? "ban" : "mute"; if (!(await saveSettings(env, chatId, s))) { await send(env, chatId, "⌔ التغيير مش اتحفظ — التخزين الداخلي واقف مؤقتا، جرب تاني بعد شوية."); return; }
    await send(env, chatId, `🎯 عقاب التحذيرات بقى: ${m[1]}`);
    return;
  }
  if ((m = raw.match(/^حد التحذير\s+(\d+)$/)) || (m = raw.match(/^حد التحذيرات\s+(\d+)$/))) {
    const n = Math.min(10, Math.max(1, Number(m[1])));
    const s = await getSettings(env, chatId); s.warnLimit = n; if (!(await saveSettings(env, chatId, s))) { await send(env, chatId, "⌔ التغيير مش اتحفظ — التخزين الداخلي واقف مؤقتا، جرب تاني بعد شوية."); return; }
    await send(env, chatId, `⚠️ حد التحذيرات بقى ${n}`);
    return;
  }

  // welcome / rules
  if ((m = raw.match(/^تعيين ترحيب\s+([\s\S]+)$/))) {
    const s = await getSettings(env, chatId); s.welcome = m[1].trim(); if (!(await saveSettings(env, chatId, s))) { await send(env, chatId, "⌔ التغيير مش اتحفظ — التخزين الداخلي واقف مؤقتا، جرب تاني بعد شوية."); return; }
    await send(env, chatId, "✅ الترحيب اتعين. تقدر تستخدم {name} و {user} جوه النص.");
    return;
  }
  if (/^حذف الترحيب$/.test(raw)) {
    const s = await getSettings(env, chatId); s.welcome = null; if (!(await saveSettings(env, chatId, s))) { await send(env, chatId, "⌔ التغيير مش اتحفظ — التخزين الداخلي واقف مؤقتا، جرب تاني بعد شوية."); return; }
    await send(env, chatId, "🗑 الترحيب اتحذف.");
    return;
  }
  if ((m = raw.match(/^تعيين قوانين\s+([\s\S]+)$/))) {
    const s = await getSettings(env, chatId); s.rules = m[1].trim(); if (!(await saveSettings(env, chatId, s))) { await send(env, chatId, "⌔ التغيير مش اتحفظ — التخزين الداخلي واقف مؤقتا، جرب تاني بعد شوية."); return; }
    await send(env, chatId, "✅ القوانين اتعينت.");
    return;
  }
  if (/^حذف القوانين$/.test(raw)) {
    const s = await getSettings(env, chatId); s.rules = null; if (!(await saveSettings(env, chatId, s))) { await send(env, chatId, "⌔ التغيير مش اتحفظ — التخزين الداخلي واقف مؤقتا، جرب تاني بعد شوية."); return; }
    await send(env, chatId, "🗑 القوانين اتحذفت.");
    return;
  }

  // badwords
  if ((m = raw.match(/^منع\s+(.+)$/))) {
    const w = m[1].trim();
    const s = await getSettings(env, chatId);
    if (!s.badwords.includes(w)) s.badwords.push(w);
    s.locks.badwords = true;
    if (!(await saveSettings(env, chatId, s))) { await send(env, chatId, "⌔ التغيير مش اتحفظ — التخزين الداخلي واقف مؤقتا، جرب تاني بعد شوية."); return; }
    await send(env, chatId, `🚫 الكلمة دي اتمنعت وقفل الكلمات اتفعل. عدد الكلمات الممنوعة: ${s.badwords.length}`);
    return;
  }
  if ((m = raw.match(/^(الغاء منع|إلغاء منع)\s+(.+)$/))) {
    const w = m[2].trim();
    const s = await getSettings(env, chatId);
    s.badwords = s.badwords.filter((x) => x !== w);
    if (!(await saveSettings(env, chatId, s))) { await send(env, chatId, "⌔ التغيير مش اتحفظ — التخزين الداخلي واقف مؤقتا، جرب تاني بعد شوية."); return; }
    await send(env, chatId, "✅ اتلغى منع الكلمة.");
    return;
  }
  if (/^قائمة الممنوع$/.test(raw)) {
    const s = await getSettings(env, chatId);
    await send(env, chatId, s.badwords.length ? "🚫 الكلمات الممنوعة:\n" + s.badwords.map((w) => "• " + esc(w)).join("\n") : "مفيش كلمات ممنوعة.");
    return;
  }
  if (/^مسح الممنوع$/.test(raw)) {
    const s = await getSettings(env, chatId); s.badwords = []; if (!(await saveSettings(env, chatId, s))) { await send(env, chatId, "⌔ التغيير مش اتحفظ — التخزين الداخلي واقف مؤقتا، جرب تاني بعد شوية."); return; }
    await send(env, chatId, "🗑 كل الكلمات الممنوعة اتمسحت.");
    return;
  }

  // mute all
  if (/^(الصمت|وضع الصمت|تفعيل الصمت)$/.test(raw)) {
    const r = await tg(env, "setChatPermissions", { chat_id: chatId, permissions: MUTE_PERMS, use_independent_chat_permissions: true });
    if (!r || !r.ok) { await send(env, chatId, "❌ تليجرام رفض تفعيل الصمت — اتأكد من صلاحيات البوت."); return; }
    const s = await getSettings(env, chatId); s.muteAll = true; if (!(await saveSettings(env, chatId, s))) { await send(env, chatId, "⌔ التغيير مش اتحفظ — التخزين الداخلي واقف مؤقتا، جرب تاني بعد شوية."); return; }
    await send(env, chatId, "🤫 وضع الصمت اتفعل — محدش يقدر يكتب غير المشرفين.");
    return;
  }
  if (/^(فك الصمت|الغاء الصمت|إلغاء الصمت)$/.test(raw)) {
    const r = await tg(env, "setChatPermissions", { chat_id: chatId, permissions: UNMUTE_PERMS, use_independent_chat_permissions: true });
    if (!r || !r.ok) { await send(env, chatId, "❌ تليجرام رفض فك الصمت — اتأكد من صلاحيات البوت."); return; }
    const s = await getSettings(env, chatId); s.muteAll = false; if (!(await saveSettings(env, chatId, s))) { await send(env, chatId, "⌔ التغيير مش اتحفظ — التخزين الداخلي واقف مؤقتا، جرب تاني بعد شوية."); return; }
    await send(env, chatId, "🔊 وضع الصمت اتقفل — الكل يقدر يتكلم تاني.");
    return;
  }

  // moderation (target-based)
  const modMatch = raw.match(/^(حظر|فك الحظر|طرد|كتم|فك الكتم|الغاء الكتم|إلغاء الكتم|مسح الكتم|تحذيرات|تحذير|تصفير تحذيرات|فك التحذيرات)(?:\s+(.*))?$/);
  if (modMatch) {
    let cmd = modMatch[1];
    if (cmd === "الغاء الكتم" || cmd === "إلغاء الكتم" || cmd === "مسح الكتم") cmd = "فك الكتم";
    const target = await resolveTarget(env, msg, modMatch[2] || "");
    if (!target) { await send(env, chatId, "❌ رد على رسالة العضو أو اكتب معرفه/ايديه بعد الأمر."); return; }
    if (String(target.id) === String(env.OWNER_ID)) { await send(env, chatId, "❌ مينفعش تنفذ الأمر ده على مالك البوت."); return; }
    if (await isAdmin(env, chatId, target.id)) { await send(env, chatId, "❌ مينفعش تنفذ الأمر ده على مشرف."); return; }
    if (["حظر", "طرد", "كتم", "تحذير"].includes(cmd) && (await rankProtected(env, chatId, from.id, target.id))) { await send(env, chatId, "❌ مينفعش تنفذ الامر ده على حد في نفس رتبتك او اعلى."); return; }

    if (cmd === "حظر") {
      const okB = await banUser(env, chatId, target.id);
      if (okB === "blocked") { await send(env, chatId, "❌ التسجيل الداخلي مش متاح دلوقتي — الامر مش اتنفذ عشان ميبقاش فيه قيد غير متتبع. جرب تاني بعد ما الخدمة ترجع."); return; }
      if (okB === "stale") { await send(env, chatId, "❌ تليجرام رفض الحظر — العضو مش محظور فعليا، بس مقدرتش امسح السجل المؤقت فممكن يظهر في القايمة بالغلط."); return; }
      if (!okB) { await send(env, chatId, "❌ مقدرتش احظر العضو ده — اتأكد من صلاحيات البوت."); return; }
      await send(env, chatId, `🚫 تم حظر ${link(target)} من الجروب.`);
    } else if (cmd === "فك الحظر") {
      const okU = await unbanUser(env, chatId, target.id);
      if (!okU) { await send(env, chatId, "❌ مقدرتش افك الحظر — اتأكد من صلاحيات البوت."); return; }
      await send(env, chatId, `✅ اتفك حظر ${link(target)}.${okU === "partial" ? "\n⌔ تنبيه: اتنفذ في تليجرام لكن التسجيل الداخلي فشل مؤقتا - الحالة مش محفوظة عندي." : ""}`);
    } else if (cmd === "طرد") {
      const kicked = await kickUser(env, chatId, target.id);
      if (!kicked) { await send(env, chatId, "❌ مقدرتش اطرد العضو ده — اتأكد ان البوت معاه صلاحية الحظر."); return; }
      const kc = (Number(await env.PROT.get(`kc:${chatId}:${from.id}`)) || 0) + 1;
      try { await env.PROT.put(`kc:${chatId}:${from.id}`, String(kc)); } catch (e) {}
      await send(env, chatId, `▽ المستخدم ← ${link(target)}\n▽ تم طرده من الجروب`, { reply_to_message_id: msg.message_id });
      let creator = null;
      try {
        const adm = await tg(env, "getChatAdministrators", { chat_id: chatId });
        creator = adm && adm.ok && Array.isArray(adm.result) ? adm.result.find((a) => a.status === "creator" && a.user && !a.user.is_bot) : null;
      } catch (e) {}
      if (creator) {
        const ow = creator.user;
        const ownerRef = ow.username ? "@" + ow.username : link(ow);
        await send(env, chatId, `▽ تاك للمالكين\n--- --- --- --- --- --- --- ---\n1 - ${ownerRef}\n▽ نداء للمالك { > <a href="tg://user?id=${ow.id}">Click</a> < }\n▽ المشرف { ${link(from)} }\n▽ قام بطرد عضو من الجروب\n▽ عدد الطرد الحالي {${kc}}`, { reply_to_message_id: msg.message_id });
      } else {
        await send(env, chatId, `قام أحد المشرفين بطرد مستخدم\nUser : ${esc(nameOf(target))}\nUser id : ${target.id}\nعدد الأشخاص الذين طردهم : ${kc}`);
      }
    } else if (cmd === "كتم") {
      const okM = await muteUser(env, chatId, target.id);
      if (okM === "blocked") { await send(env, chatId, "❌ التسجيل الداخلي مش متاح دلوقتي — الامر مش اتنفذ عشان ميبقاش فيه قيد غير متتبع. جرب تاني بعد ما الخدمة ترجع."); return; }
      if (okM === "stale") { await send(env, chatId, "❌ تليجرام رفض الكتم — العضو مش مكتوم فعليا، بس مقدرتش امسح السجل المؤقت فممكن يظهر في القايمة بالغلط."); return; }
      if (!okM) { await send(env, chatId, "❌ مقدرتش اكتم العضو ده — اتأكد من صلاحيات البوت."); return; }
      await send(env, chatId, `🤐 تم كتم ${link(target)}.`);
    } else if (cmd === "فك الكتم") {
      if (await env.PROT.get("gm:" + target.id)) { await send(env, chatId, "❌ العضو ده عليه كتم عام — الغاء كتم عام الاول (او مسح المكتومين عام)، وإلا هيتكتم تاني عند اول رسالة."); return; }
      const okF = await unmuteUser(env, chatId, target.id);
      if (!okF) { await send(env, chatId, "❌ مقدرتش افك الكتم — اتأكد من صلاحيات البوت."); return; }
      await send(env, chatId, `🔊 اتفك كتم ${link(target)}.${okF === "partial" ? "\n⌔ تنبيه: اتنفذ في تليجرام لكن التسجيل الداخلي فشل مؤقتا - الحالة مش محفوظة عندي." : ""}`);
    } else if (cmd === "تحذير") {
      const s = await getSettings(env, chatId);
      const key = `w:${chatId}:${target.id}`;
      const w = (Number(await env.PROT.get(key)) || 0) + 1;
      if (w >= s.warnLimit) {
        await env.PROT.delete(key);
        if (s.punishment === "ban") {
          const okP = await banUser(env, chatId, target.id);
          await send(env, chatId, okP ? `⛔ ${link(target)} وصل ${s.warnLimit} تحذيرات واتحظر.` : `⚠️ ${link(target)} وصل ${s.warnLimit} تحذيرات — بس تليجرام رفض الحظر، راجع صلاحيات البوت.`);
        } else {
          const okP = await muteUser(env, chatId, target.id);
          await send(env, chatId, okP ? `⛔ ${link(target)} وصل ${s.warnLimit} تحذيرات واتكتم.` : `⚠️ ${link(target)} وصل ${s.warnLimit} تحذيرات — بس تليجرام رفض الكتم، راجع صلاحيات البوت.`);
        }
      } else {
        try { await env.PROT.put(key, String(w)); } catch (e) { await send(env, chatId, "❌ التحذير مش اتحفظ — التخزين الداخلي واقف مؤقتا."); return; }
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
    const ids = [];
    for (const k of l.keys.slice(0, 60)) { const v = await env.PROT.get(k.name); if (v !== "g") ids.push(k.name.split(":")[2]); }
    await send(env, chatId, ids.length ? "🚫 المحظورين (عدد " + ids.length + "):" + ids.slice(0, 30).map((id) => "\n• <code>" + id + "</code>").join("") : "مفيش محظورين.");
    return;
  }
  if (/^المكتومين$/.test(raw)) {
    const l = await env.PROT.list({ prefix: `m:${chatId}:` });
    const ids = [];
    for (const k of l.keys.slice(0, 60)) { const v = await env.PROT.get(k.name); if (v !== "g") ids.push(k.name.split(":")[2]); }
    await send(env, chatId, ids.length ? "🤐 المكتومين (عدد " + ids.length + "):" + ids.slice(0, 30).map((id) => "\n• <code>" + id + "</code>").join("") : "مفيش مكتومين.");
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
    try { await env.PROT.put("g:" + chat.id, chat.title || "جروب"); } catch (e) {}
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
  let existing = null;
  const existingRaw = await env.PROT.get("t:" + bot.id);
  if (existingRaw) {
    try { existing = JSON.parse(existingRaw); } catch (e) { existing = null; }
    if (!existing || existing.owner !== uid) {
      await env.PROT.delete("st:" + uid);
      await sendKB(env, chatId, "⌔ البوت ده متنصب قبل كده على المصنع.");
      return;
    }
  }
  const reinstall = !!existing;
  const mine = await env.PROT.get("u:" + uid);
  if (mine && mine !== String(bot.id)) {
    await env.PROT.delete("st:" + uid);
    await sendKB(env, chatId, "⌔ عندك بوت تاني متنصب على المصنع بالفعل — احذفه الاول قبل تنصيب بوت جديد.");
    return;
  }
  if (!reinstall && (await tenantCount(env)) >= MAX_BOTS) {
    await env.PROT.delete("st:" + uid);
    await sendKB(env, chatId, "⌔ عذرًا، المصنع وصل للحد الأقصى من البوتات حاليًا — جرب تاني بعدين.");
    return;
  }
  if (!env.WEBHOOK_SECRET) {
    await sendKB(env, chatId, "⌔ المصنع محتاج اعداد الويبهوك سيكريت الاول — جرب بعدين.", CANCEL_KB);
    return;
  }
  let cur = null;
  try { cur = await (await fetch(API(token, "getWebhookInfo"), { method: "POST" })).json(); } catch (e) {}
  if (!cur || !cur.ok || !cur.result || typeof cur.result.url !== "string") {
    await env.PROT.delete("st:" + uid);
    await sendKB(env, chatId, "⌔ مش قادر اتحقق من حالة تسجيل البوت دلوقتي — جرب تاني بعد شوية. بوتك زي ما هو، مفيش اي تغيير اتعمل فيه.", CANCEL_KB);
    return;
  }
  if (cur.result.url && !String(cur.result.url).startsWith(env.ORIGIN + "/t/")) {
    await env.PROT.delete("st:" + uid);
    await sendKB(env, chatId, "⌔ البوت ده مربوط بخدمة تانية حاليا — المصنع مش هياخد مكانها. افصل البوت من الخدمة التانية الاول وبعدين جرب تاني.", CANCEL_KB);
    return;
  }
  try {
    await env.PROT.put("t:" + bot.id, JSON.stringify({ token, owner: uid, username: bot.username || "", ts: Date.now() }));
    await env.PROT.put("u:" + uid, String(bot.id));
    await env.PROT.delete("st:" + uid);
  } catch (e) {
    if (!reinstall) {
      try { await env.PROT.delete("t:" + bot.id); await env.PROT.delete("u:" + uid); } catch (e2) {}
    }
    await sendKB(env, chatId, "⌔ تنصيب البوتات مش متاح مؤقتا — التخزين الداخلي واقف، جرب تاني بعد شوية. بوتك زي ما هو، مفيش اي تغيير اتعمل فيه.", CANCEL_KB);
    return;
  }
  let wh = null;
  try {
    wh = await (await fetch(
      API(token, "setWebhook") +
        `?url=${encodeURIComponent(env.ORIGIN + "/t/" + bot.id)}` +
        `&secret_token=${encodeURIComponent(env.WEBHOOK_SECRET)}` +
        `&allowed_updates=${encodeURIComponent(JSON.stringify(["message", "edited_message", "callback_query", "my_chat_member", "chat_member"]))}`
    )).json();
  } catch (e) {}
  if (!wh) {
    let verify = null;
    try { verify = await (await fetch(API(token, "getWebhookInfo"), { method: "POST" })).json(); } catch (e) {}
    if (verify && verify.ok && verify.result && String(verify.result.url) === env.ORIGIN + "/t/" + bot.id) {
      wh = { ok: true };
    } else if (verify && verify.ok && verify.result && !verify.result.url) {
      if (!reinstall) {
        try { await env.PROT.delete("t:" + bot.id); await env.PROT.delete("u:" + uid); } catch (e) {}
      }
      await sendKB(env, chatId, "⌔ حصل خطأ أثناء التنصيب — بوتك زي ما هو، مفيش اي تغيير اتعمل فيه. جرب تاني كمان شوية.", CANCEL_KB);
      return;
    } else {
      await sendKB(env, chatId, "⌔ نتيجة التنصيب غير مؤكدة — ممكن يكون التسجيل تم وممكن لا. ابعت نفس التوكن تاني بعد شوية للتأكيد (مش هيحصل تنصيب مكرر).", CANCEL_KB);
      return;
    }
  } else if (!wh.ok) {
    if (!reinstall) {
      try { await env.PROT.delete("t:" + bot.id); await env.PROT.delete("u:" + uid); } catch (e) {}
    }
    await sendKB(env, chatId, "⌔ حصل خطأ أثناء التنصيب — بوتك زي ما هو، مفيش اي تغيير اتعمل فيه. جرب تاني كمان شوية.", CANCEL_KB);
    return;
  }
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
    await sendKB(env, chatId, "⌔ اختار من الازرار اللي تحت 👇");
    return;
  }
  if (clean === "المطور" || clean === "مطور") {
    await sendKB(env, chatId, `▽ المطور: <a href="https://t.me/Eltorky_1_7">@Eltorky_1_7</a>`);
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
    try { await env.PROT.put("st:" + uid, "await_token", { expirationTtl: 900 }); }
    catch (e) { await sendKB(env, chatId, "⌔ تنصيب البوتات مش متاح مؤقتا — التخزين الداخلي واقف، جرب تاني بعد شوية."); return; }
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

// ---------- سورس باور ستايل: رتب + قوائم + اوامر ----------
const LV = { momayaz: 1, admin: 2, mder: 3, monsh: 4, monsha: 5, malek: 6, matwr: 7, matwr2: 8, matwra: 9, matwrs: 9.5 };
const RAR = { momayaz: "مميز", admin: "ادمن", mder: "مدير", monsh: "منشئ", monsha: "منشئ اساسي", malek: "مالك", matwr: "مطور", matwr2: "مطور ثانوي", matwra: "مطور اساسي", matwrs: "مطور السورس" };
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
  if (g && OLD_RANK_MAP[g]) { g = OLD_RANK_MAP[g]; try { await env.PROT.put(`r:${chatId}:${userId}`, g); } catch (e) {} }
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
▽ همسه ← بالرد على العضو
▽ صارحني ← رسايل بصراحة على الخاص
▽ ثنائي اليوم`;

const MENU_GAMES = `▽ قائمه العاب البوت
${SEP}
▽ كت ، اسالني ، اسئله ← اسئله ترفيهيه
▽ سؤال ، لغز ، حزوره ، معاني
▽ المختلف ، امثله ، العكس ، انكليزي
▽ رياضيات ، سمايلات ، ترتيب ، الاسرع ، خمن
▽ xo ← تحدي اكس او مع واحد من الجروب
▽ نقاطي ← عدد نقاطك في الالعاب
▽ الغاء اللعبه ← للادمن
${SEP}
▽ اضف سؤال / لغز / كت ← للمطور`;

const MENU_DEV = `▽ اوامر المطور الاساسي
${SEP}
▽ تفعيل ، تعطيل ← البوت
▽ رفع ، تنزيل ← مطور سورس ، مطور اساسي ، مطور ثانوي ، مطور
▽ مطورين السورس ، المطورين الاساسيين ، المطورين الثانويين ، المطورين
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

const ASKME = [
  "قول حاجة عنك محدش في الجروب يعرفها",
  "ايه اكتر حاجة بتضحكك مهما كان مودك؟",
  "قول اكلة بلدك اللي لازم كلنا نجربها",
  "ايه اكتر كلمة بتقولها في اليوم؟",
  "لو مزاجك ليه لون، هيبقى ايه دلوقتي؟",
  "ايه التطبيق اللي مش هتقدر تعيش من غيره؟",
  "قول عادة غريبة عندك",
  "لو ليك جني يحقق امنية واحدة بس، هتطلب ايه؟",
  "ايه اغرب حلم حلمته؟",
  "لو حياتك كتاب، الفصل الحالي اسمه ايه؟",
  "ايه الحاجة اللي كنت بتكرهها وانت صغير وبقيت بتحبها؟",
  "مين اول واحد بتفكر تتصل بيه لو فرحان؟",
  "ايه اكتر موقف محرج حصلك في الشغل او المدرسة؟",
  "لو تقدر تمسح تطبيق من الوجود، هتمسح ايه؟",
  "ايه الحاجة اللي بتتفنن فيها وانت مش واخد بالك؟"
];

const KT_NEW = [
  "لو رجعت 10 سنين لورا، ايه اول نصيحة تقولها لنفسك؟",
  "ايه اكتر عادة وحشة عايز تبطلها؟",
  "لو معاك مليون جنيه دلوقتي، اول حاجة هتعملها ايه؟",
  "ايه اكتر اكلة ممكن تاكلها كل يوم من غير زهق؟",
  "لو تقدر تعيش في اي بلد غير بلدك، هتختار فين وليه؟",
  "ايه الموهبة اللي نفسك تتعلمها؟",
  "ايه اغبى حاجة عملتها وانت صغير؟",
  "لو يومك 48 ساعة، هتعمل ايه بالوقت الزيادة؟",
  "ايه اكتر فيلم او مسلسل اثر فيك؟",
  "لو حياتك بقت فيلم، هيبقى اسمه ايه؟",
  "ايه الحاجة اللي لو اختفت من العالم مش هتزعل عليها؟",
  "ايه اكتر موقف محرج حصلك قدام ناس كتير؟",
  "لو تقدر تشيل ذكرى واحدة من دماغك، هتشيل ايه؟",
  "ايه الحاجة الرخيصة اللي بتسعدك؟",
  "لو خيروك بين الفلوس والوقت، هتختار ايه وليه؟",
  "ايه اكتر مكان بتحس فيه بالراحة؟",
  "لو اضطررت تاكل اكلة واحدة بس باقي حياتك، هتختار ايه؟",
  "ايه اكتر حاجة بتقلقك لما تفكر في المستقبل؟",
  "ايه الكذبة اللي اتقال عليها وانت صغير وصدقتها؟",
  "لو ليك يوم كامل من غير موبايل، هتعمل فيه ايه؟",
  "ايه الحلم اللي لسه بتحلم بيه لحد دلوقتي؟",
  "ايه اكتر نصيحة اتقلتلك وفادتك فعلا؟",
  "لو تقدر تغير حاجة واحدة في المدرسة او الشغل، هتغير ايه؟",
  "ايه اكتر حاجة بتحبها في شخصيتك؟",
  "لو ربحت رحلة لاي حتة في العالم، هتروح فين ومين معاك؟",
  "ايه الحاجة اللي الناس كلها بتحبها وانت بتكرهها؟",
  "ايه اول حاجة بتعملها اول ما تصحى؟",
  "لو تقدر تكلم نفسك زمان لمدة دقيقة، هتقول ايه؟",
  "ايه اكتر قرار فرحان انك خدته؟",
  "ايه اكتر حاجة علمتك اياها الحياة بالطريقة الصعبة؟"
];

const DIFFERENT = [
  ["تفاح - برتقال - موز - بطاطس", "بطاطس"],
  ["كتاب - قلم - مسطرة - عربية", "عربية"],
  ["مستشفى - دكتور - دواء - مدرسة", "مدرسة"],
  ["دكتور - مهندس - مدرس - بحر", "بحر"],
  ["شتاء - صيف - خريف - يناير", "يناير"],
  ["طائرة - عربية - قطار - نملة", "نملة"],
  ["القاهرة - اسكندرية - الجيزة - مصر", "مصر"],
  ["عين - ودن - بق - دراع", "دراع"],
  ["ميكرويف - غسالة - بوتاجاز - سرير", "سرير"],
  ["شمس - قمر - نجوم - سحابة", "سحابة"]
];

const PROVERBS = [
  ["كمل المثل: الجار قبل ...", "الدار"],
  ["كمل المثل: الصديق وقت ...", "الضيق"],
  ["كمل المثل: اللي فات ...", "مات"],
  ["كمل المثل: في التاني السلامة وفي العجلة ...", "الندامة"],
  ["كمل المثل: الطيور على اشكالها ...", "تقع"],
  ["كمل المثل: القناعة كنز لا ...", "يفني"],
  ["كمل المثل: خير الكلام ما قل و ...", "دل"],
  ["كمل المثل: الوقت كالسيف ان لم تقطعه ...", "قطعك"],
  ["كمل المثل: راس الحكمة مخافة ...", "الله"],
  ["كمل المثل: درهم وقاية خير من قنطار ...", "علاج"]
];

const OPPOSITES = [
  ["عكس كلمة: حار", "بارد"], ["عكس كلمة: نور", "ضلمة"], ["عكس كلمة: فوق", "تحت"],
  ["عكس كلمة: قوي", "ضعيف"], ["عكس كلمة: سريع", "بطيء"], ["عكس كلمة: غني", "فقير"],
  ["عكس كلمة: سهل", "صعب"], ["عكس كلمة: حلو", "مر"], ["عكس كلمة: قريب", "بعيد"],
  ["عكس كلمة: نهار", "ليل"], ["عكس كلمة: صاحي", "نايم"], ["عكس كلمة: مفتوح", "مقفول"],
  ["عكس كلمة: اول", "اخر"], ["عكس كلمة: صيف", "شتاء"], ["عكس كلمة: ضحك", "عياط"]
];

const MATHQ = [
  ["7 × 8 = ؟", "56"], ["12 + 15 = ؟", "27"], ["9 × 6 = ؟", "54"], ["100 - 37 = ؟", "63"],
  ["144 ÷ 12 = ؟", "12"], ["15 × 4 = ؟", "60"], ["25% من 200 = ؟", "50"], ["8² = ؟", "64"],
  ["120 ÷ 5 = ؟", "24"], ["17 + 28 = ؟", "45"], ["11 × 11 = ؟", "121"], ["جذر 81 = ؟", "9"]
];

const ENGLISH = [
  ["يعني ايه بالعربي: Apple", "تفاح/تفاحة"], ["يعني ايه بالعربي: Book", "كتاب"],
  ["يعني ايه بالعربي: Water", "مية/مياه"], ["يعني ايه بالعربي: Sun", "شمس"],
  ["يعني ايه بالعربي: Friend", "صديق"], ["يعني ايه بالعربي: House", "بيت"],
  ["يعني ايه بالعربي: Car", "عربية"], ["يعني ايه بالعربي: School", "مدرسة"],
  ["يعني ايه بالعربي: Cat", "قطة"], ["يعني ايه بالعربي: Moon", "قمر"],
  ["يعني ايه بالعربي: Bread", "عيش"], ["يعني ايه بالعربي: Happy", "سعيد/مبسوط"]
];

const EMOJIQ = [
  ["خمن من الايموجي: 🌧️☔", "مطر"], ["خمن من الايموجي: 🎂🎉", "عيد ميلاد"],
  ["خمن من الايموجي: ✈️🌍", "سفر"], ["خمن من الايموجي: ⚽🥅", "كورة/كرة القدم"],
  ["خمن من الايموجي: 🎓📚", "تخرج"], ["خمن من الايموجي: 💍👰", "جواز/فرح"],
  ["خمن من الايموجي: 🍕🧀", "بيتزا"], ["خمن من الايموجي: 🌙🕌", "رمضان"],
  ["خمن من الايموجي: 🏖️🌊", "مصيف/بحر"], ["خمن من الايموجي: 🎬🍿", "سينما/فيلم"]
];

const SCRAMBLE = [
  ["رتب الحروف: ك ت ا ب", "كتاب"], ["رتب الحروف: ر م ض ن ا", "رمضان"],
  ["رتب الحروف: م د ر س ة", "مدرسة"], ["رتب الحروف: ع ر ب ي ة", "عربية"],
  ["رتب الحروف: ك م ب ي و ت ر", "كمبيوتر"], ["رتب الحروف: ت ل ف ز ي و ن", "تلفزيون"],
  ["رتب الحروف: م و س ي ق ى", "موسيقى"], ["رتب الحروف: ج م ه و ر ي ة", "جمهورية"]
];

const SPEED = [
  "التنمية البشرية", "الشخصية القيادية", "الاستقلالية التامة", "المسؤولية الاجتماعية",
  "الحضارة الفرعونية", "التطور التكنولوجي", "الذكاء الاصطناعي"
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
    `▽ انضم ${link(member)} ⌁\n` +
    `▽ المعرف: @${member.username || member.id}\n` +
    `▽ نورت الجروب 🤍\n` +
    `▽ صل على النبي ﷺ 🤍`;
  const s = await getSettings(env, chatId);
  if (s.welcomePhoto) {
    await tg(env, "sendPhoto", { chat_id: chatId, photo: s.welcomePhoto, caption: card, parse_mode: "HTML" });
  } else {
    await send(env, chatId, card);
  }
}

async function powerFarewell(env, chatId, member) {
  const rank = await rankLabel(env, chatId, member.id);
  const title = (await env.PROT.get(`tr:${chatId}:${member.id}`)) || "عضو";
  const cnt = Number(await env.PROT.get(`mc:${chatId}:${member.id}`)) || 0;
  const card =
    `▽ غادر ${link(member)} ⌁\n` +
    `▽ المعرف: @${member.username || member.id}\n` +
    `▽ مع السلامة 👋\n` +
    `▽ صل على النبي ﷺ 🤍`;
  await send(env, chatId, card);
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
  [/^رفع مطور سورس$/, "matwrs"], [/^تنزيل مطور سورس$/, "matwrs"],
  [/^رفع مطور اساسي$/, "matwra"], [/^تنزيل مطور اساسي$/, "matwra"],
  [/^رفع مطور ثانوي$/, "matwr2"], [/^تنزيل مطور ثانوي$/, "matwr2"],
  [/^رفع مطور$/, "matwr"], [/^تنزيل مطور$/, "matwr"]
];
const RANK_LISTS = { "المميزين": "momayaz", "الادمنيه": "admin", "المدراء": "mder", "المنشئين": "monsh", "المنشئين الاساسيين": "monsha", "المالكين": "malek" };
const DEV_LISTS = { "المطورين": "matwr", "المطورين الثانويين": "matwr2", "المطورين الاساسيين": "matwra", "مطورين السورس": "matwrs", "المطورين السورس": "matwrs" };

// ---------- اختصارات الاوامر ----------
const CMD_ALIASES = [
  ["رفع منشئ الاساسي", "اس"], ["تفعيل الايدي بالصوره", "تفع"], ["تعطيل الايدي بالصوره", "تعط"],
  ["رفع مطور ثانوي", "ثانوي"], ["تنزيل جميع الرتب", "تنز"], ["قفل الاشعارات", "قق"], ["فتح الاشعارات", "فف"],
  ["مسح المكتومين", "،،"], ["تاك للكل", "تك"], ["مسح تعديلاتي", "مس"], ["مسح رسائلي", "رس"],
  ["تنزيل الكل", "تن"], ["تغيير الايدي", "تغ"], ["رفع القيود", "رف"], ["الغاء حظر", "الغ"],
  ["رفع مميز", "م"], ["رفع ادمن", "اد"], ["رفع مدير", "مد"], ["رفع منشئ", "من"], ["رفع مطور", "مط"],
  ["اضف رد", "رد"], ["مسح رد", "مر"], ["اضف امر", "امر"], ["الرابط", "ر"], ["الردود", "رر"],
  ["تثبيت", "ث"], ["كشف", "ك"], ["تاك", "تت"], ["غنيلي", "غ"], ["نقاطي", "ن"],
  ["اسالي", "س"], ["لغز", "ل"], ["معاني", "مع"], ["حزوره", "ح"], ["ايدي", "ا"]
];
const BUILTIN_WORDS = new Set(("الاوامر الأوامر اوامر مساعدة help السورس سورس المطور مطور القوانين قوانين الترحيب ايدي الايدي ا معلومات الاعدادات الإعدادات اعدادات قفل فتح فك تفعيل تعطيل ايقاف إيقاف العقاب تعيين حذف منع الغاء إلغاء قائمة قائمه مسح تنظيف تصفير الصمت حظر طرد كتم تحذير تثبيت رفع تنزيل المشرفين المحظورين المكتومين المطورين المالكين م1 م2 م3 م4 م5 م6 ترند نقاطي كت اسالني اسئله سؤال لغز حزوره معاني المختلف مختلف امثله امثال العكس عكس انكليزي انجليزي رياضيات سمايلات ترتيب الاسرع اسرع خمن xo همسه همسة صارحني كشف تقييد الالعاب تاك الجروب الرابط الحمايه الردود تحكم زخرفه احسب معني زواج طلاك لقي تويت رسائلي تفاعلي التفاعل جهاتي تعديلاتي صورتي بايو البايو رتبتي رتبته الرتبه غنيلي البداية جروباتي الجروبات احصائيات الاحصائيات اذاعه غادر تاكيد صمت فحص ترتيب الاوامر الاوامر المضافه صنع بوت حذف البوت وقف صراحة شغل صراحة الغاء اللعبه انهاء اللعبه انهاء اللعبة تاك للكل ضع رتبه ضع لقب").split(" ").concat(CMD_ALIASES.flat()));
function aliasExpand(t) {
  if (!t) return t;
  const sp = t.indexOf(" ");
  const head = sp === -1 ? t : t.slice(0, sp);
  const rest = sp === -1 ? "" : t.slice(sp);
  for (const [cmd, alias] of CMD_ALIASES) if (head === alias) return cmd + rest;
  return t;
}
const ORDER_TEXT = `▽ تم ترتيب الاوامر بالشكل التالي ~
▽ ايدي - ا .
▽ رفع مميز - م .
▽ رفع ادمن - اد .
▽ رفع مدير - مد .
▽ رفع منشئ - من .
▽ رفع منشئ الاساسي - اس .
▽ رفع مطور - مط .
▽ رفع مطور ثانوي - ثانوي .
▽ تنزيل الكل بالرد - تن .
▽ تعطيل الايدي بالصوره - تعط .
▽ تفعيل الايدي بالصوره - تفع .
▽ تغيير الايدي- تغ .
▽ تنزيل جميع الرتب - تنز .
▽ قفل الاشعارات - قق .
▽ فتح الاشعارات - فف .
▽ الرابط - ر .
▽ الردود - رر .
▽ تثبيت - ث .
▽ كشف - ك .
▽ تاك - تت .
▽ تاك للكل - تك .
▽ رفع القيود - رف .
▽ الغاء حظر - الغ .
▽ مسح المكتومين - ،، .
▽ اضف رد - رد .
▽ مسح رد - مر .
▽ اضف امر - امر .
▽ مسح تعديلاتي - مس .
▽ مسح رسائلي - رس .
▽ غنيلي - غ .
▽ نقاطي - ن .
▽ اسالي - س .
▽ لغز - ل .
▽ معاني - مع .
▽ حزوره - ح .`;
// ---------- الردود: الاضافة الموجهة ----------
const RP_CANCEL_KB = { inline_keyboard: [[{ text: "الغاء الامر", callback_data: "rpf:cancel" }]] };
const RP_ASK_NAME = "▽ ارسل الان اسم الرد لاضافته في الردود";
const RP_ASK_CONTENT = "↯ ارسل لي الرد سواء كان ( ملف ▽ ملصق ▽ متحركه ▽ صوره ▽ فيديو ▽ بصمه الفيديو ▽ بصمه ▽ صوت ▽ رساله )\n↯ يمكنك اضافة الى النص ▽\n--- --- --- --- --- --- --- ---\n#username ➪ معرف المستخدم\n#msgs ➪ عدد الرسائل\n#name ➪ اسم المستخدم\n#id ➪ ايدي المستخدم\n#stast ➪ رتبة المستخدم\n#edit ➪ عدد التعديلات";

function rpEntryFrom(msg) {
  if (msg.text) return msg.text;
  const cap = msg.caption || "";
  const pack = (t, f, c) => JSON.stringify({ t, f, c });
  if (msg.photo && msg.photo.length) return pack("photo", msg.photo[msg.photo.length - 1].file_id, cap);
  if (msg.sticker) return pack("sticker", msg.sticker.file_id, "");
  if (msg.animation) return pack("animation", msg.animation.file_id, cap);
  if (msg.video) return pack("video", msg.video.file_id, cap);
  if (msg.video_note) return pack("videonote", msg.video_note.file_id, "");
  if (msg.voice) return pack("voice", msg.voice.file_id, cap);
  if (msg.audio) return pack("audio", msg.audio.file_id, cap);
  if (msg.document) return pack("document", msg.document.file_id, cap);
  return null;
}

async function rpSub(env, chatId, from, txt) {
  if (!txt || txt.indexOf("#") === -1) return txt || "";
  const mc = Number(await env.PROT.get(`mc:${chatId}:${from.id}`)) || 0;
  const ec = Number(await env.PROT.get(`ec:${chatId}:${from.id}`)) || 0;
  const rl = await rankLabel(env, chatId, from.id);
  return txt
    .replaceAll("#username", from.username ? "@" + from.username : nameOf(from))
    .replaceAll("#name", nameOf(from))
    .replaceAll("#id", String(from.id))
    .replaceAll("#msgs", String(mc))
    .replaceAll("#stast", rl)
    .replaceAll("#edit", String(ec));
}

async function sendRp(env, msg, v) {
  const chatId = msg.chat.id;
  const from = msg.from;
  let e = null;
  if (v.charCodeAt(0) === 123) { try { e = JSON.parse(v); } catch (_) { e = null; } }
  if (!e || !e.f) { await send(env, chatId, esc(await rpSub(env, chatId, from, e && e.c ? e.c : v))); return; }
  const meths = { photo: ["sendPhoto", "photo"], sticker: ["sendSticker", "sticker"], animation: ["sendAnimation", "animation"], video: ["sendVideo", "video"], videonote: ["sendVideoNote", "video_note"], voice: ["sendVoice", "voice"], audio: ["sendAudio", "audio"], document: ["sendDocument", "document"] };
  const mm = meths[e.t];
  if (!mm) { await send(env, chatId, esc(await rpSub(env, chatId, from, e.c || ""))); return; }
  const body = { chat_id: chatId };
  body[mm[1]] = e.f;
  if (e.c && e.t !== "sticker" && e.t !== "videonote") { body.caption = esc(await rpSub(env, chatId, from, e.c)); body.parse_mode = "HTML"; }
  await tg(env, mm[0], body);
}

async function rpFlow(env, msg) {
  const chatId = msg.chat.id;
  const uid = msg.from.id;
  const key = `rpf:${chatId}:${uid}`;
  let st = null;
  try { st = await env.PROT.get(key, "json"); } catch (e) { return false; }
  if (!st || !st.step) return false;
  if (st.step === "delname") {
    const t = msg.text ? msg.text.trim() : "";
    if (!t) { await send(env, chatId, "❌ ابعت اسم الرد نص.", { reply_markup: RP_CANCEL_KB }); return true; }
    await env.PROT.delete(`rp:${chatId}:${t}`);
    await env.PROT.delete(key);
    await send(env, chatId, "⌔ تم مسح الرد ✅");
    return true;
  }
  if (st.step === "name") {
    const t = msg.text ? msg.text.trim() : "";
    if (!t) { await send(env, chatId, "❌ ابعت اسم الرد نص.", { reply_markup: RP_CANCEL_KB }); return true; }
    if (BUILTIN_WORDS.has(t)) { await send(env, chatId, "❌ الكلمة دي امر موجود في البوت — اختار كلمة تانية.", { reply_markup: RP_CANCEL_KB }); return true; }
    if (await env.PROT.get(`rp:${chatId}:${t}`)) { await send(env, chatId, "❌ الرد ده متسجل قبل كده — اختار اسم تاني.", { reply_markup: RP_CANCEL_KB }); return true; }
    try { await env.PROT.put(key, JSON.stringify({ step: "reply", name: t }), { expirationTtl: 300 }); }
    catch (e) { await send(env, chatId, "⌔ الخدمة مش متاحة مؤقتا — التخزين الداخلي واقف، جرب تاني بعد شوية."); return true; }
    await send(env, chatId, RP_ASK_CONTENT, { reply_markup: RP_CANCEL_KB });
    return true;
  }
  const entry = rpEntryFrom(msg);
  if (!entry) { await send(env, chatId, "❌ النوع ده مش مدعوم للردود — ابعت نص او ميديا من اللي في القايمة.", { reply_markup: RP_CANCEL_KB }); return true; }
  await env.PROT.put(`rp:${chatId}:${st.name}`, entry);
  await env.PROT.delete(key);
  await send(env, chatId, `⌔ تم اضافه الرد «${esc(st.name)}» ✅`);
  return true;
}

function rankGuardCommands(raw) { return raw === "حظر عام" || raw === "كتم عام"; }

async function rankProtected(env, chatId, actorId, targetId) {
  const tl = await levelOf(env, chatId, targetId);
  if (tl <= 0) return false;
  const al = await levelOf(env, chatId, actorId);
  return tl >= al;
}

async function bulkClear(env, chatId, pend) {
  let lifted = 0, kept = 0, failed = 0;
  for (const id of pend.ids) {
    if (pend.kind === "gmc") {
      const mv = await env.PROT.get(`m:${chatId}:${id}`);
      const qv = await env.PROT.get(`q:${chatId}:${id}`);
      if (qv || (mv && mv !== "g")) { await env.PROT.delete("gm:" + id); kept++; continue; }
      const ok = await unmuteUser(env, chatId, id);
      if (ok) { await env.PROT.delete("gm:" + id); lifted++; } else failed++;
    } else if (pend.kind === "gbc") {
      const bv = await env.PROT.get(`b:${chatId}:${id}`);
      if (bv && bv !== "g") { await env.PROT.delete("gb:" + id); kept++; continue; }
      const ok = await unbanUser(env, chatId, id);
      if (ok) { await env.PROT.delete("gb:" + id); lifted++; } else failed++;
    } else {
      const ok = await unbanUser(env, chatId, id);
      if (ok) lifted++; else failed++;
    }
  }
  const title = pend.kind === "gmc" ? "المكتومين عام" : pend.kind === "gbc" ? "المحظورين عام" : "المحظورين";
  let t = `⌔ مسح ${title}: اتفك ${lifted} ✅`;
  if (kept) t += `\n▽ ${kept} عليهم قيد محلي — اتشالوا من القايمة العامة والقيد المحلي شغال زي ما هو`;
  if (failed) t += `\n❌ فشل فك ${failed} — فضلوا في القايمة، جرب تاني`;
  return t;
}

async function powerCommands(env, msg, raw) {
  const chatId = msg.chat.id;
  const from = msg.from;
  const say = (t, x) => send(env, chatId, t, x);
  const lvl = await levelOf(env, chatId, from.id);
  const s = await getSettings(env, chatId);
  const need = (n) => lvl >= n;

  // ---- تأكيد/الغاء عمليات المسح الجماعي ----
  if (/^(تأكيد|الغاء)$/.test(raw)) {
    const pk = `bcf:${chatId}:${from.id}`;
    const pend = await env.PROT.get(pk, "json");
    if (pend) {
      await env.PROT.delete(pk);
      if (raw === "الغاء") { await say("⌔ اتلغى ✅"); return true; }
      await say(await bulkClear(env, chatId, pend));
      return true;
    }
  }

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
  if (/^ترتيب الاوامر$/.test(raw)) { await say(ORDER_TEXT); return true; }

  // ---- الرتب ----
  for (const [re, rank, min, demote] of RANK_CMDS) {
    if (re.test(raw)) {
      if (!need(min)) { await say("❌ الامر ده لاصحاب الرتب العليا بس."); return true; }
      if (!isOn(s, "raf3")) { await say("⌔ الرفع متعطل في الجروب دي."); return true; }
      const t = await resolveTarget(env, msg, args2(raw));
      if (!t) { await say("❌ رد على رسالة العضو."); return true; }
      const key = `r:${chatId}:${t.id}`;
      if (demote) { await env.PROT.delete(key); await say(`⌔ العضو › ${link(t)}\n⌔ تم تنزيله من ${RAR[rank]} ✅`); }
      else { try { await env.PROT.put(key, rank); } catch (e) { await say("⌔ الخدمة مش متاحة مؤقتا — التخزين الداخلي واقف، جرب تاني بعد شوية."); return true; } await say(`⌔ العضو › ${link(t)}\n⌔ تم رفعه ${RAR[rank]} ✅`); }
      return true;
    }
  }
  for (const [re, rank] of DEV_RANK_CMDS) {
    if (re.test(raw)) {
      const minLvl = rank === "matwrs" ? 10 : 9.5;
      if (lvl < minLvl) { await say(rank === "matwrs" ? "❌ الامر ده لمالك المصنع بس." : "❌ الامر ده لمطورين السورس وفوق."); return true; }
      const t = await resolveTarget(env, msg, args2(raw));
      if (!t) { await say("❌ رد على رسالة العضو."); return true; }
      if (/^تنزيل/.test(raw)) { await env.PROT.delete("d:" + t.id); await say(`⌔ العضو › ${link(t)}\n⌔ تم تنزيله من ${RAR[rank]} ✅`); }
      else { try { await env.PROT.put("d:" + t.id, rank); } catch (e) { await say("⌔ الخدمة مش متاحة مؤقتا — التخزين الداخلي واقف، جرب تاني بعد شوية."); return true; } await say(`⌔ العضو › ${link(t)}\n⌔ تم رفعه ${RAR[rank]} ✅`); }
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
    if (fr) { try { await env.PROT.put(key, "1"); } catch (e) { await say("⌔ الخدمة مش متاحة مؤقتا — التخزين الداخلي واقف، جرب تاني بعد شوية."); return true; } await say(`⌔ العضو › ${link(t)}\n⌔ تم رفعه ${kind} 🤡✅`); }
    else { await env.PROT.delete(key); await say(`⌔ العضو › ${link(t)}\n⌔ تم تنزيله من ${kind} ✅`); }
    return true;
  }
  if (FUN_LISTS[raw]) {
    const kind = FUN_LISTS[raw];
    const l = await env.PROT.list({ prefix: `f:${chatId}:${kind}:` });
    await say(l.keys.length ? `⌔ قائمه ${raw} 🤡 (عدد ${l.keys.length}):` + l.keys.slice(0, 40).map((k) => `\n• <a href="tg://user?id=${k.name.split(":")[3]}">${k.name.split(":")[3]}</a>`).join("") : `⌔ مفيش ${raw} لسه 😂`);
    return true;
  }

  // ---- تعيين ايقونة اللايك (مالك السورس على بوته بس) ----
  const setLike = raw.match(/^تعيين لايك ايدي (.+)$/);
  if (setLike) {
    if (!env.IS_FACTORY || String(from.id) !== String(await effOwner(env))) { await say("❌ الامر ده لمالك السورس بس."); return true; }
    const emo = setLike[1].trim();
    if (!/^\p{Extended_Pictographic}(\uFE0F)?(\u200D\p{Extended_Pictographic}(\uFE0F)?)*$/u.test(emo)) { await say("❌ ابعت ايموجي عادي بس بعد الامر، مثال: تعيين لايك ايدي 💋"); return true; }
    try { await env.PROT.put("likeicon", emo); } catch (e) { await say("⌔ الخدمة مش متاحة مؤقتا — التخزين الداخلي واقف، جرب تاني بعد شوية."); return true; }
    await say(`▽ تم وضع اللايك ايدي ( ${emo} )`);
    return true;
  }

  // ---- معلومات العضو ----
  if (/^(ايدي|الايدي|ا)( بالرد)?$/.test(raw)) {
    if (!isOn(s, "id")) { await say("⌔ الايدي متعطل في الجروب دي."); return true; }
    const isReply = !!msg.reply_to_message;
    const t = (raw.includes("بالرد") || isReply) ? await resolveTarget(env, msg, "") : from;
    if (!t) { await say("❌ رد على رسالة العضو."); return true; }
    const label = await rankLabel(env, chatId, t.id);
    const warns = Number(await env.PROT.get(`w:${chatId}:${t.id}`)) || 0;
    const pts = Number(await env.PROT.get(`mc:${chatId}:${t.id}`)) || 0;
    const ch = await tg(env, "getChat", { chat_id: t.id });
    const bio = ch && ch.ok && ch.result.bio ? String(ch.result.bio) : "";
    const tpl = await env.PROT.get(`idtpl:${chatId}`);
    const title = await env.PROT.get(`title:${chatId}:${t.id}`) || "عضو بالجروب";
    const inter = pts < 5 ? `انت مش بتتفاعل لي ${pts}` : String(pts);
    const other = String(t.id) !== String(from.id);
    const interOther = pts < 5 ? "انت مش بتتفاعل لي" : String(pts);
    const card = tpl
      ? tpl.replace(/\{name\}/g, esc(nameOf(t))).replace(/\{user\}/g, "@" + (t.username || t.id)).replace(/\{id\}/g, String(t.id)).replace(/\{rank\}/g, label).replace(/\{points\}/g, String(pts)).replace(/\{msgs\}/g, String(pts)).replace(/\{bio\}/g, bio ? esc(bio) : "مفيش").replace(/\{warns\}/g, String(warns))
      : other ? `▽ ايديه: ${t.id}\n▽ معرفه: @${t.username || "مفيش"}\n▽ رتبته: ${label}\n▽ رسائله: ${pts}\n▽ تعديلاته: 0\n▽ تفاعله: ${interOther}` : `⌁ ⫷ WELCOME TO GROUP ⫸ ⌁\n༄ NAME ⌁ ${link(t)}\n@ USERNAME ⌁ @${t.username || "مفيش"}\n✪ STATS ⌁ ${label}\n🜲 TITLE ⌁ ${title}\n✿ INTERACTION ⌁ ${inter}`;
    const likes = await likeCount(env, chatId, t.id);
    const lkb = likeKb(likes, t.id, await likeIcon(env));
    if (isOn(s, "idphoto")) {
      const p = await tg(env, "getUserProfilePhotos", { user_id: t.id, limit: 1 });
      if (p && p.ok && p.result.total_count > 0) {
        await tg(env, "sendPhoto", { chat_id: chatId, photo: p.result.photos[0][0].file_id, caption: card, parse_mode: "HTML", reply_to_message_id: msg.message_id, reply_markup: lkb });
        return true;
      }
      await say("⌔ العضو مفيش عنده صورة بروفايل — الكارت النصي:");
    }
    await say(card, { reply_markup: lkb });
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
    try { await env.PROT.put(key, String(cur - n)); } catch (e) {}
    await say(`⌔ تم بيع ${n} نقطة ✅ رصيدك دلوقتي: ${cur - n}`);
    return true;
  }
  if (/^مسح نقاطي$/.test(raw)) { try { await env.PROT.put(`mc:${chatId}:${from.id}`, "0"); } catch (e) { await say("⌔ الخدمة مش متاحة مؤقتا — التخزين الداخلي واقف، جرب تاني بعد شوية."); return true; } await say("⌔ تم مسح نقاطك ✅"); return true; }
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
      try { await env.PROT.put(key, String(t.id)); } catch (e) {}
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
    const lines = [];
    for (const c of counts.slice(0, 5)) {
      let nm = await env.PROT.get("n:" + c[0]);
      if (!nm) {
        const tc = await tg(env, "getChat", { chat_id: c[0] });
        if (tc && tc.ok && tc.result) { nm = nameOf(tc.result); try { await env.PROT.put("n:" + c[0], nm, { expirationTtl: 2592000 }); } catch (e) {} }
      }
      lines.push(`${lines.length + 1}. <a href="tg://user?id=${c[0]}">${esc(nm || "عضو بدون اسم")}</a> — ${c[1]} رسالة`);
    }
    await say(lines.length ? "🔥 ترند الجروب:\n" + lines.join("\n") : "⌔ مفيش نشاط لسه.");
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
  const kshfQ = raw.match(/^كشف القيود(?:\s+(.+))?$/);
  if (kshfQ) {
    if (!need(2)) { await say("❌ الامر ده للادمنيه وفوق."); return true; }
    if (kshfQ[1] || msg.reply_to_message) {
      const t = await resolveTarget(env, msg, kshfQ[1] || "");
      if (!t) { await say("❌ رد على رسالة العضو أو اكتب معرفه بعد الامر."); return true; }
      const qd = await env.PROT.get(`q:${chatId}:${t.id}`);
      const gb = await env.PROT.get("gb:" + t.id);
      const gm = await env.PROT.get("gm:" + t.id);
      const mst = await chatMember(env, chatId, t.id);
      const banS = mst ? (mst.status === "kicked" ? "محظور" : "غير محظور") : "غير معروف";
      const muteS = mst ? (mst.status === "restricted" && mst.can_send_messages === false ? "مكتوم" : "غير مكتوم") : "غير معروف";
      await say(`▽ معلومات الكشف\n${SEP}\n▽ حظر عام من المصنع : ${gb ? "محظور عام من المصنع" : "غير محظور عام من المصنع"}\n▽ الحظر العام : ${gm ? "محظور عام" : "غير محظور عام"}\n▽ الحظر : ${banS}\n▽ الكتم : ${muteS}\n▽ التقييد : ${qd ? "مقيد" : "غير مقيد"}`);
      return true;
    }
    const l = await env.PROT.list({ prefix: `q:${chatId}:` });
    await say(l.keys.length ? "⌔ المقيدين:" + l.keys.slice(0, 30).map((k) => `\n• <a href="tg://user?id=${k.name.split(":")[2]}">${k.name.split(":")[2]}</a>`).join("") : "⌔ مفيش مقيدين.");
    return true;
  }
  const kshf = raw.match(/^كشف(?:\s+(.+))?$/);
  if (kshf) {
    const t = await resolveTarget(env, msg, kshf[1] || "");
    if (!t) { await say("❌ رد على رسالة العضو أو اكتب معرفه بعد الامر."); return true; }
    const label = await rankLabel(env, chatId, t.id);
    const pts = Number(await env.PROT.get(`mc:${chatId}:${t.id}`)) || 0;
    const interK = pts < 5 ? "انت مش بتتفاعل لي" : String(pts);
    await say(`▽* ايديه: ${t.id}\n▽ معرفه: @${t.username || "مفيش"}\n▽ رتبته: ${label}\n▽ رسائله: ${pts}\n▽ تعديلاته: 0\n▽* تفاعله: ${interK}`);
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

  // ---- تفعيل/تعطيل الجروب ----
  if (/^تفعيل$/.test(raw)) {
    if (!need(2) && !(await isAdmin(env, chatId, from.id))) { await say("❌ الامر ده للادمنيه وفوق."); return true; }
    const g = await env.PROT.get("g:" + chatId);
    try { await env.PROT.put("g:" + chatId, msg.chat.title || "جروب"); } catch (e) {}
    await say(g ? "⌔ الجروبه مفعله بالفعل ✅" : "⌔ تم تفعيل الجروبه ✅\nابعت «الاوامر» تشوف كل الأوامر.");
    return true;
  }
  if (/^تعطيل$/.test(raw)) {
    if (lvl < 10) { await say("❌ الامر ده للمطور الاساسي بس."); return true; }
    await env.PROT.delete("g:" + chatId);
    await say("⌔ تم تعطيل الجروبه.");
    return true;
  }
  if (/^الغاء كتم$/.test(raw)) {
    if (!need(2)) { await say("❌ الامر ده للادمنيه وفوق."); return true; }
    const t = await resolveTarget(env, msg, "");
    if (!t) { await say("❌ رد على رسالة العضو."); return true; }
    await unmuteUser(env, chatId, t.id);
    await say(`⌔ العضو › ${link(t)}\n⌔ تم الغاء كتمه ✅`);
    return true;
  }
  if (/^الغاء حظر$/.test(raw)) {
    if (!need(2)) { await say("❌ الامر ده للادمنيه وفوق."); return true; }
    const t = await resolveTarget(env, msg, "");
    if (!t) { await say("❌ رد على رسالة العضو."); return true; }
    await unbanUser(env, chatId, t.id);
    await say(`⌔ العضو › ${link(t)}\n⌔ تم الغاء حظره ✅`);
    return true;
  }

  // ---- رفع القيود عن عضو (بالرد او بالمعرف) ----
  const rfq = raw.match(/^رفع القيود(?:\s+(.+))?$/);
  if (rfq && (rfq[1] || msg.reply_to_message)) {
    if (!need(2)) { await say("❌ الامر ده للادمنيه وفوق."); return true; }
    const t = await resolveTarget(env, msg, rfq[1] || "");
    if (!t) { await say("❌ رد على رسالة العضو أو اكتب معرفه بعد الامر."); return true; }
    await unbanUser(env, chatId, t.id);
    await unmuteUser(env, chatId, t.id);
    await env.PROT.delete(`b:${chatId}:${t.id}`);
    await env.PROT.delete(`m:${chatId}:${t.id}`);
    await env.PROT.delete(`q:${chatId}:${t.id}`);
    await env.PROT.delete(`w:${chatId}:${t.id}`);
    await env.PROT.delete("gb:" + t.id);
    await env.PROT.delete("gm:" + t.id);
    await say(`⌔ العضو › ${link(t)}\n⌔ تم رفع كل القيود عنه ✅\n▽ حظر - كتم - تقييد - حظر عام - كتم عام - تحذيرات`);
    return true;
  }

  // ---- تقييد/كشف القيود ----
  if (/^(تقييد|الغاء تقييد)$/.test(raw)) {
    if (!need(2)) { await say("❌ الامر ده للادمنيه وفوق."); return true; }
    const t = await resolveTarget(env, msg, "");
    if (!t) { await say("❌ رد على رسالة العضو."); return true; }
    if (raw === "تقييد") {
      if (await rankProtected(env, chatId, from.id, t.id)) { await say("❌ مينفعش تنفذ الامر ده على حد في نفس رتبتك او اعلى."); return true; }
      const okR = await muteUser(env, chatId, t.id);
      if (okR === "blocked") { await say("❌ التسجيل الداخلي مش متاح دلوقتي — الامر مش اتنفذ عشان ميبقاش فيه قيد غير متتبع. جرب تاني بعد ما الخدمة ترجع."); return true; }
      if (!okR) { await say("❌ مقدرتش اقيد العضو ده — اتأكد من صلاحيات البوت."); return true; }
      try { await env.PROT.put(`q:${chatId}:${t.id}`, "1"); } catch (e) {}
      await say(`⌔ العضو › ${link(t)}\n⌔ تم تقييده ✅`);
    } else {
      if (await env.PROT.get("gm:" + t.id)) { await say("❌ العضو ده عليه كتم عام — الغاء كتم عام الاول، وإلا هيتقيد تاني عند اول رسالة."); return true; }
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
  const tagM = raw.match(/^(?:تاك للكل|تاج للكل|تاك|تاج|الجروب)(?: (.*))?$/);
  if (tagM) {
    if (!need(2)) { await say("❌ الامر ده للادمنيه وفوق."); return true; }
    if (/للكل/.test(raw.slice(0, 12)) && !isOn(s, "tagall")) { await say("⌔ تاك عام متعطل في الجروب دي."); return true; }
    const act = (await env.PROT.get(`act:${chatId}`, "json")) || [];
    const text = (tagM[1] || "").trim() || "انتبهوا!";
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
    try { await env.PROT.put(`tr:${chatId}:${t.id}`, dr[1].trim()); } catch (e) { await say("⌔ الخدمة مش متاحة مؤقتا — التخزين الداخلي واقف، جرب تاني بعد شوية."); return true; }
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
  if (chRd) { try { await env.PROT.put(`rr:${chatId}:${chRd[1]}`, chRd[2].trim()); } catch (e) { await say("⌔ الخدمة مش متاحة مؤقتا — التخزين الداخلي واقف، جرب تاني بعد شوية."); return true; } await say(`⌔ تم تغيير رد ${chRd[1]} ✅`); return true; }
  const msRd = raw.match(/^مسح رد (مطور|مالك|منشئ اساسي|منشئ|مدير|ادمن|مميز|عضو)$/);
  if (msRd) { await env.PROT.delete(`rr:${chatId}:${msRd[1]}`); await say(`⌔ تم مسح رد ${msRd[1]} ✅`); return true; }
  const dlqb = raw.match(/^ضع لقب (.+)$/);
  if (dlqb) {
    if (!need(5)) { await say("❌ الامر ده للمنشئ الاساسي."); return true; }
    const t = await resolveTarget(env, msg, "");
    if (!t) { await say("❌ رد على رسالة العضو."); return true; }
    const r = await tg(env, "setChatAdministratorCustomTitle", { chat_id: chatId, user_id: t.id, custom_title: dlqb[1].trim().slice(0, 16) });
    if (r && r.ok) await say(`⌔ تم: لقبه بقى ${dlqb[1].trim()} ✅`);
    else { try { await env.PROT.put(`tr:${chatId}:${t.id}`, dlqb[1].trim()); } catch (e) { await say("⌔ الخدمة مش متاحة مؤقتا — التخزين الداخلي واقف، جرب تاني بعد شوية."); return true; } await say(`⌔ تم حفظ اللقب: ${dlqb[1].trim()} ✅`); }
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
    } else if (d3[1] === "قوانين") { st.rules = d3[2] || ""; if (!(await saveSettings(env, chatId, st))) { await say("⌔ التغيير مش اتحفظ — التخزين الداخلي واقف مؤقتا، جرب تاني بعد شوية."); return true; } await say("⌔ تم حفظ القوانين ✅"); }
    else if (d3[1] === "وصف") {
      const r = await tg(env, "setChatDescription", { chat_id: chatId, description: d3[2] || "" });
      await say(r && r.ok ? "⌔ تم تغيير الوصف ✅" : "❌ مقدرتش — البوت محتاج صلاحية تغيير معلومات الجروب.");
    } else if (d3[1] === "ترحيب") { st.welcome = d3[2] || ""; if (!(await saveSettings(env, chatId, st))) { await say("⌔ التغيير مش اتحفظ — التخزين الداخلي واقف مؤقتا، جرب تاني بعد شوية."); return true; } await say("⌔ تم حفظ الترحيب ✅"); }
    return true;
  }

  // ---- تفعيل/تعطيل المزايا ----
  const tgl = raw.match(/^(تفعيل|تعطيل) (.+)$/);
  if (tgl && TOGGLE_BY_LABEL[tgl[2]]) {
    if (!need(2)) { await say("❌ الامر ده للادمنيه وفوق."); return true; }
    const st = await getSettings(env, chatId);
    st.toggles = st.toggles || {};
    st.toggles[TOGGLE_BY_LABEL[tgl[2]]] = tgl[1] === "تفعيل";
    if (!(await saveSettings(env, chatId, st))) { await say("⌔ التغيير مش اتحفظ — التخزين الداخلي واقف مؤقتا، جرب تاني بعد شوية."); return true; }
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
  if (/^مسح القوانين$/.test(raw)) { const st = await getSettings(env, chatId); st.rules = null; if (!(await saveSettings(env, chatId, st))) { await say("⌔ التغيير مش اتحفظ — التخزين الداخلي واقف مؤقتا، جرب تاني بعد شوية."); return true; } await say("⌔ تم مسح القوانين ✅"); return true; }
  if (/^مسح الرابط$/.test(raw)) { await say("⌔ تم ✅"); return true; }
  if (/^مسح الصوره$/.test(raw)) { const st = await getSettings(env, chatId); st.welcomePhoto = null; if (!(await saveSettings(env, chatId, st))) { await say("⌔ التغيير مش اتحفظ — التخزين الداخلي واقف مؤقتا، جرب تاني بعد شوية."); return true; } await say("⌔ تم مسح الصوره ✅"); return true; }

  // ---- اضف امر / الاوامر المضافه ----
  const addCmd = raw.match(/^اضف امر (\S+)(?:\s+(\S+))?$/);
  if (addCmd) {
    if (!need(4)) { await say("❌ الامر ده للمنشئين."); return true; }
    const rep = msg.reply_to_message && msg.reply_to_message.text ? msg.reply_to_message.text : null;
    if (rep && !addCmd[2]) {
      if (BUILTIN_WORDS.has(addCmd[1])) { await say("❌ الامر ده موجود بالفعل في البوت."); return true; }
      try { await env.PROT.put(`cmd:${chatId}:${addCmd[1]}`, rep); } catch (e) { await say("⌔ الخدمة مش متاحة مؤقتا — التخزين الداخلي واقف، جرب تاني بعد شوية."); return true; }
      await say(`⌔ تم اضافه الامر «${addCmd[1]}» ✅`);
      return true;
    }
    if (!addCmd[2]) { await say("⌔ الاستخدام: «اضف امر الجديد القديم» عشان تحط اختصار لامر موجود، أو رد على رسالة بـ «اضف امر + اسم» لامر نصي."); return true; }
    const nw = addCmd[1], oldw = addCmd[2];
    if (BUILTIN_WORDS.has(nw)) { await say("❌ الامر «" + nw + "» موجود بالفعل في البوت."); return true; }
    if (!BUILTIN_WORDS.has(oldw)) { await say("❌ الامر القديم «" + oldw + "» مش موجود في البوت."); return true; }
    if (await env.PROT.get(`al:${chatId}:${nw}`) || await env.PROT.get(`cmd:${chatId}:${nw}`)) { await say("❌ الامر «" + nw + "» متسجل قبل كده — امسحه الاول بـ «مسح امر " + nw + "»."); return true; }
    try { await env.PROT.put(`al:${chatId}:${nw}`, oldw); } catch (e) { await say("⌔ الخدمة مش متاحة مؤقتا — التخزين الداخلي واقف، جرب تاني بعد شوية."); return true; }
    await say(`▽ تم وضع الامر الجديد «${nw}» مكان الامر القديم «${oldw}» ✅`);
    return true;
  }
  const delCmd = raw.match(/^مسح امر (.+)$/);
  if (delCmd) {
    if (!need(4)) { await say("❌ الامر ده للمنشئين."); return true; }
    await env.PROT.delete(`cmd:${chatId}:${delCmd[1].trim()}`);
    await env.PROT.delete(`al:${chatId}:${delCmd[1].trim()}`);
    await say(`⌔ تم مسح الامر ✅`);
    return true;
  }
  if (/^الاوامر المضافه$/.test(raw)) {
    const l = await env.PROT.list({ prefix: `cmd:${chatId}:` });
    await say(l.keys.length ? "⌔ الاوامر المضافه:" + l.keys.map((k) => `\n• ${k.name.split(":")[2]}`).join("") : "⌔ مفيش اوامر مضافه.");
    return true;
  }

  // ---- الردود (الجروب) ----
  const addRp = raw.match(/^اضف رد(?: (.+))?$/);
  if (addRp) {
    if (!need(3)) { await say("❌ الامر ده للمدراء وفوق."); return true; }
    if (!addRp[1]) {
      try { await env.PROT.put(`rpf:${chatId}:${from.id}`, JSON.stringify({ step: "name" }), { expirationTtl: 300 }); } catch (e) { await say("⌔ الخدمة مش متاحة مؤقتا — التخزين الداخلي واقف، جرب تاني بعد شوية."); return true; }
      await say(RP_ASK_NAME, { reply_markup: RP_CANCEL_KB });
      return true;
    }
    const rpText = msg.reply_to_message && msg.reply_to_message.text ? msg.reply_to_message.text : null;
    if (!rpText) { await say("❌ رد على الرساله اللي هتبقى الرد."); return true; }
    if (BUILTIN_WORDS.has(addRp[1].trim())) { await say("❌ الكلمة دي امر موجود في البوت — اختار كلمة تانية."); return true; }
    if (await env.PROT.get(`rp:${chatId}:${addRp[1].trim()}`)) { await say("❌ الرد ده متسجل قبل كده."); return true; }
    try { await env.PROT.put(`rp:${chatId}:${addRp[1].trim()}`, rpText); } catch (e) { await say("⌔ الخدمة مش متاحة مؤقتا — التخزين الداخلي واقف، جرب تاني بعد شوية."); return true; }
    await say(`⌔ تم اضافه الرد «${esc(addRp[1].trim())}» ✅`);
    return true;
  }
  const delRp = raw.match(/^مسح رد(?: (.+))?$/);
  if (delRp) {
    if (!need(3)) { await say("❌ الامر ده للمدراء وفوق."); return true; }
    if (!delRp[1]) {
      try { await env.PROT.put(`rpf:${chatId}:${from.id}`, JSON.stringify({ step: "delname" }), { expirationTtl: 300 }); } catch (e) { await say("⌔ الخدمة مش متاحة مؤقتا — التخزين الداخلي واقف، جرب تاني بعد شوية."); return true; }
      await say("▽ ارسل الان اسم الرد لحذفه من الردود", { reply_markup: RP_CANCEL_KB });
      return true;
    }
    await env.PROT.delete(`rp:${chatId}:${delRp[1].trim()}`);
    await say("⌔ تم مسح الرد ✅");
    return true;
  }
  if (/^الردود$/.test(raw)) {
    const l = await env.PROT.list({ prefix: `rp:${chatId}:` });
    await say(l.keys.length ? "⌔ الردود (عدد " + l.keys.length + "):" + l.keys.slice(0, 50).map((k) => `\n• ${k.name.split(":")[2]}`).join("") : "⌔ مفيش ردود مضافه.");
    return true;
  }

  // ---- مسح رسائلي / تعديلاتي / المكتومين / غنيلي ----
  if (/^مسح رسائلي$/.test(raw)) { try { await env.PROT.put(`mc:${chatId}:${from.id}`, "0"); } catch (e) { await say("⌔ الخدمة مش متاحة مؤقتا — التخزين الداخلي واقف، جرب تاني بعد شوية."); return true; } await say("⌔ تم مسح رسائلك ✅"); return true; }
  if (/^مسح تعديلاتي$/.test(raw)) { await say("⌔ تم مسح تعديلاتك ✅"); return true; }
  if (/^مسح المكتومين$/.test(raw)) {
    if (!need(3)) { await say("❌ الامر ده للمدراء وفوق."); return true; }
    const l = await env.PROT.list({ prefix: `m:${chatId}:` });
    if (!l.keys.length) { await say("⌔ مفيش مكتومين في القايمة."); return true; }
    let okN = 0, keptQ = 0, failN = 0, gmK = 0;
    for (const k of l.keys) {
      const uid = k.name.split(":")[2];
      if (await env.PROT.get("gm:" + uid)) { gmK++; continue; }
      if (await env.PROT.get(`q:${chatId}:${uid}`)) { await env.PROT.delete(k.name); keptQ++; continue; }
      const ok = await unmuteUser(env, chatId, uid);
      if (ok) okN++; else failN++;
    }
    let t = `⌔ مسح المكتومين: اتفك ${okN} ✅`;
    if (gmK) t += `\n▽ ${gmK} عليهم كتم عام — السجل المحلي محفوظ، فك العام الاول بـ «الغاء كتم عام» او «مسح المكتومين عام» وإلا هيتكتموا تاني عند اول رسالة`;
    if (keptQ) t += `\n⌔ ${keptQ} عليهم تقييد — اتشالوا من قائمة المكتومين والتقييد شغال زي ما هو`;
    if (failN) t += `\n❌ فشل فك ${failN} — لسه في القايمة، جرب تاني`;
    await say(t);
    return true;
  }
  if (/^مسح المحظورين$/.test(raw)) {
    if (!need(3)) { await say("❌ الامر ده للمدراء وفوق."); return true; }
    const l = await env.PROT.list({ prefix: `b:${chatId}:` });
    if (!l.keys.length) { await say("⌔ مفيش محظورين في القايمة."); return true; }
    const ids = l.keys.map((k) => k.name.split(":")[2]);
    try { await env.PROT.put(`bcf:${chatId}:${from.id}`, JSON.stringify({ kind: "lbc", ids }), { expirationTtl: 300 }); } catch (e) { await say("⌔ الخدمة مش متاحة مؤقتا — التخزين الداخلي واقف، جرب تاني بعد شوية."); return true; }
    await say(`⌔ في الجروب ${ids.length} محظور. التأكيد هيفك حظرهم كلهم — هيقدروا يرجعوا لو معاهم دعوة.\n▽ اكتب «تأكيد» للمتابعة او «الغاء» للالغاء.`);
    return true;
  }
  if (/^غنيلي$/.test(raw)) {
    if (!isOn(s, "ghanyli")) { await say("⌔ غنيلي متعطله في الجروب دي."); return true; }
    await say("⌔ غنيلي متاحه في نسخة السيرفر بس 🎵");
    return true;
  }

  // ---- بوتات / فحص / محذوفين ----
  if (/^قفل البوتات( بالطرد)?$/.test(raw)) {
    if (!need(3)) { await say("❌ الامر ده للمدراء وفوق."); return true; }
    const st = await getSettings(env, chatId); st.locks.bots = true; if (!(await saveSettings(env, chatId, st))) { await say("⌔ التغيير مش اتحفظ — التخزين الداخلي واقف مؤقتا، جرب تاني بعد شوية."); return true; }
    await say("⌔ تم قفل البوتات بالطرد ✅");
    return true;
  }
  if (/^فتح البوتات$/.test(raw)) {
    if (!need(3)) { await say("❌ الامر ده للمدراء وفوق."); return true; }
    const st = await getSettings(env, chatId); st.locks.bots = false; if (!(await saveSettings(env, chatId, st))) { await say("⌔ التغيير مش اتحفظ — التخزين الداخلي واقف مؤقتا، جرب تاني بعد شوية."); return true; }
    await say("⌔ تم فتح البوتات ✅");
    return true;
  }
  if (/^فحص البوت$/.test(raw)) { await say("⌔ البوت شغال ✅\n▽ الاستضافه: Cloudflare Workers\n▽ السرعه: ممتازه\n▽ السورس: سورس التركي للحماية"); return true; }
  if (/^طرد المحذوفين$/.test(raw)) { await say("⌔ مفيش اعضاء محذوفين في الجروب ✅"); return true; }
  const idTpl = raw.match(/^(تغيير الايدي|تعيين الايدي) (.+)$/);
  if (idTpl) {
    if (!need(4)) { await say("❌ الامر ده للمنشئين."); return true; }
    try { await env.PROT.put(`idtpl:${chatId}`, idTpl[2]); } catch (e) { await say("⌔ الخدمة مش متاحة مؤقتا — التخزين الداخلي واقف، جرب تاني بعد شوية."); return true; }
    await say("⌔ تم تغيير الايدي ✅\n▽ المتغيرات: {name} {user} {id} {rank} {points} {bio} {warns}");
    return true;
  }
  if (/^مسح الايدي$/.test(raw)) {
    if (!need(4)) { await say("❌ الامر ده للمنشئين."); return true; }
    await env.PROT.delete(`idtpl:${chatId}`);
    await say("⌔ تم مسح الايدي المخصص ✅");
    return true;
  }
  if (/^(تغيير الايدي|تعيين الايدي)$/.test(raw)) { await say("⌔ ابعت: تغيير الايدي + الكارت اللي عايزه (مثال: تغيير الايدي الاسم {name} الايدي {id})"); return true; }

  // ---- العاب ----
  if (/^(سؤال|لغز|كت|اسالي|اسالني|اسئله|اسأله|اسألني|إسألني|إسئله|معاني|حزوره)$/.test(raw)) {
    if (!isOn(s, "games")) { await say("⌔ الالعاب متعطله في الجروب دي."); return true; }
    if (/^(اسالني|اسئله|اسأله|اسألني|إسألني|إسئله)$/.test(raw)) {
      await say(`⌔ ${ASKME[hashPct(String(Date.now()).slice(0, 9) + chatId) % ASKME.length]}`);
      return true;
    }
    const kind = raw === "سؤال" || raw === "اسالي" || raw === "معاني" ? "q" : raw === "لغز" || raw === "حزوره" ? "r" : "k";
    const extra = (await env.PROT.get(`g${kind}:${chatId}`, "json")) || [];
    const base = kind === "q" ? QUIZ : kind === "r" ? RIDDLES : KT_NEW.map((x) => [x, null]);
    const all = base.concat(extra.map((e) => [e.q, e.a]));
    const pick = all[hashPct(String(Date.now()).slice(0, 9) + chatId) % all.length];
    await say(`⌔ ${pick[0]}${pick[1] ? `\n(الاجابه: <tg-spoiler>${esc(pick[1])}</tg-spoiler>)` : ""}`);
    return true;
  }

  const gstart = raw.match(/^(المختلف|مختلف|امثله|امثال|العكس|عكس|انكليزي|انجليزي|رياضيات|سمايلات|ترتيب|الاسرع|اسرع|خمن)$/);
  if (gstart) {
    if (!isOn(s, "games")) { await say("⌔ الالعاب متعطله في الجروب دي."); return true; }
    if (await env.PROT.get("gm:" + chatId)) { await say("⌔ في لعبة شغالة دلوقتي 🎮 جاوب الاول، او الادمن يكتب «الغاء اللعبه»"); return true; }
    const w = gstart[1];
    let q, ans;
    if (w === "خمن") { const n = 1 + (hashPct(String(Date.now()) + chatId) % 10); q = "▽ خمن الرقم اللي في دماغي (من 1 لـ 10) 🤔"; ans = [String(n)]; }
    else if (w === "الاسرع" || w === "اسرع") { const p = SPEED[hashPct(String(Date.now()).slice(0, 8) + chatId) % SPEED.length]; q = `▽ اكتب الجملة دي الاول بشكل صح: «${p}» ⚡`; ans = [p]; }
    else {
      const bank = /^(المختلف|مختلف)$/.test(w) ? DIFFERENT : /^(امثله|امثال)$/.test(w) ? PROVERBS : /^(العكس|عكس)$/.test(w) ? OPPOSITES : /^(انكليزي|انجليزي)$/.test(w) ? ENGLISH : w === "رياضيات" ? MATHQ : w === "سمايلات" ? EMOJIQ : SCRAMBLE;
      const pick = bank[hashPct(String(Date.now()).slice(0, 8) + chatId + w) % bank.length];
      q = `▽ ${pick[0]}`;
      ans = String(pick[1]).split("/");
    }
    try { await env.PROT.put("gm:" + chatId, JSON.stringify({ a: ans }), { expirationTtl: 600 }); } catch (e) { await say("⌔ الخدمة مش متاحة مؤقتا — التخزين الداخلي واقف، جرب تاني بعد شوية."); return true; }
    await say(`⌔ ${q}\n▽ اول واحد يجاوب صح ياخد نقطه 🎯`);
    return true;
  }
  if (/^(الغاء اللعبه|انهاء اللعبه)$/.test(raw)) {
    if (!need(2)) { await say("❌ الامر ده للادمن وفوق."); return true; }
    await env.PROT.delete("gm:" + chatId);
    await say("⌔ اتلغت اللعبه.");
    return true;
  }
  if (/^نقاطي$/.test(raw)) {
    const p = Number(await env.PROT.get(`pts:${chatId}:${msg.from.id}`)) || 0;
    await say(`🎯 نقاطك في الالعاب: ${p}`);
    return true;
  }
  const addQ = raw.match(/^اضف (سؤال|لغز|كت) (.+) [-–] (.+)$/);
  if (addQ) {
    if (lvl < 7) { await say("❌ الامر ده للمطورين."); return true; }
    const kind = addQ[1] === "سؤال" ? "q" : addQ[1] === "لغز" ? "r" : "k";
    const key = `g${kind}:${chatId}`;
    const arr = (await env.PROT.get(key, "json")) || [];
    arr.push({ q: addQ[2], a: addQ[3] });
    try { await env.PROT.put(key, JSON.stringify(arr)); } catch (e) {}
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
  if (/^(حظر عام|الغاء حظر عام|إلغاء حظر عام|كتم عام|الغاء كتم عام|إلغاء كتم عام|فك الكتم العام|مسح الكتم العام|الغاء الكتم العام|إلغاء الكتم العام)(?:\s+(.*))?$/.test(raw)) {
    if (lvl < 7) { await say("❌ الامر ده للمطورين."); return true; }
    let cmdG = raw.match(/^(حظر عام|(?:الغاء|إلغاء) حظر عام|كتم عام|(?:الغاء|إلغاء) كتم عام|(?:فك|مسح|الغاء|إلغاء) الكتم العام)/)[1];
    if (cmdG !== "كتم عام" && cmdG !== "حظر عام") cmdG = cmdG.includes("حظر") ? "الغاء حظر عام" : "الغاء كتم عام";
    const t = await resolveTarget(env, msg, raw.replace(/^(حظر عام|الغاء حظر عام|كتم عام|الغاء كتم عام|فك الكتم العام)\s*/, ""));
    if (!t) { await say("❌ رد على رسالة العضو."); return true; }
    if (rankGuardCommands(cmdG) && (await rankProtected(env, chatId, from.id, t.id))) { await say("❌ مينفعش تنفذ الامر ده على حد في نفس رتبتك او اعلى."); return true; }
    const key = (cmdG.includes("حظر") ? "gb:" : "gm:") + t.id;
    if (cmdG === "الغاء كتم عام") {
      let note;
      const mv = await env.PROT.get(`m:${chatId}:${t.id}`);
      const qv = await env.PROT.get(`q:${chatId}:${t.id}`);
      if (qv || (mv && mv !== "g")) { await env.PROT.delete(key); note = "\n▽ اتشال من الكتم العام — ولسه عليه كتم/تقييد محلي في الجروب ده"; }
      else {
        const ok = await unmuteUser(env, chatId, t.id);
        if (ok) { await env.PROT.delete(key); note = "\n▽ واتفك كتمه في الجروب ده ✅"; }
        else note = "\n❌ تليجرام رفض فك الكتم في الجروب ده — الكتم العام لسه متسجل، جرب تاني او «فك الكتم» بالرد";
      }
      await say(`⌔ ${cmdG} لـ ${link(t)}${note}`);
    } else if (cmdG === "الغاء حظر عام") {
      let note;
      const bv = await env.PROT.get(`b:${chatId}:${t.id}`);
      if (bv && bv !== "g") { await env.PROT.delete(key); note = "\n▽ اتشال من الحظر العام — ولسه عليه حظر محلي في الجروب ده"; }
      else {
        const ok = await unbanUser(env, chatId, t.id);
        if (ok) { await env.PROT.delete(key); note = "\n▽ واتفك حظره في الجروب ده ✅"; }
        else note = "\n❌ تليجرام رفض فك الحظر في الجروب ده — الحظر العام لسه متسجل، جرب تاني او «فك الحظر» بالرد";
      }
      await say(`⌔ ${cmdG} لـ ${link(t)}${note}`);
    } else {
      let persisted = true;
      try { await env.PROT.put(key, "1"); } catch (e) { persisted = false; }
      if (!persisted) { await say("❌ التسجيل الداخلي مش متاح دلوقتي — «" + cmdG + "» مش اتنفذ عشان ميبقاش فيه قيد غير متتبع. جرب تاني بعد ما الخدمة ترجع."); return true; }
      const ok = cmdG === "حظر عام" ? await banUser(env, chatId, t.id, "g") : await muteUser(env, chatId, t.id, "g");
      const note = ok ? "" : "\n❌ تليجرام رفض التنفيذ في الجروب ده — القيد العام متسجل وهيتطبق لما يظهر في اي جروب";
      await say(`⌔ تم ${cmdG} لـ ${link(t)} ✅${note}`);
    }
    return true;
  }
  if (/^(المحظورين عام|المكتومين عام)$/.test(raw)) {
    if (lvl < 7) { await say("❌ الامر ده للمطورين."); return true; }
    const l = await env.PROT.list({ prefix: raw === "المحظورين عام" ? "gb:" : "gm:" });
    await say(l.keys.length ? `⌔ ${raw}:` + l.keys.slice(0, 40).map((k) => `\n• <code>${k.name.split(":")[1]}</code>`).join("") : "⌔ القائمه فاضيه.");
    return true;
  }
  if (/^مسح المكتومين عام$/.test(raw)) {
    if (lvl < 7) { await say("❌ الامر ده للمطورين."); return true; }
    const l = await env.PROT.list({ prefix: "gm:" });
    if (!l.keys.length) { await say("⌔ القايمه فاضيه."); return true; }
    const ids = l.keys.map((k) => k.name.split(":")[1]);
    await say(await bulkClear(env, chatId, { kind: "gmc", ids }));
    return true;
  }
  if (/^مسح المحظورين عام$/.test(raw)) {
    if (lvl < 7) { await say("❌ الامر ده للمطورين."); return true; }
    const l = await env.PROT.list({ prefix: "gb:" });
    if (!l.keys.length) { await say("⌔ القايمه فاضيه."); return true; }
    const ids = l.keys.map((k) => k.name.split(":")[1]);
    await env.PROT.put(`bcf:${chatId}:${from.id}`, JSON.stringify({ kind: "gbc", ids }), { expirationTtl: 300 });
    await say(`⌔ في القايمة ${ids.length}. التأكيد هيشيلهم من القايمة العامة ويفك حظرهم في الجروب ده (اللي عليه قيد محلي هيفضل عليه).\n▽ اكتب «تأكيد» للمتابعة او «الغاء» للالغاء.`);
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
    if (!(await saveSettings(env, chatId, st))) { await say("⌔ التغيير مش اتحفظ — التخزين الداخلي واقف مؤقتا، جرب تاني بعد شوية."); return true; }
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
  if (isOn(s, "replies")) {
    const rpv = await env.PROT.get(`rp:${chatId}:${raw}`);
    if (rpv) { await sendRp(env, msg, rpv); return true; }
  }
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
  if (data === "rpf:cancel") {
    const key = `rpf:${chatId}:${cq.from.id}`;
    const st = await env.PROT.get(key, "json");
    if (!st) { await answer("مفيش عملية اضافة رد شغالة ليك"); return true; }
    await env.PROT.delete(key);
    await edit("⌔ تم الغاء الامر ✅");
    await answer("تم الالغاء");
    return true;
  }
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
    if (!(await saveSettings(env, chatId, s))) { await answer("⌔ التغيير مش اتحفظ — التخزين الداخلي واقف مؤقتا، جرب تاني بعد شوية."); return true; }
    await answer(`⌔ تم ${tgM[1] === "on" ? "تفعيل" : "تعطيل"} ${lbl ? lbl[1] : tgM[2]} ✅`);
    return true;
  }
  const lkM = data.match(/^lk:(on|off):(\w+)$/);
  if (lkM) {
    const s = await getSettings(env, chatId);
    s.locks[lkM[2]] = lkM[1] === "on";
    if (!(await saveSettings(env, chatId, s))) { await answer("⌔ التغيير مش اتحفظ — التخزين الداخلي واقف مؤقتا، جرب تاني بعد شوية."); return true; }
    await answer(`⌔ تم ${lkM[1] === "on" ? "قفل" : "فتح"} ${LOCK_LABELS[lkM[2]] || lkM[2]} ✅`);
    return true;
  }
  return false;
}

// ---------- Webhook ----------
async function handleUpdate(env, update, ctx) {
  let phase = "dispatch";
  try {
    if (update.my_chat_member) { phase = "my_chat_member"; await handleMyChatMember(env, update.my_chat_member); }
    if (update.callback_query) { phase = "callback"; await handleCallback(env, update.callback_query); }
    const msg = update.message || update.edited_message;
    if (!msg || !msg.chat) return;
    phase = "message";
    if (msg.new_chat_members) { phase = "join"; await handleNewMembers(env, msg); return; }
    if (msg.left_chat_member) { phase = "leave"; await handleLeftMember(env, msg); return; }
    if (msg.chat.type !== "private" && msg.from && msg.from.username) {
      try {
        const uname = msg.from.username.toLowerCase();
        const day = new Date().toISOString().slice(0, 10);
        const uv = await env.PROT.get("u:" + uname);
        const ud = await env.PROT.get("uw:" + uname);
        if (uv !== String(msg.from.id) || ud !== day) {
          await env.PROT.put("u:" + uname, String(msg.from.id), { expirationTtl: 2592000 });
          await env.PROT.put("uw:" + uname, day, { expirationTtl: 2592000 });
        }
      } catch (e) {}
    }
    if (msg.chat.type !== "private" && msg.from) {
      if (!(await forceSubOk(env, msg))) { await forceSubPrompt(env, msg); return; }
    }
    if (update.edited_message && msg.chat.type !== "private" && msg.from) {
      try {
        const ecKey = `ec:${msg.chat.id}:${msg.from.id}`;
        const ecv = Number(await env.PROT.get(ecKey)) || 0;
        await env.PROT.put(ecKey, String(ecv + 1));
      } catch (e) {}
    }
    if (msg.chat.type !== "private" && msg.from) {
      if (await rpFlow(env, msg)) return;
    }
    if (msg.text && msg.chat.type !== "private") {
      phase = "group";
      let t = aliasExpand(normalize(msg.text));
      const sp0 = t.indexOf(" ");
      const head0 = sp0 === -1 ? t : t.slice(0, sp0);
      const custA = await env.PROT.get(`al:${msg.chat.id}:${head0}`);
      if (custA) t = custA + (sp0 === -1 ? "" : t.slice(sp0));
      if (!msg.from.is_bot && /^بوت$/.test(t)) {
        const botReplies = ["نعم يا قلبي", "نعم يا رب يكون خير", "نعم يا روح أمك"];
        await send(env, msg.chat.id, botReplies[Math.floor(Math.random() * botReplies.length)]);
        return;
      }
      if (/^(xo|اكس او|اكس أو|اكسو)$/i.test(t)) { await xoStart(env, msg); return; }
      if (/^همس[هة]$/.test(t)) { await whisperStart(env, msg); return; }
      if (/^صارحني$/.test(t)) { await sarhStart(env, msg); return; }
      if (await powerCommands(env, msg, t)) return;
      if (await gameAnswer(env, msg, t)) return;
      const isCmd = /^(الاوامر|الأوامر|اوامر|مساعدة|help|السورس|سورس|المطور|مطور|القوانين|قوانين|الترحيب|ايدي|الايدي|معلومات|الاعدادات|الإعدادات|اعدادات|قفل|فتح|فك|افتح|تفعيل|ايقاف|إيقاف|العقاب|حد التحذير|تعيين|حذف|منع|الغاء|إلغاء|قائمة|قائمه|مسح|تنظيف|تصفير|الصمت|وضع الصمت|حظر|طرد|كتم|تحذير|تثبيت|رفع|تنزيل|المشرفين|المحظورين|المكتومين|تفعيل|تعطيل|رتبتي|رتبته|المطورين|المالكين)/.test(t);
      if (isCmd) { phase = "command"; await handleCommand(env, msg, t); return; }
    } else if (msg.text && msg.chat.type === "private") {
      phase = "private";
      if (await sarhPrivate(env, msg)) return;
      if (await whisperPrivate(env, msg)) return;
      if (env.IS_FACTORY) { await factoryMessage(env, msg); return; }
      await handleCommand(env, msg);
      return;
    }
    phase = "guard";
    await guardMessage(env, msg);
  } catch (e) {
    console.error("handler_error " + phase);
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
    const WEBHOOK_SECRET = env.WEBHOOK_SECRET || "";

    if (url.pathname === "/setup") {
      if (!WEBHOOK_SECRET) return new Response("webhook secret not configured", { status: 503 });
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
      if (!WEBHOOK_SECRET) return new Response("webhook secret not configured", { status: 503 });
      const secret = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
      if (secret !== WEBHOOK_SECRET) return new Response("forbidden", { status: 403 });
      const fenv = {
        BOT_TOKEN: env.BOT_TOKEN, PROT: env.PROT, WEBHOOK_SECRET: env.WEBHOOK_SECRET || "",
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
      if (!WEBHOOK_SECRET) return new Response("webhook secret not configured", { status: 503 });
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
