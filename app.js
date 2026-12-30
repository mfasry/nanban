const T = {
 ta:{home:"முகப்பு",search:"தேடல்",chat:"அரட்டை",profile:"சுயவிவரம்",login:"உள்நுழை",signup:"புதிய கணக்கு",email:"Email",pass:"கடவுச்சொல் (6+)",name:"பெயர்",post:"பதிவிடு",mind:"என்ன நினைக்கிறீர்கள்?",like:"விருப்பம்",comment:"கருத்து",write:"எழுதுங்கள்...",send:"அனுப்பு",follow:"பின்தொடர்",unfollow:"பின்தொடர்வதை நிறுத்து",del:"நீக்கு",report:"முறையிடு",block:"தடு",unblock:"தடை நீக்கு",logout:"வெளியேறு",save:"சேமி",bio:"என்னைப் பற்றி",photo:"படம்",avatar:"Profile படம்",all:"அனைவரும்",following:"பின்தொடர்பவை",more:"மேலும்",empty:"இன்னும் எதுவும் இல்லை",sure:"நிச்சயமா?",delacc:"கணக்கை நீக்கு",confirm:"Email-ஐ உறுதிசெய்து பின் உள்நுழையவும்",done:"முடிந்தது",followers:"பின்தொடர்வோர்",demo:"DEMO mode: தரவு இந்த phone-ல் மட்டுமே. உண்மையான கடவுச்சொல் பயன்படுத்த வேண்டாம்.",rules:"மரியாதையாகப் பயன்படுத்துங்கள். துன்புறுத்தல், ஆபாசம், வெறுப்புப் பேச்சு தடை."},
 en:{home:"Home",search:"Search",chat:"Chats",profile:"Profile",login:"Log in",signup:"Create account",email:"Email",pass:"Password (6+)",name:"Name",post:"Post",mind:"What's on your mind?",like:"Like",comment:"Comment",write:"Write...",send:"Send",follow:"Follow",unfollow:"Unfollow",del:"Delete",report:"Report",block:"Block",unblock:"Unblock",logout:"Log out",save:"Save",bio:"About me",photo:"Photo",avatar:"Profile photo",all:"Everyone",following:"Following",more:"More",empty:"Nothing here yet",sure:"Are you sure?",delacc:"Delete account",confirm:"Confirm your email, then log in",done:"Done",followers:"Followers",demo:"DEMO mode: data stays on this phone. Don't use a real password.",rules:"Be respectful. No harassment, sexual content or hate speech."}};
let lang = "ta", db, me, tab = "home", arg = null, feed = "all", size = 20, timer, run = 0;
try { lang = localStorage.getItem("nanban-lang") || "ta"; } catch {}
const t = k => T[lang][k];
const $ = id => document.getElementById(id);
// h() sets text via text nodes only, so user content can never run as HTML.
function h(tag, props={}, ...kids){
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids.flat().filter(x => x !== null && x !== false && x !== undefined));
  return e;
}
const toast = m => { $("toast").textContent = m; setTimeout(() => $("toast").textContent = "", 3500); };
const safe = fn => async e => {
  e?.preventDefault?.();
  const b = e?.submitter || e?.currentTarget;
  if (b?.disabled) return;
  if (b) b.disabled = true;
  try { await fn(e); } catch(x) { toast(x.message || String(x)); } finally { if (b) b.disabled = false; }
};
const btn = (text, fn, cls="") => h("button", {type:"button", className:cls, onclick:safe(fn)}, text);
const go = (x, a=null) => { tab = x; arg = a; size = 20; scrollTo(0,0); render(); };
const input = (ph, extra={}) => h("input", {placeholder:ph, ariaLabel:ph, ...extra});
const avatar = p => {
  const e = p?.avatar_url ? h("img", {className:"av", src:p.avatar_url, alt:""}) : h("div", {className:"av"}, Array.from(p?.name || "?")[0]);
  if (p) e.onclick = () => go("profile", p.id);
  return e;
};
async function shrink(file, max){
  const img = await createImageBitmap(file);
  const s = Math.min(1, max / Math.max(img.width, img.height));
  const c = h("canvas", {width:img.width*s, height:img.height*s});
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0,0,c.width,c.height); g.drawImage(img,0,0,c.width,c.height);
  return new Promise(r => c.toBlob(r, "image/jpeg", 0.75));
}
const people = async ids => Object.fromEntries((ids.length ? await db.list("profiles", {in:["id",[...new Set(ids)]]}) : []).map(p => [p.id,p]));
const blockedIds = async () => (await db.list("blocks", {eq:{user_id:me}})).map(b => b.blocked_id);

function authView(){
  const name = input(t("name"), {maxLength:50, autocomplete:"name"});
  const email = input(t("email"), {type:"email", required:true, autocomplete:"email"});
  const pass = input(t("pass"), {type:"password", required:true, minLength:6});
  const submit = safe(async e => {
    if (e.submitter.value === "up") {
      if (!name.value.trim()) return toast(t("name") + "?");
      if (!await db.signUp(email.value.trim(), pass.value, name.value.trim())) return toast(t("confirm"));
    } else await db.signIn(email.value.trim(), pass.value);
    me = await db.me(); go("home");
  });
  return [h("form", {className:"card", onsubmit:submit}, name, email, pass,
    h("div", {className:"row"}, h("button", {className:"pri grow", value:"in"}, t("login")), h("button", {className:"grow", value:"up"}, t("signup")))),
    h("p", {className:"mut"}, t("rules"))];
}

