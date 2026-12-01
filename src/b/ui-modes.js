/* ═══ Biscuit · modes plein écran : magasin, session batch, ticket ═══ */

/* ───────── Au magasin ───────── */
function storeAisles(){
  const {toBuy} = listData();
  return AISLE_ORDER.map(a => ({a, items:toBuy.filter(it => it.g.r === a)})).filter(x => x.items.length);
}
function openStore(){
  const A = storeAisles();
  const first = A.findIndex(x => x.items.some(it => !S.checked[it.k]));
  UI.store = {i:first < 0 ? 0 : first, cart:false, dir:0};
  FULL.awake = true; keepAwake(true);
  openFull(storeHTML(), "store", "store");
}
function storeHTML(){
  const s = store(), d = listData(), A = storeAisles();
  const all = d.toBuy, nDone = all.filter(it => S.checked[it.k]).length, N = all.length;
  const st = UI.store; if (st.i >= A.length) st.i = Math.max(0, A.length - 1);
  const over = d.total > S.budget + 0.01;
  let h = '<div class="fhead2"><div style="display:flex;flex-direction:column;gap:3px;min-width:0"><span class="sub" style="display:flex;align-items:center;gap:6px">' + storeLogo(s, "sm") + esc(s.n) + ' · rayon par rayon</span><h1 class="h1">Au magasin</h1></div><button class="btn sm" data-act="storeclose">Terminer</button></div>';
  h += '<div class="fscroll" id="sscroll"><div class="wraps">';
  h += '<section class="ringcard" aria-label="Avancement"><div class="rg">' + ringSVG(30, N ? nDone/N : 0, 7) + "<span>" + nDone + "/" + N + "</span></div><div><b>" + eur(d.total) + " estimé</b><small>Budget " + eur(S.budget).replace(",00","") + " · " + (over ? "dépasse de " + eur(d.total - S.budget) : "il reste " + eur(S.budget - d.total)) + "</small></div></section>";
  if (nDone === N){
    h += '<div class="alldone" id="alldone">' + mascot("jump") + "<h2>Tout est dans le chariot !</h2><p class=\"note\">Passe en caisse, puis valide tes courses : le reste des paquets ira dans ton placard.</p>" +
      '<div style="display:flex;flex-direction:column;gap:8px;width:min(100%,340px)"><button class="btn primary block" data-act="storedone">' + IC.check + 'Courses faites</button><button class="btn caramel block" data-act="ticket">' + IC.scan + "Scanner le ticket</button></div></div>";
    return h + "</div></div>";
  }
  if (A.length > 1) h += '<div class="adots" role="group" aria-label="Rayons">' + A.map((x, j) => { const ok = x.items.every(it => S.checked[it.k]); return '<button data-act="sgo" data-i="' + j + '"' + (j === st.i ? ' aria-current="true"' : "") + (ok ? ' class="ok"' : "") + ">" + (ok ? "✓ " : "") + esc(RAYONS[x.a].n.split(/[ ,&]/)[0]) + "</button>"; }).join("") + "</div>";
  const cur = A[st.i], todo = cur.items.filter(it => !S.checked[it.k]), got = cur.items.filter(it => S.checked[it.k]);
  h += '<section class="aislec t-' + cur.a + (st.dir > 0 ? " slide-in" : st.dir < 0 ? " slide-back" : "") + '" aria-label="Rayon en cours"><div class="ahd"><div style="display:flex;flex-direction:column;gap:1px;min-width:0"><span class="k">RAYON ' + (st.i + 1) + " SUR " + A.length + '</span><span class="n">' + esc(RAYONS[cur.a].n) + '</span></div><span class="c">' + (todo.length ? todo.length + " restant" + (todo.length > 1 ? "s" : "") : "Rayon terminé") + "</span></div>";
  h += todo.map(it => '<button class="bigitem" data-act="scheck" data-k="' + it.k + '" aria-label="' + esc(it.g.n) + ' : dans le chariot">' + box(false) + '<span style="min-width:0;display:flex;flex-direction:column;gap:2px"><span class="nm">' + esc(it.g.n) + '</span><span class="q">' + buyLabel(it) + '</span></span><span class="pr">' + eur(it.cost) + "</span></button>").join("");
  if (!todo.length) h += '<div class="bigitem" style="justify-content:center;grid-template-columns:1fr;text-align:center;color:var(--green-text);font-weight:700">' + IC.check + " Tout est pris dans ce rayon</div>";
  h += "</section>";
  const inCart = all.filter(it => S.checked[it.k]);
  if (inCart.length){
    h += '<button class="cart" data-act="scart" aria-expanded="' + st.cart + '"><span class="ic">' + IC.check + '</span><span style="display:flex;flex-direction:column;gap:1px;min-width:0"><span style="font-weight:700">Dans le chariot · ' + inCart.length + '</span><span style="font-size:13px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(inCart.slice(-4).reverse().map(it => it.g.n).join(", ")) + "</span></span>" + IC.chev + "</button>";
    if (st.cart) h += '<div class="incart">' + inCart.map(it => '<button class="bigitem done" data-act="suncheck" data-k="' + it.k + '" aria-label="Retirer ' + esc(it.g.n) + ' du chariot">' + box(true) + '<span style="min-width:0"><span class="nm">' + esc(it.g.n) + '</span></span><span class="pr" style="color:var(--muted)">' + eur(it.cost) + "</span></button>").join("") + "</div>";
  }
  h += "</div></div>";
  const nextI = A.findIndex((x, j) => j > st.i && x.items.some(it => !S.checked[it.k]));
  const ni = nextI >= 0 ? nextI : A.findIndex(x => x.items.some(it => !S.checked[it.k]) && x !== cur);
  if (ni >= 0){
    const nx = A[ni], left = nx.items.filter(it => !S.checked[it.k]).length;
    h += '<div style="padding:10px var(--gut) calc(var(--safe-b) + 16px);max-width:640px;width:100%;margin:0 auto"><button class="nextaisle" data-act="sgo" data-i="' + ni + '"><span style="display:flex;flex-direction:column;align-items:flex-start;gap:1px"><small>' + (ni > st.i ? "RAYON SUIVANT" : "IL RESTE") + "</small>" + esc(RAYONS[nx.a].n) + " · " + left + " article" + (left > 1 ? "s" : "") + "</span>" + IC.next + "</button></div>";
  }
  return h;
}
function storeRender(keep){
  const el = $("#full"); if (!el || FULL.kind !== "store") return;
  const sc = $("#sscroll"), y = sc ? sc.scrollTop : 0;
  el.innerHTML = storeHTML(); hydrate();
  const sc2 = $("#sscroll"); if (sc2 && keep) sc2.scrollTop = y;
  UI.store.dir = 0;
}
function storeCheck(el){
  const k = el.dataset.k; if (S.checked[k]) return;
  S.checked[k] = 1; save(); buzz(8);
  el.classList.add("done");
  setTimeout(() => {
    el.classList.add("leaving");
    setTimeout(() => {
      const A = storeAisles(), cur = A[UI.store.i];
      const aisleDone = cur && cur.items.every(it => S.checked[it.k]);
      const allDone = A.every(x => x.items.every(it => S.checked[it.k]));
      if (allDone){ storeRender(false); const m = $("#alldone .mascot"); if (m){ const r = m.getBoundingClientRect(); crumbs(r.left + r.width/2, r.top + r.height/2, 30); } buzz([12,60,12]); return; }
      if (aisleDone){
        storeRender(true);
        setTimeout(() => {
          const A2 = storeAisles(), nx = A2.findIndex((x, j) => j > UI.store.i && x.items.some(it => !S.checked[it.k]));
          const ni = nx >= 0 ? nx : A2.findIndex(x => x.items.some(it => !S.checked[it.k]));
          if (ni >= 0 && FULL.kind === "store"){ UI.store.dir = ni > UI.store.i ? 1 : -1; UI.store.i = ni; storeRender(false); const s = $("#sscroll"); if (s) s.scrollTop = 0; toast("Rayon terminé"); }
        }, 650);
      } else storeRender(true);
    }, reduced() ? 0 : 260);
  }, reduced() ? 0 : 180);
}
function closeStore(){ FULL.awake = false; closeFull(); }

