/* Page d'entrée (choix Belgique / 50Hertz), 06/12/2026 : petite courbe de demain pour chaque zone, lue dans les fichiers de données des deux pages. */
"use strict";
const $ = (id) => document.getElementById(id);
const etat = { langue: "fr", be: undefined, de: undefined };     // undefined = en chargement, null = indisponible
const FR = () => etat.langue === "fr";
const t = (fr, en) => (FR() ? fr : en);
function lire(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function ecrire(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* sans effet */ } }

// anciens liens vers la page belge (…/#resultats) : on les renvoie vers be.html
if (["#prevision", "#resultats", "#apropos"].includes(location.hash)) location.replace("be.html" + location.hash);

const nombre = (x, d = 0) => new Intl.NumberFormat(FR() ? "fr-FR" : "en-GB", { minimumFractionDigits: d, maximumFractionDigits: d }).format(x).replace(/\u202f/g, "\u00a0");
const jourLong = (iso) => new Intl.DateTimeFormat(FR() ? "fr-FR" : "en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(iso + "T12:00:00Z"));
/* heure de Berlin du quart d'heure k du jour j (jours de changement d'heure compris, comme heures() de de.js) */
function heureDe(k, j) {
  let h = Math.floor(k / 4), m = (k % 4) * 15;
  if (j) {
    const fmt = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    const d = new Date(j + "T00:00:00Z"), off = (fmt.format(d).slice(0, 2) === "02" ? 2 : 1) * 3600e3;
    const [hh, mm] = fmt.format(new Date(d.getTime() - off + k * 900e3)).split(":").map(Number); h = hh; m = mm;
  }
  return FR() ? `${h} h ${String(m).padStart(2, "0")}` : `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
function calculeA(s) {                       // "2026-12-06 14:01" -> "6 déc. à 14 h 01"
  if (!s) return "";
  const [d, h] = s.split(" "), date = new Intl.DateTimeFormat(FR() ? "fr-FR" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(d + "T12:00:00Z"));
  return FR() ? `${date} à ${h.replace(":", " h ")}` : `${date}, ${h}`;
}

/* ------------------------------------------------------------ séries de demain */
function serie(jour, cle, p) {             // tableau de 96 (ou n) valeurs, null hors des heures fournies
  const n = jour.n || 96, i0 = jour.i0 || 0, v = (jour.m && jour.m[p] && jour.m[p][cle]) || null;
  if (!v) return null;
  const out = new Array(n).fill(null);
  v.forEach((x, k) => { if (i0 + k < n) out[i0 + k] = x; });
  return out;
}
function dernierJour(jours, cleP) {         // demain si la prévision existe, sinon le dernier jour prévu
  const K = Object.keys(jours).sort();
  for (let i = K.length - 1; i >= 0; i--) { const j = jours[K[i]], p = cleP(j); if (j.m && j.m[p] && j.m[p].q50) return K[i]; }
  return null;
}
const somme = (a) => a.reduce((s, x) => s + (x || 0), 0);
function pic(a) { let k = -1, m = -Infinity; a.forEach((x, i) => { if (x != null && x > m) { m = x; k = i; } }); return { k, m }; }

/* ------------------------------------------------------------ dessin SVG */
const W = 320, H = 124, HB = 104;           // largeur, hauteur, bas du tracé (place pour les heures)
function chemin(a, n, ymax) {
  let d = "", ouvert = false;
  a.forEach((x, i) => {
    if (x == null) { ouvert = false; return; }
    const X = (i / (n - 1)) * W, Y = HB - (Math.max(0, x) / ymax) * (HB - 8);
    d += `${ouvert ? "L" : "M"}${X.toFixed(1)} ${Y.toFixed(1)}`; ouvert = true;
  });
  return d;
}
function bande(bas, haut, n, ymax) {
  const idx = bas.map((x, i) => (x != null && haut[i] != null ? i : -1)).filter((i) => i >= 0);
  if (!idx.length) return "";
  const pt = (i, x) => `${((i / (n - 1)) * W).toFixed(1)} ${(HB - (Math.max(0, x) / ymax) * (HB - 8)).toFixed(1)}`;
  return "M" + idx.map((i) => pt(i, haut[i])).join("L") + "L" + idx.slice().reverse().map((i) => pt(i, bas[i])).join("L") + "Z";
}
function cadre(n) {
  let g = "";
  [0, 6, 12, 18, 24].forEach((h) => {
    const X = (h * 4 / (n - 1)) * W;
    if (h > 0 && h < 24) g += `<line class="grille" x1="${X.toFixed(1)}" x2="${X.toFixed(1)}" y1="6" y2="${HB}"/>`;
    g += `<text class="axe" x="${Math.min(W - 8, Math.max(8, X)).toFixed(1)}" y="${H - 4}" text-anchor="middle">${h} h</text>`;
  });
  return g + `<line class="grille" x1="0" x2="${W}" y1="${HB}" y2="${HB}"/>`;
}
function animer(fig) { fig.querySelectorAll(".trace").forEach((p) => { try { p.style.setProperty("--long", Math.ceil(p.getTotalLength())); } catch (e) { /* sans effet */ } }); }

/* ------------------------------------------------------------ notre erreur face au gestionnaire du réseau
   Mêmes règles que les pages Résultats (be.js, de.js) : moyenne des erreurs de chaque jour depuis janvier 2026, sur les jours où les deux prévisions existent ; un jour calculé trop tard n'est pas compté. */
function contre(jours, p, ges, nom) {
  const K = Object.keys(jours).sort().filter((k) => {
    const j = jours[k], src = Object.values(j.m || {}).map((x) => x.src);
    return k >= "2026-01-01" && j.s && j.s[p] && j.s[ges] && !(src.includes("tardif") && !src.includes("direct"));
  });
  if (!K.length) return { html: "", texte: "" };
  const moy = (q) => K.reduce((s, k) => s + jours[k].s[q].rmse, 0) / K.length, nous = moy(p), eux = moy(ges), e = nous / eux - 1;
  const pc = `${e < 0 ? "−" : "+"}${nombre(Math.abs(100 * e), 1)}${FR() ? "\u00a0%" : "%"}`;
  const mois = new Intl.DateTimeFormat(FR() ? "fr-FR" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(K[0] + "T12:00:00Z"));
  return { texte: t(` Erreur face à ${nom} : ${pc}.`, ` Error versus ${nom}: ${pc}.`),
    html: `<div class="contre" style="--c: var(--${e < 0 ? "bon" : "mauvais"})"><dt>${t("Notre erreur face à", "Our error versus")} ${nom}</dt><dd>${pc}<span class="sous">`
      + t(`${nombre(nous)} MW contre ${nombre(eux)} depuis<br>${mois} (jours rejoués compris)`, `${nombre(nous)} MW against ${nombre(eux)} since<br>${mois} (replayed days included)`) + "</span></dd></div>" };
}

/* ------------------------------------------------------------ cartes */
function carteBe() {
  const d = etat.be, fig = $("courbe-be"), ch = $("chiffres-be");
  if (d === undefined) { fig.innerHTML = `<div class="courbe-vide">${t("Chargement…", "Loading…")}</div>`; ch.innerHTML = ""; return; }
  if (!d) { fig.innerHTML = `<div class="courbe-vide">${t("Prévision indisponible pour l'instant", "Forecast unavailable right now")}</div>`; ch.innerHTML = ""; return; }
  const cleP = (j) => j.principal || (d.modeles && d.modeles[0]);
  const k = dernierJour(d.jours, cleP); if (!k) { etat.be = null; return carteBe(); }
  const j = d.jours[k], p = cleP(j), n = j.n || 96;
  const q10 = serie(j, "q10", p), q50 = serie(j, "q50", p), q90 = serie(j, "q90", p);
  const ymax = Math.max(1, ...q90.filter((x) => x != null)) * 1.08, P = pic(q50), C = contre(d.jours, d.principal || (d.modeles && d.modeles[0]), "Elia", "Elia");
  const titre = k === d.demain ? t("Demain", "Tomorrow") : t("Dernière prévision", "Latest forecast");
  fig.innerHTML = `<figcaption class="courbe-titre"><span>${titre} · ${jourLong(k)}</span><span class="direct">${t("calculée le", "made")} ${calculeA(j.calcule_le)}</span></figcaption>`
    + `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${cadre(n)}<path class="bande-be apparait" d="${bande(q10, q90, n, ymax)}"/><path class="ligne-be trace" d="${chemin(q50, n, ymax)}"/></svg>`
    + `<div class="legende"><span style="--c: var(--be-trait)">${t("prévision", "forecast")}</span><span style="--c: var(--be-bande)">${t("fourchette 8 fois sur 10", "8-in-10 range")}</span></div>`;
  animer(fig);
  ch.innerHTML = `<div style="--c: var(--jaune)"><dt>${t("Énergie attendue", "Expected energy")}</dt><dd>${nombre(somme(q50) * 0.25 / 1000, 1)}<small>GWh</small></dd></div>`
    + `<div style="--c: var(--ink)"><dt>${t("Pic", "Peak")}</dt><dd>${nombre(P.m)}<small>MW</small><span class="sous">${t("vers", "around")} ${heureDe(P.k, k)}</span></dd></div>` + C.html;
  $("carte-be").setAttribute("aria-label", t(`Belgique, solaire : ${nombre(somme(q50) * 0.25 / 1000, 1)} GWh attendus le ${jourLong(k)}.${C.texte} Voir la prévision.`,
    `Belgium, solar: ${nombre(somme(q50) * 0.25 / 1000, 1)} GWh expected on ${jourLong(k)}.${C.texte} See the forecast.`));
}
const DE = {                                // deux prévisions distinctes de la zone 50Hertz
  eolien: { cle: "eol", bande: "bande-vent", ligne: "ligne-vent", c: "var(--de-vent)", cb: "var(--de-vent-bande)",
            nom: ["éolien", "wind"], pays: ["Allemagne de l'Est, zone 50Hertz, éolien", "Eastern Germany, 50Hertz zone, wind"] },
  solaire: { cle: "sol", bande: "bande-sol", ligne: "ligne-sol", c: "var(--de-sol)", cb: "var(--de-sol-bande)",
             nom: ["solaire", "solar"], pays: ["Allemagne de l'Est, zone 50Hertz, solaire", "Eastern Germany, 50Hertz zone, solar"] } };
function carteDe(f) {
  const d = etat.de, z = DE[f], fig = $("courbe-de-" + z.cle), ch = $("chiffres-de-" + z.cle);
  if (d === undefined) { fig.innerHTML = `<div class="courbe-vide">${t("Chargement…", "Loading…")}</div>`; ch.innerHTML = ""; return; }
  const F = d && d.filieres && d.filieres[f];
  const pF = (j) => j.principal || (F && F.principal);
  const k = F ? dernierJour(F.jours, pF) : null;
  if (!k) { fig.innerHTML = `<div class="courbe-vide">${t("Prévision indisponible pour l'instant", "Forecast unavailable right now")}</div>`; ch.innerHTML = ""; return; }
  const j = F.jours[k], p = pF(j), n = j.n || 96;
  const q10 = serie(j, "q10", p), q50 = serie(j, "q50", p), q90 = serie(j, "q90", p);
  const ymax = Math.max(1, ...q90.filter((x) => x != null)) * 1.08, P = pic(q50), g = somme(q50) * 0.25 / 1000, C = contre(F.jours, F.principal, "Gestionnaire", "50Hertz");
  const titre = k === d.demain ? t("Demain", "Tomorrow") : t("Dernière prévision", "Latest forecast");
  fig.innerHTML = `<figcaption class="courbe-titre"><span>${titre} · ${jourLong(k)}</span><span class="direct">${t("calculée le", "made")} ${calculeA(j.calcule_le)}</span></figcaption>`
    + `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${cadre(n)}<path class="${z.bande} apparait" d="${bande(q10, q90, n, ymax)}"/><path class="${z.ligne} trace" d="${chemin(q50, n, ymax)}"/></svg>`
    + `<div class="legende"><span style="--c: ${z.c}">${t("prévision", "forecast")}</span><span style="--c: ${z.cb}">${t("fourchette 8 fois sur 10", "8-in-10 range")}</span></div>`;
  animer(fig);
  ch.innerHTML = `<div style="--c: ${z.c}"><dt>${t("Énergie attendue", "Expected energy")}</dt><dd>${nombre(g, g < 10 ? 1 : 0)}<small>GWh</small></dd></div>`
    + `<div style="--c: var(--ink)"><dt>${t("Pic", "Peak")}</dt><dd>${nombre(P.m)}<small>MW</small><span class="sous">${t("vers", "around")} ${heureDe(P.k, k)}</span></dd></div>` + C.html;
  $("carte-de-" + z.cle).setAttribute("aria-label", t(`${z.pays[0]} : ${nombre(g, g < 10 ? 1 : 0)} GWh attendus le ${jourLong(k)}.${C.texte} Voir la prévision.`,
    `${z.pays[1]}: ${nombre(g, g < 10 ? 1 : 0)} GWh expected on ${jourLong(k)}.${C.texte} See the forecast.`));
}

/* ------------------------------------------------------------ réglages */
function afficher() {
  document.documentElement.lang = etat.langue;
  $("langue").textContent = FR() ? "EN" : "FR";
  $("langue").setAttribute("aria-label", FR() ? "Switch to English" : "Passer en français");
  $("theme").setAttribute("aria-pressed", document.documentElement.dataset.theme === "dark");
  $("theme").setAttribute("title", t("Mode nuit", "Dark mode"));
  document.title = t("Prévisions solaire et éolien à J+1 · Belgique et 50Hertz", "Day-ahead solar and wind forecasts · Belgium and 50Hertz");
  carteBe(); carteDe("eolien"); carteDe("solaire");
}
function demarrer() {
  etat.langue = lire("langue_be") || "fr";                                        // mêmes réglages que les deux pages
  document.documentElement.dataset.theme = lire("theme_be2") || "light";
  $("langue").addEventListener("click", () => { etat.langue = FR() ? "en" : "fr"; ecrire("langue_be", etat.langue); afficher(); });
  $("theme").addEventListener("click", () => {
    document.documentElement.dataset.theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    ecrire("theme_be2", document.documentElement.dataset.theme); afficher();
  });
  afficher();
  const charger = (u) => fetch(u, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  charger("data/donnees.json").then((d) => { etat.be = d; carteBe(); });
  charger("data/donnees_50hertz.json").then((d) => { etat.de = d; carteDe("eolien"); carteDe("solaire"); });
}
document.addEventListener("DOMContentLoaded", demarrer);
