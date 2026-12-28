/* Cantiere SG · app del telefono. Tutto si scrive subito sul telefono; «Sincronizza» manda a Drive e controlla che sia arrivato.
   1 utilità · 2 dati sul telefono · 3 calcoli · 4 invio · 5 schermate · 6 azioni · 7 avvio */
"use strict";
(function () {
  /* ===== 1. Utilità ===== */
  const IC = {
    mappa: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>',
    tel: '<path d="M5 4h4l1.500 5-2.500 1.500a12 12 0 0 0 5.500 5.500L15 13.500l5 1.500v4a1.500 1.500 0 0 1-1.500 1.500A15.500 15.500 0 0 1 3.500 5.500 1.500 1.500 0 0 1 5 4z"/>',
    oggi: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
    cant: '<path d="M4 20V10l8-6 8 6v10z"/><path d="M10 20v-6h4v6"/>',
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

  /* ===== 2. Dati sul telefono =====
     giorni["2026-12-28|pid"] = { d, pid, cli, ogg, num, ore: { chiave: { id, op, nome, h, s, st } }, fatto, fattoM: [{ id, t, st }], note, noteM, meteo, meteoSt, vuole }
     st: niente = si può cambiare · "c" = in partenza · "m" = arrivato su Drive. coda = file già pronti: se la risposta si perde si rimanda lo STESSO file. */
  const K = "cantiere-sg-dati", KC = "cantiere-sg-collegamento", TIENI = 90;
  const SEDE = { id: "sede", cli: "Sede / magazzino", ogg: "Solo le ore", num: "", voci: [] };
  let D, guaio = "";
  function leggi() {
    const t = localStorage.getItem(K); let j = null;
    if (t) { try { j = JSON.parse(t); } catch (e) { localStorage.setItem(K + "-rovinati-" + Date.now(), t); guaio = "I dati salvati non si leggono: ne ho tenuto una copia. Avvisa prima di cancellare l'app."; } }
    D = Object.assign({ v: 1, dati: null, presi: "", ultimo: "", lav: "", miei: [], giorni: {}, coda: [] }, j || {});
  }
  function salva() { try { localStorage.setItem(K, JSON.stringify(D)); if (guaio.startsWith("Memoria")) guaio = ""; return true; } catch (e) { guaio = "Memoria del telefono piena: l'ultima cosa scritta non è salvata. Premi «Sincronizza»."; return false; } }
  const colleg = () => { try { return JSON.parse(localStorage.getItem(KC)); } catch (e) { return null; } };
  /* U = quello che si vede adesso (non si salva) */
  const U = { v: "oggi", g: oggi(), foglio: null, scheda: "", quieto: false };

  /* ===== 3. Calcoli ===== */
  const lavori = () => (D.dati ? D.dati.cantieri : []);
  const chiave = (g, pid) => g + "|" + pid;
  /* il cantiere finito sparisce dai dati del PC: per le giornate già scritte valgono i nomi salvati con loro */
  function lav(id) { if (id === "sede") return SEDE; const l = lavori().find((x) => x.id === id); if (l) return l; const G = Object.values(D.giorni).find((x) => x.pid === id); return G ? { id, cli: G.cli, ogg: G.ogg, num: G.num, voci: [], via: "", tel: "" } : null; }
  function giornata(crea) {
    const l = lav(D.lav); if (!l) return null;
    const k = chiave(U.g, l.id); let G = D.giorni[k];
    if (!G) { G = { d: U.g, pid: l.id, cli: l.cli, ogg: l.ogg, num: l.num, ore: {}, fatto: "", fattoM: [], note: "", noteM: [], meteo: "", meteoSt: "" }; if (crea) D.giorni[k] = G; }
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
  /* cosa c'è di scritto e non ancora arrivato (st "c" = già pronto per partire) */
  function pezzi(G) {
    const v = (x) => x.st !== "m", p = [], n = Object.values(G.ore).filter((x) => x.h + x.s > 0 && v(x)).length;
    if (n) p.push(n === 1 ? "le ore di 1 operaio" : `le ore di ${n} operai`);
    if (G.fatto.trim() || G.fattoM.some(v)) p.push("i lavori fatti");
    if (G.meteo && G.meteoSt !== "m") p.push("il tempo");
    if (G.note.trim() || G.noteM.some(v)) p.push("le note");
    return p;
  }
  const pieno = (G) => Object.values(G.ore).some((x) => x.h + x.s > 0) || !!(G.fatto.trim() || G.note.trim() || G.meteo || G.fattoM.length || G.noteM.length);
  const nomeGiorno = (g) => (g === oggi() ? "oggi" : g === giornoPrima(1) ? "ieri" : g.slice(8) + "/" + g.slice(5, 7));
  function daMandare() {
    const L = Object.values(D.giorni).filter((G) => pezzi(G).length).sort((a, b) => a.d.localeCompare(b.d));
    if (!L.length) return [];
    if (L.length === 1) return pezzi(L[0]).concat(L[0].d !== U.g || L[0].pid !== D.lav ? [`tutto di ${L[0].cli}, ${nomeGiorno(L[0].d)}`] : []);
    return L.map((G) => G.cli + " (" + nomeGiorno(G.d) + ")");
  }
  function frase() {
    if (corso) return "Mando a Drive…";
    const p = daMandare(); if (!p.length) return D.ultimo ? "Tutto mandato, " + quando(D.ultimo) : "Niente da mandare";
    const aspetta = D.coda.length || Object.values(D.giorni).some((G) => G.vuole && pezzi(G).length);
    return "Da mandare: " + elenco(p) + (aspetta ? ". Parte da solo quando riapri l'app con il campo." : "");
  }
  /* le giornate vecchie si tolgono solo se sono arrivate tutte intere */
  function pulizia() { const lim = giornoPrima(TIENI); Object.keys(D.giorni).forEach((k) => { const G = D.giorni[k]; if (G.d < lim && !pezzi(G).length) delete D.giorni[k]; }); }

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
  const impronta = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
  /* prepara i file: uno per cantiere, con tutti i suoi giorni. Da qui in poi quel contenuto non cambia più. */
  function prepara(quali) {
    const per = {}; quali.filter((G) => pezzi(G).length).forEach((G) => (per[G.pid] = per[G.pid] || []).push(G));
    Object.values(per).forEach((L) => {
      L.sort((a, b) => a.d.localeCompare(b.d)); const u = L[L.length - 1], id = nid(), ore = [], note = [], giorni = [], ids = [], a = u.pid === "sede" ? "sede" : "p:" + u.pid, num = (v) => (v ? String(v).replace(".", ",") : "");
      const squad = squadra(null);
      L.forEach((G) => {
        Object.entries(G.ore).forEach(([k, x]) => { if (x.st || !(x.h + x.s > 0)) return; const o = squad.find((y) => y.k === k); x.st = "c"; ore.push({ id: x.id, d: G.d, op: (o && o.op) || x.op || "", opNome: x.nome, a, ore: num(x.h), str: num(x.s) }); });
        if (G.fatto.trim()) { G.fattoM.push({ id: nid(), t: G.fatto.trim() }); G.fatto = ""; } if (G.note.trim()) { G.noteM.push({ id: nid(), t: G.note.trim() }); G.note = ""; }
        G.fattoM.forEach((x) => { if (!x.st) { x.st = "c"; note.push({ id: x.id, d: G.d, t: x.t }); } });
        const nt = G.noteM.filter((x) => !x.st), g = { d: G.d, meteo: G.meteo && !G.meteoSt ? G.meteo : "", extra: nt.map((x) => x.t).join("\n") };
        nt.forEach((x) => { x.st = "c"; ids.push(x.id); }); if (g.meteo) G.meteoSt = "c"; if (g.meteo || g.extra) giorni.push(g); delete G.vuole;
      });
      if (!ore.length && !note.length && !giorni.length) return;
      ore.concat(note).forEach((x) => ids.push(x.id));
      const meta = { tipo: "cantiere-sg-cantiere", versione: 2, id, data: u.d, pid: u.pid, cantiere: [u.num, u.cli, u.ogg].filter(Boolean).join(" · ").replace(/[{}]/g, ""), ore: ore.length, misure: 0, foto: 0, note: note.length, giorni: giorni.length, inviato: new Date().toISOString() };
      const pulito = nn(u.cli).replace(/[^a-z0-9]+/g, "_").slice(0, 40) || "cantiere";
      D.coda.push({ nome: `cantiere_${u.d}_${pulito}_${id.slice(-8)}.json`, chiavi: L.map((G) => chiave(G.d, G.pid)), ids, testo: JSON.stringify({ meta, ore, misure: [], foto: [], note, giorni }) });
    });
    return salva();
  }
  /* arrivato: si segna solo quello che stava in quel file. Niente altro è in partenza per la stessa giornata, perché i file partono in fila. */
  function arrivato(f) {
    const j = JSON.parse(f.testo), id = new Set(f.ids);
    f.chiavi.forEach((k) => { const G = D.giorni[k]; if (!G) return; Object.values(G.ore).forEach((x) => { if (id.has(x.id)) x.st = "m"; }); G.fattoM.concat(G.noteM).forEach((x) => { if (id.has(x.id)) x.st = "m"; }); if (j.giorni.some((x) => x.d === G.d && x.meteo)) G.meteoSt = "m"; });
    D.coda = D.coda.filter((x) => x !== f); D.ultimo = new Date().toISOString(); salva();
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
      try { const x = await chiedi({ az: "manda", nome: f.nome, testo: f.testo }, null, 60000); if (x.impronta !== (await impronta(f.testo))) throw new Error("Su Drive è arrivato un file diverso: riprova."); arrivato(f); }
      catch (e) { male = e; if (e instanceof SenzaCampo) break; }
    }
    if (male) throw male;
    passo(2); D.dati = nuovi; D.presi = new Date().toISOString(); D.miei = D.miei.filter((n) => !nuovi.operai.some((o) => nn(o.nome) === nn(n))); if (!lav(D.lav)) D.lav = ""; if (!D.ultimo || file.length) D.ultimo = D.presi; pulizia(); salva(); passo(3);
  }
  const scrive = () => { const a = document.activeElement; return !!a && /^(TEXTAREA|INPUT)$/.test(a.tagName); };
  async function sincronizza() {
    const p = daMandare(), f = U.foglio = { t: "sinc", p, st: 0 };
    Object.values(D.giorni).forEach((G) => { if (pezzi(G).length) G.vuole = 1; }); salva(); disegna();
    if (corso) await corso;
    if (navigator.onLine === false) { f.st = "no"; f.err = ""; disegna(); return; }
    U.quieto = false;
    corso = invia(() => true, (n) => { f.st = n; if (n < 3) disegna(); }).catch((e) => { f.st = "no"; f.err = e instanceof SenzaCampo ? "" : e.message; });
    await corso; corso = null; disegna();
  }
  /* riaprendo l'app, o quando torna il campo: parte solo quello per cui si era già premuto «Sincronizza» */
  async function daSola() {
    if (corso || !colleg() || !installata() || navigator.onLine === false) return;
    const c = D.coda.length || Object.values(D.giorni).some((G) => G.vuole && pezzi(G).length);
    if (!c && Date.now() - new Date(D.presi || 0) < 3600000) return;
    U.quieto = true; /* se sta scrivendo in quella giornata si aspetta: il testo non deve partire a metà */
    corso = invia((G) => !!G.vuole && !(scrive() && G === giornata()), () => {}).catch((e) => { if (!(e instanceof SenzaCampo)) messaggio(e.message); });
    stato(); await corso; corso = null; if (U.foglio || scrive()) stato(); else disegna();
  }

  /* ===== 5. Schermate ===== */
  /* sull'iPhone l'app aggiunta alla schermata Home ha una memoria sua: in Safari si mostrano solo i passi per aggiungerla */
  const installata = () => navigator.standalone !== false;
  const testa = (t, s, ind) => (guaio ? `<div class="guaio" role="alert">${esc(guaio)}</div>` : "") + `<header>${ind ? `<button class="ind" data-a="${ind}">‹ Indietro</button>` : ""}<h1>${esc(t)}${s ? `<small>${esc(s)}</small>` : ""}</h1>${ind || U.v !== "oggi" || !colleg() ? "" : '<button class="b pic" data-a="giorni">Cambia giorno</button>'}</header>`;
  function piede(s) { return `<div class="piede">${s ? `<div class="sinc"><button class="b pieno largo" data-a="sinc">${ic("sinc")}Sincronizza</button><p id="stato" role="status">${esc(frase())}</p></div>` : ""}<nav>${[["oggi", "Oggi"], ["cant", "Cantieri"]].map(([v, t]) => { const on = U.v === v || (v === "cant" && U.v === "scheda"); return `<button data-a="vai" data-v="${v}" class="${on ? "on" : ""}"${on ? ' aria-current="page"' : ""}>${ic(v, 24)}${t}</button>`; }).join("")}</nav></div>`; }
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
  const scritti = (L) => L.map((x) => `<p class="gia">${esc(x.t)} ${ET[x.st] || ""}</p>`).join("");
  function pOggi() {
    const t = testa(U.g === oggi() ? "Oggi" : lungo(U.g).split(" ")[0], lungo(U.g)), l = lav(D.lav), av = U.g === oggi() ? "" : `<div class="altro">Stai scrivendo un altro giorno: ${esc(lungo(U.g).toLowerCase())}.</div>`;
    if (!l) return t + `<main>${av}<section class="car"><div class="tit"><h2>In quale cantiere sei?</h2></div>${elencoLavori()}</section></main>` + piede(true);
    const G = giornata(), S = squadra(G), tot = S.reduce((a, o) => a + oreDi(G, o.k).h + oreDi(G, o.k).s, 0), liberi = S.some((o) => !oreDi(G, o.k).st), bloccati = S.some((o) => oreDi(G, o.k).st);
    const testo = l.id === "sede" ? "" : `<section class="car"><div class="tit"><h2>Cosa avete fatto</h2></div>${scritti(G.fattoM)}<textarea data-t="fatto" aria-label="Cosa avete fatto" placeholder="${G.fattoM.length ? "Aggiungi altro" : "Es. gettato il massetto del bagno. Puoi dettare col microfono della tastiera."}">${esc(G.fatto)}</textarea>
      ${G.meteoSt ? `<p style="margin:10px 0 0">Tempo: ${esc(G.meteo)} ${ET[G.meteoSt]}</p>` : `<div class="chips" role="group" aria-label="Tempo">${["Sereno", "Nuvoloso", "Pioggia"].map((x) => `<button data-a="meteo" data-n="${x}" class="${G.meteo === x ? "on" : ""}" aria-pressed="${G.meteo === x}">${x}</button>`).join("")}</div>`}</section>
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
      <section class="car"><div class="tit"><h2>Voci del lavoro</h2><span style="color:var(--mute)">${l.voci.length}</span></div>${l.voci.map((v) => `<div class="rg"><span><b style="font-weight:600">${esc(v.d.startsWith(v.n) ? v.d : v.n + " " + v.d)}</b></span><span style="flex:none;color:var(--mute)">${esc(v.q)} ${esc(v.u)}</span></div>`).join("")}</section></main>` + piede(false);
  }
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
    if (f.t === "scollega") { const p = daMandare().length; h = `<h2>Togli il collegamento?</h2><p>${p ? "Ci sono giornate non ancora mandate: restano sul telefono, ma per mandarle dovrai incollare di nuovo il codice." : "Per mandare le prossime giornate dovrai incollare di nuovo il codice."}</p><div class="due"><button class="b" data-a="chiudi">Annulla</button><button class="b pieno" data-a="scollegaok">Togli</button></div>`; }
    if (f.t === "sinc") {
      const P = f.p, st = f.st;
      if (st === "no") h = `<h2>${f.err ? "Non è riuscito" : "Non c'è campo"}</h2><p>Non si perde niente: resta tutto sul telefono.</p><div class="pas no"><i>!</i><span><b>${f.err ? esc(f.err) : "Da mandare"}</b><small>${esc(elenco(daMandare())) || "Niente di nuovo da mandare"}</small></span></div><p style="margin-top:12px">${f.err ? "Premi di nuovo «Sincronizza» tra poco." : "Quando torna il campo riapri l'app: riprova da sola."}</p><button class="b pieno largo" data-a="chiudi">Ho capito</button>`;
      else h = `<h2>${st === 3 ? "Fatto" : "Sincronizzo…"}</h2>${pas(st, 0, 2, "Mando a Drive e controllo", st >= 2 ? (P.length ? "Arrivato: " + elenco(P) : "Non c'era niente di nuovo") : elenco(P) || "Niente di nuovo da mandare")}${pas(st, 2, 3, "Prendo i cantieri aggiornati", st === 3 ? `${lavori().length} cantieri, ${D.dati.operai.length} operai` : "Dal PC")}${st === 3 ? '<button class="b pieno largo" data-a="chiudi" style="margin-top:14px">Chiudi</button>' : ann("Nascondi")}`;
    }
    return `<div class="velo"><div class="fgl" role="dialog" aria-modal="true">${h}</div></div>`;
  }
  const pas = (st, da, a, t, s) => `<div class="pas ${st >= a ? "ok" : st >= da ? "fa" : ""}"><i>${st >= a ? "✓" : ""}</i><span><b>${t}</b><small>${esc(s)}</small></span></div>`;
  function disegna(su) {
    const m = $("#app main"), y = m ? m.scrollTop : 0, f = $(".fgl"), fy = f ? f.scrollTop : 0;
    $("#app").innerHTML = (!installata() ? pInstalla() : !colleg() || !D.dati ? pCollega() : { oggi: pOggi, cant: pCant, scheda: pScheda }[U.v]()) + foglio();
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
  const AZ = {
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
  $("#app").addEventListener("input", (e) => { const k = e.target.dataset.t; if (!k) return; const G = giornata(true), prima = guaio; G[k] = e.target.value; scritto(G); if (guaio !== prima) messaggio(guaio); stato(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && chiudibile()) AZ.chiudi(); if (e.key === "Enter" && e.target.id === "opn") AZ.operaiook(); });

  /* ===== 7. Avvio ===== */
  /* lasciata aperta la sera e ripresa la mattina: «Oggi» deve essere il giorno giusto */
  let aperto = oggi();
  function ritorno() { if (document.visibilityState !== "visible") return; if (oggi() !== aperto) { if (U.g === aperto) { U.g = oggi(); if (!chiudibile() || U.foglio.t !== "operaio") U.foglio = null; } aperto = oggi(); disegna(); } daSola(); }
  leggi(); disegna();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => { /* senza copia salvata l'app funziona lo stesso, ma solo con il campo */ });
  document.addEventListener("visibilitychange", ritorno); window.addEventListener("online", daSola); daSola();
})();