function composer(){
  const text = h("textarea", {placeholder:t("mind"), ariaLabel:t("mind"), rows:2, maxLength:2000});
  const file = input(t("photo"), {type:"file", accept:"image/*"});
  return h("div", {className:"card"}, text, file, btn(t("post"), async () => {
    const body = text.value.trim(), f = file.files[0];
    if (!body && !f) return;
    const image_url = f ? await db.upload(await shrink(f, db.online ? 1280 : 700)) : null;
    await db.insert("posts", {user_id:me, body, image_url});
    render();
  }, "pri"));
}

async function postCards(posts){
  const hidden = await blockedIds();
  posts = posts.filter(p => !hidden.includes(p.user_id));
  if (!posts.length) return [h("p", {className:"mut"}, t("empty"))];
  const ids = posts.map(p => p.id);
  const [likes, comments] = await Promise.all([db.list("likes", {in:["post_id",ids], limit:1000}), db.list("comments", {in:["post_id",ids], order:"created_at", asc:true, limit:1000})]);
  const who = await people([...posts, ...comments].map(x => x.user_id));
  return posts.map(p => {
    const mine = p.user_id === me;
    const L = likes.filter(l => l.post_id === p.id), liked = L.some(l => l.user_id === me);
    const C = comments.filter(c => c.post_id === p.id && !hidden.includes(c.user_id));
    const reply = input(t("write"), {maxLength:500});
    const box = h("div", {hidden:true},
      C.map(c => h("div", {className:"row"}, h("div", {className:"grow text"}, h("b", {}, (who[c.user_id]?.name || "?") + ": "), c.body),
        c.user_id === me && btn("✕", async () => { await db.remove("comments", {id:c.id}); render(); }, "link"))),
      h("form", {className:"row", onsubmit:safe(async () => {
        if (!reply.value.trim()) return;
        await db.insert("comments", {post_id:p.id, user_id:me, body:reply.value.trim()}); render();
      })}, reply, h("button", {className:"pri"}, t("send"))));
    return h("article", {className:"card"},
      h("div", {className:"row"}, avatar(who[p.user_id]),
        h("div", {className:"grow"}, h("b", {}, who[p.user_id]?.name || "?"), h("div", {className:"mut"}, new Date(p.created_at).toLocaleString())),
        mine ? btn(t("del"), async () => { if (!confirm(t("sure"))) return; await db.removeFile(p.image_url); await db.remove("posts", {id:p.id}); render(); }, "link")
             : btn(t("report"), async () => { if (!confirm(t("sure"))) return; await db.insert("reports", {user_id:me, post_id:p.id}); toast(t("done")); }, "link")),
      p.body && h("div", {className:"text"}, p.body),
      p.image_url && h("img", {className:"photo", src:p.image_url, alt:"", loading:"lazy"}),
      h("div", {className:"row"},
        btn(`👍 ${t("like")} ${L.length}`, async () => { liked ? await db.remove("likes", {post_id:p.id, user_id:me}) : await db.insert("likes", {post_id:p.id, user_id:me}); render(); }, "link" + (liked ? " on" : "")),
        btn(`💬 ${t("comment")} ${C.length}`, () => box.hidden = !box.hidden, "link")),
      box);
  });
}

