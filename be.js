/* Site du solaire belge (v2) : lit data/donnees.json (fabriqué par belgique/site_be.py).
   Onglets : Prévision (demain + tout l'historique, modèle au choix, courbes à cocher), Résultats (comparatif des modèles et d'Elia), Comment lire. */
const $ = (id) => document.getElementById(id);
const etat = { d: null, langue: "fr", onglet: "prevision", periode: "60", modele: "BE9", modeleR: "BE9", du: "", au: "", jour: null, graphs: {},
  cases: { fourchette: true, reel: true, elia: true, elia_f: false, naif: false, autres: false }, vus: { BE9: true, BE14: true, BE15: true, Elia: true, Naif: true } };
const FR = () => etat.langue === "fr";
const t = (fr, en) => (FR() ? fr : en);
function lire(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function ecrire(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* sans effet */ } }
const nb = (x, d = 0) => (x == null || isNaN(x) ? "–" : x.toLocaleString(FR() ? "fr-FR" : "en-GB", { minimumFractionDigits: d, maximumFractionDigits: d }));
const pc = (x, d = 0) => (x == null || isNaN(x) ? "–" : nb(100 * x, d) + " %");
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const moy = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
const dateLongue = (j) => new Date(j + "T12:00:00").toLocaleDateString(FR() ? "fr-FR" : "en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const court = (j) => new Date(j + "T12:00:00").toLocaleDateString(FR() ? "fr-FR" : "en-GB", { day: "numeric", month: "short", year: j.slice(0, 4) === (etat.d.demain || "").slice(0, 4) ? undefined : "numeric" });
const signe = (x) => (x == null || isNaN(x) ? "–" : x < 0 ? `<span class="bon">${pc(x, 1)}</span>` : `<span class="mauvais">+${pc(x, 1)}</span>`);
const couleur = (m) => css("--m-" + m);
const jours = () => Object.keys(etat.d.jours).sort();
const MODELES = () => etat.d.modeles;
const DESCR = {
  BE9: ["modèle principal", "main model"],
  BE14: ["modèle en observation", "model under observation"],
  BE15: ["modèle en observation", "model under observation"],
};
function heures(X) {
  if (X.t) return X.t;
  const out = [];
  for (let i = X.i0; i < X.i0 + X.reel.length; i++) out.push(String(Math.floor(i / 4)).padStart(2, "0") + ":" + String((i % 4) * 15).padStart(2, "0"));
  return out;
}

/* ------------------------------------------------------------ graphique */
function graphique(id, labels, S) {
  if (etat.graphs[id]) etat.graphs[id].destroy();
  const ds = [], ligne = (label, data, c, o = {}) => ds.push({ label, data, borderColor: c, borderWidth: 2, pointRadius: 0, fill: false, tension: 0.25, ...o });
  const bande = (cle, haut, bas, fond) => { ds.push({ label: cle + "_h", data: haut, borderWidth: 0, pointRadius: 0, fill: "+1", backgroundColor: fond, tension: 0.25 }); ds.push({ label: cle + "_b", data: bas, borderWidth: 0, pointRadius: 0, fill: false, tension: 0.25 }); };
  if (S.eliaF) bande("elia", S.eliaF[1], S.eliaF[0], css("--bande-elia"));
  if (S.nousF) bande("nous", S.nousF[1], S.nousF[0], css("--bande-nous"));
  (S.autres || []).forEach(([m, d]) => ligne(m, d, couleur(m), { borderWidth: 1.4 }));
  if (S.naif) ligne(t("Repère naïf", "Naive"), S.naif, css("--s-naif"), { borderDash: [2, 3], borderWidth: 1.6 });
  if (S.elia) ligne("Elia", S.elia, css("--s-elia"), { borderDash: [6, 4] });
  if (S.nous) ligne(S.nous[0], S.nous[1], couleur(S.nous[0]), { borderWidth: 2.8 });
  if (S.reel) ligne(t("Production réelle", "Actual output"), S.reel, css("--s-reel"), { tension: 0.15 });
  const noms = { nous_h: t("notre fourchette haute", "our upper band"), nous_b: t("notre fourchette basse", "our lower band"), elia_h: t("fourchette haute d'Elia", "Elia upper band"), elia_b: t("fourchette basse d'Elia", "Elia lower band") };
  etat.graphs[id] = new Chart($(id), {
    type: "line", data: { labels, datasets: ds },
    options: {
      responsive: true, maintainAspectRatio: false, animation: false, interaction: { mode: "index", intersect: false },
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ${noms[c.dataset.label] || c.dataset.label} : ${nb(c.parsed.y)} MW` } } },
      scales: {
        x: { grid: { color: css("--grid") }, ticks: { color: css("--muted"), maxTicksLimit: 12 } },
        y: { beginAtZero: true, grid: { color: css("--grid") }, ticks: { color: css("--muted"), callback: (v) => nb(v) }, title: { display: true, text: "MW", color: css("--muted") } },
      },
    },
  });
}

/* ------------------------------------------------------------ tableau des valeurs (par heure ou par quart d'heure) */
function afficherValeurs(X, m, aReel, aElia, autres) {
  const L = heures(X), parH = etat.pas !== "q", P = X.m[m];
  aReel = aReel && X.reel.filter((v) => v != null).length > X.reel.length / 2;         // journée à peine commencée : pas de colonnes vides
  $("v-titre").textContent = parH ? t("Les valeurs, heure par heure", "The figures, hour by hour") : t("Les valeurs, quart d'heure par quart d'heure", "The figures, by quarter-hour");
  $("v-pas").setAttribute("aria-label", t("Pas du tableau", "Table time step"));
  $("v-pas").innerHTML = [["h", t("Par heure", "Hourly")], ["q", t("Par quart d'heure", "Quarter-hourly")]].map(([k, n]) => `<button type="button" data-p="${k}" aria-pressed="${(k === "h") === parH}">${n}</button>`).join("");
  $("v-pas").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { etat.pas = b.dataset.p; ecrire("pas_be", etat.pas); afficherValeurs(X, m, aReel, aElia, autres); $("v-pas").querySelector(`[data-p="${etat.pas}"]`).focus(); }));
  const C = [];
  if (aReel) C.push({ nom: t("Réel", "Actual"), c: "--s-reel", v: X.reel, cls: "reel" });
  C.push({ nom: m, c: `--m-${m}`, v: P.q50, cls: "fort" });
  if (aReel) C.push({ nom: t("Écart", "Gap"), ecart: true });
  C.push({ nom: t("Fourchette", "Range"), bande: true });
  autres.forEach((k) => C.push({ nom: k, c: `--m-${k}`, v: X.m[k].q50 }));
  if (aElia) C.push({ nom: "Elia", c: "--s-elia", v: X.e50 });
  if (X.nv) C.push({ nom: t("Naïf", "Naive"), c: "--s-naif", v: X.nv });
  // un groupe = une ligne ; les quarts d'heure absents des données sont ceux de la nuit (production nulle) : une heure compte toujours 4 quarts
  let G = [];
  L.forEach((h, i) => { if (parH && G.length && L[G[G.length - 1][0]].slice(0, 2) === h.slice(0, 2)) G[G.length - 1].push(i); else G.push([i]); });
  const moy = (a, g) => (g.some((i) => a[i] == null) ? null : g.reduce((s, i) => s + a[i], 0) / (parH ? 4 : 1));
  const plus = (d, dec = 0) => (d == null || isNaN(d) ? "–" : (Number(d.toFixed(dec)) > 0 ? "+" : "") + nb(Number(d.toFixed(dec)) || 0, dec));
  const jour = G.map((i) => C.some((c) => c.v && moy(c.v, i) >= 0.5) || moy(P.q90, i) >= 0.5);   // de la première à la dernière ligne avec du soleil
  if (jour.includes(true)) G = G.slice(jour.indexOf(true), jour.lastIndexOf(true) + 1);
  const cellule = (c, i) => {
    if (c.bande) return `<td class="faible">${nb(moy(P.q10, i))} – ${nb(moy(P.q90, i))}</td>`;
    if (c.ecart) { const r = moy(X.reel, i); return `<td class="faible">${plus(r == null ? null : moy(P.q50, i) - r)}</td>`; }
    return `<td class="${c.cls || ""}">${nb(moy(c.v, i))}</td>`;
  };
  const gwh = (a) => (a.some((v) => v == null) ? null : a.reduce((s, v) => s + v, 0) / 4000), reel = aReel ? gwh(X.reel) : null;
  const total = (c) => (c.bande ? "" : c.ecart ? plus(reel == null ? null : gwh(P.q50) - reel, 1) : nb(gwh(c.v), 1));
  $("v-table").innerHTML = `<thead><tr><th>${t("Heure", "Time")}</th>${C.map((c) => `<th>${c.c ? `<span class="pastille-m" style="color:var(${c.c})"></span>` : ""}${c.nom}</th>`).join("")}</tr></thead>`
    + `<tbody>${G.map((g) => `<tr><td>${parH ? L[g[0]].slice(0, 2) + t(" h", ":00") : L[g[0]]}</td>${C.map((c) => cellule(c, g)).join("")}</tr>`).join("")}</tbody>`
    + `<tfoot><tr><td>GWh</td>${C.map((c) => `<td>${total(c)}</td>`).join("")}</tr></tfoot>`;
  $("v-note").textContent = (parH ? t("En MW, moyenne sur l'heure (12 h = de 12 h à 13 h).", "In MW, hourly average (12:00 = from 12:00 to 13:00).") : t("En MW, par quart d'heure.", "In MW, by quarter-hour."))
    + (aReel ? t(` Écart = ${m} moins le réel.`, ` Gap = ${m} minus actual.`) : "");
}

/* ------------------------------------------------------------ onglet Prévision */
function modeleDuJour(X) {
  if (X.m[etat.modele]) return etat.modele;
  return X.m[X.principal] ? X.principal : MODELES().find((m) => X.m[m]);
}
function afficherPrevision() {
  const J = jours();
  if (!etat.jour || !etat.d.jours[etat.jour]) etat.jour = etat.d.demain && etat.d.jours[etat.d.demain] ? etat.d.demain : J[J.length - 1];
  const j = etat.jour, X = etat.d.jours[j], m = modeleDuJour(X), P = X.m[m];
  $("j-date").min = J[0]; $("j-date").max = J[J.length - 1]; $("j-date").value = j;
  $("j-demain").textContent = t("Revenir à demain", "Back to tomorrow");
  $("j-prec").disabled = j === J[0]; $("j-suiv").disabled = j === J[J.length - 1];
  $("j-demain").hidden = j === etat.d.demain;
  const direct = P.src === "direct";
  const tardif = P.src === "tardif";
  $("j-badge").textContent = direct ? t("Prévu en direct", "Live forecast") : tardif ? t("Calculé après 10 h", "Computed after 10 am") : "";
  $("j-badge").hidden = !direct && !tardif;
  $("d-titre").textContent = (j === etat.d.demain ? t("Demain : production solaire du ", "Tomorrow: solar output on ") : t("Production solaire du ", "Solar output on ")) + dateLongue(j);
  const maj = etat.d.maj.split(" "), le = P.le || X.calcule_le;                       // heure de calcul du modèle montré
  $("maj").textContent = le && (direct || tardif)
    ? t(`Prévision calculée le ${court(le.slice(0, 10))} à ${le.slice(11).replace(":", " h ")}, ${tardif ? "après" : "avant"} l'heure limite de 10 h`, `Forecast computed on ${court(le.slice(0, 10))} at ${le.slice(11)}, ${tardif ? "after" : "before"} the 10 am deadline`)
    : t(`Site mis à jour le ${court(maj[0])} à ${maj[1].replace(":", " h ")}`, `Site updated on ${court(maj[0])} at ${maj[1]}`);
  const al = [];
  if (tardif) al.push(t("Prévision calculée après 10 h : elle n'est pas comptée dans les scores.", "Forecast computed after 10 am: not counted in the scores."));
  if ((direct || tardif) && X.secours && m === X.principal) al.push(t(`${m} n'a pas pu être calculé pour ce jour : c'est la prévision de secours qui est montrée.`, `${m} could not be computed for this day: the backup forecast is shown.`));
  if (m !== "BE9") al.push(t(`${m} est en observation : la prévision officielle du site est BE9.`, `${m} is under observation: the site's official forecast is BE9.`));
  $("d-alerte").hidden = !al.length; $("d-alerte").textContent = al.join(" ");
  // choix du modèle
  $("d-modele").setAttribute("aria-label", t("Notre modèle", "Our model"));
  $("d-menu-titre").innerHTML = `<span class="choix-titre">${t("Modèle", "Model")}</span><span class="puce-modele"><i style="color:var(--m-${m})"></i>${m}</span><span class="chevron" aria-hidden="true">▾</span>`;
  $("d-modele").innerHTML = MODELES().map((k) => `<button type="button" class="be-choix" data-m="${k}" aria-pressed="${k === m}" ${X.m[k] ? "" : `disabled title="${t("pas de prévision pour ce jour", "no forecast for this day")}"`}><i style="color:var(--m-${k})"></i><b>${k}</b> <span class="be-descr">${t(...DESCR[k])}</span></button>`).join("");
  $("d-modele").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { etat.modele = b.dataset.m; $("d-menu").open = false; afficherPrevision(); $("d-menu-titre").focus(); }));
  // courbes à cocher
  const aReel = X.reel.some((v) => v != null), aElia = X.e50.some((v) => v != null), autres = MODELES().filter((k) => k !== m && X.m[k]);
  const eliaNom = X.elia_src === "matin" ? t("Prévision d'Elia (matin)", "Elia's forecast (morning)") : X.elia_src && X.elia_src !== "11h" ? t(`Prévision d'Elia (veille, ${X.elia_src.replace(":", " h ")})`, `Elia's forecast (day before, ${X.elia_src})`) : t("Prévision d'Elia (veille, 11 h)", "Elia's forecast (day before, 11 am)");
  const C = [
    ["fourchette", `<i class="bande" style="background:var(--bande-nous)"></i>${t("Notre fourchette", "Our range")}`, true],
    ["reel", `<i style="color:var(--s-reel)"></i>${t("Production réelle", "Actual output")}`, aReel],
    ["elia", `<i class="tirets" style="color:var(--s-elia)"></i>${eliaNom}`, aElia],
    ["elia_f", `<i class="bande" style="background:var(--bande-elia)"></i>${t("Fourchette d'Elia", "Elia's range")}`, aElia],
    ["naif", `<i style="color:var(--s-naif)"></i>${t("Repère naïf (la veille)", "Naive benchmark (day before)")}`, !!X.nv],
    ["autres", `${autres.map((k) => `<i style="color:var(--m-${k})"></i>`).join("")}${autres.length ? autres.map((k) => t(`Notre prévision ${k}`, `Our ${k} forecast`)).join(", ") : t("Notre autre modèle", "Our other model")}`, autres.length > 0],
  ];
  $("etiq-courbes").textContent = t("Afficher", "Show");
  $("d-cases").innerHTML = C.map(([k, l, ok]) => `<label class="be-case${ok ? "" : " inactif"}"><input type="checkbox" data-c="${k}" ${etat.cases[k] && ok ? "checked" : ""} ${ok ? "" : "disabled"}>${l}</label>`).join("");
  $("d-cases").querySelectorAll("input").forEach((i) => i.addEventListener("change", () => { etat.cases[i.dataset.c] = i.checked; ecrire("cases_be", JSON.stringify(etat.cases)); afficherPrevision(); }));
  const c = etat.cases;
  graphique("d-graph", heures(X), {
    nous: [m, P.q50], nousF: c.fourchette ? [P.q10, P.q90] : null,
    reel: c.reel && aReel ? X.reel : null, elia: c.elia && aElia ? X.e50 : null, eliaF: c.elia_f && aElia ? [X.e10, X.e90] : null,
    autres: c.autres ? autres.map((k) => [k, X.m[k].q50]) : [], naif: c.naif && X.nv ? X.nv : null,
  });
  $("d-note").textContent = t("Heures de Bruxelles, au quart d'heure. La fourchette contient la production 8 fois sur 10. Utilisez ‹ ›, les flèches du clavier ou le calendrier pour remonter les jours.",
    "Brussels time, quarter-hourly. The range should contain actual output 8 times out of 10. Use ‹ ›, the arrow keys or the calendar to browse past days.");
  afficherValeurs(X, m, aReel, aElia, autres);
  // tuiles : chaque prévision avec son erreur (comme le site du prix)
  const L = heures(X), s = X.s || {};
  const pct = (k) => (s[k] ? s[k].rmse / X.r_moy : null);
  const ecart = (k, ref) => (s[k] && s[ref] ? s[k].rmse / s[ref].rmse - 1 : null);
  const pic = (q) => { let ip = 0; q.forEach((v, i) => { if (v > q[ip]) ip = i; }); return ip; };
  const energie = (q) => q.reduce((a, v) => a + (v || 0), 0) / 4000;
  const blocErreur = (k) => {
    const titre = `<div class="petit">${t("Erreur moyenne", "Average error")} <span class="err-pas">${t("au quart d'heure", "per quarter-hour")}</span></div>`;
    if (X.m[k] && X.m[k].src === "tardif") return `<div class="bloc-erreur">${titre}<div class="err-attente">${t("Non notée : calculée après 10 h.", "Not scored: computed after 10 am.")}</div></div>`;
    if (!s[k]) return `<div class="bloc-erreur">${titre}<div class="err-attente">${t("Calculée dès que la production réelle est connue (le lendemain).", "Computed once actual output is known (the day after).")}</div></div>`;
    const d = [`<span>${t("soit", "i.e.")} ${pc(pct(k), 1)} ${t("de la production moyenne", "of average output")}</span>`];
    if (k !== "Elia" && s.Elia) d.push(`<span>${t("contre Elia :", "vs Elia:")} ${signe(ecart(k, "Elia"))}</span>`);
    if (k !== "Naif" && s.Naif) d.push(`<span>${t("contre le repère naïf :", "vs naive benchmark:")} ${signe(ecart(k, "Naif"))}</span>`);
    return `<div class="bloc-erreur">${titre}<div class="valeur erreur">${nb(s[k].rmse)} <small>MW</small></div><div class="err-detail">${d.join("")}</div></div>`;
  };
  // Elia tant qu'il n'y a pas de note : écart avec notre prévision
  const blocContre = (q) => {
    const e = energie(q), n = energie(P.q50), d = e - n, pr = n > 0.05 ? Math.abs(d) / n : null, ip = pic(P.q50);
    const mot = d < 0 ? t("de moins que", "less than") : t("de plus que", "more than");
    return `<div class="bloc-erreur"><div class="petit">${t("Par rapport à", "Compared with")} ${m}</div><div class="valeur erreur">${d > 0 ? "+" : ""}${nb(d, 1)} <small>GWh</small></div><div class="err-detail">`
      + (pr != null ? `<span>${t("soit", "i.e.")} ${pc(pr)} ${mot} ${m}</span>` : "")
      + (q === X.e50 && X.e10[ip] != null ? `<span>${t("sa fourchette au pic :", "its range at peak:")} <span style="white-space:nowrap">${nb(X.e10[ip])} – ${nb(X.e90[ip])} MW</span></span>` : "") + `</div></div>`;
  };
  // fourchette au pic : une barre avec toutes les prévisions placées dessus
  const blocPic = () => {
    const ip = pic(P.q50), bas = P.q10[ip], haut = P.q90[ip];
    const V = [m, ...autres].map((k) => [k, X.m[k].q50[ip], `var(--m-${k})`]);
    if (aElia && X.e50[ip] != null) V.push(["Elia", X.e50[ip], "var(--s-elia)"]);
    const max = Math.max(haut, ...V.map((v) => v[1]), 1) * 1.05, x = (v) => (100 * v / max).toFixed(1) + "%";
    const place = (v) => (v < bas ? t("sous la fourchette", "below range") : v > haut ? t("au-dessus", "above range") : "");
    return `<div class="tuile fourchette-pic"><div class="libelle">${t("Fourchette au moment du pic", "Range at peak time")} (${L[ip]})</div><div class="valeur">${nb(bas)} – ${nb(haut)} <small>MW</small></div>`
      + `<div class="jauge" aria-hidden="true"><span class="jauge-bande" style="left:${x(bas)};width:${x(haut - bas)}"></span>${V.slice().reverse().map(([, v, c]) => `<i style="left:${x(v)};background:${c}"></i>`).join("")}</div>`
      + `<div class="jauge-echelle" aria-hidden="true"><span>0</span><span>${nb(max)} MW</span></div>`
      + `<ul class="jauge-liste">${V.map(([k, v, c]) => `<li><span class="pastille-m" style="color:${c}"></span>${k}${place(v) ? ` <small>${place(v)}</small>` : ""}<b>${nb(v)} MW</b></li>`).join("")}</ul>`
      + `<div class="detail">${t("La production devrait tomber dans cette fourchette 8 fois sur 10.", "Output should fall in this range 8 times out of 10.")}</div></div>`;
  };
  // dernier jour mesuré : ce qui a été produit et l'erreur de chacun
  const blocDernier = () => {
    const jd = jours().filter((k) => k < j && etat.d.jours[k].s).pop(); if (!jd) return "";
    const Y = etat.d.jours[jd], R = [...MODELES().map((k) => [k, `var(--m-${k})`]), ["Elia", "var(--s-elia)"]].filter(([k]) => Y.s[k]);
    return `<div class="tuile modele"><div class="libelle"><span class="pastille" style="color:var(--s-reel)"></span>${t("Dernier jour mesuré", "Last measured day")} : ${court(jd)}</div>`
      + `<div class="duo-valeurs"><div><div class="petit">${t("PRODUCTION RÉELLE", "ACTUAL OUTPUT")}</div><div class="valeur">${nb(Y.r_gwh, 1)} <small>GWh</small></div></div>`
      + `<div class="bloc-erreur"><div class="petit">${t("Erreur moyenne ce jour-là", "Average error that day")}</div><ul class="jauge-liste">${R.map(([k, c]) => `<li><span class="pastille-m" style="color:${c}"></span>${k}<b>${nb(Y.s[k].rmse)} MW</b></li>`).join("")}</ul></div></div></div>`;
  };
  const tuile = (cls, titre, nom, coul, q, k) => {
    const ip = pic(q);
    return `<div class="tuile modele ${cls}">${titre ? `<h3 class="titre-prevision">${titre}</h3>` : ""}<div class="libelle"><span class="pastille" style="color:${coul}"></span>${nom}</div>`
      + `<div class="duo-valeurs"><div><div class="petit">${t("ÉNERGIE SUR LA JOURNÉE", "ENERGY OVER THE DAY")}</div><div class="valeur">${nb(energie(q), 1)} <small>GWh</small></div><div class="petit">${t("pic", "peak")} ${nb(q[ip])} MW ${t("à", "at")} ${L[ip]}</div></div>`
      + (k === "contre" ? blocContre(q) : k ? blocErreur(k) : "") + `</div></div>`;
  };
  let tu = tuile("principal", t("Notre prévision", "Our forecast"), m, `var(--m-${m})`, P.q50, m);
  if (aElia) tu += tuile("", "", eliaNom, "var(--s-elia)", X.e50, X.elia_src === "11h" && s.Elia ? "Elia" : "contre");
  if (X.nv) tu += tuile("", "", t("Repère naïf : la veille", "Naive benchmark: day before"), "var(--s-naif)", X.nv, s.Naif ? "Naif" : "contre");
  if (aReel && X.s) tu += tuile("", "", t("Production réelle", "Actual output"), "var(--s-reel)", X.reel, null);
  if (!X.s && !X.nv) tu += blocDernier();
  if (!X.s) tu += blocPic();
  $("d-tuiles").innerHTML = tu;
  // tableau du jour : tous nos modèles, Elia et le repère naïf
  $("d-table-titre").textContent = t("Comparatif des erreurs du jour", "Error comparison for the day");
  if (!X.s) {
    $("d-table").innerHTML = ""; $("d-table-note").textContent = t("La production réelle n'est pas encore connue : les scores seront calculés le lendemain matin.", "Actual output is not known yet: scores will be computed the next morning.");
    return;
  }
  const lignes = MODELES().filter((k) => s[k]).map((k) => [k, k, `var(--m-${k})`]);
  if (s.Elia) lignes.push(["Elia", t("Elia (veille, 11 h)", "Elia (day before, 11 am)"), "var(--s-elia)"]);
  if (s.Naif) lignes.push(["Naif", t("Repère naïf (la veille)", "Naive (day before)"), "var(--s-naif)"]);
  $("d-table").innerHTML = `<thead><tr><th></th><th class="nombre">${t("Erreur moyenne (MW)", "Average error (MW)")}</th><th class="nombre">${t("Erreur en %", "Error in %")}</th><th class="nombre">${t("Contre Elia", "vs Elia")}</th><th class="nombre">${t("Contre le repère naïf", "vs naive")}</th><th class="nombre">${t("Note de la fourchette", "Range score")}</th><th class="nombre">${t("Dans la fourchette", "Inside range")}</th><th class="nombre">${t("Énergie (GWh)", "Energy (GWh)")}</th></tr></thead><tbody>`
    + lignes.map(([k, n, c]) => { const v = s[k]; return `<tr class="${k === m ? "choisi" : ""}"><td><span class="pastille-m" style="color:${c}"></span>${n}${X.m[k] && X.m[k].src === "direct" ? ` <small style="color:var(--muted)">${t("direct", "live")}</small>` : ""}</td><td class="nombre">${nb(v.rmse)}</td><td class="nombre">${pc(pct(k), 1)}</td><td class="nombre">${k !== "Elia" && s.Elia ? signe(ecart(k, "Elia")) : ""}</td><td class="nombre">${k !== "Naif" && s.Naif ? signe(ecart(k, "Naif")) : ""}</td><td class="nombre">${v.wink != null ? nb(v.wink) : "–"}</td><td class="nombre">${v.couv != null ? pc(v.couv) : "–"}</td><td class="nombre">${nb(v.gwh, 1)}</td></tr>`; }).join("")
    + `<tr><td><span class="pastille-m" style="color:var(--s-reel)"></span>${t("Production réelle", "Actual output")}</td><td></td><td></td><td></td><td></td><td></td><td></td><td class="nombre">${nb(X.r_gwh, 1)}</td></tr></tbody>`;
  $("d-table-note").textContent = t("Erreur moyenne : écart typique entre la prévision et la production réelle (RMSE). Erreur en % : rapportée à la production moyenne entre le lever et le coucher du soleil. « Contre » : en vert quand l'erreur est plus petite. Repère naïf : on prévoit pour demain la production d'aujourd'hui, quart d'heure par quart d'heure (il est un peu avantagé : aujourd'hui n'est pas fini à 10 h). Il n'a pas de fourchette.",
    "Average error: typical gap between forecast and actual output (RMSE). Error in %: relative to average output between sunrise and sunset. “vs”: green when the error is smaller. Naive benchmark: tomorrow = today, quarter-hour by quarter-hour (slightly favoured: today is not over at 10 am). It has no range.");
}

/* ------------------------------------------------------------ onglet Résultats */
const PERIODES = [["30", ["30 derniers jours", "Last 30 days"]], ["60", ["2 derniers mois", "Last 2 months"]], ["avril", ["Depuis avril 2026", "Since April 2026"]], ["direct", ["En direct seulement", "Live only"]], ["perso", ["Période personnalisée", "Custom period"]]];
function joursPeriode(p) {
  const J = jours().filter((j) => etat.d.jours[j].s && etat.d.jours[j].s.Elia && !(Object.values(etat.d.jours[j].m).some((x) => x.src === "tardif") && !Object.values(etat.d.jours[j].m).some((x) => x.src === "direct")));
  if (p === "direct") { const D = J.filter((j) => Object.values(etat.d.jours[j].m).some((x) => x.src === "direct")); D.direct = true; return D; }   // direct : chaque modèle jugé sur ses seules prévisions en direct
  if (p === "tout") return J;
  if (p === "perso") {                                                              // bornes incluses, remises dans l'ordre ; case vide = pas de borne
    const [a, b] = etat.du && etat.au && etat.du > etat.au ? [etat.au, etat.du] : [etat.du, etat.au];
    return J.filter((j) => (!a || j >= a) && (!b || j <= b));
  }
  if (p === "avril") return J.filter((j) => j >= "2026-04-04");
  return J.slice(-Number(p));
}
function resume(J, m) {
  const K = J.filter((j) => etat.d.jours[j].s[m] && (!J.direct || etat.d.jours[j].m[m].src === "direct"));
  const S = K.map((j) => etat.d.jours[j].s), g = (k, q) => moy(S.map((s) => s[k][q]));
  const KN = K.filter((j) => etat.d.jours[j].s.Naif);
  return { n: K.length, jours: K, n_rmse: moy(KN.map((j) => etat.d.jours[j].s.Naif.rmse)), m_rmse_n: moy(KN.map((j) => etat.d.jours[j].s[m].rmse)), rmse: g(m, "rmse"), e_rmse: g("Elia", "rmse"), wink: g(m, "wink"), e_wink: g("Elia", "wink"), couv: g(m, "couv"), e_couv: g("Elia", "couv"),
    prod: moy(K.map((j) => etat.d.jours[j].r_moy)), gagnes: S.filter((s) => s[m].rmse < s.Elia.rmse).length };
}
function choisirPeriode(p) {
  if (p === "perso" && etat.periode !== "perso") {                                  // on part de la période affichée
    const T = joursPeriode("tout"), J = joursPeriode(etat.periode), K = J.length ? J : T;
    ["r-du", "r-au"].forEach((id) => { $(id).min = T[0]; $(id).max = T[T.length - 1]; });
    etat.du = $("r-du").value = K[0]; etat.au = $("r-au").value = K[K.length - 1];
  }
  etat.periode = p; afficherResultats();
  const b = document.querySelector(`#r-periode [data-p="${p}"]`); if (b) b.focus();
}
function afficherResultats() {
  $("r-intro").textContent = t("Chaque jour, nos prévisions sont comparées à la production réellement mesurée, et à la prévision officielle publiée la veille à 11 h par le gestionnaire du réseau belge (Elia). Plus l'erreur est petite, mieux c'est.",
    "Every day our forecasts are compared with measured production, and with the official forecast published the day before at 11 am by the Belgian grid operator (Elia). Lower error is better.");
  $("r-periode").innerHTML = PERIODES.map(([k, l]) => `<button type="button" data-p="${k}" aria-pressed="${etat.periode === k}">${t(...l)}</button>`).join("");
  $("r-periode").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { choisirPeriode(b.dataset.p); }));
  $("r-perso").hidden = etat.periode !== "perso";
  $("r-du-nom").textContent = t("Du", "From"); $("r-au-nom").textContent = t("au", "to");
  const J = joursPeriode(etat.periode);
  $("r-menu").hidden = !J.length;
  if (!J.length) {
    $("r-chiffres").innerHTML = `<div class="be-chiffre"><div class="sous">${etat.periode === "perso" ? t("Aucun jour noté entre ces deux dates.", "No scored day between these two dates.") : t("Pas encore de jour complet sur cette période : la production réelle d'un jour est connue le lendemain.", "No complete day yet for this period: actual output is known the day after.")}</div></div>`;
    $("r-menu").open = false; ["r-table", "r-mois", "r-cases", "r-menu-titre", "etiq-modeles"].forEach((id) => { $(id).innerHTML = ""; });
    $("r-note").textContent = ""; if (etat.graphs["r-ecarts"]) etat.graphs["r-ecarts"].destroy();
    return;
  }
  const dispo = MODELES().filter((k) => resume(J, k).n > 0);
  const vus = dispo.filter((k) => etat.vus[k]), choix = vus.length ? vus : dispo;             // modèle détaillé : le choisi, sinon le premier affiché
  const m = choix.includes(etat.modeleR) ? etat.modeleR : choix[0], R = resume(J, m);
  const rangs = vus.length ? vus : MODELES().some((k) => etat.vus[k]) ? [m] : [];             // aucun modèle coché n'existe sur la période : on montre le modèle détaillé
  $("r-chiffres").innerHTML =
    `<div class="be-chiffre"><div class="petit">${t("Erreur moyenne de", "Average error of")} ${m}</div><div class="grand">${nb(R.rmse)} <small>MW</small></div><div class="sous">${t("soit", "i.e.")} ${pc(R.rmse / R.prod, 1)} ${t("de la production moyenne de jour", "of average daytime output")}</div></div>`
    + `<div class="be-chiffre"><div class="petit">${t("Par rapport à Elia", "Compared with Elia")}</div><div class="grand">${signe(R.rmse / R.e_rmse - 1)}</div><div class="sous">${t("d'erreur (Elia :", "error (Elia:")} ${nb(R.e_rmse)} MW)</div></div>`
    + `<div class="be-chiffre"><div class="petit">${t("Par rapport au repère naïf", "Compared with the naive benchmark")}</div><div class="grand">${signe(R.m_rmse_n / R.n_rmse - 1)}</div><div class="sous">${t("d'erreur (repère naïf :", "error (naive:")} ${nb(R.n_rmse)} MW)</div></div>`
    + `<div class="be-chiffre"><div class="petit">${t("Fourchettes par rapport à Elia", "Ranges compared with Elia")}</div><div class="grand">${signe(R.wink / R.e_wink - 1)}</div><div class="sous">${t("sur la note de la fourchette", "on the range score")}</div></div>`
    + `<div class="be-chiffre"><div class="petit">${t("Jours où", "Days where")} ${m} ${t("bat Elia", "beats Elia")}</div><div class="grand">${R.gagnes} <small>/ ${R.n}</small></div><div class="sous">${pc(R.gagnes / R.n)} ${t("des jours", "of days")}</div></div>`;
  // comparatif des modèles (chacun sur ses jours, comparé à Elia sur les mêmes jours)
  $("r-comp-titre").textContent = t("Comparatif de nos modèles (cliquez sur une ligne pour le détail)", "Our models compared (click a row for details)");
  $("etiq-modeles").textContent = t("Modèles affichés", "Models shown");
  const noms = { Elia: "Elia", Naif: t("Repère naïf", "Naive benchmark") };
  const coches = [...MODELES(), "Elia", "Naif"].filter((k) => etat.vus[k] && (k in noms || dispo.includes(k)));
  $("r-menu-titre").textContent = coches.map((k) => noms[k] || k).join(", ") || t("Aucun", "None");
  $("r-cases").innerHTML = [...MODELES(), "Elia", "Naif"].map((k) => { const ok = k in noms || dispo.includes(k);
    return `<label class="be-case${ok ? "" : " inactif"}"${ok ? "" : ` title="${t("pas de prévision sur cette période", "no forecast for this period")}"`}><input type="checkbox" data-v="${k}" ${etat.vus[k] ? "checked" : ""} ${ok ? "" : "disabled"}><i style="color:var(--${k === "Elia" ? "s-elia" : k === "Naif" ? "s-naif" : "m-" + k})"></i>${noms[k] || k}</label>`; }).join("");
  $("r-cases").querySelectorAll("input").forEach((i) => i.addEventListener("change", () => {
    etat.vus[i.dataset.v] = i.checked; ecrire("vus_be14", JSON.stringify(etat.vus)); afficherResultats();
    const n = document.querySelector(`#r-cases [data-v="${i.dataset.v}"]`); if (n) n.focus();
  }));
  const KN = J.filter((j) => etat.d.jours[j].s.Naif);
  const RE = { n: J.length, rmse: moy(J.map((j) => etat.d.jours[j].s.Elia.rmse)), couv: moy(J.map((j) => etat.d.jours[j].s.Elia.couv)), prod: moy(J.map((j) => etat.d.jours[j].r_moy)),
    vsN: moy(KN.map((j) => etat.d.jours[j].s.Elia.rmse)) / moy(KN.map((j) => etat.d.jours[j].s.Naif.rmse)) - 1 };
  const RN = { n: KN.length, rmse: moy(KN.map((j) => etat.d.jours[j].s.Naif.rmse)), prod: moy(KN.map((j) => etat.d.jours[j].r_moy)),
    vsE: moy(KN.map((j) => etat.d.jours[j].s.Naif.rmse)) / moy(KN.map((j) => etat.d.jours[j].s.Elia.rmse)) - 1 };
  const td = (x) => `<td class="nombre">${x}</td>`;
  $("r-table").innerHTML = `<thead><tr><th>${t("Prévision", "Forecast")}</th><th class="nombre">${t("Jours", "Days")}</th><th class="nombre">${t("Erreur moyenne (MW)", "Average error (MW)")}</th><th class="nombre">${t("Erreur en %", "Error in %")}</th><th class="nombre">${t("Contre Elia", "vs Elia")}</th><th class="nombre">${t("Contre le repère naïf", "vs naive")}</th><th class="nombre">${t("Fourchettes contre Elia", "Ranges vs Elia")}</th><th class="nombre">${t("Dans la fourchette", "Inside range")}</th><th class="nombre">${t("Jours gagnés contre Elia", "Days won vs Elia")}</th></tr></thead><tbody>`
    + rangs.map((k) => { const r = resume(J, k); return `<tr class="cliquable ${k === m ? "choisi" : ""}" data-m="${k}" title="${t(...DESCR[k])}"><td><span class="pastille-m" style="color:var(--m-${k})"></span>${k}${k === "BE9" ? ` <small style="color:var(--muted)">${t("modèle principal", "main model")}</small>` : ` <small style="color:var(--muted)">${t("modèle en observation", "model under observation")}</small>`}</td>`
      + td(r.n) + td(nb(r.rmse)) + td(pc(r.rmse / r.prod, 1)) + td(signe(r.rmse / r.e_rmse - 1)) + td(signe(r.m_rmse_n / r.n_rmse - 1)) + td(signe(r.wink / r.e_wink - 1)) + td(pc(r.couv)) + td(`${r.gagnes} / ${r.n}`) + `</tr>`; }).join("")
    + (!etat.vus.Elia ? "" : `<tr><td><span class="pastille-m" style="color:var(--s-elia)"></span>Elia <small style="color:var(--muted)">${t("veille 11 h", "11 am")}</small></td>` + td(RE.n) + td(nb(RE.rmse)) + td(pc(RE.rmse / RE.prod, 1)) + td("") + td(signe(RE.vsN)) + td("") + td(pc(RE.couv)) + td("") + `</tr>`)
    + (RN.n && etat.vus.Naif ? `<tr><td><span class="pastille-m" style="color:var(--s-naif)"></span>${t("Repère naïf", "Naive benchmark")} <small style="color:var(--muted)">${t("la veille", "day before")}</small></td>` + td(RN.n) + td(nb(RN.rmse)) + td(pc(RN.rmse / RN.prod, 1)) + td(signe(RN.vsE)) + td("") + td("") + td("–") + td("") + `</tr>` : "")
    + `</tbody>`;
  $("r-table").querySelectorAll("tr[data-m]").forEach((tr) => tr.addEventListener("click", () => { etat.modeleR = tr.dataset.m; afficherResultats(); }));
  const nd = J.filter((j) => Object.values(etat.d.jours[j].m).some((x) => x.src === "direct")).length;
  const memes = rangs.every((k) => resume(J, k).n === J.length);
  $("r-note").textContent = t(`${J.length} jours, du ${court(J[0])} au ${court(J[J.length - 1])} : ${nd} prévus en direct, les autres refaits sur le passé comme si on était la veille au matin. ${memes ? "Tous les modèles, Elia et le repère naïf sont jugés sur les mêmes jours." : "Certains modèles ne couvrent pas toute la période (colonne « Jours ») : chacun est comparé à Elia et au repère naïf sur ses propres jours."} Erreur en % = erreur moyenne / production moyenne entre le lever et le coucher du soleil. Repère naïf : on prévoit pour demain la production d'aujourd'hui (même quart d'heure) ; il sert à mesurer ce que les modèles apportent.`,
    `${J.length} days, ${court(J[0])} to ${court(J[J.length - 1])}: ${nd} forecast live, the others replayed as if it were the morning before. ${memes ? "All models, Elia and the naive benchmark are scored on the same days." : "Some models do not cover the whole period (Days column): each is compared with Elia and the naive benchmark on its own days."} Error in % = average error / average output between sunrise and sunset. Naive benchmark: tomorrow = today (same quarter-hour); it measures what the models add.`);
  // barres : écart d'erreur avec Elia, modèle choisi
  $("r-barres-titre").textContent = t(`Chaque jour : erreur de ${m} moins erreur d'Elia (MW)`, `Each day: ${m}'s error minus Elia's (MW)`);
  $("r-barres-note").textContent = t("Sous zéro (vert), nous avons fait mieux qu'Elia ce jour-là ; au-dessus (rouge), moins bien. Cliquez sur une barre pour ouvrir le jour.", "Below zero (green) we beat Elia that day; above (red) we did worse. Click a bar to open the day.");
  if (etat.graphs["r-ecarts"]) etat.graphs["r-ecarts"].destroy();
  const K = R.jours, ec = K.map((j) => etat.d.jours[j].s[m].rmse - etat.d.jours[j].s.Elia.rmse);
  etat.graphs["r-ecarts"] = new Chart($("r-ecarts"), {
    type: "bar", data: { labels: K.map(court), datasets: [{ data: ec, backgroundColor: ec.map((x) => (x < 0 ? css("--bon") : css("--mauvais"))), borderWidth: 0 }] },
    options: { responsive: true, maintainAspectRatio: false, animation: false, plugins: { legend: { display: false }, tooltip: { callbacks: {
      title: (c) => dateLongue(K[c[0].dataIndex]),
      label: (c) => { const s = etat.d.jours[K[c.dataIndex]].s; return [` ${m} : ${nb(s[m].rmse)} MW`, ` Elia : ${nb(s.Elia.rmse)} MW`]; } } } },
      onClick: (e, el) => { if (el.length) { etat.jour = K[el[0].index]; etat.modele = m; location.hash = "#prevision"; } },
      scales: { x: { grid: { display: false }, ticks: { color: css("--muted"), maxTicksLimit: 12 } },
        y: { grid: { color: css("--grid") }, ticks: { color: css("--muted"), callback: (v) => nb(v) } } } },
  });
  // par mois, modèle choisi (tous les jours)
  $("r-mois-titre").textContent = t(`Par mois : ${m} contre Elia`, `By month: ${m} vs Elia`);
  const M = {};
  joursPeriode("tout").filter((j) => etat.d.jours[j].s[m]).forEach((j) => { (M[j.slice(0, 7)] = M[j.slice(0, 7)] || []).push(j); });
  $("r-mois").innerHTML = `<thead><tr><th>${t("Mois", "Month")}</th><th class="nombre">${t("Jours", "Days")}</th><th class="nombre">${t("Notre erreur (MW)", "Our error (MW)")}</th><th class="nombre">${t("Erreur d'Elia (MW)", "Elia's error (MW)")}</th><th class="nombre">${t("Contre Elia", "vs Elia")}</th><th class="nombre">${t("Contre le repère naïf", "vs naive")}</th><th class="nombre">${t("Fourchettes contre Elia", "Ranges vs Elia")}</th><th class="nombre">${t("Jours gagnés", "Days won")}</th></tr></thead><tbody>`
    + Object.keys(M).sort().reverse().map((k) => {
      const r = resume(M[k], m), nom = new Date(k + "-15").toLocaleDateString(FR() ? "fr-FR" : "en-GB", { month: "long", year: "numeric" });
      return `<tr><td>${nom}</td><td class="nombre">${r.n}</td><td class="nombre">${nb(r.rmse)}</td><td class="nombre">${nb(r.e_rmse)}</td><td class="nombre">${signe(r.rmse / r.e_rmse - 1)}</td><td class="nombre">${signe(r.m_rmse_n / r.n_rmse - 1)}</td><td class="nombre">${signe(r.wink / r.e_wink - 1)}</td><td class="nombre">${r.gagnes} / ${r.n}</td></tr>`;
    }).join("") + "</tbody>";
}

