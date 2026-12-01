/* ════════════ Synchro entre appareils ════════════
   Les données partent chiffrées sur l'appareil (AES-GCM, la clé ne quitte jamais tes appareils)
   dans un « panier » Pantry (getpantry.cloud). Pantry ne voit que du charabia.
   Fusion par grande rubrique (semaine, liste cochée, placard, réglages…) : si les deux appareils
   ont changé la même rubrique, la modification la plus récente gagne.
   Pantry limite fortement le débit : une seule requête à la fois, bien espacées. */
var SYNC_LS = "popote.sync", PANTRY = "https://getpantry.cloud/apiv1/pantry/", BASKET = "biscuit";
var SYNC_LOCAL = ["theme", "reduceMotion", "launches"];   /* propres à chaque appareil */
var SY = null;
try { SY = JSON.parse(localStorage.getItem(SYNC_LS) || "null"); } catch(e) {}
var SYN = {busy:false, last:0, timer:null, fails:0, pulledAt:0, applying:false, state:"", ck:null, pending:null};

function syncOn(){ return !!(SY && SY.pid && SY.key); }
function saveSync(){ try { if (SY) localStorage.setItem(SYNC_LS, JSON.stringify(SY)); else localStorage.removeItem(SYNC_LS); } catch(e) {} }
const b64u = buf => { const a = new Uint8Array(buf); let s = ""; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const ub64 = s => { s = String(s).replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
function fnv(s){ let h = 0x811c9dc5; for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); }

/* Ce qui voyage : tout l'état sauf ce qui est propre à l'appareil */
function syncState(o){ const r = {}; for (const k in o) if (!SYNC_LOCAL.includes(k)) r[k] = o[k]; return r; }
function keyHashes(o){ const h = {}; for (const k in o) h[k] = fnv(JSON.stringify(o[k]) || ""); return h; }
function syncChanged(){ const h = keyHashes(syncState(S)), b = (SY && SY.base) || {}; for (const k in h) if (h[k] !== b[k]) return true; for (const k in b) if (!(k in h)) return true; return false; }

async function syncCK(){ if (!SYN.ck) SYN.ck = await crypto.subtle.importKey("raw", ub64(SY.key), "AES-GCM", false, ["encrypt", "decrypt"]); return SYN.ck; }
async function gz(u8, pack){ const t = pack ? new CompressionStream("gzip") : new DecompressionStream("gzip"); return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(t)).arrayBuffer()); }
async function seal(obj){
  let u8 = new TextEncoder().encode(JSON.stringify(obj)), z = 0;
  if (typeof CompressionStream === "function"){ u8 = await gz(u8, true); z = 1; }
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return {iv:b64u(iv), z, d:b64u(await crypto.subtle.encrypt({name:"AES-GCM", iv}, await syncCK(), u8))};
}
async function unseal(p){
  let u8;
  try { u8 = new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM", iv:ub64(p.iv)}, await syncCK(), ub64(p.d))); }
  catch(e){ throw syncErr("key"); }
  if (p.z){ if (typeof DecompressionStream !== "function") throw syncErr("old"); u8 = await gz(u8, false); }
  return JSON.parse(new TextDecoder().decode(u8));
}
function syncErr(code){ const e = new Error(code); e.code = code; return e; }

/* ── Échanges avec Pantry ── */
const basketURL = () => PANTRY + SY.pid + "/basket/" + BASKET;
async function pantryFail(r){
  const j = await r.json().catch(() => ({})), msg = String(j.details || j.error || "");
  if (/pantry with id/i.test(msg)) return syncErr("gone");
  return syncErr(r.status === 429 ? "busy" : "http");
}
async function syncPull(){
  let p = null;
  const r = await fetch(basketURL(), {cache:"no-store"});
  if (r.status === 400) p = null;                              /* panier absent (neuf ou expiré) : on renverra le nôtre */
  else if (!r.ok) throw await pantryFail(r);
  else p = await r.json();
  SYN.pulledAt = Date.now();
  if (!p || !p.d || !(p.at > (SY.at || 0))) return;          /* rien de neuf là-haut */
  const remote = await unseal(p);
  if (SH.open){ SYN.pending = {p, remote}; return; }          /* on attend qu'une fiche soit fermée */
  syncMerge(p, remote);
}
function syncMerge(p, remote){
  SYN.pending = null;
  const local = syncState(S), lh = keyHashes(local), rh = keyHashes(remote), base = SY.base || {};
  const merged = {}, keep = {}; let tookLocal = false, tookRemote = false;
  for (const k of new Set([...Object.keys(local), ...Object.keys(remote)])){
    const lc = lh[k] !== base[k], rc = rh[k] !== base[k];
    const useRemote = rc && (!lc || p.at >= (SY.localAt || 0));
    if (useRemote){ if (k in remote) merged[k] = remote[k]; if (lh[k] !== rh[k]) tookRemote = true; }
    else { if (k in local) merged[k] = local[k]; if (lh[k] !== rh[k]) tookLocal = true; }
  }
  for (const k of SYNC_LOCAL) keep[k] = S[k];
  SY.at = p.at; SY.base = rh; delete SY.wait;
  if (tookRemote){
    S = Object.assign(DEFAULT(), merged, keep);
    SYN.applying = true; save(); SYN.applying = false;
    rebuild(); applyTheme(); keepY(render);
    if (S.onboarded){ const o = $("#onboard"); if (o && !o.hidden){ o.hidden = true; o.innerHTML = ""; } }
    toast("Mis à jour depuis ton autre appareil", IC.cloud);
  }
  SY.dirty = tookLocal && syncChanged(); saveSync();
}
async function syncPush(){
  const st = syncState(S), at = Math.max(Date.now(), (SY.at || 0) + 1);
  const body = JSON.stringify(Object.assign({v:1, at, dev:SY.dev}, await seal(st)));
  const r = await fetch(basketURL(), {method:"POST", headers:{"Content-Type":"application/json"}, body});
  if (!r.ok) throw await pantryFail(r);
  SY.at = at; SY.base = keyHashes(st); SY.dirty = syncChanged(); saveSync();
}

/* ── Rythme : une requête à la fois, espacées (Pantry refuse les rafales) ── */
const SYNC_GAP = 8000, SYNC_POLL = 30000;
function syncWait(){ return SYN.fails ? Math.min(180000, 15000 * Math.pow(2, SYN.fails - 1)) : SYNC_GAP; }
function syncLater(ms){ clearTimeout(SYN.timer); SYN.timer = setTimeout(syncTick, Math.max(0, ms || 0)); }
function syncSet(st){ SYN.state = st; const el = document.getElementById("syncst"); if (el) el.textContent = syncStatusText(); }
async function syncTick(){
  if (!syncOn() || SYN.busy) return;
  const hidden = document.visibilityState === "hidden";
  if (hidden && !SY.dirty) return;                              /* on reprend au retour sur l'appli */
  if (SYN.pending && !SH.open){ const x = SYN.pending; syncMerge(x.p, x.remote); }
  if (navigator.onLine === false){ syncSet("offline"); return; }
  const wait = SYN.last + syncWait() - Date.now();
  if (wait > 0){ syncLater(wait); return; }
  /* Avant d'envoyer, on regarde d'abord ce qui a changé là-haut (sauf si l'appli passe en arrière-plan) */
  const pullDue = !hidden && (!SYN.pulledAt || Date.now() - SYN.pulledAt > (SY.dirty ? 20000 : SYNC_POLL));
  if (!pullDue && !SY.dirty){ syncLater(SYN.pulledAt + SYNC_POLL - Date.now()); return; }
  SYN.busy = true; SYN.last = Date.now();
  try {
    if (pullDue) await syncPull(); else await syncPush();
    SYN.fails = 0; SY.okAt = Date.now(); saveSync(); syncSet("ok");
  } catch(e){
    const c = (e && e.code) || "net";
    SYN.fails = c === "key" || c === "gone" || c === "old" ? 0 : SYN.fails + 1;
    syncSet(c);
    if (c === "gone" || c === "key" || c === "old"){ SYN.busy = false; return; }   /* il faut l'aide de l'utilisateur */
  }
  SYN.busy = false;
  syncLater(SY.dirty ? syncWait() : SYNC_POLL);
}
/* Appelé à chaque enregistrement : on n'envoie que si une rubrique a vraiment changé */
function syncDirty(){
  if (!SYN || SYN.applying || !syncOn() || SY.wait) return;    /* appareil qui vient d'être relié : il reçoit avant d'envoyer */
  if (!syncChanged()){ if (SY.dirty){ SY.dirty = false; saveSync(); } return; }
  SY.dirty = true; SY.localAt = Date.now(); saveSync();
  if (!SYN.busy) syncLater(Math.max(3000, SYN.last + syncWait() - Date.now()));
}
function syncNow(){ SYN.pulledAt = 0; SYN.fails = 0; if (!SYN.busy) syncLater(Math.max(0, SYN.last + SYNC_GAP - Date.now())); }

function syncStatusText(){
  if (!syncOn()) return "";
  const s = SYN.state;
  if (s === "gone") return "Ton espace Pantry n'existe plus. Recrée la synchro.";
  if (s === "key") return "Le code ne correspond pas aux données de cet espace.";
  if (s === "old") return "Mets à jour ton navigateur pour lire la synchro.";
  if (s === "offline") return "Hors ligne : je réessaie dès que le réseau revient.";
  if (s && s !== "ok") return "Pantry ne répond pas, je réessaie tout seul.";
  if (SY.wait) return "En attente des données de ton autre appareil…";
  if (SY.dirty) return "Envoi en cours…";
  if (!SY.okAt) return "Connexion…";
  const m = Math.round((Date.now() - SY.okAt) / 60000);
  return "À jour" + (m < 1 ? " à l'instant" : m < 60 ? " · il y a " + m + " min" : "");
}

/* ── Mise en place ── */
function newSyncSpace(pid){
  const key = crypto.getRandomValues(new Uint8Array(32));
  SY = {pid:pid.toLowerCase(), key:b64u(key), dev:b64u(crypto.getRandomValues(new Uint8Array(6))), at:0, base:{}, dirty:true, localAt:Date.now()};
  SYN.ck = null; SYN.pulledAt = 0; SYN.fails = 0; saveSync(); syncSet("");
}
const syncCode = () => SY.pid + "." + SY.key;
const syncLink = () => location.origin + location.pathname + "#lien=" + syncCode();
function parseSyncCode(t){
  const m = String(t || "").trim().match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.([A-Za-z0-9_-]{43})/i);
  return m ? {pid:m[1].toLowerCase(), key:m[2]} : null;
}
function joinSync(c){
  /* base vide et aucune modif locale datée : tout ce qui est là-haut l'emporte */
  SY = {pid:c.pid, key:c.key, dev:b64u(crypto.getRandomValues(new Uint8Array(6))), at:0, base:{}, dirty:false, localAt:0, wait:true};
  SYN.ck = null; SYN.pulledAt = 0; SYN.fails = 0; SYN.last = 0; saveSync(); syncSet(""); syncLater(0);
}
function stopSync(){ SY = null; saveSync(); clearTimeout(SYN.timer); SYN.state = ""; }

