// Repbot : Rob part de sa base, au centre du repère, et va chercher des cristaux.
// Chaque ligne « ( … ; … ) » est un aller : le premier nombre fait avancer Rob à l'horizontale,
// le second à la verticale. S'il tombe sur un cristal, il le ramène à la base (un seul à la fois).
// Le sens des deux nombres n'est jamais affiché : c'est aux élèves de le découvrir.

const SVG_NS = "http://www.w3.org/2000/svg";
const TAILLE_VUE = 1000;   // côté du viewBox
const MARGE = 60;          // place pour les graduations
const CENTRE = TAILLE_VUE / 2;
const ENCRE = "#22304f";
const COULEURS = ["#ff5a5f", "#4f7cff", "#22b573", "#ffb020", "#a259ff", "#ff7ac6", "#00b8d9", "#8d6e63"];
const GRIS = "#c7cfe2";

const el = {
  plan: document.getElementById("plan"),
  grille: document.getElementById("grille"),
  axes: document.getElementById("axes"),
  graduations: document.getElementById("graduations"),
  base: document.getElementById("base"),
  traces: document.getElementById("traces"),
  objets: document.getElementById("objets"),
  robot: document.getElementById("robot"),
  porte: null,
  taille: document.getElementById("taille"),
  effacer: document.getElementById("effacer"),
  commande: document.getElementById("commande"),
  lignes: document.getElementById("lignes"),
  recolte: document.getElementById("recolte"),
  go: document.getElementById("go"),
  message: document.getElementById("message"),
  pleinEcran: document.getElementById("plein-ecran"),
};

const etat = {
  n: 10,           // le repère va de -n à n sur chaque axe
  objets: [],      // { x, y, couleur, noeud, ramene }
  enCours: false,
};

// ---------- outils ----------

function unite() {
  return (TAILLE_VUE - 2 * MARGE) / (2 * etat.n);
}
function versEcranX(x) { return CENTRE + x * unite(); }
function versEcranY(y) { return CENTRE - y * unite(); }

function creer(nom, attributs, parent) {
  const noeud = document.createElementNS(SVG_NS, nom);
  for (const [cle, valeur] of Object.entries(attributs)) noeud.setAttribute(cle, valeur);
  if (parent) parent.appendChild(noeud);
  return noeud;
}

// Signe moins typographique et virgule, comme dans un manuel.
function ecrire(nombre) {
  return String(nombre).replace("-", "−").replace(".", ",");
}

