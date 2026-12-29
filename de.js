/* Partie 50Hertz du site (fichier du chat 50Hertz, 06/12/2026) : lit data/donnees_50hertz.json (fabriqué par allemagne/service_de.py).
   Même présentation que la partie belge (be.js), avec deux filières (éolien, solaire), l'heure limite de 15 h la veille et la prévision du gestionnaire 50Hertz
   (publiée vers 18 h la veille, sans fourchette) comme référence. Onglets : Prévision J+1, Résultats, API (27/12/2026 ; fichiers fabriqués par allemagne/api_de.py). */
const $ = (id) => document.getElementById(id);
const etat = { d: null, langue: "fr", onglet: "prevision", filiere: "eolien", periode: "60", modele: {}, modeleR: {}, du: "", au: "", jour: null, langage: "python", graphs: {},
  cases: { fourchette: true, reel: true, ges: true, op: true, naif: false, autres: false }, vus: { AP: true, SP: true, OP: true, Gestionnaire: true, Naif: true } };
const FR = () => etat.langue === "fr";
const t = (fr, en) => (FR() ? fr : en);
function lire(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function ecrire(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* sans effet */ } }
const nb = (x, d = 0) => (x == null || isNaN(x) ? "–" : x.toLocaleString(FR() ? "fr-FR" : "en-GB", { minimumFractionDigits: d, maximumFractionDigits: d }));
const pc = (x, d = 0) => (x == null || isNaN(x) ? "–" : nb(100 * x, d) + " %");
const css = (v) => getComputedStyle(document.body).getPropertyValue(v).trim();
const moy = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
const dateLongue = (j) => new Date(j + "T12:00:00").toLocaleDateString(FR() ? "fr-FR" : "en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const court = (j) => new Date(j + "T12:00:00").toLocaleDateString(FR() ? "fr-FR" : "en-GB", { day: "numeric", month: "short", year: j.slice(0, 4) === (etat.d.demain || "").slice(0, 4) ? undefined : "numeric" });
const signe = (x) => (x == null || isNaN(x) ? "–" : x < 0 ? `<span class="bon">${pc(x, 1)}</span>` : `<span class="mauvais">+${pc(x, 1)}</span>`);
const couleur = (m) => css("--m-" + m);
const F = () => etat.d.filieres[etat.filiere];
const jours = () => Object.keys(F().jours).sort();
const MODELES = () => F().modeles;
const EOL = () => etat.filiere === "eolien";
const DESCR_ = { principal: ["modèle principal", "main model"], obs: ["en observation", "under observation"] };
const DESCR = new Proxy({}, { get: (_, k) => DESCR_[k === F().principal ? "principal" : "obs"] });
// nom affiché : le modèle principal s'appelle « Notre prévision » (Julien, 22/12/2026) ; NOM en tête ou seul, DANS à l'intérieur d'une phrase
const NOM = (k) => (k === F().principal ? t("Notre prévision", "Our forecast") : k);
const DANS = (k) => (k === F().principal ? t("notre prévision", "our forecast") : k);
const GES = () => t("Prévision de 50Hertz (veille, 18 h)", "50Hertz forecast (day before, 6 pm)");
const OPN = () => t("Open-Predico (modèle public)", "Open-Predico (public model)");   // repère ajouté le 06/12/2026
const QUOI = () => (EOL() ? t("production éolienne", "wind output") : t("production solaire", "solar output"));

/* heures de Berlin de chaque quart d'heure (jours de changement d'heure compris), calculées depuis minuit UTC */
function heures(j, n) {
  const fmt = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" });
  const d = new Date(j + "T00:00:00Z"), off = (fmt.format(d).slice(0, 2) === "02" ? 2 : 1) * 3600e3;   // minuit à Berlin = 22 h ou 23 h UTC la veille
  const t0 = d.getTime() - off, out = [];
  for (let i = 0; i < n; i++) out.push(fmt.format(new Date(t0 + i * 900e3)));
  return out;
}
/* solaire : on coupe la nuit (une heure de marge avant le premier et après le dernier quart d'heure non nul) */
function fenetre(X) {
  if (EOL()) return [0, X.n];
  const series = [X.reel, X.e50, ...Object.values(X.m).flatMap((p) => [p.q50, p.q90]), ...(X.op ? [X.op.q50] : [])];
  let a = X.n, b = 0;
  series.forEach((s) => s.forEach((v, i) => { if (v > 0) { a = Math.min(a, i); b = Math.max(b, i + 1); } }));
  return a >= b ? [0, X.n] : [Math.max(0, a - 4), Math.min(X.n, b + 4)];
}

/* ------------------------------------------------------------ graphique */
function graphique(id, labels, S) {
  if (etat.graphs[id]) etat.graphs[id].destroy();
  const ds = [], ligne = (label, data, c, o = {}) => ds.push({ label, data, borderColor: c, borderWidth: 2, pointRadius: 0, fill: false, tension: 0.25, ...o });
  if (S.nousF) { ds.push({ label: "nous_h", data: S.nousF[1], borderWidth: 0, pointRadius: 0, fill: "+1", backgroundColor: css("--bande-nous"), tension: 0.25 }); ds.push({ label: "nous_b", data: S.nousF[0], borderWidth: 0, pointRadius: 0, fill: false, tension: 0.25 }); }
  (S.autres || []).forEach(([m, d]) => ligne(m, d, couleur(m), { borderWidth: 1.4 }));
  if (S.naif) ligne(t("Repère naïf", "Naive"), S.naif, css("--s-naif"), { borderDash: [2, 3], borderWidth: 1.6 });
  if (S.op) ligne("Open-Predico", S.op, css("--s-op"), { borderDash: [9, 3, 2, 3], borderWidth: 1.8 });
  if (S.ges) ligne("50Hertz", S.ges, css("--s-ges"), { borderDash: [6, 4] });
  if (S.nous) ligne(S.nous[0], S.nous[1], couleur(S.nous[0]), { borderWidth: 2.8 });
  if (S.reel) ligne(t("Production réelle", "Actual output"), S.reel, css("--s-reel"), { tension: 0.15 });
  const noms = { nous_h: t("notre fourchette haute", "our upper band"), nous_b: t("notre fourchette basse", "our lower band") };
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

/* ------------------------------------------------------------ filière */
function afficherFilieres() {
  const L = [["eolien", t("Éolien", "Wind"), '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 9.5 11 22.5h2L12 9.5" fill="currentColor" stroke-width="1"/><path d="M12 9V2.2M12 9l5.9 3.4M12 9l-5.9 3.4"/><circle cx="12" cy="9" r="1.4" fill="currentColor" stroke="none"/></svg>'],
    ["solaire", t("Solaire", "Solar"), '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/></svg>']];
  $("filiere").innerHTML = L.map(([k, n, ic]) => `<button type="button" data-f="${k}" aria-pressed="${etat.filiere === k}">${ic}${n}</button>`).join("");
  $("filiere").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
    etat.filiere = b.dataset.f; ecrire("filiere_de", etat.filiere); document.body.classList.toggle("solaire", !EOL());
    afficherFilieres(); afficher(); const n = document.querySelector(`#filiere [data-f="${etat.filiere}"]`); if (n) n.focus();
  }));
}

