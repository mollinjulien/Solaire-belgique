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
function heureDe(k) { const h = Math.floor(k / 4), m = (k % 4) * 15; return FR() ? `${h} h ${String(m).padStart(2, "0")}` : `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`; }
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

/* ------------------------------------------------------------ cartes */
function carteBe() {
  const d = etat.be, fig = $("courbe-be"), ch = $("chiffres-be");
  if (d === undefined) { fig.innerHTML = `<div class="courbe-vide">${t("Chargement…", "Loading…")}</div>`; ch.innerHTML = ""; return; }
  if (!d) { fig.innerHTML = `<div class="courbe-vide">${t("Prévision indisponible pour l'instant", "Forecast unavailable right now")}</div>`; ch.innerHTML = ""; return; }
  const cleP = (j) => j.principal || (d.modeles && d.modeles[0]);
  const k = dernierJour(d.jours, cleP); if (!k) { etat.be = null; return carteBe(); }
  const j = d.jours[k], p = cleP(j), n = j.n || 96;
  const q10 = serie(j, "q10", p), q50 = serie(j, "q50", p), q90 = serie(j, "q90", p);
  const ymax = Math.max(1, ...q90.filter((x) => x != null)) * 1.08, P = pic(q50);
  const titre = k === d.demain ? t("Demain", "Tomorrow") : t("Dernière prévision", "Latest forecast");
  fig.innerHTML = `<figcaption class="courbe-titre"><span>${titre} · ${jourLong(k)}</span><span class="direct">${t("calculée le", "made")} ${calculeA(j.calcule_le)}</span></figcaption>`
    + `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${cadre(n)}<path class="bande-be apparait" d="${bande(q10, q90, n, ymax)}"/><path class="ligne-be trace" d="${chemin(q50, n, ymax)}"/></svg>`
    + `<div class="legende"><span style="--c: var(--be-trait)">${t("prévision", "forecast")}</span><span style="--c: var(--be-bande)">${t("fourchette 8 fois sur 10", "8-in-10 range")}</span></div>`;
  animer(fig);
  ch.innerHTML = `<div style="--c: var(--jaune)"><dt>${t("Énergie attendue", "Expected energy")}</dt><dd>${nombre(somme(q50) * 0.25 / 1000, 1)}<small>GWh</small></dd></div>`
    + `<div style="--c: var(--ink)"><dt>${t("Pic", "Peak")}</dt><dd>${nombre(P.m)}<small>MW</small><span class="sous">${t("vers", "around")} ${heureDe(P.k)}</span></dd></div>`;
  $("carte-be").setAttribute("aria-label", t(`Belgique, solaire : ${nombre(somme(q50) * 0.25 / 1000, 1)} GWh attendus le ${jourLong(k)}. Voir la prévision.`,
    `Belgium, solar: ${nombre(somme(q50) * 0.25 / 1000, 1)} GWh expected on ${jourLong(k)}. See the forecast.`));
}
function carteDe() {
  const d = etat.de, fig = $("courbe-de"), ch = $("chiffres-de");
  if (d === undefined) { fig.innerHTML = `<div class="courbe-vide">${t("Chargement…", "Loading…")}</div>`; ch.innerHTML = ""; return; }
  if (!d) { fig.innerHTML = `<div class="courbe-vide">${t("Prévision indisponible pour l'instant", "Forecast unavailable right now")}</div>`; ch.innerHTML = ""; return; }
  const E = d.filieres.eolien, S = d.filieres.solaire;
  const pE = (j) => j.principal || E.principal, pS = (j) => j.principal || S.principal;
  const k = dernierJour(E.jours, pE); if (!k || !S.jours[k]) { etat.de = null; return carteDe(); }
  const je = E.jours[k], js = S.jours[k], n = je.n || 96;
  const v10 = serie(je, "q10", pE(je)), v50 = serie(je, "q50", pE(je)), v90 = serie(je, "q90", pE(je)), s50 = serie(js, "q50", pS(js)) || new Array(n).fill(null);
  const ymax = Math.max(1, ...v90.filter((x) => x != null), ...s50.filter((x) => x != null)) * 1.08;
  const titre = k === d.demain ? t("Demain", "Tomorrow") : t("Dernière prévision", "Latest forecast");
  fig.innerHTML = `<figcaption class="courbe-titre"><span>${titre} · ${jourLong(k)}</span><span class="direct">${t("calculée le", "made")} ${calculeA(je.calcule_le)}</span></figcaption>`
    + `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${cadre(n)}<path class="bande-vent apparait" d="${bande(v10, v90, n, ymax)}"/>`
    + `<path class="ligne-vent trace" d="${chemin(v50, n, ymax)}"/><path class="ligne-sol trace" d="${chemin(s50, n, ymax)}"/></svg>`
    + `<div class="legende"><span style="--c: var(--de-vent)">${t("éolien", "wind")}</span><span style="--c: var(--de-sol)">${t("solaire", "solar")}</span></div>`;
  animer(fig);
  const gE = somme(v50) * 0.25 / 1000, gS = somme(s50) * 0.25 / 1000;
  ch.innerHTML = `<div style="--c: var(--de-vent)"><dt>${t("Éolien attendu", "Expected wind")}</dt><dd>${nombre(gE, gE < 10 ? 1 : 0)}<small>GWh</small><span class="sous">${t("pic", "peak")} ${nombre(pic(v50).m)} MW</span></dd></div>`
    + `<div style="--c: var(--de-sol)"><dt>${t("Solaire attendu", "Expected solar")}</dt><dd>${nombre(gS, gS < 10 ? 1 : 0)}<small>GWh</small><span class="sous">${t("pic", "peak")} ${nombre(pic(s50).m)} MW</span></dd></div>`;
  $("carte-de").setAttribute("aria-label", t(`Allemagne de l'Est, zone 50Hertz : ${nombre(gE, 0)} GWh d'éolien et ${nombre(gS, 1)} GWh de solaire attendus le ${jourLong(k)}. Voir la prévision.`,
    `Eastern Germany, 50Hertz zone: ${nombre(gE, 0)} GWh of wind and ${nombre(gS, 1)} GWh of solar expected on ${jourLong(k)}. See the forecast.`));
}

/* ------------------------------------------------------------ réglages */
function afficher() {
  document.documentElement.lang = etat.langue;
  $("langue").textContent = FR() ? "EN" : "FR";
  $("langue").setAttribute("aria-label", FR() ? "Switch to English" : "Passer en français");
  $("theme").setAttribute("aria-pressed", document.documentElement.dataset.theme === "dark");
  $("theme").setAttribute("title", t("Mode nuit", "Dark mode"));
  document.title = t("Prévisions solaire et éolien à J+1 · Belgique et 50Hertz", "Day-ahead solar and wind forecasts · Belgium and 50Hertz");
  carteBe(); carteDe();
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
  charger("data/donnees_50hertz.json").then((d) => { etat.de = d; carteDe(); });
}
document.addEventListener("DOMContentLoaded", demarrer);