function attendre(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function proche(u, v) {
  return Math.abs(u - v) < 1e-9;
}

// Environ 10 nombres écrits par demi-axe au maximum.
function pasGraduation(n) {
  if (n <= 10) return 1;
  if (n <= 20) return 2;
  if (n <= 50) return 10;
  return 20;
}

// ---------- repère ----------

function dessinerRepere() {
  el.grille.replaceChildren();
  el.axes.replaceChildren();
  el.graduations.replaceChildren();

  const n = etat.n;
  const u = unite();
  const pas = pasGraduation(n);
  const min = MARGE;
  const max = TAILLE_VUE - MARGE;

  // Grillage très fin (une ligne par unité si elle reste lisible), plus marqué aux graduations.
  const montrerUnites = u >= 4;
  for (let k = -n; k <= n; k++) {
    if (k === 0) continue;
    const fort = k % pas === 0;
    if (!fort && !montrerUnites) continue;
    const classe = fort && pas > 1 ? "fort" : "fin";
    creer("line", { x1: versEcranX(k), y1: min, x2: versEcranX(k), y2: max, class: classe }, el.grille);
    creer("line", { x1: min, y1: versEcranY(k), x2: max, y2: versEcranY(k), class: classe }, el.grille);
  }

  // Axes en trait plein, avec une flèche au bout.
  creer("line", { x1: min - 20, y1: CENTRE, x2: max + 22, y2: CENTRE }, el.axes);
  creer("line", { x1: CENTRE, y1: max + 20, x2: CENTRE, y2: min - 22 }, el.axes);
  creer("path", { d: `M ${max + 38} ${CENTRE} l -18 -9 l 0 18 z` }, el.axes);
  creer("path", { d: `M ${CENTRE} ${min - 38} l -9 18 l 18 0 z` }, el.axes);

  for (let k = -n; k <= n; k += pas) {
    if (k === 0) continue;
    const gx = versEcranX(k);
    const gy = versEcranY(k);
    creer("line", { x1: gx, y1: CENTRE - 7, x2: gx, y2: CENTRE + 7 }, el.graduations);
    creer("line", { x1: CENTRE - 7, y1: gy, x2: CENTRE + 7, y2: gy }, el.graduations);
    creer("text", { x: gx, y: CENTRE + 31, "text-anchor": "middle" }, el.graduations).textContent = ecrire(k);
    creer("text", { x: CENTRE - 14, y: gy + 8, "text-anchor": "end" }, el.graduations).textContent = ecrire(k);
  }
  creer("text", { x: CENTRE - 14, y: CENTRE + 31, "text-anchor": "end" }, el.graduations).textContent = "0";
}

// La base de Rob, posée sur l'origine.
function dessinerBase() {
  el.base.replaceChildren();
  creer("circle", { cx: CENTRE, cy: CENTRE, r: 34, fill: "#eef3ff", stroke: "#4f7cff", "stroke-width": 3, "stroke-dasharray": "7 6" }, el.base);
  creer("circle", { cx: CENTRE, cy: CENTRE, r: 22, fill: "#dce6ff" }, el.base);
}

// ---------- Rob (symétrique) ----------

function dessinerRobot() {
  el.robot.replaceChildren();
  creer("ellipse", { cx: 0, cy: 30, rx: 22, ry: 5, fill: "rgba(34,48,79,0.18)" }, el.robot);
  const corps = creer("g", { id: "robot-corps" }, el.robot);
  creer("line", { x1: 0, y1: -50, x2: 0, y2: -38, stroke: ENCRE, "stroke-width": 3.5, "stroke-linecap": "round" }, corps);
  creer("circle", { cx: 0, cy: -52, r: 5.5, fill: "#ff8a3d", stroke: ENCRE, "stroke-width": 2 }, corps);
  for (const s of [-1, 1]) {
    creer("rect", { x: s === -1 ? -31 : 23, y: -2, width: 8, height: 18, rx: 4, fill: "#8fb0ff", stroke: ENCRE, "stroke-width": 2.5 }, corps);
  }
  creer("rect", { x: -22, y: -8, width: 44, height: 30, rx: 9, fill: "#6f95ff", stroke: ENCRE, "stroke-width": 2.5 }, corps);
  creer("circle", { cx: 0, cy: 7, r: 6, fill: "#ffd23f", stroke: ENCRE, "stroke-width": 2 }, corps);
  creer("rect", { x: -26, y: -40, width: 52, height: 34, rx: 12, fill: "#4f7cff", stroke: ENCRE, "stroke-width": 2.5 }, corps);
  creer("rect", { x: -19, y: -34, width: 38, height: 22, rx: 8, fill: "#eaf0ff" }, corps);
  for (const s of [-1, 1]) {
    creer("circle", { cx: 8 * s, cy: -25, r: 4.2, fill: ENCRE }, corps);
    creer("circle", { cx: 8 * s + 1.4, cy: -26.4, r: 1.3, fill: "#fff" }, corps);
  }
  creer("path", { d: "M -6 -18 Q 0 -13 6 -18", fill: "none", stroke: ENCRE, "stroke-width": 2.2, "stroke-linecap": "round" }, corps);
  creer("rect", { x: -20, y: 20, width: 40, height: 10, rx: 5, fill: ENCRE }, corps);
  for (const cx of [-12, 0, 12]) creer("circle", { cx, cy: 25, r: 2.2, fill: "#8a97b8" }, corps);
  // Le cristal transporté, porté au-dessus de la tête.
  el.porte = creer("g", { transform: "translate(0 -78) scale(0.8)", class: "cache" }, corps);
  placerRobot(0, 0);
}

function placerRobot(x, y) {
  el.robot.setAttribute("transform", `translate(${versEcranX(x)} ${versEcranY(y)})`);
}

function porter(couleur) {
  el.porte.replaceChildren();
  if (couleur) {
    dessinCristal(el.porte, couleur);
    el.porte.classList.remove("cache");
  } else {
    el.porte.classList.add("cache");
  }
}

// ---------- cristaux ----------

// Un cristal centré sur (0, 0), environ 36 × 40.
function dessinCristal(parent, couleur) {
  creer("path", { d: "M -16 -6 L -8 -18 L 8 -18 L 16 -6 L 0 18 Z", fill: couleur, stroke: ENCRE, "stroke-width": 2.2, "stroke-linejoin": "round" }, parent);
  creer("path", { d: "M -16 -6 L 16 -6 M -8 -18 L -4 -6 L 0 18 L 4 -6 L 8 -18", fill: "none", stroke: ENCRE, "stroke-width": 1.4, "stroke-linejoin": "round", opacity: 0.55 }, parent);
  creer("path", { d: "M -9 -14 L -5 -14 L -7 -9 Z", fill: "#fff", opacity: 0.8 }, parent);
}

function couleurLibre() {
  const prises = new Set(etat.objets.map((o) => o.couleur));
  return COULEURS.find((c) => !prises.has(c));
}

function ajouterObjet(x, y) {
  const couleur = couleurLibre();
  if (!couleur) return; // 8 cristaux au maximum
  const noeud = creer("g", { transform: `translate(${versEcranX(x)} ${versEcranY(y)})` }, el.objets);
  creer("ellipse", { cx: 0, cy: 28, rx: 15, ry: 4.5, fill: "rgba(34,48,79,0.18)" }, noeud);
  dessinCristal(creer("g", { transform: "scale(1.35)" }, creer("g", { class: "flotte" }, noeud)), couleur);
  etat.objets.push({ x, y, couleur, noeud, ramene: false });
  construireLignes();
}

function retirerObjet(index) {
  etat.objets[index].noeud.remove();
  etat.objets.splice(index, 1);
  construireLignes();
}

function effacerObjets() {
  if (etat.enCours) return;
  etat.objets = [];
  el.objets.replaceChildren();
  remettreAZero();
  construireLignes();
}

// Remet les cristaux à leur place et Rob à sa base.
function remettreAZero() {
  for (const o of etat.objets) {
    o.ramene = false;
    o.noeud.classList.remove("cache");
  }
  el.robot.classList.remove("content", "roule");
  el.traces.replaceChildren();
  porter(null);
  placerRobot(0, 0);
  cacherMessage();
  for (const ligne of el.lignes.querySelectorAll(".ligne")) marquerLigne(ligne, null);
  afficherRecolte();
}

// Les cristaux déjà rapportés à la base, affichés dans le panneau.
function afficherRecolte() {
  el.recolte.replaceChildren();
  for (const o of etat.objets) {
    const icone = creer("svg", { viewBox: "-20 -22 40 44", class: o.ramene ? "" : "vide" });
    dessinCristal(icone, o.ramene ? o.couleur : GRIS);
    el.recolte.appendChild(icone);
  }
}

// ---------- lignes de déplacement ----------

function valeursTapees() {
  return [...el.lignes.querySelectorAll(".ligne")].map((ligne) => [
    ligne.querySelector(".n1").value,
    ligne.querySelector(".n2").value,
  ]);
}

// Une ligne par cristal (au moins une).
function construireLignes() {
  const anciennes = valeursTapees();
  el.lignes.replaceChildren();
  const nombre = Math.max(1, etat.objets.length);
  for (let i = 0; i < nombre; i++) {
    const ligne = document.createElement("div");
    ligne.className = "ligne";
    ligne.innerHTML = `
      <span class="numero">${i + 1}</span>
      <span class="parenthese">(</span>
      <input class="nombre n1" type="text" inputmode="decimal" aria-label="Premier nombre, ligne ${i + 1}">
      <span class="pv">;</span>
      <input class="nombre n2" type="text" inputmode="decimal" aria-label="Second nombre, ligne ${i + 1}">
      <span class="parenthese">)</span>
      <span class="etat"></span>`;
    const [v1, v2] = anciennes[i] || ["", ""];
    ligne.querySelector(".n1").value = v1;
    ligne.querySelector(".n2").value = v2;
    for (const champ of ligne.querySelectorAll(".nombre")) {
      champ.addEventListener("input", () => {
        champ.classList.remove("erreur");
        marquerLigne(ligne, null);
      });
    }
    el.lignes.appendChild(ligne);
  }
  afficherRecolte();
}

function lireNombre(champ) {
  const texte = champ.value.trim().replace(",", ".").replace("−", "-");
  if (!/^[-+]?\d*\.?\d+$/.test(texte)) {
    champ.classList.remove("erreur");
    void champ.offsetWidth; // relance l'animation
    champ.classList.add("erreur");
    return null;
  }
  champ.classList.remove("erreur");
  return Number(texte);
}

// resultat : null, "active", "reussie" (avec la couleur du cristal) ou "ratee".
function marquerLigne(ligne, resultat, couleur) {
  ligne.classList.remove("active", "reussie", "ratee");
  ligne.style.removeProperty("--cristal");
  const marque = ligne.querySelector(".etat");
  marque.replaceChildren();
  if (!resultat) return;
  ligne.classList.add(resultat);
  if (resultat === "reussie") {
    ligne.style.setProperty("--cristal", couleur);
    const icone = creer("svg", { viewBox: "-20 -22 40 44" }, marque);
    dessinCristal(icone, couleur);
  } else if (resultat === "ratee") {
    marque.textContent = "✗";
  }
}

// ---------- lancement ----------

async function lancer(evenement) {
  evenement.preventDefault();
  if (etat.enCours) return;

  const lignes = [...el.lignes.querySelectorAll(".ligne")];
  const couples = lignes.map((ligne) => [
    lireNombre(ligne.querySelector(".n1")),
    lireNombre(ligne.querySelector(".n2")),
  ]);
  if (couples.some(([a, b]) => a === null || b === null)) return;

  etat.enCours = true;
  el.go.disabled = true;
  el.taille.disabled = true;
  remettreAZero();

  for (let i = 0; i < couples.length; i++) {
    const [a, b] = couples[i];
    const ligne = lignes[i];
    const base = { x: 0, y: 0 };
    const coin = { x: a, y: 0 };
    const arrivee = { x: a, y: b };

    // Aller : d'abord le premier nombre (horizontal), puis le second (vertical).
    marquerLigne(ligne, "active");
    el.traces.replaceChildren();
    const trace = creer("path", {}, el.traces);
    el.robot.classList.add("roule");
    await deplacer(base, coin, trace, [base]);
    await deplacer(coin, arrivee, trace, [base, coin]);
    el.robot.classList.remove("roule");

    // Un cristal encore sur place à cet endroit ?
    const objet = etat.objets.find((o) => !o.ramene && proche(o.x, a) && proche(o.y, b));

    if (objet) {
      objet.noeud.classList.add("cache");
      porter(objet.couleur);
      el.robot.classList.add("content");
      await attendre(700);
      el.robot.classList.remove("content");
    } else if (etat.objets.length) {
      afficherMessage("Réessaye !", "rate");
      await attendre(900);
    }

    // Retour à la base par le même chemin, à l'envers.
    el.robot.classList.add("roule");
    await deplacer(arrivee, coin);
    await deplacer(coin, base);
    el.robot.classList.remove("roule");
    el.traces.replaceChildren();
    cacherMessage();

    if (objet) {
      objet.ramene = true;
      porter(null);
      marquerLigne(ligne, "reussie", objet.couleur);
      afficherRecolte();
    } else if (etat.objets.length) {
      marquerLigne(ligne, "ratee");
    } else {
      marquerLigne(ligne, null);
    }
    await attendre(250);
  }

  if (etat.objets.length && etat.objets.every((o) => o.ramene)) {
    afficherMessage("Bravo !", "bravo");
    el.robot.classList.add("content");
  }

  etat.enCours = false;
  el.go.disabled = false;
  el.taille.disabled = false;
}

// Déplacement animé en ligne droite. Si une trace est donnée, elle suit Rob.
function deplacer(de, vers, trace = null, avant = null) {
  const distance = Math.hypot(vers.x - de.x, vers.y - de.y);
  if (distance === 0) return Promise.resolve();
  // Durée selon la longueur à l'écran, entre 0,5 s et 2,5 s.
  const duree = Math.min(2500, Math.max(500, distance * unite() * 2.8));

  return new Promise((resolve) => {
    const debut = performance.now();
    function etape(maintenant) {
      const t = Math.min(1, (maintenant - debut) / duree);
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const x = de.x + (vers.x - de.x) * e;
      const y = de.y + (vers.y - de.y) * e;
      placerRobot(x, y);
      if (trace) {
        trace.setAttribute("d", [...avant, { x, y }]
          .map((p, k) => `${k === 0 ? "M" : "L"} ${versEcranX(p.x)} ${versEcranY(p.y)}`)
          .join(" "));
      }
      if (t < 1) requestAnimationFrame(etape);
      else resolve();
    }
    requestAnimationFrame(etape);
  });
}

function afficherMessage(texte, classe) {
  el.message.textContent = texte;
  el.message.className = `message ${classe}`;
}

function cacherMessage() {
  el.message.className = "message cache";
}

// ---------- clics et réglages ----------

function pointClique(evenement) {
  if (etat.enCours) return;
  const ctm = el.plan.getScreenCTM();
  if (!ctm) return;
  const p = new DOMPoint(evenement.clientX, evenement.clientY).matrixTransform(ctm.inverse());
  const x = Math.round((p.x - CENTRE) / unite());
  const y = Math.round((CENTRE - p.y) / unite());
  if (Math.abs(x) > etat.n || Math.abs(y) > etat.n) return;
  if (x === 0 && y === 0) return; // c'est la base

  remettreAZero();
  // Cliquer sur un cristal le retire.
  const index = etat.objets.findIndex((o) => o.x === x && o.y === y);
  if (index >= 0) retirerObjet(index);
  else ajouterObjet(x, y);
}

function changerTaille() {
  etat.n = Number(el.taille.value);
  try { localStorage.setItem("repbot-taille", el.taille.value); } catch (e) { /* stockage indisponible */ }
  dessinerRepere();
  dessinerBase();
  effacerObjets();
}

function basculerPleinEcran() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.();
  }
}

function demarrer() {
  try {
    const memo = localStorage.getItem("repbot-taille");
    if (memo && el.taille.querySelector(`option[value="${memo}"]`)) el.taille.value = memo;
  } catch (e) { /* stockage indisponible */ }
  etat.n = Number(el.taille.value);

  dessinerRepere();
  dessinerBase();
  dessinerRobot();
  construireLignes();

  el.plan.addEventListener("click", pointClique);
  el.commande.addEventListener("submit", lancer);
  el.taille.addEventListener("change", changerTaille);
  el.effacer.addEventListener("click", effacerObjets);
  el.pleinEcran.addEventListener("click", basculerPleinEcran);
}

demarrer();