/* ------------------------------------------------------------ onglet Prévision */
function modeleDuJour(X) {
  const voulu = etat.modele[etat.filiere];
  if (X.m[voulu]) return voulu;
  return X.m[X.principal] ? X.principal : MODELES().find((m) => X.m[m]);
}
function afficherPrevision() {
  const J = jours();
  if (!etat.jour || !F().jours[etat.jour]) etat.jour = F().jours[etat.d.demain] ? etat.d.demain : J[J.length - 1];
  const j = etat.jour, X = F().jours[j], m = modeleDuJour(X), P = X.m[m];
  const [a, b] = fenetre(X), cp = (s) => (s ? s.slice(a, b) : s), L = heures(j, X.n).slice(a, b);
  $("j-date").min = J[0]; $("j-date").max = J[J.length - 1]; $("j-date").value = j;
  $("j-demain").textContent = t("Revenir à demain", "Back to tomorrow");
  $("j-prec").disabled = j === J[0]; $("j-suiv").disabled = j === J[J.length - 1];
  $("j-demain").hidden = j === etat.d.demain;
  const direct = P.src === "direct", tardif = P.src === "tardif";
  $("j-badge").textContent = direct ? t("Prévu en direct", "Live forecast") : tardif ? t("Calculé après 15 h", "Computed after 3 pm") : "";
  $("j-badge").hidden = !direct && !tardif;
  $("d-titre").textContent = (j === etat.d.demain ? t("Demain : ", "Tomorrow: ") : "") + (EOL() ? t("production éolienne du ", "wind output on ") : t("production solaire du ", "solar output on ")) + dateLongue(j);
  $("d-titre").textContent = $("d-titre").textContent.charAt(0).toUpperCase() + $("d-titre").textContent.slice(1);
  const maj = etat.d.maj.split(" ");
  $("maj").textContent = X.calcule_le && (direct || tardif)
    ? t(`Prévision calculée le ${court(X.calcule_le.slice(0, 10))} à ${X.calcule_le.slice(11).replace(":", " h ")}, ${tardif ? "après" : "avant"} l'heure limite de 15 h`, `Forecast computed on ${court(X.calcule_le.slice(0, 10))} at ${X.calcule_le.slice(11)}, ${tardif ? "after" : "before"} the 3 pm deadline`)
    : t(`Page mise à jour le ${court(maj[0])} à ${maj[1].replace(":", " h ")}`, `Page updated on ${court(maj[0])} at ${maj[1]}`);
  $("d-alerte").hidden = !tardif; $("d-alerte").textContent = tardif ? t("Prévision calculée après 15 h : elle n'est pas comptée dans les scores.", "Forecast computed after 3 pm: not counted in the scores.") : "";
  // choix du modèle
  $("d-menu").hidden = MODELES().length < 2;                       // un seul modèle montré depuis le 22/12/2026
  $("d-modele").setAttribute("aria-label", t("Notre modèle", "Our model"));
  $("d-menu-titre").innerHTML = `<span class="choix-titre">${t("Modèle", "Model")}</span><span class="puce-modele"><i style="color:var(--m-${m})"></i>${NOM(m)}</span><span class="chevron" aria-hidden="true">▾</span>`;
  $("d-modele").innerHTML = MODELES().map((k) => `<button type="button" class="be-choix" data-m="${k}" aria-pressed="${k === m}" ${X.m[k] ? "" : `disabled title="${t("pas de prévision pour ce jour", "no forecast for this day")}"`}><i style="color:var(--m-${k})"></i><b>${NOM(k)}</b> <span class="be-descr">${t(...DESCR[k])}</span></button>`).join("");
  $("d-modele").querySelectorAll("button").forEach((bt) => bt.addEventListener("click", () => { etat.modele[etat.filiere] = bt.dataset.m; $("d-menu").open = false; afficherPrevision(); $("d-menu-titre").focus(); }));
  // courbes à cocher
  const aReel = X.reel.some((v) => v != null), aGes = X.e50.some((v) => v != null), aNaif = X.nv.every((v) => v != null), autres = MODELES().filter((k) => k !== m && X.m[k]);
  const aOP = !!(X.op && X.op.q50.some((v) => v != null));
  const C = [
    ["fourchette", `<i class="bande" style="background:var(--bande-nous)"></i>${t("Notre fourchette", "Our range")}`, true],
    ["reel", `<i style="color:var(--s-reel)"></i>${t("Production réelle", "Actual output")}`, aReel],
    ["ges", `<i class="tirets" style="color:var(--s-ges)"></i>${GES()}`, aGes],
    ["op", `<i class="tirets" style="color:var(--s-op)"></i>${OPN()}`, aOP],
    ["naif", `<i style="color:var(--s-naif)"></i>${t("Repère naïf (la veille)", "Naive benchmark (day before)")}`, aNaif],
    ["autres", `${autres.map((k) => `<i style="color:var(--m-${k})"></i>`).join("")}${t("Notre autre modèle", "Our other model")}`, autres.length > 0],
  ].filter(([k]) => k !== "autres" || MODELES().length > 1);
  $("etiq-courbes").textContent = t("Afficher", "Show");
  $("d-cases").innerHTML = C.map(([k, l, ok]) => `<label class="be-case${ok ? "" : " inactif"}"><input type="checkbox" data-c="${k}" ${etat.cases[k] && ok ? "checked" : ""} ${ok ? "" : "disabled"}>${l}</label>`).join("");
  $("d-cases").querySelectorAll("input").forEach((i) => i.addEventListener("change", () => { etat.cases[i.dataset.c] = i.checked; ecrire("cases_de", JSON.stringify(etat.cases)); afficherPrevision(); }));
  const c = etat.cases;
  graphique("d-graph", L, {
    nous: [m, cp(P.q50)], nousF: c.fourchette ? [cp(P.q10), cp(P.q90)] : null,
    reel: c.reel && aReel ? cp(X.reel) : null, ges: c.ges && aGes ? cp(X.e50) : null, op: c.op && aOP ? cp(X.op.q50) : null,
    autres: c.autres ? autres.map((k) => [k, cp(X.m[k].q50)]) : [], naif: c.naif && aNaif ? cp(X.nv) : null,
  });
  $("d-note").textContent = t(`Heures de Berlin, au quart d'heure.${EOL() ? "" : " La nuit n'est pas montrée."} La fourchette contient la production 8 fois sur 10. Utilisez ‹ ›, les flèches du clavier ou le calendrier pour remonter les jours.`,
    `Berlin time, quarter-hourly.${EOL() ? "" : " Night hours are hidden."} The range should contain actual output 8 times out of 10. Use ‹ ›, the arrow keys or the calendar to browse past days.`);
  // tuiles
  const Lj = heures(j, X.n), s = X.s || {};
  const pct = (k) => (s[k] && X.r_moy ? s[k].rmse / X.r_moy : null);
  const ecart = (k, ref) => (s[k] && s[ref] ? s[k].rmse / s[ref].rmse - 1 : null);
  const pic = (q) => { let ip = 0; q.forEach((v, i) => { if (v > q[ip]) ip = i; }); return ip; };
  const energie = (q) => q.reduce((acc, v) => acc + (v || 0), 0) / 4000;
  const blocErreur = (k) => {
    const titre = `<div class="petit">${t("Erreur moyenne", "Average error")} <span class="err-pas">${t("au quart d'heure", "per quarter-hour")}</span></div>`;
    if (X.m[k] && X.m[k].src === "tardif") return `<div class="bloc-erreur">${titre}<div class="err-attente">${t("Non notée : calculée après 15 h.", "Not scored: computed after 3 pm.")}</div></div>`;
    if (!s[k]) return `<div class="bloc-erreur">${titre}<div class="err-attente">${t("Calculée dès que la production réelle est connue (le lendemain).", "Computed once actual output is known (the day after).")}</div></div>`;
    const d = [`<span>${t("soit", "i.e.")} ${pc(pct(k), 1)} ${t("de la production moyenne", "of average output")}</span>`];
    if (k !== "Gestionnaire" && s.Gestionnaire) d.push(`<span>${t("contre 50Hertz :", "vs 50Hertz:")} ${signe(ecart(k, "Gestionnaire"))}</span>`);
    if (k !== "OP" && k !== "Gestionnaire" && k !== "Naif" && s.OP) d.push(`<span>${t("contre Open-Predico :", "vs Open-Predico:")} ${signe(ecart(k, "OP"))}</span>`);
    if (k !== "Naif" && s.Naif) d.push(`<span>${t("contre le repère naïf :", "vs naive benchmark:")} ${signe(ecart(k, "Naif"))}</span>`);
    return `<div class="bloc-erreur">${titre}<div class="valeur erreur">${nb(s[k].rmse)} <small>MW</small></div><div class="err-detail">${d.join("")}</div></div>`;
  };
  const tuile = (cls, titre, nom, coul, q, k) => {
    const ip = pic(q);
    return `<div class="tuile modele ${cls}">${titre ? `<h3 class="titre-prevision">${titre}</h3>` : ""}<div class="libelle"><span class="pastille" style="color:${coul}"></span>${nom}</div>`
      + `<div class="duo-valeurs"><div><div class="petit">${t("ÉNERGIE SUR LA JOURNÉE", "ENERGY OVER THE DAY")}</div><div class="valeur">${nb(energie(q), 1)} <small>GWh</small></div><div class="petit">${t("pic", "peak")} ${nb(q[ip])} MW ${t("à", "at")} ${Lj[ip]}</div></div>`
      + (k ? blocErreur(k) : "") + `</div></div>`;
  };
  let tu = tuile("principal", t("Notre prévision", "Our forecast"), m === F().principal ? t(...DESCR[m]) : m, `var(--m-${m})`, P.q50, m);
  if (aGes) tu += tuile("", "", GES(), "var(--s-ges)", X.e50, "Gestionnaire");
  if (aOP) tu += tuile("", "", OPN(), "var(--s-op)", X.op.q50, "OP");
  if (aNaif) tu += tuile("", "", t("Repère naïf : la veille", "Naive benchmark: day before"), "var(--s-naif)", X.nv, "Naif");
  if (aReel && X.s) tu += tuile("", "", t("Production réelle", "Actual output"), "var(--s-reel)", X.reel, null);
  if (!X.s) tu += `<div class="tuile"><div class="libelle">${t("Fourchette au moment du pic", "Range at peak time")}</div><div class="valeur">${nb(P.q10[pic(P.q50)])} – ${nb(P.q90[pic(P.q50)])} <small>MW</small></div>`
    + `<div class="detail">${t("La production devrait tomber dans cette fourchette 8 fois sur 10.", "Output should fall in this range 8 times out of 10.")}</div></div>`;
  $("d-tuiles").innerHTML = tu;
  // tableau du jour
  $("d-table-titre").textContent = t("Comparatif des erreurs du jour", "Error comparison for the day");
  if (!X.s) {
    $("d-table").innerHTML = ""; $("d-table-note").textContent = t("La production réelle n'est pas encore connue : les scores seront calculés le lendemain.", "Actual output is not known yet: scores will be computed the next day.");
    return;
  }
  const lignes = MODELES().filter((k) => s[k]).map((k) => [k, NOM(k), `var(--m-${k})`]);
  if (s.OP) lignes.push(["OP", OPN(), "var(--s-op)"]);
  if (s.Gestionnaire) lignes.push(["Gestionnaire", GES(), "var(--s-ges)"]);
  if (s.Naif) lignes.push(["Naif", t("Repère naïf (la veille)", "Naive (day before)"), "var(--s-naif)"]);
  $("d-table").innerHTML = `<thead><tr><th></th><th class="nombre">${t("Erreur moyenne (MW)", "Average error (MW)")}</th><th class="nombre">${t("Erreur en %", "Error in %")}</th><th class="nombre">${t("Contre 50Hertz", "vs 50Hertz")}</th><th class="nombre">${t("Contre Open-Predico", "vs Open-Predico")}</th><th class="nombre">${t("Contre le repère naïf", "vs naive")}</th><th class="nombre">${t("Note de la fourchette", "Range score")}</th><th class="nombre">${t("Dans la fourchette", "Inside range")}</th><th class="nombre">${t("Énergie (GWh)", "Energy (GWh)")}</th></tr></thead><tbody>`
    + lignes.map(([k, n, cl]) => { const v = s[k]; return `<tr class="${k === m ? "choisi" : ""}"><td><span class="pastille-m" style="color:${cl}"></span>${n}${X.m[k] && X.m[k].src === "direct" ? ` <small style="color:var(--muted)">${t("direct", "live")}</small>` : ""}</td><td class="nombre">${nb(v.rmse)}</td><td class="nombre">${pc(pct(k), 1)}</td><td class="nombre">${k !== "Gestionnaire" && s.Gestionnaire ? signe(ecart(k, "Gestionnaire")) : ""}</td><td class="nombre">${k !== "OP" && s.OP ? signe(ecart(k, "OP")) : ""}</td><td class="nombre">${k !== "Naif" && s.Naif ? signe(ecart(k, "Naif")) : ""}</td><td class="nombre">${v.wink != null ? nb(v.wink) : "–"}</td><td class="nombre">${v.couv != null ? pc(v.couv) : "–"}</td><td class="nombre">${nb(v.gwh, 1)}</td></tr>`; }).join("")
    + `<tr><td><span class="pastille-m" style="color:var(--s-reel)"></span>${t("Production réelle", "Actual output")}</td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td class="nombre">${nb(X.r_gwh, 1)}</td></tr></tbody>`;
  $("d-table-note").textContent = t(`Erreur moyenne : écart typique entre la prévision et la production réelle (RMSE). Erreur en % : rapportée à la production moyenne${EOL() ? "" : " entre le lever et le coucher du soleil"}. « Contre » : en vert quand l'erreur est plus petite. La prévision de 50Hertz est publiée vers 18 h la veille, après notre heure limite de 15 h ; elle n'a pas de fourchette. Open-Predico : modèle public et libre, recalculé ici chaque jour avant 15 h avec sa recette publiée. Repère naïf : on prévoit pour demain la production d'aujourd'hui, quart d'heure par quart d'heure.`,
    `Average error: typical gap between forecast and actual output (RMSE). Error in %: relative to average output${EOL() ? "" : " between sunrise and sunset"}. “vs”: green when the error is smaller. The 50Hertz forecast is published around 6 pm the day before, after our 3 pm deadline; it has no range. Open-Predico: open public model, recomputed here every day before 3 pm with its published recipe. Naive benchmark: tomorrow = today, quarter-hour by quarter-hour.`);
}