/* ───────── Session batch cooking ───────── */
function openSession(){
  FULL.awake = true; keepAwake(true);
  openFull(sessionHTML(), "batchs", "session");
}
function sessionKeys(){ return $$("#full [data-act='bdone']").map(b => b.dataset.k); }
function sessionHTML(){
  const w = S.week, dishes = batchPlan(), nMain = w.slots.filter(s => s.m !== "P").length;
  const sumT = dishes.reduce((s,x) => s + x.r.t, 0), maxT = Math.max(...dishes.map(x => x.r.t));
  const est = Math.round((Math.max(maxT, sumT*0.6) + 20)/5)*5;
  const done = S.batchDone || {};
  const ck = (key, inner) => '<button class="ck' + (done[key] ? " done" : "") + '" data-act="bdone" data-k="' + esc(key) + '">' + box(false) + '<span class="t">' + inner + "</span></button>";
  let body = "";
  body += '<section class="phase"><h2 class="h2"><span>1 ·</span> Avant de commencer</h2><div class="checklist">' +
    ck("mat-boites", "<b>" + nMain + " boîtes hermétiques</b>, une par repas" + (S.people > 1 ? " (" + S.people + " portions chacune)" : "") + "<small>Idéalement en verre, qui vont au micro-ondes</small>") +
    ck("mat-etiquettes", "Du ruban adhésif et un feutre<small>Pour noter le plat et la date sur chaque boîte</small>") +
    ck("mat-ustensiles", "Tes plus grandes casseroles, cocottes et plaques<small>Tu vas cuisiner plusieurs plats en même temps</small>") +
    ck("mat-place", "De la place au frigo et au congélateur<small>Et un lave-vaisselle vide pour ranger au fur et à mesure</small>") + "</div></section>";
  const agg = new Map();
  for (const x of dishes) for (const [k, q] of x.r.i){ if (!agg.has(k)) agg.set(k, {q:0, who:[]}); const a = agg.get(k); a.q += q*x.mult; if (!a.who.includes(x.r.n)) a.who.push(x.r.n); }
  const mp = miseEnPlace([...agg.entries()].map(([k, a]) => [k, a.q]));
  body += '<section class="phase"><h2 class="h2"><span>2 ·</span> Toute la préparation d\'un coup</h2><p class="note">Épluche et coupe tout avant d\'allumer le feu : tu gagnes un temps énorme.</p><div class="checklist">' +
    mp.rows.map(row => { const a = agg.get(row.k); return ck("mp-" + row.k, "<b>" + qtyLabel(row.k, row.q) + "</b> · " + esc(I[row.k].n) + "<small>" + row.verb + " · pour " + esc(a.who.join(", ")) + "</small>"); }).join("") + "</div>" +
    (mp.staples.length ? '<p class="note">À portée de main : ' + esc(mp.staples.join(", ")) + ".</p>" : "") + "</section>";
  body += '<section class="phase"><h2 class="h2"><span>3 ·</span> Les cuissons, dans cet ordre</h2>';
  dishes.forEach((x, j) => {
    const D = typeof DETAILS !== "undefined" ? DETAILS[x.r.id] : null;
    const steps = annotateSteps(x.r, D ? D.steps : x.r.s, x.mult);
    const label = j === 0 ? "À lancer en premier" : (x.r.t >= 40 ? "Puis lance" : "Pendant que ça cuit");
    const nd = steps.filter((_, i) => done["st-" + x.r.id + "-" + i]).length;
    body += '<details class="bdish"' + (j === 0 ? " open" : "") + "><summary>" + photo(x.r, "") + '<span style="min-width:0;display:flex;flex-direction:column;gap:2px"><span class="kicker" style="color:var(--caramel-text)">' + label + '</span><span style="font-weight:700">' + esc(x.r.n) + '</span><span class="note" style="font-size:13px">' + x.slots.length + " repas · " + x.mult + " portion" + (x.mult > 1 ? "s" : "") + " · " + timeLabel(x.r.t) + " · " + nd + "/" + steps.length + "</span></span>" + IC.chev + "</summary>" +
      '<div class="bb"><div class="ings">' + x.r.i.filter(([k]) => k !== "eau" && I[k]).map(([k,q]) => '<div class="ing' + (I[k].fl.includes("S") ? " pl" : "") + '"><b>' + qtyLabel(k, q*x.mult) + "</b><span>" + esc(I[k].n) + "</span></div>").join("") + "</div>" +
      '<div class="checklist">' + steps.map((s, i) => ck("st-" + x.r.id + "-" + i, s)).join("") + "</div>" +
      (x.mult >= 4 ? '<p class="note">Grande quantité : prévois une casserole plus grande et un peu plus de temps de cuisson. Goûte avant de saler davantage.</p>' : "") +
      '<button class="btn sm" data-act="cook" data-id="' + esc(x.r.id) + '" data-p="' + x.mult + '">' + IC.play + "Mode cuisine pour ce plat</button></div></details>";
  });
  body += "</section>";
  body += '<section class="phase"><h2 class="h2"><span>4 ·</span> Mise en boîtes</h2><div class="checklist">';
  w.slots.forEach((s, i) => {
    if (s.m === "P") return; const r = RBYID[s.id]; if (!r) return;
    const info = batchInfo(r), day = s.d + 1, date = dayDate(w.start, s.d);
    const frigo = day <= Math.min(3, info.fridge || 0) || !info.freeze;
    body += ck("box-" + i, "<b>" + esc(cap(fmtDay(date))) + " " + MEALS[s.m].toLowerCase() + "</b> · " + esc(r.n) + '<small><span class="where ' + (frigo ? "f" : "c") + '">' + (frigo ? "FRIGO" : "CONGÉLATEUR") + "</span> " + (frigo ? "à réchauffer le jour J" : "à sortir la veille au soir, au frigo") + "</small>");
  });
  body += '</div><p class="note">Laisse refroidir 1 heure maximum avant de fermer les boîtes. Au frigo, pas plus de 3 jours ; le reste va au congélateur. Pour réchauffer : 2 à 3 minutes au micro-ondes en remuant à mi-temps.</p></section>';
  body += '<div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn sm" href="https://www.youtube.com/results?search_query=' + encodeURIComponent("batch cooking semaine organisation") + '" target="_blank" rel="noopener">' + IC.video + 'Vidéos d\'organisation</a><button class="btn sm ghost" data-act="bdone-reset">Tout décocher</button></div>';
  const total = 4 + mp.rows.length + dishes.reduce((s, x) => s + (D => (D ? D.steps : x.r.s).length)(typeof DETAILS !== "undefined" ? DETAILS[x.r.id] : null), 0) + nMain;
  const nDone = Object.keys(done).length;
  return '<div class="fhead"><button class="iconb press" data-act="sessionclose" aria-label="Fermer la session">' + IC.close + '</button><div class="c"><b>Session batch cooking</b><span>≈ ' + timeLabel(est) + " · " + nMain + ' boîtes</span></div><span></span></div>' +
    '<div class="topprog"><div class="progress"><i id="bprog" style="width:' + Math.min(100, nDone/total*100).toFixed(1) + '%"></i></div><span class="note" id="bprogt" style="font-size:12.5px" data-total="' + total + '">' + Math.min(nDone, total) + " sur " + total + " cases cochées</span></div>" +
    '<div class="fscroll"><div class="wraps">' + body + "</div></div>";
}
function sessionProgress(){
  const t = $("#bprogt"); if (!t) return;
  const total = +t.dataset.total, n = sessionKeys().filter(k => S.batchDone[k]).length;
  t.textContent = n + " sur " + total + " cases cochées";
  $("#bprog").style.width = Math.min(100, n/total*100).toFixed(1) + "%";
  if (n >= total && !S.week.sessionDone){ S.week.sessionDone = true; save(); crumbs(innerWidth/2, innerHeight/3, 36); buzz([12,60,12]); toast("Session terminée, bravo !"); }
}

