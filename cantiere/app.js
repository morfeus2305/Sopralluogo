/* Cantiere SG · app del telefono. Tutto si scrive subito sul telefono; «Sincronizza» manda a Drive e controlla che sia arrivato.
   1 utilità · 2 dati sul telefono (2b foto) · 3 calcoli · 4 invio · 5 schermate · 6 azioni · 7 avvio */
"use strict";
(function () {
  /* ===== 1. Utilità ===== */
  const IC = {
    mappa: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>',
    tel: '<path d="M5 4h4l1.500 5-2.500 1.500a12 12 0 0 0 5.500 5.500L15 13.500l5 1.500v4a1.500 1.500 0 0 1-1.500 1.500A15.500 15.500 0 0 1 3.500 5.500 1.500 1.500 0 0 1 5 4z"/>',
    oggi: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
    cant: '<path d="M4 20V10l8-6 8 6v10z"/><path d="M10 20v-6h4v6"/>',
    foto: '<path d="M4 8h3l1.500-2.500h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.500"/>',
    gal: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 16l5-5 4 4 3-3 4 4"/>',
    sop: '<path d="M4 16L16 4l4 4L8 20H4z"/><path d="M13 7l2 2M10 10l2 2"/>',
    sinc: '<path d="M19 9a7.500 7.500 0 0 0-13.500-1M5 4v4h4M5 15a7.500 7.500 0 0 0 13.500 1M19 20v-4h-4"/>'
  };
  const ic = (n, d = 22) => `<svg width="${d}" height="${d}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const it = (v) => (Math.round(v * 100) / 100).toLocaleString("it-IT", { maximumFractionDigits: 2 });
  const $ = (q) => document.querySelector(q);
  const nn = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
  const nid = () => "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const due = (n) => String(n).padStart(2, "0");
  const iso = (d) => d.getFullYear() + "-" + due(d.getMonth() + 1) + "-" + due(d.getDate());
  const oggi = () => iso(new Date());
  const giornoPrima = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return iso(d); };
  const maiusc = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const lungo = (g) => maiusc(new Date(g + "T12:00:00").toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" }));
  const elenco = (p) => (p.length < 2 ? p.join("") : p.slice(0, -1).join(", ") + " e " + p[p.length - 1]);
  const quando = (t) => { if (!t) return "mai"; const d = new Date(t), g = iso(d), o = "alle " + due(d.getHours()) + ":" + due(d.getMinutes()); return (g === oggi() ? "oggi " : g === giornoPrima(1) ? "ieri " : "il " + g.slice(8) + "/" + g.slice(5, 7) + " ") + o; };

  /* un numero scritto a mano: "2,40" o "2.40"; null = non è un numero */
  const nu = (s) => { s = String(s ?? "").trim(); return /^\d{1,6}([.,]\d{0,3})?$/.test(s) ? parseFloat(s.replace(",", ".")) : null; };
  const vg = (s) => { const v = nu(s); return v === null ? "" : String(v).replace(".", ","); };
  const quanti = (n, uno, tanti) => n + " " + (n === 1 ? uno : tanti);

  /* ===== 2. Dati sul telefono =====
     giorni["2026-12-28|pid"] = { d, pid, cli, ogg, num, ore: { chiave: { id, op, nome, h, s, st } }, fatto, fattoM: [{ id, t, st }], note, noteM, meteo, meteoSt, vuole,
       foto: [{ id, c, st }], mis: [{ id, k, vn, vd, u, d, n, L, W, H, q, posto, st }], xr: [{ id, des, q, um, st }] }
     sop = sopralluoghi: { id, d, cli, tel, via, ogg, app, amb: [{ n, L, W, H }], foto, st, vuole }: partono solo con «Manda al PC».
     st: niente = si può cambiare · "c" = in partenza · "m" = arrivato su Drive. coda = file già pronti: se la risposta si perde si rimanda lo STESSO file. */
  const K = "cantiere-sg-dati", KC = "cantiere-sg-collegamento", TIENI = 90;
  const SEDE = { id: "sede", cli: "Sede / magazzino", ogg: "Solo le ore", num: "", voci: [] };
  let D, guaio = "";
  function leggi() {
    const t = localStorage.getItem(K); let j = null;
    if (t) { try { j = JSON.parse(t); } catch (e) { localStorage.setItem(K + "-rovinati-" + Date.now(), t); guaio = "I dati salvati non si leggono: ne ho tenuto una copia. Avvisa prima di cancellare l'app."; } }
    D = Object.assign({ v: 1, dati: null, presi: "", ultimo: "", lav: "", miei: [], giorni: {}, coda: [], sop: [] }, j || {});
    Object.values(D.giorni).forEach(completa); /* giornate scritte con la versione prima delle foto */
  }
  function salva() { try { localStorage.setItem(K, JSON.stringify(D)); if (guaio.startsWith("Memoria")) guaio = ""; return true; } catch (e) { guaio = "Memoria del telefono piena: l'ultima cosa scritta non è salvata. Premi «Sincronizza»."; return false; } }
  const completa = (G) => { ["foto", "mis", "xr"].forEach((k) => { if (!Array.isArray(G[k])) G[k] = []; }); return G; };
  const colleg = () => { try { return JSON.parse(localStorage.getItem(KC)); } catch (e) { return null; } };
  /* U = quello che si vede adesso (non si salva) */
  const U = { v: "oggi", g: oggi(), foglio: null, scheda: "", quieto: false };

  /* ===== 2b. Foto =====
     Le foto pesano troppo per la memoria dei testi: stanno in un archivio a parte del telefono, "intere" fino all'arrivo su Drive e "piccole" per vederle nell'elenco.
     Prima si salva la foto, poi la si scrive nella giornata: se l'app si chiude a metà non resta una foto finta. */
  const LATO = 1600;
  let dbFoto = null;
  const apriFoto = () => dbFoto || (dbFoto = new Promise((ok, no) => { const r = indexedDB.open("cantiere-sg-foto", 1); r.onupgradeneeded = () => { r.result.createObjectStore("intere"); r.result.createObjectStore("piccole"); }; r.onsuccess = () => { r.result.onclose = () => { dbFoto = null; }; ok(r.result); }; r.onerror = () => { dbFoto = null; no(r.error); }; }));
  async function conFoto(come, fai, ancora) {
    try { const d = await apriFoto(); return await new Promise((ok, no) => { const t = d.transaction(["intere", "piccole"], come), r = fai(t.objectStore("intere"), t.objectStore("piccole")); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error || new Error("memoria delle foto")); }); }
    catch (e) { if (ancora || (e && e.name === "QuotaExceededError")) throw e; dbFoto = null; return conFoto(come, fai, true); } /* l'iPhone a volte chiude l'archivio quando l'app resta sotto: si riapre e si riprova una volta */
  }
  const FT = { metti: (id, i, p) => conFoto("readwrite", (a, b) => { a.put(i, id); b.put(p, id); }), intera: (id) => conFoto("readonly", (a) => a.get(id)), arrivata: (id) => conFoto("readwrite", (a) => { a.delete(id); }), togli: (id) => conFoto("readwrite", (a, b) => { a.delete(id); b.delete(id); }) };
  const piccole = {};
  async function caricaPiccole() {
    const k = await conFoto("readonly", (a, b) => b.getAllKeys()), v = await conFoto("readonly", (a, b) => b.getAll()), usate = new Set(Object.values(D.giorni).concat(D.sop).flatMap((x) => x.foto.map((f) => f.id)));
    k.forEach((id, i) => { piccole[id] = v[i]; if (!guaio && !usate.has(id) && Date.now() - parseInt(id.slice(1, 9), 36) > 86400000) { delete piccole[id]; FT.togli(id).catch(() => { /* si riprova alla prossima apertura */ }); } });
    tessereNuove();
  }
  async function riduci(file) {
    const u = URL.createObjectURL(file);
    try {
      const im = await new Promise((ok, no) => { const x = new Image(); x.onload = () => ok(x); x.onerror = () => no(new Error("illeggibile")); x.src = u; }), W = im.naturalWidth, H = im.naturalHeight;
      const fa = (w, h, sx, sy, sw, sh, q) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(im, sx, sy, sw, sh, 0, 0, w, h); const s = c.toDataURL("image/jpeg", q); c.width = c.height = 0; if (!s.startsWith("data:image/jpeg;base64,/9j/")) throw new Error("illeggibile"); return s; };
      if (!W || !H) throw new Error("illeggibile");
      const s = Math.min(1, LATO / Math.max(W, H)), m = Math.min(W, H);
      return [fa(Math.max(1, Math.round(W * s)), Math.max(1, Math.round(H * s)), 0, 0, W, H, 0.78), fa(240, 240, (W - m) / 2, (H - m) / 2, m, m, 0.7)];
    } finally { URL.revokeObjectURL(u); }
  }
  /* la giornata o il sopralluogo dove va la foto si fissa quando si apre la fotocamera: può passare la mezzanotte, o cambiare pagina */
  const dove = (x) => (x.s ? D.sop.find((s) => s.id === x.s) : D.giorni[x.g]);
  async function aggiungiFoto(files, dest) {
    let male = 0, piena = false; if (files.length > 1) messaggio("Preparo " + files.length + " foto…");
    for (const file of files) {
      const id = nid();
      try {
        const [i, p] = await riduci(file); await FT.metti(id, i, p); const X = dove(dest);
        if (!X || (dest.s && X.st)) { await FT.togli(id); messaggio("Questo sopralluogo è già partito: la foto non è stata aggiunta."); return; }
        X.foto.push({ id, c: "" }); if (!scritto(X)) { X.foto.pop(); await FT.togli(id); piena = true; break; }
        piccole[id] = p; tessereNuove();
      } catch (e) { if (e && e.message === "illeggibile") male++; else { piena = true; break; } }
    }
    if (piena) messaggio("Il telefono non ha spazio per questa foto: libera spazio e rifalla."); else if (male) messaggio(quanti(male, "foto non si legge", "foto non si leggono") + ": " + (male === 1 ? "rifalla." : "rifalle."));
  }

  /* ===== 3. Calcoli ===== */
  const lavori = () => (D.dati ? D.dati.cantieri : []);
  const chiave = (g, pid) => g + "|" + pid;
  /* il cantiere finito sparisce dai dati del PC: per le giornate già scritte valgono i nomi salvati con loro */
  function lav(id) { if (id === "sede") return SEDE; const l = lavori().find((x) => x.id === id); if (l) return l; const G = Object.values(D.giorni).find((x) => x.pid === id); return G ? { id, cli: G.cli, ogg: G.ogg, num: G.num, voci: [], via: "", tel: "" } : null; }
  function giornata(crea) {
    const l = lav(D.lav); if (!l) return null;
    const k = chiave(U.g, l.id); let G = D.giorni[k];
    if (!G) { G = { d: U.g, pid: l.id, cli: l.cli, ogg: l.ogg, num: l.num, ore: {}, fatto: "", fattoM: [], note: "", noteM: [], meteo: "", meteoSt: "", foto: [], mis: [], xr: [] }; if (crea) D.giorni[k] = G; }
    return G;
  }
  function squadra(G) {
    const L = [], viste = {};
    const metti = (op, nome) => { let k = nn(nome); if (!k) return; if (viste[k]) { if (!op || viste[k] === op) return; k += "#" + op; } viste[k] = op || "x"; L.push({ k, op, nome }); };
    (D.dati ? D.dati.operai : []).forEach((o) => metti(o.id, o.nome)); D.miei.forEach((n) => { if (!viste[nn(n)]) metti("", n); });
    Object.entries((G && G.ore) || {}).forEach(([k, x]) => { if (!L.some((o) => o.k === k) && x.h + x.s > 0) L.push({ k, op: x.op, nome: x.nome }); });
    return L;
  }
  const oreDi = (G, k) => (G && G.ore[k]) || { h: 0, s: 0 };
  /* la stessa persona, lo stesso giorno, in un altro cantiere */
  function altrove(k, G) { const L = Object.values(D.giorni).filter((x) => x.d === G.d && x.pid !== G.pid && x.ore[k] && x.ore[k].h + x.ore[k].s > 0); return { ore: L.reduce((a, x) => a + x.ore[k].h + x.ore[k].s, 0), dove: L.map((x) => x.cli) }; }
  const viva = (f) => f.st !== "m" && f.st !== "x"; /* x = foto che il telefono ha perso prima di mandarla */
  /* cosa c'è di scritto e non ancora arrivato (st "c" = già pronto per partire) */
  function pezzi(G) {
    const v = (x) => x.st !== "m", p = [], n = Object.values(G.ore).filter((x) => x.h + x.s > 0 && v(x)).length;
    if (n) p.push(n === 1 ? "le ore di 1 operaio" : `le ore di ${n} operai`);
    const f = G.foto.filter(viva).length, q = G.mis.filter(v).length, r = G.xr.filter(v).length;
    if (f) p.push(f + " foto");
    if (G.fatto.trim() || G.fattoM.some(v)) p.push("i lavori fatti");
    if (G.meteo && G.meteoSt !== "m") p.push("il tempo");
    if (q) p.push(quanti(q, "misura", "misure")); if (r) p.push(r + " extra");
    if (G.note.trim() || G.noteM.some(v)) p.push("le note");
    return p;
  }
  const pieno = (G) => Object.values(G.ore).some((x) => x.h + x.s > 0) || !!(G.fatto.trim() || G.note.trim() || G.meteo || G.fattoM.length || G.noteM.length || G.foto.length || G.mis.length || G.xr.length);
  const nomeGiorno = (g) => (g === oggi() ? "oggi" : g === giornoPrima(1) ? "ieri" : g.slice(8) + "/" + g.slice(5, 7));
  function daMandare() {
    const L = Object.values(D.giorni).filter((G) => pezzi(G).length).sort((a, b) => a.d.localeCompare(b.d));
    const sp = D.sop.filter((s) => s.vuole || s.st === "c").map((s) => "il sopralluogo di " + s.cli.trim());
    if (!L.length) return sp;
    if (L.length === 1) return sp.concat(pezzi(L[0]), L[0].d !== U.g || L[0].pid !== D.lav ? [`tutto di ${L[0].cli}, ${nomeGiorno(L[0].d)}`] : []);
    return sp.concat(L.map((G) => G.cli + " (" + nomeGiorno(G.d) + ")"));
  }
  const inAttesa = () => D.coda.length > 0 || Object.values(D.giorni).some((G) => G.vuole && pezzi(G).length) || D.sop.some((s) => s.vuole);
  function frase() {
    if (corso) return "Mando a Drive…";
    const p = daMandare(); if (!p.length) return D.ultimo ? "Tutto mandato, " + quando(D.ultimo) : "Niente da mandare";
    const aspetta = inAttesa();
    return "Da mandare: " + elenco(p) + (aspetta ? ". Parte da solo quando riapri l'app con il campo." : "");
  }
  /* le giornate vecchie si tolgono solo se sono arrivate tutte intere */
  function pulizia() { const lim = giornoPrima(TIENI); Object.keys(D.giorni).forEach((k) => { const G = D.giorni[k]; if (G.d < lim && !pezzi(G).length) delete D.giorni[k]; }); D.sop = D.sop.filter((s) => s.d >= lim || s.st !== "m"); }
  /* parti × lunghezza × larghezza × altezza, come sul PC: le caselle vuote non contano */
  function contoMis(f) { const V = [f.n, f.L, f.W, f.H].map((x) => String(x || "").trim()).filter(Boolean), N = V.map(nu); return !V.length ? { q: 0 } : N.some((x) => x === null) ? { male: 1 } : { q: Math.round(N.reduce((a, x) => a * x, 1) * 100) / 100, t: N.map(it).join(" × ") }; }
  /* la quantità già scritta sul PC: se è un numero senza misure si deve scegliere, altrimenti si conta due volte. La scelta vale per tutte le misure di quella voce finché il PC non le ha. */
  const daScegliere = (v) => !v.m && (nu(v.q) === null ? !!String(v.q).trim() : nu(v.q) > 0);
  const giaScelto = (v, pid) => { const L = Object.values(D.giorni).filter((G) => G.pid === pid).flatMap((G) => G.mis.filter((x) => x.vd === v.d && x.k === v.k && x.posto != null)); return L.length ? L[L.length - 1].posto : null; };
  function contiStanza(a) { const L = nu(a.L) || 0, W = nu(a.W) || 0, H = nu(a.H) || 0, p = L && W ? 2 * (L + W) : 0; return `Pavimento ${it(L * W)} mq, pareti ${it(p * H)} mq, perimetro ${it(p)} ml`; }
  const vuotoSop = (s) => ![s.cli, s.tel, s.via, s.ogg, s.app].some((x) => String(x).trim()) && !s.foto.length && !s.amb.some((a) => [a.n, a.L, a.W, a.H].some((x) => String(x).trim()));

  /* ===== 4. Invio ===== */
  const BUONO = /^(https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec)#([0-9a-f]{64})$/;
  const ERR = { codice: "Il codice del collegamento non è quello giusto: rifai il collegamento da «Cantieri»." };
  class SenzaCampo extends Error {}
  async function chiedi(o, c, attesa) {
    c = c || colleg(); const st = new AbortController(), t = setTimeout(() => st.abort(), attesa);
    let s, r;
    try { /* testo semplice: così il telefono non deve chiedere permessi prima a Google */
      r = await fetch(c.url, { method: "POST", body: JSON.stringify(Object.assign({ chiave: c.chiave }, o)), signal: st.signal }); s = await r.text();
    } catch (e) { throw new SenzaCampo("Non c'è campo, o è troppo debole."); } finally { clearTimeout(t); }
    let j; try { j = JSON.parse(s); } catch (e) { throw new Error("Google ha risposto con una pagina invece dei dati (" + r.status + "). Riprova tra poco."); }
    if (!j.ok) throw new Error(ERR[j.errore] || "Google dice: " + j.errore);
    return j;
  }
  function datiBuoni(testo) { let j; try { j = JSON.parse(testo); } catch (e) { j = null; } if (!j || !Array.isArray(j.cantieri) || !Array.isArray(j.operai)) throw new Error("Il file dei cantieri su Drive non si legge: apri Cantiere SG sul PC."); return j; }
  const impronta = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", typeof s === "string" ? new TextEncoder().encode(s) : s))].map((b) => b.toString(16).padStart(2, "0")).join("");
  /* i codici delle foto stanno anche in cima al file: il PC sa subito se ne manca qualcuna. Il tipo «-foto» non lo conosce chi ha una versione vecchia sul PC: non può importare la giornata senza le foto. */
  const idFoto = (L) => (L.length && L.length <= 150 ? L.map((x) => x.id).join(",") : "");
  const perNome = (t) => nn(t).replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) || "cantiere";
  /* prepara i file: uno per cantiere, con tutti i suoi giorni. Da qui in poi quel contenuto non cambia più. */
  function prepara(quali) {
    const per = {}; quali.filter((G) => pezzi(G).length).forEach((G) => (per[G.pid] = per[G.pid] || []).push(G));
    Object.values(per).forEach((L) => {
      L.sort((a, b) => a.d.localeCompare(b.d)); const u = L[L.length - 1], id = nid(), ore = [], note = [], giorni = [], ids = [], misure = [], foto = [], xr = [], a = u.pid === "sede" ? "sede" : "p:" + u.pid, num = (v) => (v ? String(v).replace(".", ",") : "");
      const squad = squadra(null);
      L.forEach((G) => {
        Object.entries(G.ore).forEach(([k, x]) => { if (x.st || !(x.h + x.s > 0)) return; const o = squad.find((y) => y.k === k); x.st = "c"; ore.push({ id: x.id, d: G.d, op: (o && o.op) || x.op || "", opNome: x.nome, a, ore: num(x.h), str: num(x.s) }); });
        if (G.fatto.trim()) { G.fattoM.push({ id: nid(), t: G.fatto.trim() }); G.fatto = ""; } if (G.note.trim()) { G.noteM.push({ id: nid(), t: G.note.trim() }); G.note = ""; }
        G.fattoM.forEach((x) => { if (!x.st) { x.st = "c"; note.push({ id: x.id, d: G.d, t: x.t }); } });
        G.mis.forEach((x) => { if (x.st) return; x.st = "c"; misure.push(Object.assign({ id: x.id, dt: G.d, k: x.k, vn: x.vn, vd: x.vd, u: x.u, d: x.d, n: x.n, L: x.L, W: x.W, H: x.H }, x.posto === 1 ? { posto: 1 } : {})); });
        G.xr.forEach((x) => { if (x.st) return; x.st = "c"; xr.push({ id: x.id, d: G.d, des: x.des, q: x.q, um: x.um }); });
        G.foto.forEach((x) => { if (x.st) return; x.st = "c"; foto.push({ id: x.id, d: G.d, c: x.c.trim() }); });
        const nt = G.noteM.filter((x) => !x.st), g = { d: G.d, meteo: G.meteo && !G.meteoSt ? G.meteo : "", extra: nt.map((x) => x.t).join("\n") };
        nt.forEach((x) => { x.st = "c"; ids.push(x.id); }); if (g.meteo) G.meteoSt = "c"; if (g.meteo || g.extra) giorni.push(g); delete G.vuole;
      });
      if (![ore, note, giorni, misure, foto, xr].some((x) => x.length)) return;
      ore.concat(note, misure, foto, xr).forEach((x) => ids.push(x.id));
      const meta = { tipo: "cantiere-sg-cantiere" + (foto.length ? "-foto" : ""), versione: 3, id, data: u.d, pid: u.pid, cantiere: [u.num, u.cli, u.ogg].filter(Boolean).join(" · ").replace(/[{}]/g, ""), ore: ore.length, misure: misure.length, foto: foto.length, note: note.length, xr: xr.length, giorni: giorni.length, fotoId: idFoto(foto), inviato: new Date().toISOString() };
      D.coda.push({ nome: `cantiere_${u.d}_${perNome(u.cli)}_${id.slice(-8)}.json`, foto: foto.map((x) => x.id), fotoOk: [], chiavi: L.map((G) => chiave(G.d, G.pid)), ids, testo: JSON.stringify({ meta, ore, misure, foto, note, giorni, xr }) });
    });
    D.sop.filter((s) => s.vuole && !s.st).forEach((s) => {
      const amb = s.amb.filter((a) => [a.n, a.L, a.W, a.H].some((x) => String(x).trim())).map((a) => ({ n: a.n.trim(), L: vg(a.L), W: vg(a.W), H: vg(a.H), P: "", D: "" })), foto = s.foto.filter((x) => x.st !== "x").map((x) => ({ id: x.id, d: s.d, amb: "", c: x.c.trim() })), senza = (t) => t.trim().replace(/[{}]/g, "");
      const meta = { tipo: "cantiere-sg-sopralluogo" + (foto.length ? "-foto" : ""), versione: 3, id: s.id, data: s.d, cliente: senza(s.cli), oggetto: senza(s.ogg), ambienti: amb.length, foto: foto.length, fotoId: idFoto(foto), inviato: new Date().toISOString() };
      s.st = "c"; delete s.vuole; s.foto.forEach((x) => { if (!x.st) x.st = "c"; });
      D.coda.push({ nome: `sopralluogo_${s.d}_${perNome(s.cli)}_${s.id.slice(-8)}.json`, sop: s.id, foto: foto.map((x) => x.id), fotoOk: [], chiavi: [], ids: foto.map((x) => x.id), testo: JSON.stringify({ meta, data: s.d, cliente: { nome: s.cli.trim(), tel: s.tel.trim(), mail: "", comune: "" }, cantiere: s.via.trim(), oggetto: s.ogg.trim(), richieste: "", appunti: s.app.trim() ? [{ t: s.app.trim() }] : [], ambienti: amb, foto }) });
    });
    return salva();
  }
  /* arrivato: si segna solo quello che stava in quel file. Niente altro è in partenza per la stessa giornata, perché i file partono in fila. */
  function arrivato(f) {
    const j = JSON.parse(f.testo), id = new Set(f.ids), segna = (x) => { if (id.has(x.id) && x.st !== "x") x.st = "m"; };
    D.sop.forEach((s) => { if (s.id === f.sop) { s.st = "m"; s.foto.forEach(segna); } });
    f.chiavi.forEach((k) => { const G = D.giorni[k]; if (!G) return; Object.values(G.ore).forEach((x) => { if (id.has(x.id)) x.st = "m"; }); G.fattoM.concat(G.noteM).forEach((x) => { if (id.has(x.id)) x.st = "m"; }); G.foto.concat(G.mis, G.xr).forEach(segna); if (j.giorni.some((x) => x.d === G.d && x.meteo)) G.meteoSt = "m"; });
    D.coda = D.coda.filter((x) => x !== f); D.ultimo = new Date().toISOString();
    if (salva()) (f.foto || []).forEach((x) => FT.arrivata(x).catch(() => { /* resta sul telefono: occupa solo un po' di spazio */ }));
  }
  /* il telefono ha perso la foto prima di mandarla: si toglie da quell'invio (non è mai partito) e si dice; il resto parte */
  function fotoPersa(f, id) {
    const j = JSON.parse(f.testo); j.foto = j.foto.filter((x) => x.id !== id); j.meta.foto = j.foto.length; j.meta.fotoId = idFoto(j.foto); f.testo = JSON.stringify(j); f.foto = f.foto.filter((x) => x !== id);
    Object.values(D.giorni).concat(D.sop).forEach((X) => X.foto.forEach((x) => { if (x.id === id) x.st = "x"; }));
    if (!f.sop && !["ore", "misure", "foto", "note", "giorni", "xr"].some((k) => j[k].length)) D.coda = D.coda.filter((x) => x !== f);
    salva();
  }
  /* una foto alla volta: quelle già controllate si segnano subito, così dopo un'interruzione si riprende dalla prossima */
  async function mandaFoto(f, passo) {
    for (const id of (f.foto || []).slice()) {
      if (f.fotoOk.includes(id)) continue;
      passo(0, `Foto ${f.foto.indexOf(id) + 1} di ${f.foto.length}`); stato();
      const s = await FT.intera(id); if (!s) { fotoPersa(f, id); continue; }
      const b = s.slice(s.indexOf(",") + 1), x = await chiedi({ az: "foto", nome: id, testo: b }, null, 120000);
      if (x.impronta !== (await impronta(Uint8Array.from(atob(b), (c) => c.charCodeAt(0))))) throw new Error("Una foto è arrivata rovinata su Drive: riprova.");
      f.fotoOk.push(id); salva();
    }
    passo(0, "");
  }
  let corso = null;
  /* passo(n): 0 mando · 1 controllo · 2 prendo i cantieri · 3 fatto */
  async function invia(scegli, passo) {
    /* prima si prendono i cantieri: se non risponde nessuno la giornata resta aperta e si può ancora correggere */
    const r = await chiedi({ az: "dati" }, null, 30000), nuovi = datiBuoni(r.testo);
    if (!prepara(Object.values(D.giorni).filter(scegli))) throw new Error(guaio);
    if (!U.quieto || !scrive()) disegna();
    const file = D.coda.slice(); let male = null;
    for (const f of file) {
      try { await mandaFoto(f, passo); if (!D.coda.includes(f)) continue; const x = await chiedi({ az: "manda", nome: f.nome, testo: f.testo }, null, 60000); if (x.impronta !== (await impronta(f.testo))) throw new Error("Su Drive è arrivato un file diverso: riprova."); arrivato(f); }
      catch (e) { male = e; if (e instanceof SenzaCampo) break; }
    }
    if (male) throw male;
    passo(2); D.dati = nuovi; D.presi = new Date().toISOString(); D.miei = D.miei.filter((n) => !nuovi.operai.some((o) => nn(o.nome) === nn(n))); if (!lav(D.lav)) D.lav = ""; if (!D.ultimo || file.length) D.ultimo = D.presi; pulizia(); salva(); passo(3);
  }
  const scrive = () => { const a = document.activeElement; return !!a && /^(TEXTAREA|INPUT)$/.test(a.tagName); };
  /* solo = manda soltanto quel sopralluogo (e quello che era già in partenza), non le giornate a metà */
  async function sincronizza(solo) {
    if (solo) solo.vuole = 1;
    const p = solo ? ["il sopralluogo di " + solo.cli.trim()] : daMandare(), f = U.foglio = { t: "sinc", p, st: 0 };
    if (!solo) Object.values(D.giorni).forEach((G) => { if (pezzi(G).length) G.vuole = 1; }); salva(); disegna();
    if (corso) await corso;
    const sveglio = await tieniSveglio();
    if (navigator.onLine === false) { sveglio(); f.st = "no"; f.err = ""; disegna(); return; }
    U.quieto = false;
    corso = invia(solo ? (G) => !!G.vuole : () => true, (n, t) => { f.st = n; f.av = t || ""; if (n < 3) { if (n === 0 && $("#avanza")) $("#avanza").textContent = f.av || elenco(p); else if (U.foglio === f) disegna(); } }).catch((e) => { f.st = "no"; f.err = e instanceof SenzaCampo ? "" : e.message; });
    await corso; corso = null; sveglio(); disegna();
  }
  /* con lo schermo spento l'iPhone ferma l'invio: dove si può, resta acceso finché finisce */
  async function tieniSveglio() { try { const w = await navigator.wakeLock.request("screen"); return () => { w.release().catch(() => { /* già spento */ }); }; } catch (e) { return () => { /* questo telefono non lo permette: l'invio riprende da solo riaprendo l'app */ }; } }
  /* riaprendo l'app, o quando torna il campo: parte solo quello per cui si era già premuto «Sincronizza» */
  async function daSola() {
    if (corso || !colleg() || !installata() || navigator.onLine === false) return;
    const c = inAttesa();
    if (!c && Date.now() - new Date(D.presi || 0) < 3600000) return;
    U.quieto = true; /* se sta scrivendo in quella giornata si aspetta: il testo non deve partire a metà */
    corso = invia((G) => !!G.vuole && !(scrive() && G === giornata()), () => {}).catch((e) => { if (!(e instanceof SenzaCampo)) messaggio(e.message); });
    stato(); await corso; corso = null; if (U.foglio || scrive()) stato(); else disegna();
  }

  /* ===== 5. Schermate ===== */
  /* sull'iPhone l'app aggiunta alla schermata Home ha una memoria sua: in Safari si mostrano solo i passi per aggiungerla */
  const installata = () => navigator.standalone !== false;
  const testa = (t, s, ind) => (guaio ? `<div class="guaio" role="alert">${esc(guaio)}</div>` : "") + `<header>${ind ? `<button class="ind" data-a="${ind}">‹ Indietro</button>` : ""}<h1>${esc(t)}${s ? `<small>${esc(s)}</small>` : ""}</h1>${ind || U.v !== "oggi" || !colleg() ? "" : '<button class="b pic" data-a="giorni">Cambia giorno</button>'}</header>`;
  function piede(s) { return `<div class="piede">${s ? `<div class="sinc"><button class="b pieno largo" data-a="sinc">${ic("sinc")}Sincronizza</button><p id="stato" role="status">${esc(frase())}</p></div>` : ""}<nav>${[["oggi", "Oggi"], ["cant", "Cantieri"], ["sop", "Sopralluoghi"]].map(([v, t]) => { const on = U.v === v || (v === "cant" && U.v === "scheda") || (v === "sop" && U.v === "sopr"); return `<button data-a="vai" data-v="${v}" class="${on ? "on" : ""}"${on ? ' aria-current="page"' : ""}>${ic(v, 24)}${t}</button>`; }).join("")}</nav></div>`; }
  const stato = () => { const s = $("#stato"); if (s) s.textContent = frase(); };
  /* solo il numero: i telefoni scritti con un nome vicino restano giusti */
  const numTel = (t) => ((String(t || "").match(/\+?\d[\d\s./-]{5,}\d/) || [""])[0]).replace(/[^\d+]/g, "");
  function contatti(l) {
    const t = numTel(l.tel), a = (h, i, s) => (h ? `<a class="b" href="${esc(h)}">${ic(i)}${s}</a>` : `<button class="b" data-a="manca" data-t="${i}">${ic(i)}${s}</button>`);
    return `<div class="due">${a(l.via ? "https://maps.apple.com/?q=" + encodeURIComponent(l.via) : "", "mappa", "Mappa")}${a(t ? "tel:" + t : "", "tel", "Chiama")}</div>`;
  }
  const piu = (o, k, v, che) => `<div class="pm"><button data-a="meno" data-o="${esc(o.k)}" data-k="${k}" aria-label="${esc(o.nome)}: meno ${che}">−</button><output class="${v ? "" : "z"}">${it(v)}</output><button data-a="piu" data-o="${esc(o.k)}" data-k="${k}" aria-label="${esc(o.nome)}: più ${che}">+</button></div>`;
  const ET = { c: '<span class="et at">In partenza</span>', m: '<span class="et ok">Mandato</span>' };
  function rigaOp(G, o) {
    const x = oreDi(G, o.k), al = altrove(o.k, G);
    if (x.st) return `<div class="op"><span class="nm">${esc(o.nome)}</span><b>${it(x.h)} ore${x.s ? " + " + it(x.s) + " straord." : ""}</b>${ET[x.st]}</div>`;
    return `<div class="op"><span class="nm">${esc(o.nome)}${al.ore ? `<small class="av">Già ${it(al.ore)} ore: ${esc(elenco(al.dove))}</small>` : ""}${x.s || x.ap ? "" : `<button data-a="str" data-o="${esc(o.k)}">+ straordinario</button>`}</span>${piu(o, "h", x.h, "ore")}${x.s || x.ap ? `<div class="str"><span>Straordinario</span>${piu(o, "s", x.s, "ore di straordinario")}</div>` : ""}</div>`;
  }
  const tessere = (L) => L.map((f) => `<button data-a="foto" data-id="${esc(f.id)}" aria-label="Apri la foto${f.c ? ": " + esc(f.c) : ""}">${piccole[f.id] ? `<img src="${esc(piccole[f.id])}" alt="">` : '<span class="buio"></span>'}${f.c ? `<small>${esc(f.c)}</small>` : ""}${f.st === "x" ? '<span class="et at">Persa</span>' : ET[f.st] || ""}</button>`).join("");
  const carFoto = (L, ferma) => `<section class="car"><div class="tit"><h2>Foto</h2>${L.length ? `<span style="color:var(--mute)" id="fotoN">${L.length}</span>` : ""}</div>${ferma ? "" : `<div class="due" style="margin-top:0"><button class="b" data-a="scatta">${ic("foto")}Scatta</button><button class="b" data-a="galleria">${ic("gal")}Galleria</button></div>`}<div class="foto" id="fotoQ">${tessere(L)}</div></section>`;
  const inVista = () => (U.v === "sopr" ? sopAp() : U.v === "oggi" ? giornata() : null);
  /* solo le foto: se si sta scrivendo non si ridisegna la pagina */
  function tessereNuove() { const q = $("#fotoQ"), X = inVista(); if (q && X) { q.innerHTML = tessere(X.foto); const n = $("#fotoN"); if (n) n.textContent = X.foto.length; } stato(); }
  const sopAp = () => D.sop.find((s) => s.id === U.sop);
  const riga = (a, t, s) => `<button class="rg" data-a="${a}"><span><b>${t}</b><small>${esc(s)}</small></span><span class="fr">›</span></button>`;
  const scritti = (L) => L.map((x) => `<p class="gia">${esc(x.t)} ${ET[x.st] || ""}</p>`).join("");
  function pOggi() {
    const t = testa(U.g === oggi() ? "Oggi" : lungo(U.g).split(" ")[0], lungo(U.g)), l = lav(D.lav), av = U.g === oggi() ? "" : `<div class="altro">Stai scrivendo un altro giorno: ${esc(lungo(U.g).toLowerCase())}.</div>`;
    if (!l) return t + `<main>${av}<section class="car"><div class="tit"><h2>In quale cantiere sei?</h2></div>${elencoLavori()}</section></main>` + piede(true);
    const G = giornata(), S = squadra(G), tot = S.reduce((a, o) => a + oreDi(G, o.k).h + oreDi(G, o.k).s, 0), liberi = S.some((o) => !oreDi(G, o.k).st), bloccati = S.some((o) => oreDi(G, o.k).st);
    const testo = l.id === "sede" ? "" : `${carFoto(G.foto)}<section class="car"><div class="tit"><h2>Cosa avete fatto</h2></div>${scritti(G.fattoM)}<textarea data-t="fatto" aria-label="Cosa avete fatto" placeholder="${G.fattoM.length ? "Aggiungi altro" : "Es. gettato il massetto del bagno. Puoi dettare col microfono della tastiera."}">${esc(G.fatto)}</textarea>
      ${G.meteoSt ? `<p style="margin:10px 0 0">Tempo: ${esc(G.meteo)} ${ET[G.meteoSt]}</p>` : `<div class="chips" role="group" aria-label="Tempo">${["Sereno", "Nuvoloso", "Pioggia"].map((x) => `<button data-a="meteo" data-n="${x}" class="${G.meteo === x ? "on" : ""}" aria-pressed="${G.meteo === x}">${x}</button>`).join("")}</div>`}</section>
      <section class="car" style="padding-top:6px;padding-bottom:6px">${riga("mis", "Misure sulle voci", G.mis.length ? quanti(G.mis.length, "misura", "misure") + ": " + elenco([...new Set(G.mis.map((x) => "voce " + x.vn))]) : "Per la contabilità")}${riga("xr", "Extra chiesti dal cliente", G.xr.length ? G.xr.map((x) => x.des).join(", ") : "Il prezzo lo metti sul PC")}</section>
      <section class="car"><div class="tit"><h2>Note del giorno</h2></div>${scritti(G.noteM)}<textarea data-t="note" aria-label="Note del giorno" placeholder="${G.noteM.length ? "Aggiungi altro" : "Imprevisti, consegne, cose da ricordare"}">${esc(G.note)}</textarea></section>`;
    return t + `<main>${av}<section class="car"><button class="lav" data-a="cambia"><b>${esc(l.cli)}</b><span>${esc(l.ogg)}</span></button>${l.id === "sede" ? "" : contatti(l)}<button class="b pic largo" style="margin-top:10px" data-a="cambia">Cambia cantiere</button></section>
      <section class="car"><div class="tit"><h2>Chi ha lavorato</h2>${liberi ? '<button class="b pic" data-a="tutti">Tutti 8 ore</button>' : ""}</div>${S.map((o) => rigaOp(G, o)).join("") || '<p class="vuoto">Nessun operaio: aggiungilo qui sotto.</p>'}<div class="somma"><span>Totale</span><span>${it(tot)} ore</span></div>
      <button class="b largo" style="margin-top:12px" data-a="operaio">Aggiungi operaio</button>${bloccati ? '<p class="vuoto" style="margin-top:10px;font-size:14px">Le ore già mandate si correggono sul PC.</p>' : ""}</section>${testo}</main>` + piede(true);
  }
  const elencoLavori = () => lavori().concat(SEDE).map((l) => `<button class="rg" data-a="scegli" data-id="${esc(l.id)}"><span><b>${esc(l.cli)}</b><small>${esc(l.ogg)}</small></span>${l.id === D.lav ? '<span class="et ok">Adesso</span>' : ""}</button>`).join("");
  function pCant() {
    return testa("Cantieri", D.dati ? "Preparati dal PC " + quando(D.dati.meta && D.dati.meta.creato) : "") + `<main><section class="car" style="padding-top:6px;padding-bottom:6px">${lavori().map((l) => `<button class="rg" data-a="scheda" data-id="${esc(l.id)}"><span><b>${esc(l.cli)}</b><small>${esc(l.ogg)}</small></span>${l.id === D.lav ? '<span class="et ok">Adesso</span>' : ""}<span class="fr">›</span></button>`).join("") || '<p class="vuoto" style="padding:14px 0">Nessun cantiere in corso sul PC.</p>'}</section><button class="b largo" data-a="scollega">Togli il collegamento da questo telefono</button></main>` + piede(true);
  }
  function pScheda() {
    const l = lav(U.scheda) || SEDE;
    return testa(l.cli, l.ogg, "indcant") + `<main><section class="car"><span style="color:var(--mute)">Preventivo ${esc(l.num)}</span><br><b>${esc(l.via || "Indirizzo del cantiere non scritto nel preventivo")}</b>${contatti(l)}${l.id === D.lav ? "" : '<button class="b pieno largo" style="margin-top:10px" data-a="lavora">Lavoro qui</button>'}</section>
      <section class="car"><div class="tit"><h2>Voci del lavoro</h2><span style="color:var(--mute)">${l.voci.length}</span></div>${l.voci.map((v) => `<div class="rg"><span><b style="font-weight:600">${esc(titVoce(v))}</b></span><span style="flex:none;color:var(--mute)">${esc(v.q)} ${esc(v.u)}</span></div>`).join("")}</section></main>` + piede(false);
  }
  function pSop() {
    const L = D.sop.slice().sort((a, b) => b.d.localeCompare(a.d) || b.id.localeCompare(a.id));
    return testa("Sopralluoghi", "Clienti nuovi, prima del preventivo") + `<main>${L.length ? `<section class="car" style="padding-top:6px;padding-bottom:6px">${L.map((s) => `<button class="rg" data-a="sopr" data-id="${esc(s.id)}"><span><b>${esc(s.cli.trim() || "Cliente da scrivere")}</b><small>${esc([nomeGiorno(s.d), s.via.trim()].filter(Boolean).join(" · "))}</small></span>${s.st ? ET[s.st] : `<span class="et at">${s.vuole ? "In partenza" : "Da finire"}</span>`}<span class="fr">›</span></button>`).join("")}</section>` : '<section class="car"><p class="vuoto">Nessun sopralluogo sul telefono.</p></section>'}<button class="b pieno largo" data-a="sopnuovo">Nuovo sopralluogo</button></main>` + piede(false);
  }
  function pSopr() {
    const s = sopAp(); if (!s) { U.v = "sop"; return pSop(); }
    const f = s.st ? " disabled" : "", ca = (k, t, h, x) => `<label for="s_${k}">${t}</label><input type="text" id="s_${k}" data-s="${k}" value="${esc(s[k])}" placeholder="${h}" autocomplete="off"${x || ""}${f}>`;
    return testa(s.cli.trim() || "Cliente nuovo", "Sopralluogo di " + nomeGiorno(s.d), "indsop") + `<main>${s.st ? `<div class="altro">${s.st === "m" ? "Mandato: adesso si corregge sul PC." : "In partenza: non si può più cambiare dal telefono."}</div>` : ""}
      <section class="car">${ca("cli", "Cliente", "Nome e cognome")}${ca("tel", "Telefono", "Es. 333 1234567", ' inputmode="tel"')}${ca("via", "Indirizzo del lavoro", "Via, numero, paese")}${ca("ogg", "Lavori da fare", "Es. rifacimento bagno")}</section>
      ${s.amb.map((a, i) => `<section class="car"><input type="text" data-amb="${i}" data-k="n" value="${esc(a.n)}" placeholder="Nome della stanza" aria-label="Nome della stanza" style="font-weight:600"${f}><div class="q4 tre">${[["L", "Lunghezza"], ["W", "Larghezza"], ["H", "Altezza"]].map(([k, t]) => `<div><label for="a_${i}${k}">${t}</label><input type="text" id="a_${i}${k}" inputmode="decimal" data-amb="${i}" data-k="${k}" value="${esc(a[k])}" autocomplete="off"${f}></div>`).join("")}</div><p id="cnt${i}" style="margin:10px 0 0;color:var(--mute)">${contiStanza(a)}</p>${s.st ? "" : `<button class="togli" data-a="ambvia" data-i="${i}">Togli la stanza</button>`}</section>`).join("")}
      ${s.st ? "" : '<button class="b largo" style="margin-bottom:12px" data-a="ambnuovo">Aggiungi una stanza</button>'}${carFoto(s.foto, !!s.st)}
      <section class="car"><div class="tit"><h2>Appunti</h2></div><textarea data-s="app" aria-label="Appunti" placeholder="Cosa vuole il cliente, cose da ricordare"${f}>${esc(s.app)}</textarea></section>
      ${s.st ? "" : `<button class="b pieno largo" data-a="sopmanda">${ic("sinc")}Manda al PC</button><p class="vuoto" style="margin:8px 0;text-align:center;font-size:14px">${s.vuole ? "Parte da solo quando riapri l'app con il campo." : "Finché non lo mandi puoi chiudere l'app e finire dopo."}</p><button class="togli" style="width:100%" data-a="sopvia">Elimina il sopralluogo</button>`}</main>` + piede(false);
  }
  function vociTrovate() { const q = nn(U.foglio.cerca), V = lav(D.lav).voci.map((v, i) => [v, i]).filter(([v]) => !q || q.split(" ").every((w) => nn(v.n + " " + v.d).includes(w))); return V.map(([v, i]) => `<button class="rg" data-a="voce" data-i="${i}"><span><b style="font-weight:600">${esc(titVoce(v))}</b></span><span class="fr">›</span></button>`).join("") || `<p class="vuoto" style="padding:14px 0">${lav(D.lav).voci.length ? "Nessuna voce con questo nome." : "Questo lavoro non ha voci sul telefono: premi «Sincronizza» quando c'è campo."}</p>`; }
  const titVoce = (v) => (v.d.startsWith(v.n) ? v.d : v.n + " " + v.d);
  const risMis = (f, u) => { const c = contoMis(f); return c.male ? '<small style="color:var(--no)">Scrivi i numeri così: 2,40</small>' : `${it(c.q)} ${esc(u)}${c.t && c.t.includes("×") ? `<small>${esc(c.t)}</small>` : ""}`; };
  function pCollega() {
    return testa("Cantiere SG", "Primo collegamento") + `<main><section class="car"><div class="tit"><h2>Collega il telefono</h2></div><p>Nell'app Google Drive apri il file «CODICE PER IL TELEFONO», copia tutto il testo e incollalo qui. Si fa una volta sola.</p><textarea id="cod" aria-label="Codice" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Incolla qui"></textarea><p id="codmsg" role="alert" style="color:var(--no);margin:10px 0 0"></p><button class="b pieno largo" style="margin-top:12px" data-a="collega">Collega</button></section></main>`;
  }
  const pInstalla = () => testa("Cantiere SG", "Metti l'app sul telefono") + `<main><section class="car"><ol style="padding-left:22px;margin:0"><li>Premi il pulsante Condividi di Safari, il quadrato con la freccia in su. Se non lo vedi, premi prima i tre puntini «…».</li><li>Scegli «Aggiungi alla schermata Home» e poi «Aggiungi».</li><li>Chiudi Safari e apri «Cantiere SG» dalla nuova icona.</li></ol></section></main>`;
  function foglio() {
    const f = U.foglio; if (!f) return ""; let h = "";
    const ann = (t) => `<button class="b largo" data-a="chiudi" style="margin-top:12px">${t}</button>`;
    if (f.t === "cambia") h = `<h2>In quale cantiere sei?</h2><p>Quello che hai già scritto resta nel suo cantiere.</p>${elencoLavori()}${ann("Annulla")}`;
    if (f.t === "giorni") h = `<h2>Quale giorno?</h2><p>Puoi scrivere anche una giornata dimenticata.</p>${Array.from({ length: 14 }, (_, i) => giornoPrima(i)).map((g, i) => { const L = Object.values(D.giorni).filter((G) => G.d === g && pieno(G)), v = L.some((G) => pezzi(G).length); return `<button class="rg" data-a="giorno" data-g="${g}"><span><b>${i === 0 ? "Oggi, " : i === 1 ? "Ieri, " : ""}${esc(i < 2 ? lungo(g).toLowerCase() : lungo(g))}</b><small>${L.length ? esc(L.map((G) => { const o = Object.values(G.ore).reduce((a, x) => a + x.h + x.s, 0); return G.cli + (o ? ", " + it(o) + " ore" : ""); }).join(" · ")) : "Niente scritto"}</small></span>${L.length ? (v ? '<span class="et at">Da mandare</span>' : ET.m) : ""}</button>`; }).join("")}${ann("Annulla")}`;
    if (f.t === "operaio") h = `<h2>Aggiungi operaio</h2><p>Resta nell'elenco del telefono. Sul PC si aggiunge quando importi le sue ore.</p><label for="opn">Nome</label><input id="opn" type="text" autocomplete="off" placeholder="Nome e cognome"><div class="due"><button class="b" data-a="chiudi">Annulla</button><button class="b pieno" data-a="operaiook">Aggiungi</button></div>`;
    if (f.t === "foto") {
      const x = f.x; h = `<h2>${x.st === "x" ? "Foto persa" : "Foto"}</h2>${x.st === "x" ? "<p>Il telefono l'ha cancellata prima di mandarla. Il resto è partito.</p>" : `<img class="gr" src="${esc(f.img || piccole[x.id] || "")}" alt="">`}${x.st ? `<p style="margin-top:12px">${esc(x.c) || "Senza descrizione"} ${ET[x.st] || ""}</p>${ann("Chiudi")}` : `<label for="fc">Cosa si vede</label><input type="text" id="fc" autocomplete="off" placeholder="Es. tubi prima del massetto" value="${esc(x.c)}"><button class="b pieno largo" style="margin-top:12px" data-a="chiudi">Fatto</button><button class="togli" style="width:100%" data-a="fotovia">${f.sicuro ? "Tocca ancora per toglierla: non si recupera" : "Togli la foto"}</button>`}`;
    }
    if (f.t === "mis") { const L = giornata().mis; h = `<h2>Misure sulle voci</h2><p>Tocca la voce da misurare.</p><input type="text" id="cerca" autocomplete="off" value="${esc(f.cerca)}" placeholder="Cerca la voce, es. massetto" aria-label="Cerca la voce">${L.length ? `<h3>Già prese</h3>${L.map((x) => `<div class="rg"><span><b style="font-weight:600">${esc(x.vn)} ${esc(x.d || "Misura")}</b><small>${it(x.q)} ${esc(x.u)}${x.posto === 1 ? ", al posto della quantità sul PC" : ""}</small></span>${x.st ? ET[x.st] : `<button class="togli" data-a="misvia" data-id="${esc(x.id)}">Togli</button>`}</div>`).join("")}` : ""}<h3>Voci del lavoro</h3><div id="voci">${vociTrovate()}</div>${ann("Fatto")}`; }
    if (f.t === "voce") {
      const v = f.v, gs = giaScelto(v, D.lav), q = `${esc(v.q)} ${esc(v.u)}`;
      h = `<h2>${esc(titVoce(v))}</h2><p>${daScegliere(v) ? `Sul PC ci sono già ${q}.` : v.m ? `Sul PC ci sono ${q} con ${quanti(v.m, "misura", "misure")}: questa si aggiunge.` : "Sul PC la quantità è ancora vuota."}</p><label for="m_d">Dove</label><input type="text" id="m_d" data-m="d" autocomplete="off" placeholder="Es. bagno, parete nord" value="${esc(f.d)}"><div class="q4">${[["n", "Parti"], ["L", "Lung."], ["W", "Larg."], ["H", "Alt."]].map(([k, t]) => `<div><label for="m_${k}">${t}</label><input type="text" id="m_${k}" data-m="${k}" inputmode="decimal" autocomplete="off" value="${esc(f[k])}"></div>`).join("")}</div><div class="ris" id="ris">${risMis(f, v.u)}</div>`
        + (daScegliere(v) ? (gs === null ? `<div class="scelta" role="group" aria-label="Quantità già scritta sul PC"><button data-a="modo" data-m="0" class="${f.posto === 0 ? "on" : ""}" aria-pressed="${f.posto === 0}">Si aggiunge ai ${q} del PC</button><button data-a="modo" data-m="1" class="${f.posto === 1 ? "on" : ""}" aria-pressed="${f.posto === 1}">Prende il posto dei ${q}</button></div>` : `<p>${gs === 1 ? `Come le altre misure di questa voce, prende il posto dei ${q}.` : `Come le altre misure di questa voce, si aggiunge ai ${q}.`}</p>`) : "")
        + '<div class="due"><button class="b" data-a="mis">Annulla</button><button class="b pieno" data-a="misok">Aggiungi</button></div>';
    }
    if (f.t === "xr") { const L = giornata().xr; h = `<h2>Extra chiesti dal cliente</h2><p>Sul PC lo trovi nella contabilità del lavoro, da completare con il prezzo.</p>${L.map((x) => `<div class="rg"><span><b style="font-weight:600">${esc(x.des)}</b>${x.q || x.um ? `<small>${esc((x.q + " " + x.um).trim())}</small>` : ""}</span>${x.st ? ET[x.st] : `<button class="togli" data-a="xrvia" data-id="${esc(x.id)}">Togli</button>`}</div>`).join("")}<label for="x_des">Cosa ha chiesto</label><input type="text" id="x_des" data-m="des" autocomplete="off" placeholder="Es. spostare una presa in cucina" value="${esc(f.des)}"><div class="due" style="margin-top:0"><div><label for="x_q">Quantità, se la sai</label><input type="text" id="x_q" data-m="q" inputmode="decimal" autocomplete="off" value="${esc(f.q)}"></div><div><label for="x_um">Unità</label><input type="text" id="x_um" data-m="um" autocomplete="off" placeholder="mq, ml, n." value="${esc(f.um)}"></div></div><div class="due"><button class="b" data-a="xrchiudi">Chiudi</button><button class="b pieno" data-a="xrok">Aggiungi</button></div>`; }
    if (f.t === "sopvia") h = `<h2>Elimino il sopralluogo?</h2><p>Si cancellano dal telefono dati, misure e ${quanti(f.n, "foto", "foto")}. Non è ancora stato mandato: non si recupera.</p><div class="due"><button class="b" data-a="chiudi">Annulla</button><button class="b pieno" data-a="sopviaok">Elimina</button></div>`;
    if (f.t === "scollega") { const p = daMandare().length; h = `<h2>Togli il collegamento?</h2><p>${p ? "Ci sono giornate non ancora mandate: restano sul telefono, ma per mandarle dovrai incollare di nuovo il codice." : "Per mandare le prossime giornate dovrai incollare di nuovo il codice."}</p><div class="due"><button class="b" data-a="chiudi">Annulla</button><button class="b pieno" data-a="scollegaok">Togli</button></div>`; }
    if (f.t === "sinc") {
      const P = f.p, st = f.st;
      if (st === "no") h = `<h2>${f.err ? "Non è riuscito" : "Non c'è campo"}</h2><p>Non si perde niente: resta tutto sul telefono.</p><div class="pas no"><i>!</i><span><b>${f.err ? esc(f.err) : "Da mandare"}</b><small>${esc(elenco(daMandare())) || "Niente di nuovo da mandare"}</small></span></div><p style="margin-top:12px">${f.err ? "Premi di nuovo «Sincronizza» tra poco." : "Quando torna il campo riapri l'app: riprova da sola."}</p><button class="b pieno largo" data-a="chiudi">Ho capito</button>`;
      else h = `<h2>${st === 3 ? "Fatto" : "Sincronizzo…"}</h2>${pas(st, 0, 2, "Mando a Drive e controllo", st >= 2 ? (P.length ? "Arrivato: " + elenco(P) : "Non c'era niente di nuovo") : f.av || elenco(P) || "Niente di nuovo da mandare", "avanza")}${pas(st, 2, 3, "Prendo i cantieri aggiornati", st === 3 ? `${lavori().length} cantieri, ${D.dati.operai.length} operai` : "Dal PC")}${st === 3 ? '<button class="b pieno largo" data-a="chiudi" style="margin-top:14px">Chiudi</button>' : ann("Nascondi")}`;
    }
    return `<div class="velo"><div class="fgl" role="dialog" aria-modal="true">${h}</div></div>`;
  }
  const pas = (st, da, a, t, s, id) => `<div class="pas ${st >= a ? "ok" : st >= da ? "fa" : ""}"><i>${st >= a ? "✓" : ""}</i><span><b>${t}</b><small${id ? ` id="${id}"` : ""}>${esc(s)}</small></span></div>`;
  function disegna(su) {
    const m = $("#app main"), y = m ? m.scrollTop : 0, f = $(".fgl"), fy = f ? f.scrollTop : 0;
    $("#app").innerHTML = (!installata() ? pInstalla() : !colleg() || !D.dati ? pCollega() : { oggi: pOggi, cant: pCant, scheda: pScheda, sop: pSop, sopr: pSopr }[U.v]()) + foglio();
    if (!su) { $("#app main").scrollTop = y; if (f && $(".fgl")) $(".fgl").scrollTop = fy; }
  }
  let tmMsg = 0;
  function messaggio(t) { const v = $("#app .msg"); if (v) v.remove(); const d = document.createElement("div"); d.className = "msg"; d.setAttribute("role", "status"); d.textContent = t; $("#app").appendChild(d); clearTimeout(tmMsg); tmMsg = setTimeout(() => d.remove(), 3500); }

  /* ===== 6. Azioni ===== */
  const apri = (t) => { U.foglio = { t }; disegna(); };
  /* ogni modifica si salva subito e annulla la partenza automatica di quella giornata: riparte solo premendo «Sincronizza» */
  const scritto = (G) => { delete G.vuole; return salva(); };
  function ora(G, k) { const o = squadra(G).find((x) => x.k === k); return (G.ore[k] = G.ore[k] || { id: nid(), op: o.op, nome: o.nome, h: 0, s: 0 }); }
  function cambiaOre(b, passo) { const G = giornata(true), x = ora(G, b.dataset.o), k = b.dataset.k; if (x.st) return; x[k] = Math.min(k === "h" ? 12 : 8, Math.max(0, x[k] + passo)); if (k === "s" && !x.s) x.ap = 0; scritto(G); disegna(); const n = [...document.querySelectorAll(`[data-a="${b.dataset.a}"][data-k="${k}"]`)].find((q) => q.dataset.o === b.dataset.o); if (n) n.focus({ preventScroll: true }); }
  const scegliFoto = (id) => { if (U.v === "sopr") U.dest = { s: U.sop }; else { giornata(true); U.dest = { g: chiave(U.g, D.lav) }; } const i = $(id); i.value = ""; i.click(); };
  /* un extra scritto e non aggiunto non si perde in silenzio */
  function xrMetti() {
    const f = U.foglio, des = f.des.replace(/\s+/g, " ").trim(), q = f.q.trim(); if (!des) { messaggio("Scrivi cosa ha chiesto il cliente."); return false; } if (q && nu(q) === null) { messaggio("Scrivi la quantità così: 2 oppure 2,40"); return false; }
    const G = giornata(true); G.xr.push({ id: nid(), des, q: vg(q), um: f.um.trim() }); return scritto(G);
  }
  const AZ = {
    scatta: () => scegliFoto("#fscatta"), galleria: () => scegliFoto("#fgalleria"),
    foto: (b) => { const X = inVista(), x = X && X.foto.find((y) => y.id === b.dataset.id); if (!x) return; const f = U.foglio = { t: "foto", x, X }; disegna(); if (x.st !== "x") FT.intera(x.id).then((s) => { const g = $(".gr"); if (s && U.foglio === f && g) { f.img = s; g.src = s; } }).catch(() => { /* si vede quella piccola */ }); },
    fotovia: () => { const f = U.foglio; if (f.x.st) return; if (!f.sicuro) { f.sicuro = 1; disegna(); return; } f.X.foto = f.X.foto.filter((y) => y !== f.x); scritto(f.X); delete piccole[f.x.id]; FT.togli(f.x.id).catch(() => { /* la toglie la pulizia alla prossima apertura */ }); U.foglio = null; disegna(); },
    mis: () => { U.foglio = { t: "mis", cerca: "" }; disegna(); }, voce: (b) => { U.foglio = { t: "voce", v: lav(D.lav).voci[+b.dataset.i], d: "", n: "", L: "", W: "", H: "", posto: null }; disegna(); $(".fgl").scrollTop = 0; },
    modo: (b) => { U.foglio.posto = +b.dataset.m; disegna(); },
    misok: () => {
      const f = U.foglio, v = f.v, c = contoMis(f), gs = giaScelto(v, D.lav), sc = daScegliere(v);
      if (c.male) { messaggio("Scrivi i numeri così: 2,40"); return; } if (!c.q) { messaggio("Scrivi almeno una misura."); return; }
      if (sc && gs === null && f.posto === null) { messaggio(`Scegli se si aggiunge ai ${v.q} ${v.u} del PC o se ne prende il posto.`); return; }
      const G = giornata(true); G.mis.push({ id: nid(), k: v.k, vn: v.n, vd: v.d, u: v.u, d: f.d.trim(), n: vg(f.n), L: vg(f.L), W: vg(f.W), H: vg(f.H), q: c.q, posto: sc ? (gs === null ? f.posto : gs) : null });
      if (scritto(G)) messaggio("Misura aggiunta: " + it(c.q) + " " + v.u); AZ.mis();
    },
    misvia: (b) => { const G = giornata(true); G.mis = G.mis.filter((x) => x.st || x.id !== b.dataset.id); scritto(G); disegna(); },
    xr: () => { U.foglio = { t: "xr", des: "", q: "", um: "" }; disegna(); }, xrok: () => { if (xrMetti()) AZ.xr(); }, xrchiudi: () => { const f = U.foglio; if ((f.des + f.q + f.um).trim() && !xrMetti()) return; AZ.chiudi(); },
    xrvia: (b) => { const G = giornata(true); G.xr = G.xr.filter((x) => x.st || x.id !== b.dataset.id); scritto(G); disegna(); },
    sopnuovo: () => { const s = { id: nid(), d: oggi(), cli: "", tel: "", via: "", ogg: "", app: "", amb: [], foto: [] }; D.sop.push(s); salva(); U.sop = s.id; U.v = "sopr"; disegna(true); }, sopr: (b) => { U.sop = b.dataset.id; U.v = "sopr"; disegna(true); },
    indsop: () => { const s = sopAp(); if (s && !s.st && vuotoSop(s)) { D.sop = D.sop.filter((x) => x !== s); salva(); } U.v = "sop"; disegna(true); },
    ambnuovo: () => { const s = sopAp(); if (s.st) return; s.amb.push({ n: "", L: "", W: "", H: "" }); scritto(s); disegna(); const x = $(`[data-amb="${s.amb.length - 1}"]`); if (x) x.focus(); }, ambvia: (b) => { const s = sopAp(), a = s.amb[+b.dataset.i]; if (s.st || !a) return; if ([a.n, a.L, a.W, a.H].some((x) => x.trim()) && !b.dataset.ok) { b.dataset.ok = 1; b.textContent = "Tocca ancora per togliere questa stanza"; return; } s.amb.splice(+b.dataset.i, 1); scritto(s); disegna(); },
    sopvia: () => { U.foglio = { t: "sopvia", n: sopAp().foto.length }; disegna(); }, sopviaok: () => { const s = sopAp(); if (s && !s.st) { D.sop = D.sop.filter((x) => x !== s); salva(); s.foto.forEach((x) => { delete piccole[x.id]; FT.togli(x.id).catch(() => { /* la toglie la pulizia alla prossima apertura */ }); }); } U.foglio = null; U.v = "sop"; disegna(true); },
    sopmanda: () => { const s = sopAp(); if (s.st) return; if (!s.cli.trim()) { messaggio("Scrivi il nome del cliente."); $("#s_cli").focus(); return; } const i = s.amb.findIndex((a) => ["L", "W", "H"].some((k) => a[k].trim() && nu(a[k]) === null)); if (i >= 0) { messaggio(`Controlla le misure di «${s.amb[i].n.trim() || "stanza " + (i + 1)}»: si scrivono così, 2,40`); return; } sincronizza(s); },
    vai: (b) => { U.v = b.dataset.v; if (U.v === "oggi" && b.classList.contains("on")) U.g = oggi(); disegna(true); }, indcant: () => { U.v = "cant"; disegna(true); },
    scheda: (b) => { U.scheda = b.dataset.id; U.v = "scheda"; disegna(true); }, lavora: () => { D.lav = U.scheda; salva(); U.v = "oggi"; disegna(true); },
    cambia: () => apri("cambia"), scegli: (b) => { D.lav = b.dataset.id; salva(); U.foglio = null; disegna(true); }, giorni: () => apri("giorni"), giorno: (b) => { U.g = b.dataset.g; U.foglio = null; disegna(true); }, chiudi: () => { U.foglio = null; disegna(); },
    manca: (b) => messaggio(b.dataset.t === "mappa" ? "L'indirizzo del cantiere non è scritto nel preventivo." : "Il telefono del cliente non è scritto nel preventivo."),
    tutti: () => { const G = giornata(true), no = []; squadra(G).forEach((o) => { if (oreDi(G, o.k).st) return; if (altrove(o.k, G).ore) { no.push(o.nome); return; } ora(G, o.k).h = 8; }); scritto(G); disegna(); if (no.length) messaggio(elenco(no) + (no.length === 1 ? " ha" : " hanno") + " già ore in un altro cantiere: scrivile tu qui, se servono."); },
    piu: (b) => cambiaOre(b, 0.5), meno: (b) => cambiaOre(b, -0.5), str: (b) => { const G = giornata(true), x = ora(G, b.dataset.o); x.ap = 1; x.s = x.s || 1; scritto(G); disegna(); },
    operaio: () => { apri("operaio"); $("#opn").focus(); },
    operaiook: () => { const n = $("#opn").value.replace(/\s+/g, " ").trim(); if (!n) { messaggio("Scrivi il nome."); return; } if (squadra(giornata()).some((o) => nn(o.nome) === nn(n))) { messaggio(n + " c'è già nell'elenco."); return; } D.miei.push(n); salva(); U.foglio = null; disegna(); },
    meteo: (b) => { const G = giornata(true); if (G.meteoSt) return; G.meteo = G.meteo === b.dataset.n ? "" : b.dataset.n; scritto(G); disegna(); },
    sinc: () => { sincronizza(); }, scollega: () => apri("scollega"), scollegaok: () => { localStorage.removeItem(KC); U.foglio = null; U.v = "oggi"; disegna(true); },
    collega: async (b) => {
      const m = BUONO.exec($("#cod").value.trim()), dice = (t) => { const x = $("#codmsg"); if (x) x.textContent = t; };
      if (!m) { dice("Questo codice non è completo: copia tutto il testo del file, dall'inizio alla fine."); return; }
      const c = { url: m[1], chiave: m[2] }; b.disabled = true; b.textContent = "Collego…"; dice("");
      try { const j = datiBuoni((await chiedi({ az: "dati" }, c, 30000)).testo); localStorage.setItem(KC, JSON.stringify(c)); D.dati = j; D.presi = new Date().toISOString(); salva(); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { /* il telefono decide da solo: niente da fare */ }); disegna(true); }
      catch (e) { b.disabled = false; b.textContent = "Collega"; dice(e instanceof SenzaCampo ? "Per il primo collegamento serve internet." : e.message === ERR.codice ? "Il codice non è quello giusto." : e.message); }
    }
  };
  const chiudibile = () => U.foglio && (U.foglio.t !== "sinc" || U.foglio.st === 3 || U.foglio.st === "no");
  $("#app").addEventListener("click", (e) => { if (e.target.classList.contains("velo")) { if (chiudibile()) AZ.chiudi(); return; } const b = e.target.closest("[data-a]"); if (b && AZ[b.dataset.a]) AZ[b.dataset.a](b); });
  ["#fscatta", "#fgalleria"].forEach((i) => $(i).addEventListener("change", (e) => { const L = [...e.target.files], d = U.dest; if (L.length && d) aggiungiFoto(L, d); }));
  $("#app").addEventListener("input", (e) => {
    const t = e.target, f = U.foglio, d = t.dataset, s = sopAp();
    if (f && d.m) { f[d.m] = t.value; if (f.t === "voce" && d.m !== "d") $("#ris").innerHTML = risMis(f, f.v.u); }
    else if (f && t.id === "cerca") { f.cerca = t.value; $("#voci").innerHTML = vociTrovate(); }
    else if (f && t.id === "fc" && !f.x.st) { f.x.c = t.value; scritto(f.X); }
    else if (s && !s.st && d.s) { s[d.s] = t.value; scritto(s); }
    else if (s && !s.st && d.amb !== undefined) { const a = s.amb[+d.amb]; a[d.k] = t.value; scritto(s); $("#cnt" + d.amb).textContent = contiStanza(a); }
  });
  $("#app").addEventListener("input", (e) => { const k = e.target.dataset.t; if (!k) return; const G = giornata(true), prima = guaio; G[k] = e.target.value; scritto(G); if (guaio !== prima) messaggio(guaio); stato(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && chiudibile()) AZ.chiudi(); if (e.key === "Enter" && e.target.id === "opn") AZ.operaiook(); });

  /* ===== 7. Avvio ===== */
  /* lasciata aperta la sera e ripresa la mattina: «Oggi» deve essere il giorno giusto */
  let aperto = oggi();
  const SCRITTI = ["operaio", "voce", "xr", "foto"]; /* fogli dove si sta scrivendo: non si chiudono da soli */
  function ritorno() { if (document.visibilityState !== "visible") return; if (oggi() !== aperto) { if (U.g === aperto) { U.g = oggi(); if (!chiudibile() || !SCRITTI.includes(U.foglio.t)) U.foglio = null; } aperto = oggi(); disegna(); } daSola(); }
  leggi(); disegna(); caricaPiccole().catch(() => { /* le foto restano al loro posto, si vede solo il riquadro grigio */ });
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => { /* senza copia salvata l'app funziona lo stesso, ma solo con il campo */ });
  document.addEventListener("visibilitychange", ritorno); window.addEventListener("online", daSola); daSola();
})();