/* ------------------------------------------------------------ onglet Résultats */
const PERIODES = [["30", ["30 derniers jours", "Last 30 days"]], ["60", ["2 derniers mois", "Last 2 months"]], ["2026", ["Depuis janvier 2026", "Since January 2026"]], ["tout", ["Tout (depuis nov. 2025)", "All (since Nov 2025)"]], ["direct", ["En direct seulement", "Live only"]], ["perso", ["Période personnalisée", "Custom period"]]];
function joursPeriode(p) {
  const D = F().jours;
  const J = jours().filter((j) => D[j].s && D[j].s.Gestionnaire && !(Object.values(D[j].m).some((x) => x.src === "tardif") && !Object.values(D[j].m).some((x) => x.src === "direct")));
  if (p === "direct") { const K = J.filter((j) => Object.values(D[j].m).some((x) => x.src === "direct")); K.direct = true; return K; }
  if (p === "tout") return J;
  if (p === "perso") {
    const [a, b] = etat.du && etat.au && etat.du > etat.au ? [etat.au, etat.du] : [etat.du, etat.au];
    return J.filter((j) => (!a || j >= a) && (!b || j <= b));
  }
  if (p === "2026") return J.filter((j) => j >= "2026-01-01");
  return J.slice(-Number(p));
}
function resume(J, m) {
  const D = F().jours;
  const K = J.filter((j) => D[j].s[m] && (!J.direct || D[j].m[m].src === "direct"));
  const S = K.map((j) => D[j].s), g = (k, q) => moy(S.map((s) => s[k][q]));
  const KN = K.filter((j) => D[j].s.Naif);
  const KO = K.filter((j) => D[j].s.OP);
  return { n: K.length, jours: K, n_rmse: moy(KN.map((j) => D[j].s.Naif.rmse)), m_rmse_n: moy(KN.map((j) => D[j].s[m].rmse)), rmse: g(m, "rmse"), e_rmse: g("Gestionnaire", "rmse"),
    n_op: KO.length, o_rmse: moy(KO.map((j) => D[j].s.OP.rmse)), m_rmse_o: moy(KO.map((j) => D[j].s[m].rmse)), gagnes_op: KO.filter((j) => D[j].s[m].rmse < D[j].s.OP.rmse).length,
    wink: g(m, "wink"), couv: g(m, "couv"), prod: moy(K.map((j) => D[j].r_moy).filter((x) => x != null)), gagnes: S.filter((s) => s[m].rmse < s.Gestionnaire.rmse).length };
}
function choisirPeriode(p) {
  if (p === "perso" && etat.periode !== "perso") {
    const T = joursPeriode("tout"), J = joursPeriode(etat.periode), K = J.length ? J : T;
    ["r-du", "r-au"].forEach((id) => { $(id).min = T[0]; $(id).max = T[T.length - 1]; });
    etat.du = $("r-du").value = K[0]; etat.au = $("r-au").value = K[K.length - 1];
  }
  etat.periode = p; afficherResultats();
  const b = document.querySelector(`#r-periode [data-p="${p}"]`); if (b) b.focus();
}
function afficherResultats() {
  const D = F().jours;
  $("r-intro").textContent = t(`Chaque jour, nos prévisions de ${QUOI()} sont comparées à la production réellement mesurée, et à la prévision publiée la veille vers 18 h par le gestionnaire du réseau (50Hertz), qui sort après notre heure limite de 15 h. Plus l'erreur est petite, mieux c'est.`,
    `Every day our ${QUOI()} forecasts are compared with measured production, and with the forecast published around 6 pm the day before by the grid operator (50Hertz), which comes out after our 3 pm deadline. Lower error is better.`);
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
  const vus = dispo.filter((k) => etat.vus[k]), choix = vus.length ? vus : dispo;
  const voulu = etat.modeleR[etat.filiere] || F().principal;
  const m = choix.includes(voulu) ? voulu : choix[0], R = resume(J, m);
  const rangs = vus.length ? vus : MODELES().some((k) => etat.vus[k]) ? [m] : [];
  // 6 cases courtes sur UNE ligne (de.css) ; le détail complet est dans l'infobulle (title)
  const caseR = (titre, grand, sous, bulle) => `<div class="be-chiffre" title="${bulle}"><div class="petit">${titre}</div><div class="grand">${grand}</div><div class="sous">${sous}</div></div>`;
  const contre = (qui, ecart, mw, plus = "") => caseR(t("Contre", "Versus") + " " + qui, signe(ecart), `${t("d'erreur", "error")} (${nb(mw)} MW)`, `${t("Notre erreur comparée à la sienne", "Our error compared with its own")} (${nb(mw)} MW)${plus}`);
  $("r-chiffres").innerHTML =
    caseR(t("Erreur moyenne", "Average error"), `${nb(R.rmse)} <small>MW</small>`, `${pc(R.rmse / R.prod, 1)} ${t("de la production", "of output")}`, `${t("Erreur moyenne de", "Average error of")} ${DANS(m)}, ${t("en part de la production moyenne", "as a share of average output")} : ${pc(R.rmse / R.prod, 1)}`)
    + contre("50Hertz", R.rmse / R.e_rmse - 1, R.e_rmse)
    + caseR(t("Jours gagnés", "Days won"), `${R.gagnes} <small>/ ${R.n}</small>`, `${pc(R.gagnes / R.n)}, ${t("contre 50Hertz", "vs 50Hertz")}`, `${t("Jours où", "Days where")} ${DANS(m)} ${t("bat 50Hertz", "beats 50Hertz")}`)
    + caseR(t("Dans la fourchette", "Inside the range"), pc(R.couv), EOL() ? t("objectif : 80 %", "target: 80%") : t("de jour, objectif : 80 %", "daylight, target: 80%"), EOL() ? t("Part des quarts d'heure où la production tombe dans la fourchette", "Share of quarter-hours with output inside the range") : t("Part des quarts d'heure de jour où la production tombe dans la fourchette", "Share of daylight quarter-hours with output inside the range"))
    + (R.n_op ? contre("Open-Predico", R.m_rmse_o / R.o_rmse - 1, R.o_rmse, ` ; ${t("meilleur", "better on")} ${R.gagnes_op} / ${R.n_op} ${t("jours", "days")}`) : "")
    + contre(t("repère naïf", "naive"), R.m_rmse_n / R.n_rmse - 1, R.n_rmse);
  $("r-comp-titre").textContent = MODELES().length > 1 ? t("Comparatif de nos modèles (cliquez sur une ligne pour le détail)", "Our models compared (click a row for details)") : t("Comparatif des prévisions", "Forecasts compared");
  $("etiq-modeles").textContent = t("Prévisions affichées", "Forecasts shown");
  const noms = { OP: "Open-Predico", Gestionnaire: "50Hertz", Naif: t("Repère naïf", "Naive benchmark") };
  const tous = [...MODELES(), "OP", "Gestionnaire", "Naif"];
  const coches = tous.filter((k) => etat.vus[k] && (k in noms || dispo.includes(k)));
  $("r-menu-titre").textContent = coches.map((k) => noms[k] || NOM(k)).join(", ") || t("Aucun", "None");
  $("r-cases").innerHTML = tous.map((k) => { const ok = k in noms || dispo.includes(k);
    return `<label class="be-case${ok ? "" : " inactif"}"${ok ? "" : ` title="${t("pas de prévision sur cette période", "no forecast for this period")}"`}><input type="checkbox" data-v="${k}" ${etat.vus[k] ? "checked" : ""} ${ok ? "" : "disabled"}><i style="color:var(--${k === "Gestionnaire" ? "s-ges" : k === "Naif" ? "s-naif" : k === "OP" ? "s-op" : "m-" + k})"></i>${noms[k] || NOM(k)}</label>`; }).join("");
  $("r-cases").querySelectorAll("input").forEach((i) => i.addEventListener("change", () => {
    etat.vus[i.dataset.v] = i.checked; ecrire("vus_de2", JSON.stringify(etat.vus)); afficherResultats();
    const n = document.querySelector(`#r-cases [data-v="${i.dataset.v}"]`); if (n) n.focus();
  }));
  const KN = J.filter((j) => D[j].s.Naif);
  const RE = { n: J.length, rmse: moy(J.map((j) => D[j].s.Gestionnaire.rmse)), prod: moy(J.map((j) => D[j].r_moy).filter((x) => x != null)),
    vsN: moy(KN.map((j) => D[j].s.Gestionnaire.rmse)) / moy(KN.map((j) => D[j].s.Naif.rmse)) - 1 };
  const RN = { n: KN.length, rmse: moy(KN.map((j) => D[j].s.Naif.rmse)), prod: moy(KN.map((j) => D[j].r_moy).filter((x) => x != null)),
    vsE: moy(KN.map((j) => D[j].s.Naif.rmse)) / moy(KN.map((j) => D[j].s.Gestionnaire.rmse)) - 1 };
  const JO = J.filter((j) => D[j].s.OP), JON = JO.filter((j) => D[j].s.Naif);
  const RO = { n: JO.length, rmse: moy(JO.map((j) => D[j].s.OP.rmse)), prod: moy(JO.map((j) => D[j].r_moy).filter((x) => x != null)),
    vsE: moy(JO.map((j) => D[j].s.OP.rmse)) / moy(JO.map((j) => D[j].s.Gestionnaire.rmse)) - 1,
    vsN: moy(JON.map((j) => D[j].s.OP.rmse)) / moy(JON.map((j) => D[j].s.Naif.rmse)) - 1,
    wink: moy(JO.map((j) => D[j].s.OP.wink)), couv: moy(JO.map((j) => D[j].s.OP.couv)), gagnes: JO.filter((j) => D[j].s.OP.rmse < D[j].s.Gestionnaire.rmse).length };
  const td = (x) => `<td class="nombre">${x}</td>`;
  $("r-table").innerHTML = `<thead><tr><th>${t("Prévision", "Forecast")}</th><th class="nombre">${t("Jours", "Days")}</th><th class="nombre">${t("Erreur moyenne (MW)", "Average error (MW)")}</th><th class="nombre">${t("Erreur en %", "Error in %")}</th><th class="nombre">${t("Contre 50Hertz", "vs 50Hertz")}</th><th class="nombre">${t("Contre Open-Predico", "vs Open-Predico")}</th><th class="nombre">${t("Contre le repère naïf", "vs naive")}</th><th class="nombre">${t("Note de la fourchette", "Range score")}</th><th class="nombre">${t("Dans la fourchette", "Inside range")}</th><th class="nombre">${t("Jours gagnés contre 50Hertz", "Days won vs 50Hertz")}</th></tr></thead><tbody>`
    + rangs.map((k) => { const r = resume(J, k); return `<tr class="cliquable ${k === m ? "choisi" : ""}" data-m="${k}" title="${t(...DESCR[k])}"><td><span class="pastille-m" style="color:var(--m-${k})"></span>${NOM(k)}${k === F().principal ? ` <small style="color:var(--muted)">${t(...DESCR[k])}</small>` : ""}</td>`
      + td(r.n) + td(nb(r.rmse)) + td(pc(r.rmse / r.prod, 1)) + td(signe(r.rmse / r.e_rmse - 1)) + td(r.n_op ? signe(r.m_rmse_o / r.o_rmse - 1) : "–") + td(signe(r.m_rmse_n / r.n_rmse - 1)) + td(nb(r.wink)) + td(pc(r.couv)) + td(`${r.gagnes} / ${r.n}`) + `</tr>`; }).join("")
    + (RO.n && etat.vus.OP ? `<tr><td><span class="pastille-m" style="color:var(--s-op)"></span>Open-Predico <small style="color:var(--muted)">${t("modèle public", "public model")}</small></td>` + td(RO.n) + td(nb(RO.rmse)) + td(pc(RO.rmse / RO.prod, 1)) + td(signe(RO.vsE)) + td("") + td(signe(RO.vsN)) + td(nb(RO.wink)) + td(pc(RO.couv)) + td(`${RO.gagnes} / ${RO.n}`) + `</tr>` : "")
    + (!etat.vus.Gestionnaire ? "" : `<tr><td><span class="pastille-m" style="color:var(--s-ges)"></span>50Hertz <small style="color:var(--muted)">${t("veille 18 h", "6 pm")}</small></td>` + td(RE.n) + td(nb(RE.rmse)) + td(pc(RE.rmse / RE.prod, 1)) + td("") + td(RO.n ? signe(1 / (1 + RO.vsE) - 1) : "–") + td(signe(RE.vsN)) + td("–") + td("–") + td("") + `</tr>`)
    + (RN.n && etat.vus.Naif ? `<tr><td><span class="pastille-m" style="color:var(--s-naif)"></span>${t("Repère naïf", "Naive benchmark")} <small style="color:var(--muted)">${t("la veille", "day before")}</small></td>` + td(RN.n) + td(nb(RN.rmse)) + td(pc(RN.rmse / RN.prod, 1)) + td(signe(RN.vsE)) + td("") + td("") + td("–") + td("–") + td("") + `</tr>` : "")
    + `</tbody>`;
  $("r-table").querySelectorAll("tr[data-m]").forEach((tr) => tr.addEventListener("click", () => { etat.modeleR[etat.filiere] = tr.dataset.m; afficherResultats(); }));
  const nd = J.filter((j) => Object.values(D[j].m).some((x) => x.src === "direct")).length;
  const memes = rangs.every((k) => resume(J, k).n === J.length);
  $("r-note").textContent = t(`${J.length} jours, du ${court(J[0])} au ${court(J[J.length - 1])} : ${nd} prévus en direct, les autres refaits sur le passé comme si on était la veille à 14 h. ${memes ? "Nos modèles, 50Hertz et le repère naïf sont jugés sur les mêmes jours." : "Certains modèles ne couvrent pas toute la période (colonne « Jours ») : chacun est comparé sur ses propres jours."} Open-Predico : modèle public et libre, recalculé chaque jour avec sa recette publiée. Repère naïf : on prévoit pour demain la production d'aujourd'hui (même quart d'heure) ; il sert à mesurer ce que les modèles apportent.`,
    `${J.length} days, ${court(J[0])} to ${court(J[J.length - 1])}: ${nd} forecast live, the others replayed as if it were 2 pm the day before. ${memes ? "Our models, 50Hertz and the naive benchmark are scored on the same days." : "Some models do not cover the whole period (Days column): each is scored on its own days."} Open-Predico: open public model, recomputed every day with its published recipe. Naive benchmark: tomorrow = today (same quarter-hour); it measures what the models add.`);
  // barres : écart d'erreur avec 50Hertz, modèle choisi
  $("r-barres-titre").textContent = t(`Chaque jour : erreur de ${DANS(m)} moins erreur de 50Hertz (MW)`, `Each day: ${DANS(m)}'s error minus 50Hertz's (MW)`);
  $("r-barres-note").textContent = t("Sous zéro (vert), nous avons fait mieux que 50Hertz ce jour-là ; au-dessus (rouge), moins bien. Cliquez sur une barre pour ouvrir le jour.", "Below zero (green) we beat 50Hertz that day; above (red) we did worse. Click a bar to open the day.");
  if (etat.graphs["r-ecarts"]) etat.graphs["r-ecarts"].destroy();
  const K = R.jours, ec = K.map((j) => D[j].s[m].rmse - D[j].s.Gestionnaire.rmse);
  etat.graphs["r-ecarts"] = new Chart($("r-ecarts"), {
    type: "bar", data: { labels: K.map(court), datasets: [{ data: ec, backgroundColor: ec.map((x) => (x < 0 ? css("--bon") : css("--mauvais"))), borderWidth: 0 }] },
    options: { responsive: true, maintainAspectRatio: false, animation: false, plugins: { legend: { display: false }, tooltip: { callbacks: {
      title: (c) => dateLongue(K[c[0].dataIndex]),
      label: (c) => { const s = D[K[c.dataIndex]].s; return [` ${NOM(m)} : ${nb(s[m].rmse)} MW`, ` 50Hertz : ${nb(s.Gestionnaire.rmse)} MW`]; } } } },
      onClick: (e, el) => { if (el.length) { etat.jour = K[el[0].index]; etat.modele[etat.filiere] = m; location.hash = "#prevision"; } },
      scales: { x: { grid: { display: false }, ticks: { color: css("--muted"), maxTicksLimit: 12 } },
        y: { grid: { color: css("--grid") }, ticks: { color: css("--muted"), callback: (v) => nb(v) } } } },
  });
  // par mois
  $("r-mois-titre").textContent = t(`Par mois : ${DANS(m)} contre 50Hertz`, `By month: ${DANS(m)} vs 50Hertz`);
  const M = {};
  joursPeriode("tout").filter((j) => D[j].s[m]).forEach((j) => { (M[j.slice(0, 7)] = M[j.slice(0, 7)] || []).push(j); });
  $("r-mois").innerHTML = `<thead><tr><th>${t("Mois", "Month")}</th><th class="nombre">${t("Jours", "Days")}</th><th class="nombre">${t("Notre erreur (MW)", "Our error (MW)")}</th><th class="nombre">${t("Erreur de 50Hertz (MW)", "50Hertz error (MW)")}</th><th class="nombre">${t("Contre 50Hertz", "vs 50Hertz")}</th><th class="nombre">${t("Contre Open-Predico", "vs Open-Predico")}</th><th class="nombre">${t("Contre le repère naïf", "vs naive")}</th><th class="nombre">${t("Dans la fourchette", "Inside range")}</th><th class="nombre">${t("Jours gagnés", "Days won")}</th></tr></thead><tbody>`
    + Object.keys(M).sort().reverse().map((k) => {
      const r = resume(M[k], m), nom = new Date(k + "-15").toLocaleDateString(FR() ? "fr-FR" : "en-GB", { month: "long", year: "numeric" });
      return `<tr><td>${nom}</td><td class="nombre">${r.n}</td><td class="nombre">${nb(r.rmse)}</td><td class="nombre">${nb(r.e_rmse)}</td><td class="nombre">${signe(r.rmse / r.e_rmse - 1)}</td><td class="nombre">${r.n_op ? signe(r.m_rmse_o / r.o_rmse - 1) : "–"}</td><td class="nombre">${signe(r.m_rmse_n / r.n_rmse - 1)}</td><td class="nombre">${pc(r.couv)}</td><td class="nombre">${r.gagnes} / ${r.n}</td></tr>`;
    }).join("") + "</tbody>";
}

