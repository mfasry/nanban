// Data layer: Supabase (online) or localStorage (demo). Same methods for both.
(function(){
const C = window.CONFIG || {};
const online = !!(C.SUPABASE_URL && C.SUPABASE_KEY);
const ok = r => { if (r.error) throw r.error; return r.data; };

function supa(){
  if (!window.supabase) throw new Error("Internet இல்லை / offline");
  const s = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_KEY);
  return {
    online: true,
    async me(){ return (await s.auth.getSession()).data.session?.user.id || null; },
    async signUp(email, password, name){
      const d = ok(await s.auth.signUp({email, password, options:{data:{name}}}));
      return !!d.session;
    },
    async signIn(email, password){ ok(await s.auth.signInWithPassword({email, password})); },
    async signOut(){ await s.auth.signOut(); },
    async list(t, o={}){
      let q = s.from(t).select("*");
      for (const [k,v] of Object.entries(o.eq||{})) q = q.eq(k,v);
      if (o.in) q = q.in(o.in[0], o.in[1]);
      if (o.like) q = q.ilike(o.like[0], "%"+o.like[1].replace(/[%_\\]/g,"\\$&")+"%");
      if (o.order) q = q.order(o.order, {ascending: !!o.asc});
      return ok(await q.limit(o.limit||500));
    },
    async insert(t, row){ ok(await s.from(t).insert(row)); },
    async update(t, id, patch){ ok(await s.from(t).update(patch).eq("id", id)); },
    async remove(t, match){ ok(await s.from(t).delete().match(match)); },
    async upload(blob){
      const path = (await this.me()) + "/" + crypto.randomUUID() + ".jpg";
      ok(await s.storage.from("media").upload(path, blob, {contentType:"image/jpeg"}));
      return s.storage.from("media").getPublicUrl(path).data.publicUrl;
    },
    async removeFile(url){
      const p = url && url.split("/media/")[1];
      if (p) ok(await s.storage.from("media").remove([p]));
    },
    async deleteAccount(){
      const id = await this.me();
      const files = ok(await s.storage.from("media").list(id, {limit:1000}));
      if (files.length) ok(await s.storage.from("media").remove(files.map(f => id+"/"+f.name)));
      ok(await s.rpc("delete_me"));
      await s.auth.signOut();
    }
  };
}

function demo(){
  const K = "nanban-demo";
  const now = () => new Date().toISOString();
  const seed = () => ({me:null, users:{}, follows:[], likes:[], comments:[], messages:[], reports:[], blocks:[],
    profiles:[{id:"demo-friend", name:"Demo நண்பர்", bio:"Demo account", avatar_url:null}],
    posts:[{id:"p1", user_id:"demo-friend", body:"வணக்கம்! Nanban-க்கு வரவேற்கிறோம் 👋", image_url:null, created_at:now()}]});
  let d;
  try { d = JSON.parse(localStorage.getItem(K)) || seed(); } catch { d = seed(); }
  const save = () => { try { localStorage.setItem(K, JSON.stringify(d)); } catch { throw new Error("Demo storage full"); } };
  const hit = (r,m) => Object.entries(m).every(([k,v]) => r[k] === v);
  return {
    online: false,
    async me(){ return d.me; },
    async signUp(email, password, name){
      email = email.toLowerCase();
      if (d.users[email]) throw new Error("Email already used");
      const id = crypto.randomUUID();
      // Demo only: never use a real password here.
      d.users[email] = {id, password};
      d.profiles.push({id, name, bio:"", avatar_url:null});
      d.me = id; save(); return true;
    },
    async signIn(email, password){
      const u = d.users[email.toLowerCase()];
      if (!u || u.password !== password) throw new Error("Wrong email or password");
      d.me = u.id; save();
    },
    async signOut(){ d.me = null; save(); },
    async list(t, o={}){
      let r = d[t].filter(x => hit(x, o.eq||{}));
      if (o.in) r = r.filter(x => o.in[1].includes(x[o.in[0]]));
      if (o.like) r = r.filter(x => x[o.like[0]].toLowerCase().includes(o.like[1].toLowerCase()));
      if (o.order) r.sort((a,b) => (o.asc?1:-1) * String(a[o.order]).localeCompare(String(b[o.order])));
      return structuredClone(r.slice(0, o.limit||500));
    },
    async insert(t, row){ d[t].push({id:crypto.randomUUID(), created_at:now(), ...row}); save(); },
    async update(t, id, patch){ Object.assign(d[t].find(x => x.id === id), patch); save(); },
    async remove(t, m){
      const gone = d[t].filter(x => hit(x,m)).map(x => x.id);
      d[t] = d[t].filter(x => !hit(x,m));
      if (t === "posts") for (const c of ["likes","comments"]) d[c] = d[c].filter(x => !gone.includes(x.post_id));
      save();
    },
    async upload(blob){ return new Promise(res => { const f = new FileReader(); f.onload = () => res(f.result); f.readAsDataURL(blob); }); },
    async removeFile(){},
    async deleteAccount(){ localStorage.removeItem(K); d = seed(); }
  };
}
window.makeDB = () => online ? supa() : demo();
})();