const views = {
 async home(){
  let q = {order:"created_at", limit:size};
  if (feed === "following") q.in = ["user_id", [me, ...(await db.list("follows", {eq:{user_id:me}})).map(f => f.target_id)]];
  const posts = await db.list("posts", q);
  return [composer(),
    h("div", {className:"row"}, ["all","following"].map(k => btn(t(k), () => { feed = k; render(); }, "link" + (feed === k ? " on" : "")))),
    await postCards(posts),
    posts.length === size && btn(t("more"), () => { size += 20; render(); })];
 },
 async search(){
  const out = h("div");
  const find = async q => {
    const r = await db.list("profiles", {like:["name",q], limit:30});
    out.replaceChildren(...r.filter(p => p.id !== me).map(p => h("div", {className:"card row"}, avatar(p), h("b", {className:"grow"}, p.name), btn(t("profile"), () => go("profile", p.id)))));
  };
  const q = input(t("search"));
  q.oninput = () => find(q.value).catch(x => toast(x.message));
  await find("");
  return [q, out];
 },
 async profile(){
  const id = arg || me;
  const p = (await db.list("profiles", {eq:{id}}))[0];
  if (!p) return [h("p", {}, t("empty"))];
  const followers = await db.list("follows", {eq:{target_id:id}, limit:1000});
  const head = h("div", {className:"card"}, h("div", {className:"row"}, avatar(p),
    h("div", {className:"grow"}, h("b", {}, p.name), h("div", {className:"mut"}, `${t("followers")}: ${followers.length}`))), p.bio && h("div", {className:"text"}, p.bio));
  if (id === me) {
    const name = input(t("name"), {value:p.name, maxLength:50}), bio = input(t("bio"), {value:p.bio||"", maxLength:300}), file = input(t("avatar"), {type:"file", accept:"image/*"});
    head.append(h("details", {}, h("summary", {}, "✏️ " + t("profile")), name, bio, h("div", {className:"mut"}, t("avatar")), file,
      btn(t("save"), async () => {
        const patch = {name:name.value.trim() || p.name, bio:bio.value.trim()};
        if (file.files[0]) patch.avatar_url = await db.upload(await shrink(file.files[0], 320));
        await db.update("profiles", me, patch);
        if (patch.avatar_url) await db.removeFile(p.avatar_url);
        render();
      }, "pri")),
      h("div", {className:"row"}, btn(t("logout"), async () => { await db.signOut(); me = null; go("home"); }),
        btn(t("delacc"), async () => { if (!confirm(t("sure"))) return; await db.deleteAccount(); me = null; go("home"); }, "link")));
  } else {
    const following = followers.some(f => f.user_id === me), blocked = (await blockedIds()).includes(id);
    head.append(h("div", {className:"row"},
      !blocked && btn(t(following ? "unfollow" : "follow"), async () => { following ? await db.remove("follows", {user_id:me, target_id:id}) : await db.insert("follows", {user_id:me, target_id:id}); render(); }, "pri"),
      !blocked && btn(t("chat"), () => go("chat", id)),
      btn(t(blocked ? "unblock" : "block"), async () => { blocked ? await db.remove("blocks", {user_id:me, blocked_id:id}) : await db.insert("blocks", {user_id:me, blocked_id:id}); render(); }, "link")));
  }
  return [head, await postCards(await db.list("posts", {eq:{user_id:id}, order:"created_at", limit:50}))];
 },
 async chat(){
  const [sent, got, hidden] = await Promise.all([db.list("messages", {eq:{sender_id:me}, order:"created_at"}), db.list("messages", {eq:{recipient_id:me}, order:"created_at"}), blockedIds()]);
  const all = [...sent, ...got].sort((a,b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  const other = m => m.sender_id === me ? m.recipient_id : m.sender_id;
  if (!arg) {
    const last = new Map(); all.forEach(m => last.set(other(m), m));
    const who = await people([...last.keys()]);
    const rows = [...last].reverse().filter(([id]) => !hidden.includes(id)).map(([id,m]) =>
      h("div", {className:"card row", onclick:() => go("chat", id)}, avatar(who[id]), h("div", {className:"grow"}, h("b", {}, who[id]?.name || "?"), h("div", {className:"mut"}, m.body.slice(0,60)))));
    return rows.length ? rows : [h("p", {className:"mut"}, t("empty"))];
  }
  const id = arg, p = (await people([id]))[id];
  const list = h("div");
  const paint = ms => list.replaceChildren(...ms.map(m => h("div", {className:"msg" + (m.sender_id === me ? " me" : "")}, m.body)));
  const mine = all.filter(m => other(m) === id); paint(mine);
  const text = input(t("write"), {maxLength:1000});
  let count = mine.length;
  timer = setInterval(async () => {
    try {
      const [a,b] = await Promise.all([db.list("messages", {eq:{sender_id:me, recipient_id:id}, order:"created_at", limit:200}), db.list("messages", {eq:{sender_id:id, recipient_id:me}, order:"created_at", limit:200})]);
      const ms = [...a,...b].sort((x,y) => Date.parse(x.created_at) - Date.parse(y.created_at));
      if (ms.length !== count) { count = ms.length; paint(ms); }
    } catch {}
  }, 6000);
  return [h("div", {className:"card row"}, avatar(p), h("b", {}, p?.name || "?")), list,
    h("form", {className:"row", onsubmit:safe(async () => {
      if (!text.value.trim()) return;
      await db.insert("messages", {sender_id:me, recipient_id:id, body:text.value.trim()}); render();
    })}, text, h("button", {className:"pri"}, t("send")))];
 }
};

async function render(){
  const n = ++run;
  clearInterval(timer);
  document.documentElement.lang = lang;
  $("lang").textContent = lang === "ta" ? "English" : "தமிழ்";
  $("banner").hidden = db.online; $("banner").textContent = t("demo");
  $("nav").hidden = !me;
  $("nav").replaceChildren(...[["home","🏠"],["search","🔍"],["chat","💬"],["profile","👤"]].map(([k,i]) =>
    h("button", {className:tab === k ? "on" : "", onclick:() => go(k)}, h("i", {}, i), t(k))));
  try {
    const out = me ? await views[tab]() : authView();
    if (n !== run) return clearInterval(timer);
    $("view").replaceChildren(...[out].flat(2).filter(Boolean));
  } catch(x) { toast(x.message || String(x)); }
}
$("lang").onclick = () => { lang = lang === "ta" ? "en" : "ta"; try { localStorage.setItem("nanban-lang", lang); } catch {} render(); };
(async () => {
  try { db = makeDB(); me = await db.me(); await render(); } catch(x) { toast(x.message); }
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