/* ───────── Scanner un ticket de caisse ───────── */
const TK = {img:null, lines:[], status:"idle", prog:0, err:""};
const TESS = "https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js";
function openTicket(){
  Object.assign(TK, {img:null, lines:[], status:"idle", prog:0, err:""});
  if (SH.open) closeSheet();
  if (FULL.kind) { const el = $("#full"); el.className = "full ticket"; FULL.kind = "ticket"; el.innerHTML = ticketHTML(); hydrate(); return; }
  openFull(ticketHTML(), "ticket", "ticket");
}
function ticketRender(){ const el = $("#full"); if (el && FULL.kind === "ticket"){ el.innerHTML = ticketHTML(); } }
function ticketHTML(){
  const s = store();
  let h = '<div class="fhead2" style="flex-direction:column;align-items:flex-start;gap:10px"><button class="btn sm ghost" data-act="ticketclose" style="padding:0 6px;height:36px">' + IC.back + 'Courses</button><div style="display:flex;flex-direction:column;gap:3px"><h1 class="h1">Ton ticket</h1><span class="sub">' + esc(s.n) + " · " + esc(new Date().toLocaleDateString("fr-FR",{weekday:"long", day:"numeric", month:"long"})) + "</span></div></div>";
  h += '<div class="fscroll"><div class="wraps">';
  if (TK.status === "idle"){
    h += '<div class="drop">' + mascot("") + '<b style="font-family:var(--f-head);font-size:20px">Prends ton ticket en photo</b><p class="note" style="margin:0;max-width:34ch">Bien à plat, avec de la lumière. Je lis les prix et je mets à jour ceux de l\'appli. La photo reste sur ton téléphone.</p>' +
      '<label class="btn primary block" style="cursor:pointer">' + IC.scan + 'Prendre la photo<input type="file" accept="image/*" capture="environment" data-in="tkfile" hidden></label>' +
      '<label class="btn block" style="cursor:pointer">Choisir une photo<input type="file" accept="image/*" data-in="tkfile" hidden></label></div>';
    h += '<div class="field"><label for="tktext">Ou colle le texte du ticket</label><textarea class="input" id="tktext" placeholder="POULET FILET 500G   5,29&#10;RIZ BASMATI 1KG    1,99"></textarea><button class="btn block" data-act="tkpaste">Lire ce texte</button></div>';
    if (TK.err) h += '<div class="hint" style="background:var(--warn-tint);color:var(--warn-text)">' + IC.close + "<span>" + esc(TK.err) + "</span></div>";
  } else if (TK.status === "reading"){
    h += '<div class="scanbox">' + (TK.img ? '<img src="' + TK.img + '" alt="Ton ticket">' : "") + '<span class="laser"></span></div><div style="display:flex;flex-direction:column;gap:8px"><b id="tkst">' + esc(TK.step || "Lecture du ticket…") + '</b><div class="progress"><i id="tkpr" style="width:' + Math.round(TK.prog*100) + '%"></i></div><p class="note" style="margin:0">La première fois, je télécharge l\'outil de lecture (quelques secondes).</p></div>';
  } else {
    const L = TK.lines, chg = L.filter(l => l.k && l.on && Math.abs(l.price - l.old) > 0.004).length, ask = L.filter(l => !l.k && !l.ign).length;
    h += '<div class="sumc"><span class="ic">' + IC.scan + '</span><div style="display:flex;flex-direction:column;gap:4px"><b>' + L.length + " ligne" + (L.length > 1 ? "s" : "") + " lue" + (L.length > 1 ? "s" : "") + '</b><span class="note" style="font-size:13.5px">' + (chg ? chg + " prix " + (chg > 1 ? "ont" : "a") + " changé" : "Aucun prix n'a changé") + (ask ? ", " + ask + " ligne" + (ask > 1 ? "s" : "") + " à associer" : "") + '.</span><button class="btn xs ghost" data-act="tkagain" style="align-self:flex-start;padding:0">Reprendre la photo</button></div></div>';
    if (!L.length) h += '<p class="note">Je n\'ai trouvé aucun prix sur ce ticket. Essaie avec plus de lumière, ou colle le texte.</p>';
    else h += '<div class="tlines">' + L.map((l, j) => {
      let d, cls;
      if (l.ign){ d = "ignoré"; cls = "mute"; }
      else if (!l.k){ d = "à associer"; cls = "ask"; }
      else if (Math.abs(l.price - l.old) < 0.005){ d = "inchangé"; cls = "mute"; }
      else { d = eur(l.old) + " → " + eur(l.price) + (l.price > l.old ? " ▲" : " ▼"); cls = l.price > l.old ? "up" : "down"; }
      const right = l.ign ? '<button class="tb" data-act="tkpick" data-j="' + j + '">Associer</button>' : !l.k ? '<button class="tb" data-act="tkpick" data-j="' + j + '">Choisir</button>' : cls === "mute" ? "<span></span>" :
        '<button class="tgl" data-act="tktoggle" data-j="' + j + '" aria-pressed="' + l.on + '" aria-label="Mettre à jour ' + esc(I[l.k].n) + '">' + box(l.on) + "</button>";
      return '<div class="tline' + (l.ign ? " ign" : "") + '"><div style="min-width:0;display:flex;flex-direction:column;gap:2px"><span class="raw">' + esc(l.raw) + '</span><span style="display:flex;gap:8px;align-items:baseline;flex-wrap:wrap"><button class="nm" data-act="tkpick" data-j="' + j + '" style="text-align:left">' + esc(l.k ? I[l.k].n : l.ign ? "Pas un ingrédient" : "?") + '</button><span class="d ' + cls + '">' + d + "</span></span></div>" + right + "</div>";
    }).join("") + "</div>";
    const n = L.filter(l => l.k && l.on && Math.abs(l.price - l.old) > 0.004).length;
    h += '<button class="btn primary block" data-act="tkapply"' + (n ? "" : " disabled") + ">" + IC.check + (n ? "Mettre à jour " + n + " prix" : "Rien à mettre à jour") + "</button>";
    h += '<p class="note" style="text-align:center">Les noms abrégés que tu associes sont retenus pour les prochains tickets.</p>';
  }
  return h + "</div></div>";
}
function loadScript(src){
  return new Promise((ok, ko) => { if (window.Tesseract) return ok(); const s = document.createElement("script"); s.src = src; s.async = true; s.onload = ok; s.onerror = () => ko(new Error("load")); document.head.appendChild(s); });
}
async function ticketFromFile(file){
  if (!file) return;
  TK.status = "reading"; TK.prog = 0; TK.step = "Préparation de la photo…"; TK.err = "";
  try { TK.img = await shrinkImage(file, 1700); } catch(e){ TK.img = null; }
  ticketRender();
  try {
    if (!navigator.onLine && !window.Tesseract) throw new Error("offline");
    await loadScript(TESS);
    const labels = {"loading tesseract core":"Chargement de l'outil de lecture…", "initializing tesseract":"Démarrage…", "loading language traineddata":"Chargement du français…", "initializing api":"Démarrage…", "recognizing text":"Lecture du ticket…"};
    const worker = await Tesseract.createWorker("fra", 1, {logger: m => {
      const st = $("#tkst"), pr = $("#tkpr");
      const base = m.status === "recognizing text" ? 0.35 + 0.65*(m.progress || 0) : 0.35*(m.progress || 0);
      TK.prog = Math.max(TK.prog, base); TK.step = labels[m.status] || TK.step;
      if (st) st.textContent = TK.step; if (pr) pr.style.width = Math.round(TK.prog*100) + "%";
    }});
    const res = await worker.recognize(TK.img || file);
    await worker.terminate();
    ticketFromText(res.data.text || "");
  } catch(e){
    TK.status = "idle";
    TK.err = e && e.message === "offline" ? "Il faut une connexion la première fois pour lire un ticket. Tu peux aussi coller le texte." : "Je n'ai pas réussi à lire cette photo. Réessaie avec plus de lumière, ou colle le texte.";
    ticketRender();
  }
}
function shrinkImage(file, max){
  return new Promise((ok, ko) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const s = Math.min(1, max/Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.round(img.width*s); c.height = Math.round(img.height*s);
      const g = c.getContext("2d"); g.filter = "grayscale(1) contrast(1.25)"; g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", 0.88));
    };
    img.onerror = () => { URL.revokeObjectURL(url); ko(new Error("img")); };
    img.src = url;
  });
}
/* Lecture des lignes : « LIBELLÉ … 1,29 » ; ignore totaux, paiements, TVA */
const TK_SKIP = /total|sous[- ]?tot|tva|carte|cb\b|esp[eè]ces|rendu|monnaie|paiement|montant|ticket|merci|avantage|fid[eé]lit|remise|bon d|net a payer|à payer|a payer|siret|tel\b|caisse|articles?\b|points?\b|solde|achat|visa|mastercard|contact|emv/i;
const TK_NONFOOD = /sac\b|cabas|consigne|piles?|sopalin|essuie|papier toil|lessive|liquide vais|eponge|éponge|shampo|gel douche|dentifrice/i;
const normT = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
function parseTicket(text){
  const out = [];
  const rows = String(text).split(/\r?\n/).map(l => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  for (let j = 0; j < rows.length; j++){
    const raw = rows[j];
    if (TK_SKIP.test(raw)) continue;
    // « 2 X 1,15   2,30 » sous le libellé : prix unitaire de la ligne du dessus
    const ql = raw.match(/^(\d+)\s*[xX*]\s*(\d+[.,]\d{2})/);
    if (ql && j > 0 && /[A-Za-zÀ-ÿ]{3}/.test(rows[j-1]) && !/\d[.,]\d{2}\s*\S{0,3}\s*$/.test(rows[j-1]) && !TK_SKIP.test(rows[j-1])){
      out.push({raw:rows[j-1] + " · " + raw, name:rows[j-1].replace(/^\d+\s+/, ""), price:parseFloat(ql[2].replace(",", ".")), perKg:0}); continue;
    }
    const m = raw.match(/^(.*?[A-Za-zÀ-ÿ].*?)\s+(-?\d{1,3}[.,]\d{2})\s*(?:€|eur)?(?:\s*(?:[A-Za-zÀ-ÿ*]{1,2}|\d{1,2})){0,2}\s*$/i);
    if (!m) continue;
    let name = m[1].replace(/\s+\d+\s*[xX*]\s*\d+[.,]\d{2}.*$/, "").trim(), price = parseFloat(m[2].replace(",", "."));
    if (!(price > 0) || price > 80) continue;
    const q = raw.match(/(\d+)\s*[xX*]\s*(\d+[.,]\d{2})/); if (q) price = parseFloat(q[2].replace(",", "."));
    const kg = raw.match(/(\d+[.,]\d{3})\s*kg\s*[xX*]?\s*(\d+[.,]\d{2})/i);
    name = name.replace(/^\d+\s+/, "").replace(/\s{2,}/g, " ");
    if (name.replace(/[^A-Za-zÀ-ÿ]/g, "").length < 3) continue;
    out.push({raw, name, price, perKg: kg ? parseFloat(kg[2].replace(",", ".")) : 0});
  }
  return out;
}
function matchIng(name, weekKeys){
  const n = normT(name); if (S.alias && S.alias[n]) return {k:S.alias[n], sure:true};
  const toks = n.split(" ").filter(t => t.length >= 3 && !/^\d/.test(t) && !/^(les|des|aux|pour|avec|bio|lot|pack|bte|boite|sachet|barq|frais|fraiche|extra|marque|repere|cora|lidl|aldi|eco|prix)$/.test(t));
  if (!toks.length) return null;
  let best = null;
  for (const k of IKEYS){
    const g = I[k]; if (!g) continue;
    const ws = normT(g.n).split(" ").filter(w => w.length >= 3 && !/^(les|des|aux|pour|avec|boite|sachet|frais|fraiche)$/.test(w));
    if (!ws.length) continue;
    let hit = 0;
    for (const w of ws) if (toks.some(t => w.startsWith(t) || t.startsWith(w) || (t.length >= 4 && w.startsWith(t.slice(0, 4))))) hit++;
    if (!hit) continue;
    let sc = hit/ws.length + (toks.some(t => ws[0].startsWith(t) || t.startsWith(ws[0])) ? 0.25 : 0) + (weekKeys.has(k) ? 0.2 : 0);
    if (!best || sc > best.sc) best = {k, sc};
  }
  return best && best.sc >= 0.75 ? {k:best.k, sure:best.sc >= 1} : null;
}
function ticketFromText(text){
  const weekKeys = new Set(S.week ? listData().items.map(it => it.k) : []);
  TK.lines = parseTicket(text).map(l => {
    const m = matchIng(l.name, weekKeys), ign = !m && TK_NONFOOD.test(l.name);
    const k = m ? m.k : null;
    let price = l.price;
    if (k && l.perKg && I[k].u === "g") price = Math.round(l.perKg*I[k].size/10)/100;
    const old = k ? packPrice(k) : 0;
    return {raw:l.raw, name:l.name, price, k, ign, on:!!k && Math.abs(price - old) > 0.004, old};
  });
  TK.status = "done"; ticketRender();
}
function openTicketPick(j){
  const l = TK.lines[j]; if (!l) return;
  UI.tkq = ""; UI.tkj = j;
  const h = phead("Associer cette ligne") + '<div class="pbody"><p class="note" style="margin:0"><span class="raw" style="font-family:ui-monospace,Menlo,monospace">' + esc(l.raw) + "</span><br>Quel ingrédient de l'appli est-ce ? Je m'en souviendrai pour les prochains tickets.</p>" +
    '<div class="search">' + IC.search + '<label class="sr" for="tkq">Chercher un ingrédient</label><input class="input" id="tkq" type="search" placeholder="Ex. : pain de mie" data-in="tkq" autocomplete="off"></div><div id="tkpl" class="pickl">' + tkPickList("") + '</div><button class="btn block" data-act="tkignore">Ce n\'est pas un ingrédient</button></div>';
  openSheet(h, {state:{kind:"tkpick", j}, label:"Associer cette ligne"});
}
function tkPickList(q){
  const l = TK.lines[UI.tkj], guess = normT(q || l.name).split(" ").filter(t => t.length >= 3);
  let list = IKEYS.filter(k => I[k]);
  if (q) list = list.filter(k => normT(I[k].n).includes(normT(q)));
  else list = list.map(k => ({k, s:guess.filter(t => normT(I[k].n).split(" ").some(w => w.startsWith(t.slice(0, 3)))).length})).filter(x => x.s > 0).sort((a,b) => b.s - a.s).map(x => x.k);
  list = list.slice(0, 30);
  if (!list.length) return '<p class="note">Aucun ingrédient ne correspond. Essaie un autre mot.</p>';
  return '<div class="picks">' + list.map(k => '<button class="pick" data-act="tkset" data-k="' + k + '" style="grid-template-columns:minmax(0,1fr) auto"><span class="n">' + esc(I[k].n) + '</span><span class="tnum muted">' + eur(packPrice(k)) + "</span></button>").join("") + "</div>";
}
function applyTicket(){
  let n = 0;
  for (const l of TK.lines){
    if (!l.k) continue;
    S.alias[normT(l.name)] = l.k;
    if (!l.on || Math.abs(l.price - l.old) < 0.005) continue;
    S.prices[l.k] = Math.round(l.price*100)/100; n++;
  }
  save(); refreshPrices(); closeFull();
  toast(n ? n + " prix mis à jour" : "Ticket lu, les prix étaient déjà bons");
}

/* ═════════ Nouvelle semaine : assistant en 3 étapes ═════════ */
const WZ = {step:0, d:null, est:{}};
const WZ_IC = {
  P:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M17 18a5 5 0 0 0-10 0M12 3v5M4.2 10.2l1.4 1.4M2 18h2M20 18h2M18.4 11.6l1.4-1.4M22 21.5H2M9 6l3-3 3 3"/></svg>',
  M:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  S:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>',
  me:'<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><circle cx="12" cy="7.5" r="4"/><path d="M4 21a8 8 0 0 1 16 0z"/></svg>'
};
const WZ_MEALS = [["P","Matin","Porridge, œufs, tartines…"],["M","Midi","Plats rapides, 30 minutes max"],["S","Soir","Plats complets et mijotés"]];
function openWizard(){
  const off = new Set(S.offDays || []), start = todayISO(), n = Math.max(1, Math.min(7, S.days || 7));
  const days = [];
  for (let i = 0; i < 7; i++){ const dt = dayDate(start, i); days.push({i, wd:dt.getDay(), dt, on: i < n && !off.has(dt.getDay())}); }
  if (!days.some(d => d.on)) days.forEach(d => d.on = true);
  WZ.step = 0; WZ.q = ""; WZ.f = "pick"; WZ.seed = (Math.random()*1e6)|0;
  rebuild();
  const rest = {}; for (const x of freshRest()) rest[x.k] = x.at >= addDaysISO(start, -14);
  WZ.d = {people:S.people || 1, meals:{P:!!S.meals.P, M:!!S.meals.M, S:!!S.meals.S}, days, budget:S.budget, batch:!!(S.week && S.week.batch), want:[], rest};
  if (SH.open) closeSheet();
  if (FULL.kind){ const el = $("#full"); el.className = "full wiz"; FULL.kind = "wiz"; el.innerHTML = wizHTML(); hydrate(); return; }
  openFull(wizHTML(), "wiz", "wiz");
}
function wizRender(){ const el = $("#full"); if (!el || FULL.kind !== "wiz") return; el.innerHTML = wizHTML(); hydrate(); const b = el.querySelector(".wz-body"); if (b) b.classList.add("in"); }
function wizCounts(){
  const d = WZ.d, nm = ["P","M","S"].filter(k => d.meals[k]).length, nd = d.days.filter(x => x.on).length;
  return {nm, nd, meals:nm*nd, parts:nm*nd*d.people};
}
function wizEstimate(){
  const d = WZ.d, last = Math.max(...d.days.filter(x => x.on).map(x => x.i)), key = [d.people, d.meals.P, d.meals.M, d.meals.S, d.days.map(x => +x.on).join("")].join("|");
  if (!(key in WZ.est)){
    const off = new Set(d.days.filter(x => !x.on && x.i <= last).map(x => x.i));
    try { rebuild(); const slots = buildSlots(last + 1, d.meals, off); const pools = {}; for (const m of ["P","M","S"]) pools[m] = poolFor(m);
      const saveStk = STK; STK = new Float64Array(IKEYS.length);
      WZ.est[key] = slots.every(s => pools[s.m].length) ? optimize({slots, pools, budget:1e9, people:d.people, costOnly:true, iters:500 + 120*slots.length}).cost : null;
      STK = saveStk;
    } catch(e){ WZ.est[key] = null; }
  }
  return WZ.est[key];
}
function wizHTML(){
  const d = WZ.d, s = WZ.step, c = wizCounts();
  const dots = '<div class="wz-dots" aria-label="Étape ' + (s + 1) + ' sur 4">' + [0,1,2,3].map(j => '<span class="' + (j < s ? "ok" : j === s ? "cur" : "") + '"></span>').join("") + "</div>";
  let h = '<div class="fhead"><button class="iconb press" data-act="wzback" aria-label="' + (s ? "Étape précédente" : "Fermer") + '">' + (s ? IC.back : IC.close) + '</button><div class="c">' + dots + '</div><span></span></div><div class="fscroll"><div class="wz-body">';
  if (s === 0){
    h += '<span class="wz-k">Nouvelle semaine</span><h1 class="wz-t">Pour combien de personnes ?</h1><p class="wz-p">J\'adapte les quantités et la liste de courses.</p><div class="wz-people" role="radiogroup" aria-label="Personnes">';
    for (let n = 1; n <= 6; n++) h += '<button class="press" role="radio" data-act="wzpeople" data-k="' + n + '" aria-checked="' + (d.people === n) + '"><span class="ic">' + WZ_IC.me.repeat(Math.min(n, 3)) + '</span><b>' + n + "</b></button>";
    h += "</div>";
  } else if (s === 1){
    h += '<h1 class="wz-t">Quels repas je te prépare ?</h1><div class="wz-meals">' + WZ_MEALS.map(([k, n, ex]) => '<button class="press" role="switch" data-act="wzmeal" data-k="' + k + '" aria-checked="' + !!d.meals[k] + '"><span class="ico">' + WZ_IC[k] + '</span><span class="tx"><b>' + n + "</b><small>" + ex + '</small></span><span class="sw" aria-hidden="true"></span></button>').join("") + "</div>";
    h += '<div class="wz-sec"><div class="wz-row"><b>Quels jours ?</b><span>' + c.nd + " jour" + (c.nd > 1 ? "s" : "") + ' cochés</span></div><div class="wz-days" role="group" aria-label="Jours">' +
      d.days.map(x => '<button class="press" data-act="wzday" data-k="' + x.i + '" aria-pressed="' + x.on + '" aria-label="' + esc(cap(fmtDay(x.dt))) + " " + x.dt.getDate() + '"><small>' + esc(fmtDay(x.dt).slice(0, 3)) + "</small><b>" + x.dt.getDate() + "</b></button>").join("") +
      '</div><p class="wz-p sm">Décoche les jours où tu manges dehors.</p></div>';
  } else if (s === 2){
    h += '<h1 class="wz-t">Des envies cette semaine ?</h1><p class="wz-p">Choisis les plats qui te font envie, je complète le reste. Tu peux aussi passer.</p>' + wizRestHTML() +
      '<div id="wzsel">' + wizSelHTML() + '</div><div class="search">' + IC.search + '<label class="sr" for="wzq">Chercher un plat</label><input class="input" id="wzq" type="search" placeholder="Chercher un plat" value="' + esc(WZ.q) + '" data-in="wzq" autocomplete="off"></div>' +
      '<div class="chips wz-f" role="group" aria-label="Filtres">' + WZ_F.map(([k, n]) => '<button class="chip press" data-act="wzf" data-k="' + k + '" aria-pressed="' + (WZ.f === k) + '">' + n + "</button>").join("") + "</div>" +
      '<div id="wzlist">' + wizListHTML() + "</div>";
  } else {
    const est = wizEstimate(), per = c.parts ? d.budget / c.parts : 0, low = est != null && est > d.budget + 0.01;
    const used = d.days.filter(x => x.on);
    h += '<h1 class="wz-t">Et le budget ?</h1><div class="wz-budget"><div class="r"><button class="press" data-act="wzbudget" data-d="-5" aria-label="Moins 5 €">−</button><b class="tnum">' + eur(d.budget).replace(",00", "") + '</b><button class="press" data-act="wzbudget" data-d="5" aria-label="Plus 5 €">+</button></div>' +
      '<span class="m">≈ ' + eur(per) + " par part" + (est != null ? ' · semaine la moins chère ≈ ' + eur(est) : "") + "</span>" + (low ? '<span class="w">C\'est juste : monte un peu le budget, ou retire un repas.</span>' : "") + "</div>";
    h += '<div class="wz-recap"><b>Récap</b><div><span>Personnes</span><b>' + d.people + '</b></div><div><span>Jours</span><b>' + (used.length === 7 ? "toute la semaine" : used.map(x => fmtDay(x.dt).slice(0, 3) + ".").join(" ")) + '</b></div><div><span>Repas</span><b>' + WZ_MEALS.filter(([k]) => d.meals[k]).map(([, n]) => n.toLowerCase()).join(", ") + '</b></div>' + (d.want.length ? '<div><span>Plats choisis</span><b>' + d.want.length + "</b></div>" : "") + '<div class="t"><span>Total</span><b>' + c.meals + " repas · " + c.parts + " parts</b></div></div>";
    h += '<div class="wz-sec"><b>Style</b>' + seg("wzstyle", [["classic","Classique"],["batch","Batch cooking"]], d.batch ? "batch" : "classic") + "</div>";
    if (S.week && !S.week.done) h += '<p class="wz-p sm">Ta semaine actuelle et les cases cochées de ta liste seront remplacées.</p>';
  }
  h += "</div></div>";
  const ok = s !== 1 || (c.nm && c.nd);
  h += '<div class="wz-foot">' + (s < 3 ? '<button class="btn block dark press" data-act="wznext"' + (ok ? "" : " disabled") + ">" + (s === 1 ? "Continuer · " + c.meals + " repas" : s === 2 ? (d.want.length ? "Continuer · " + d.want.length + " plat" + (d.want.length > 1 ? "s" : "") + " choisi" + (d.want.length > 1 ? "s" : "") : "Passer, choisis pour moi") : "Continuer") + "</button>"
    : '<span class="wz-p sm" style="text-align:center">Tu pourras changer chaque plat ensuite.</span><button class="btn primary block press" data-act="wzgo">' + IC.sparkle + "Composer ma semaine</button>") + "</div>";
  return h;
}
const WZ_F = [["pick","Pour toi"],["fav","Favoris"],["quick","Rapides"],["vege","Végé"],["cheap","Pas cher"]];
function wizPool(){
  const d = WZ.d, ms = ["P","M","S"].filter(k => d.meals[k]);
  return RX.filter(r => ms.some(m => r.m.includes(m)) && allowed(r) && !S.dislikes.includes(r.id) && !r.tg.includes("d"));
}
function wizListHTML(){
  const d = WZ.d, q = normW(WZ.q.trim()), recent = recentMap(true);
  let list = wizPool();
  if (q) list = list.filter(r => normW(r.n).includes(q));
  else if (WZ.f === "pick") list = shuffleWithSeed(list.filter(r => !recent[r.id]), WZ.seed).slice(0, 24);
  else list = list.filter(RF[WZ.f][1]).slice(0, 40);
  if (!list.length) return '<p class="note">' + (WZ.f === "fav" && !q ? "Pas encore de favoris : touche le cœur d'une recette pour l'ajouter ici." : "Aucun plat ne correspond.") + "</p>";
  return '<div class="picks">' + list.map(r => { const on = d.want.includes(r.id);
    return '<button class="pick wzp" data-act="wzwant" data-id="' + esc(r.id) + '" aria-pressed="' + on + '">' + photo(r, "") + '<span style="min-width:0;display:flex;flex-direction:column;gap:2px"><span class="n">' + esc(r.n) + '</span><span class="m">' + esc(timeLabel(r.t) + " · " + eur(r.cost) + " la part") + '</span></span><span class="wzc" aria-hidden="true">' + (on ? IC.check : "") + "</span></button>"; }).join("") + "</div>" +
    (!q && WZ.f === "pick" ? '<button class="btn ghost sm dice" data-act="wzreroll" style="align-self:center;margin-top:8px">' + IC.dice + "Autres idées</button>" : "");
}
/* Restes de la semaine d'avant : cochés = je les place en priorité ; décochés = je ne les ai plus */
function wizRestHTML(){
  const ks = Object.keys(WZ.d.rest || {}).filter(k => I[k] && S.stock[k] > 0); if (!ks.length) return "";
  const age = k => Math.round((new Date(todayISO() + "T12:00:00") - new Date(S.fresh[k] + "T12:00:00"))/864e5);
  const ago = k => { const n = age(k); return n <= 0 ? "d'aujourd'hui" : n === 1 ? "d'hier" : "d'il y a " + n + " jours"; };
  return '<div class="wz-rest"><div class="wz-row"><b>' + IC.leftover + "Tes restes à recaser</b><span>" + ks.filter(k => WZ.d.rest[k]).length + " sur " + ks.length + '</span></div><p class="wz-p sm">Je les place dans tes plats en priorité. Décoche ceux que tu n\'as plus.</p><div class="wz-rl">' +
    ks.map(k => '<button class="press" role="switch" data-act="wzrest" data-k="' + k + '" aria-checked="' + !!WZ.d.rest[k] + '"><span class="tx"><b>' + esc(restLabel(k, S.stock[k])) + "</b><small>Reste " + ago(k) + ((I[k].r === "vi" || I[k].r === "po") && age(k) >= 3 ? " · encore bon s'il est au congélateur" : "") + '</small></span><span class="wzc" aria-hidden="true">' + (WZ.d.rest[k] ? IC.check : "") + "</span></button>").join("") + "</div></div>";
}
function wizSelHTML(){
  const d = WZ.d, c = wizCounts();
  if (!d.want.length) return '<p class="wz-p sm">' + c.meals + " repas à remplir.</p>";
  return '<div class="wz-sel"><span class="k">' + d.want.length + " sur " + c.meals + ' repas choisis</span><div class="chips">' + d.want.map(id => { const r = RBYID[id]; return r ? '<button class="chip on press" data-act="wzwant" data-id="' + esc(id) + '" aria-label="Retirer ' + esc(r.n) + '">' + esc(r.n) + IC.close + "</button>" : ""; }).join("") + "</div></div>";
}
function wizWantRefresh(){ const a = $("#wzsel"), b = $("#wzlist"); if (a) a.innerHTML = wizSelHTML(); if (b) b.innerHTML = wizListHTML(); const f = $(".wz-foot .btn"); if (f){ const n = WZ.d.want.length; f.textContent = n ? "Continuer · " + n + " plat" + (n > 1 ? "s" : "") + " choisi" + (n > 1 ? "s" : "") : "Passer, choisis pour moi"; } hydrate(); }
function wizGo(){
  const d = WZ.d, on = d.days.filter(x => x.on); if (!on.length) return;
  const last = Math.max(...on.map(x => x.i));
  S.people = d.people; S.meals = {P:d.meals.P, M:d.meals.M, S:d.meals.S}; S.budget = d.budget;
  S.days = last + 1; S.offDays = d.days.filter(x => !x.on && x.i <= last).map(x => x.wd);
  for (const k in d.rest || {}) if (!d.rest[k]){ delete S.stock[k]; delete S.fresh[k]; }
  if (d.batch) S.batchDays = Math.max(3, Math.min(7, on.length));
  save(); closeFull();
  const ok = d.batch ? generateBatchWeek(d.want) : generateWeek(null, d.want);
  if (ok){ UI.enter = true; UI.lastTotal = null; UI.dirty = false; render(); SC().scrollTop = 0; toast("Nouvelle semaine prête"); buzz([8, 40, 8]); }
}