/* ------------------------------------------------------------ pied, onglets, réglages */
function pied() {
  const li = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.42v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z"></path></svg>';
  const mail = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M3 5.5h18v13H3z M3.5 6l8.5 7 8.5-7"></path></svg>';
  $("pied").innerHTML = `<div class="contact"><div class="contact-qui"><span class="contact-titre">Contact</span><span class="contact-nom">Julien Mollin</span></div><div class="contact-liens">`
    + `<a class="contact-lien linkedin" href="https://www.linkedin.com/in/julien-mollin/" target="_blank" rel="noopener" aria-label="LinkedIn : Julien Mollin">${li}<span>LinkedIn</span></a>`
    + `<a class="contact-lien" href="mailto:mollinjulien@gmail.com">${mail}<span>mollinjulien@gmail.com</span></a></div></div>`
    + `<p class="mentions">${t("Production mesurée et prévisions d'Elia : Elia Open Data. Aucune garantie : ces prévisions ne doivent pas servir à des décisions financières ou d'exploitation.",
      "Measured output and Elia's forecasts: Elia Open Data. No warranty: these forecasts must not be used for financial or operational decisions.")}</p>`;
}
function afficher() {
  document.querySelectorAll("[role=tab]").forEach((b) => { const on = b.dataset.onglet === etat.onglet; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; });
  document.querySelectorAll(".panneau").forEach((p) => { p.hidden = p.id !== etat.onglet; });
  if (etat.onglet === "prevision") afficherPrevision();
  else if (etat.onglet === "resultats") afficherResultats();
}
function toutAfficher() {
  document.documentElement.lang = etat.langue;
  $("langue").textContent = FR() ? "EN" : "FR";
  $("langue").setAttribute("aria-label", FR() ? "Switch to English" : "Passer en français");
  $("theme").setAttribute("aria-pressed", document.documentElement.dataset.theme === "dark");
  document.title = t("Prévision de la production solaire belge à J+1", "Belgian solar power forecast, day ahead");
  pied(); afficher();
}
function lireAncre() {
  const h = location.hash.slice(1);
  etat.onglet = ["resultats", "apropos"].includes(h) ? h : "prevision";
}
function demarrer() {
  etat.langue = lire("langue_be") || "fr";
  document.documentElement.dataset.theme = lire("theme_be2") || "light";            // mode clair par défaut (demande de Julien, 26/11/2026)
  etat.pas = lire("pas_be") || "h";
  try { Object.assign(etat.cases, JSON.parse(lire("cases_be") || "{}")); } catch (e) { /* réglages par défaut */ }
  try { Object.assign(etat.vus, JSON.parse(lire("vus_be14") || "{}")); } catch (e) { /* réglages par défaut */ }
  $("langue").addEventListener("click", () => { etat.langue = FR() ? "en" : "fr"; ecrire("langue_be", etat.langue); toutAfficher(); });
  $("theme").addEventListener("click", () => {
    document.documentElement.dataset.theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    ecrire("theme_be2", document.documentElement.dataset.theme); toutAfficher();
  });
  document.querySelectorAll("[role=tab]").forEach((b) => b.addEventListener("click", () => { location.hash = "#" + b.dataset.onglet; }));
  window.addEventListener("hashchange", () => { lireAncre(); afficher(); window.scrollTo(0, 0); });
  $("j-date").addEventListener("change", (e) => { if (etat.d.jours[e.target.value]) { etat.jour = e.target.value; afficherPrevision(); } });
  const pas = (k) => { const J = jours(), i = J.indexOf(etat.jour) + k; if (J[i]) { etat.jour = J[i]; afficherPrevision(); } };
  [["r-du", "du"], ["r-au", "au"]].forEach(([id, k]) => $(id).addEventListener("change", (e) => { etat[k] = e.target.value; afficherResultats(); }));
  ["r", "d"].forEach((x) => {
    document.addEventListener("click", (e) => { if (!e.composedPath().includes($(x + "-menu"))) $(x + "-menu").open = false; });
    $(x + "-menu").addEventListener("keydown", (e) => { if (e.key === "Escape") { $(x + "-menu").open = false; $(x + "-menu-titre").focus(); } });
  });
  $("j-prec").addEventListener("click", () => pas(-1));
  $("j-suiv").addEventListener("click", () => pas(1));
  $("j-demain").addEventListener("click", () => { etat.jour = etat.d.demain; afficherPrevision(); });
  document.addEventListener("keydown", (e) => {
    if (etat.onglet !== "prevision" || ["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement?.tagName)) return;
    if (e.key === "ArrowLeft") pas(-1); else if (e.key === "ArrowRight") pas(1);
  });
  document.querySelector(".identite").addEventListener("click", (e) => { e.preventDefault(); location.hash = "#prevision"; });
  fetch("data/donnees.json", { cache: "no-store" })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((d) => { etat.d = d; lireAncre(); toutAfficher(); })
    .catch(() => { document.querySelector("main").innerHTML = `<p class="carte">${t("Données indisponibles pour l'instant.", "Data unavailable for now.")}</p>`; });
}
document.addEventListener("DOMContentLoaded", demarrer);