/* ------------------------------------------------------------ onglet API : l'exemple suit la filière choisie en haut */
const API = "https://api.previsions-energie.workers.dev/50hertz/v1/";
const EXEMPLES = {
  python: (f) => `import pandas as pd

url = "${API}latest.csv"
d = pd.read_csv(url, index_col="time_local", parse_dates=True,
                storage_options={"User-Agent": "${t("mon-application", "my-application")}/1.0"})

print(d[["${f}_q10", "${f}_q50", "${f}_q90"]])
print(d["${f}_q50"].max(), "MW")`,
  js: (f) => `const url = "${API}latest.json";
const d = await (await fetch(url)).json();

console.log(d.date, d.models.${f}.computed_at);
console.table(d.forecast, ["time_local", "${f}_q10", "${f}_q50", "${f}_q90"]);`,
  r: (f) => `d <- read.csv("${API}latest.csv")
d$time_utc <- as.POSIXct(d$time_utc, format = "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")

head(d[, c("time_local", "${f}_q10", "${f}_q50", "${f}_q90")])
plot(d$time_utc, d$${f}_q50, type = "l", ylab = "MW")`,
};
function afficherAPI() {
  const s = etat.d.demain, X = F().jours[s], q = X && X.calcule_le;
  $("a-maj").textContent = q ? t(`Dernière prévision disponible : ${dateLongue(s)}, calculée le ${court(q.slice(0, 10))} à ${q.slice(11).replace(":", " h ")}`, `Latest forecast available: ${dateLongue(s)}, computed on ${court(q.slice(0, 10))} at ${q.slice(11)}`) : "";
  $("a-base").textContent = API;
  $("a-exemple").textContent = EOL() ? t("Exemple : l'éolien de demain", "Example: tomorrow's wind") : t("Exemple : le solaire de demain", "Example: tomorrow's solar");
  $("a-code").textContent = EXEMPLES[etat.langage](EOL() ? "wind" : "solar");
  $("a-code").setAttribute("aria-label", t("Exemple de code", "Code example"));
  document.querySelectorAll("#a-langages button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.l === etat.langage));
  $("a-copier-base").textContent = $("a-copier-code").textContent = t("Copier", "Copy");
}
async function copier(b, texte) {
  try { await navigator.clipboard.writeText(texte); b.textContent = t("Copié", "Copied"); } catch (e) { b.textContent = t("Copie refusée", "Copy refused"); }
  setTimeout(() => { b.textContent = t("Copier", "Copy"); }, 1500);
}

/* ------------------------------------------------------------ pied, onglets, réglages */
function pied() {
  const li = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.42v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z"></path></svg>';
  const mail = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M3 5.5h18v13H3z M3.5 6l8.5 7 8.5-7"></path></svg>';
  $("pied").innerHTML = `<div class="contact"><div class="contact-qui"><span class="contact-titre">Contact</span><span class="contact-nom">Julien Mollin</span></div><div class="contact-liens">`
    + `<a class="contact-lien linkedin" href="https://www.linkedin.com/in/julien-mollin/" target="_blank" rel="noopener" aria-label="LinkedIn : Julien Mollin">${li}<span>LinkedIn</span></a>`
    + `<a class="contact-lien courriel" href="#" data-c="perso" title="${t("Afficher l'adresse et écrire un e-mail", "Show the address and write an e-mail")}">${mail}<span>${t("E-mail", "Email")}</span></a></div></div>`
    + `<p class="mentions">${t("Production mesurée et prévision de 50Hertz : ENTSO-E Transparency Platform. Aucune garantie : ces prévisions ne doivent pas servir à des décisions financières ou d'exploitation. <a href=\"#sources\">Sources et mentions légales</a>",
      "Measured output and 50Hertz forecast: ENTSO-E Transparency Platform. No warranty: these forecasts must not be used for financial or operational decisions. <a href=\"#sources\">Sources and legal notice</a>")}</p>`;
  $("pied").querySelectorAll("a.courriel").forEach((a) => a.addEventListener("click", (e) => {   // (27/12/2026) l'adresse n'existe qu'au clic (robots)
    e.preventDefault(); const m = COURRIELS[a.dataset.c].split(".").map((x) => String.fromCharCode(parseInt(x, 16) - 7)).join("");
    a.querySelector("span").textContent = m; a.href = "mailto:" + m; location.href = "mailto:" + m;
  }));
}
const COURRIELS = { perso: "74.76.73.73.70.75.71.7c.73.70.6c.75.47.6e.74.68.70.73.35.6a.76.74" };
function afficher() {
  document.querySelectorAll("[role=tab]").forEach((b) => { const on = b.dataset.onglet === etat.onglet; b.setAttribute("aria-selected", on); b.tabIndex = on || (etat.onglet === "sources" && b.dataset.onglet === "prevision") ? 0 : -1; });
  document.querySelectorAll(".panneau").forEach((p) => { p.hidden = p.id !== etat.onglet; });
  if (etat.onglet === "prevision") afficherPrevision();
  else if (etat.onglet === "resultats") afficherResultats();
  else if (etat.onglet === "api") afficherAPI();
}
function toutAfficher() {
  document.documentElement.lang = etat.langue;
  $("langue").textContent = FR() ? "EN" : "FR";
  $("langue").setAttribute("aria-label", FR() ? "Switch to English" : "Passer en français");
  $("theme").setAttribute("aria-pressed", document.documentElement.dataset.theme === "dark");
  document.title = t("Prévision éolien et solaire de la zone 50Hertz à J+1", "50Hertz wind and solar forecast, day ahead");
  afficherFilieres(); pied(); afficher();
}
function lireAncre() {
  const h = location.hash.slice(1);
  etat.onglet = ["resultats", "api", "sources"].includes(h) ? h : "prevision";
}
function demarrer() {
  etat.langue = lire("langue_be") || "fr";                                                  // mêmes réglages de langue et de thème que la partie belge
  document.documentElement.dataset.theme = lire("theme_be2") || "light";
  etat.filiere = lire("filiere_de") === "solaire" ? "solaire" : "eolien";
  const demande = new URLSearchParams(location.search).get("filiere");                     // lien de la page d'entrée : de.html?filiere=solaire
  if (demande === "eolien" || demande === "solaire") { etat.filiere = demande; ecrire("filiere_de", demande); }
  document.body.classList.toggle("solaire", etat.filiere === "solaire");
  try { Object.assign(etat.cases, JSON.parse(lire("cases_de") || "{}")); } catch (e) { /* réglages par défaut */ }
  try { Object.assign(etat.vus, JSON.parse(lire("vus_de2") || "{}")); } catch (e) { /* réglages par défaut */ }
  $("langue").addEventListener("click", () => { etat.langue = FR() ? "en" : "fr"; ecrire("langue_be", etat.langue); toutAfficher(); });
  $("theme").addEventListener("click", () => {
    document.documentElement.dataset.theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    ecrire("theme_be2", document.documentElement.dataset.theme); toutAfficher();
  });
  document.querySelectorAll("[role=tab]").forEach((b) => b.addEventListener("click", () => { location.hash = "#" + b.dataset.onglet; }));
  window.addEventListener("hashchange", () => { lireAncre(); afficher(); window.scrollTo(0, 0); });
  $("j-date").addEventListener("change", (e) => { if (F().jours[e.target.value]) { etat.jour = e.target.value; afficherPrevision(); } });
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
  document.querySelectorAll("#a-langages button").forEach((b) => b.addEventListener("click", () => { etat.langage = b.dataset.l; afficherAPI(); }));
  $("a-copier-base").addEventListener("click", () => copier($("a-copier-base"), API));
  $("a-copier-code").addEventListener("click", () => copier($("a-copier-code"), $("a-code").textContent));
  document.querySelector(".identite").addEventListener("click", (e) => { e.preventDefault(); location.hash = "#prevision"; });
  fetch("data/donnees_50hertz.json", { cache: "no-store" })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((d) => { etat.d = d; lireAncre(); toutAfficher(); })
    .catch(() => { document.querySelector("main").innerHTML = `<p class="carte">${t("Données indisponibles pour l'instant.", "Data unavailable for now.")}</p>`; });
}
document.addEventListener("DOMContentLoaded", demarrer);