/* QR code en SVG (toujours sombre sur clair pour que l'appareil photo le lise) */
function qrSVG(text){
  const q = qrcode(0, "M"); q.addData(text); q.make();
  const n = q.getModuleCount(), m = 4; let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += "M" + (x + m) + " " + (y + m) + "h1v1h-1z";
  return '<svg class="qr" viewBox="0 0 ' + (n + 2*m) + " " + (n + 2*m) + '" role="img" aria-label="QR code pour relier ton autre appareil" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="' + d + '" fill="#141414"/></svg>';
}

/* ── Fiches ── */
function syncSection(){
  if (!syncOn()) return '<section><div class="gh">Synchro entre appareils</div><div class="group">' +
    '<button class="row link" data-act="syncsetup"><span class="iconb sm" style="background:var(--green-tint);color:var(--green-text)">' + IC.cloud + '</span><span class="grow"><span class="lbl">Activer la synchro</span><span class="sub2">Ta semaine, ta liste et ton placard sur ton iPhone et ton Mac</span></span>' + IC.chev + "</button>" +
    '<button class="row link" data-act="syncjoin"><span class="iconb sm" style="background:var(--surface2)">' + IC.link + '</span><span class="grow"><span class="lbl">Relier cet appareil</span><span class="sub2">Tu as déjà un code de liaison</span></span>' + IC.chev + "</button></div></section>";
  return '<section><div class="gh">Synchro entre appareils</div><div class="group">' +
    '<div class="row"><span class="iconb sm" style="background:var(--green-tint);color:var(--green-text)">' + IC.cloud + '</span><span class="grow"><span class="lbl">Synchro active</span><span class="sub2" id="syncst" aria-live="polite">' + esc(syncStatusText()) + "</span></span>" +
    '<button class="btn sm tint press" data-act="syncnow">Synchroniser</button></div>' +
    '<button class="row link" data-act="synclink"><span class="iconb sm" style="background:var(--surface2)">' + IC.link + '</span><span class="grow"><span class="lbl">Relier un autre appareil</span><span class="sub2">QR code ou code à coller</span></span>' + IC.chev + "</button>" +
    '<button class="row link" data-act="syncstop-ask"><span class="grow"><span class="lbl" style="color:var(--warn-text)">Arrêter la synchro sur cet appareil</span></span></button></div>' +
    '<div class="gf">Chiffré sur ton appareil avant l\'envoi : Pantry, qui stocke tes données, ne peut pas les lire.</div></section>';
}
function openSyncSetup(){
  const h = phead("Activer la synchro", '<button class="btn sm" data-act="settings">Retour</button>') + '<div class="pbody">' +
    '<p style="margin:0;line-height:1.5">Biscuit n\'a pas de serveur : tes données seront rangées chez <b>Pantry</b>, un service gratuit. Elles partent chiffrées depuis ton appareil, Pantry ne peut pas les lire.</p>' +
    '<ol class="syncsteps"><li><b>Crée ton espace Pantry.</b> Sur getpantry.cloud, donne un nom (Biscuit), ton e-mail, et valide. Pantry t\'affiche ton <b>Pantry ID</b> et te l\'envoie par e-mail.' +
    '<a class="btn tint block" href="https://getpantry.cloud/" target="_blank" rel="noopener">' + IC.link + "Ouvrir getpantry.cloud</a></li>" +
    '<li><b>Colle ton Pantry ID ici.</b><div class="field" style="margin-top:8px"><label class="sr" for="pid">Pantry ID</label><input class="input" id="pid" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="ex. 3f2b9c1e-…"></div>' +
    '<button class="btn primary block" data-act="syncgo">Activer la synchro</button></li></ol>' +
    '<p class="note">Pantry efface les espaces restés inutilisés longtemps. Si ça arrive, tes données restent sur tes appareils : il suffit de recréer la synchro.</p></div>';
  openSheet(h, {state:{kind:"syncsetup"}, label:"Activer la synchro"});
}
function openSyncLink(){
  const code = syncCode();
  const h = phead("Relier un autre appareil") + '<div class="pbody" style="align-items:center">' +
    '<div class="qrbox">' + qrSVG(syncLink()) + "</div>" +
    '<p class="note" style="margin:0;text-align:center" id="syncst" aria-live="polite">' + esc(syncStatusText()) + "</p>" +
    '<p style="margin:0;line-height:1.5;text-align:center">Sur ton iPhone, <b>scanne ce QR code</b> avec l\'appareil photo.</p>' +
    '<div class="group" style="width:100%"><div class="row" style="flex-direction:column;align-items:stretch;gap:8px"><span class="lbl">Ou avec le code de liaison</span>' +
    '<code class="synccode">' + esc(code) + "</code>" +
    '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn tint press" style="flex:1" data-act="synccopy">' + IC.copy + "Copier le code</button>" +
    (navigator.share ? '<button class="btn tint press" style="flex:1" data-act="syncshare">' + IC.link + "Envoyer</button>" : "") + "</div></div></div>" +
    '<p class="note">Biscuit installé sur l\'écran d\'accueil de l\'iPhone ? Le QR code ouvre Safari, pas l\'appli. Copie plutôt le code ici (le presse-papiers passe du Mac à l\'iPhone avec le même identifiant Apple), puis dans Biscuit sur l\'iPhone : Réglages → Relier cet appareil.</p>' +
    '<p class="note">Ce code donne accès à tes données : garde-le pour tes appareils.</p></div>';
  openSheet(h, {state:{kind:"synclink"}, label:"Relier un autre appareil"});
}
function openSyncJoin(prefill){
  const h = phead("Relier cet appareil", syncOn() || !S.onboarded ? null : '<button class="btn sm" data-act="settings">Retour</button>') + '<div class="pbody">' +
    '<p style="margin:0;line-height:1.5">Sur ton autre appareil : Réglages → Synchro → <b>Relier un autre appareil</b>, puis copie le code et colle-le ici.</p>' +
    '<div class="field"><label for="synccode">Code de liaison</label><textarea class="input" id="synccode" autocomplete="off" autocapitalize="off" spellcheck="false" style="min-height:96px" placeholder="xxxxxxxx-xxxx-….xxxx">' + esc(prefill || "") + "</textarea></div>" +
    '<button class="btn primary block" data-act="syncjoingo">' + IC.cloud + "Relier et récupérer mes données</button>" +
    '<p class="note">Les données de cet appareil seront remplacées par celles de ton autre appareil.</p></div>';
  openSheet(h, {state:{kind:"syncjoin"}, label:"Relier cet appareil"});
}
const SYNC_ACTS = {
  syncsetup: () => openSyncSetup(),
  syncjoin: () => openSyncJoin(),
  synclink: () => openSyncLink(),
  syncgo: () => {
    const m = String(($("#pid") || {}).value || "").match(UUID_RE);
    if (!m){ toast("Colle le Pantry ID affiché par getpantry.cloud", IC.close); return; }
    newSyncSpace(m[0]); syncLater(0); buzz([8, 40, 8]); openSyncLink(); toast("Synchro activée", IC.cloud);
  },
  syncjoingo: () => {
    const c = parseSyncCode(($("#synccode") || {}).value);
    if (!c){ toast("Ce code de liaison n'est pas complet", IC.close); return; }
    joinSync(c); closeSheet(); buzz([8, 40, 8]);
    toast("Appareil relié · je récupère tes données…", IC.cloud);
  },
  synccopy: () => copyText(syncCode(), "Code copié : colle-le sur ton autre appareil"),
  syncshare: () => { navigator.share({title:"Relier Biscuit", text:syncLink()}).catch(() => {}); },
  syncnow: () => { syncNow(); syncSet(SYN.state); toast("Synchro lancée", IC.cloud); },
  "syncstop-ask": () => openConfirm("Arrêter la synchro ?", "Cet appareil garde ses données mais ne se met plus à jour. Tes autres appareils continuent.", '<button class="btn danger block" data-act="syncstop">Arrêter sur cet appareil</button><button class="btn block" data-act="settings">Annuler</button>'),
  syncstop: () => { stopSync(); openSettings(); toast("Synchro arrêtée sur cet appareil"); }
};
function syncBoot(){
  const m = location.hash.match(/lien=([^&]+)/);
  if (m){
    const c = parseSyncCode(decodeURIComponent(m[1]));
    history.replaceState(null, "", location.pathname + location.search);
    if (c && !(SY && SY.pid === c.pid && SY.key === c.key)) setTimeout(() => openSyncJoin(c.pid + "." + c.key), 400);
  }
  document.addEventListener("visibilitychange", () => {
    if (!syncOn()) return;
    if (document.visibilityState === "visible") syncNow();
    else if (SY.dirty && !SYN.busy) syncLater(Math.max(0, SYN.last + SYNC_GAP - Date.now()));   /* envoyer avant de partir */
  });
  addEventListener("online", () => { if (syncOn()) syncNow(); });
  if (syncOn()) syncLater(600);
}
