// Repbot : Rob part de sa base, au centre du repère, et va chercher des cristaux.
// Chaque ligne « ( … ; … ) » est un aller : le premier nombre fait avancer Rob à l'horizontale,
// le second à la verticale. S'il tombe sur un cristal, il le ramène à la base (un seul à la fois).
// Le sens des deux nombres n'est jamais affiché : c'est aux élèves de le découvrir.

const SVG_NS = "http://www.w3.org/2000/svg";
const TAILLE_VUE = 1000;   // côté du repère complet
const MARGE = 52;          // place pour les graduations
const CENTRE = TAILLE_VUE / 2;
const NUIT = "#0b0d26";
const COULEURS = ["#ff3ea5", "#38e8ff", "#7dff5a", "#ffd23f", "#b06bff", "#ff8a3d", "#ff5a5f", "#ffffff"];
const GRIS = "#8e9bd6";

// ---------- sprites en pixels ----------

// Rob, symétrique. Chaque lettre est une couleur, le point est transparent.
const SPRITE_ROB = [
  "......MM......",
  "......KK......",
  "..KKKKKKKKKK..",
  ".KCCCCCCCCCCK.",
  ".KCWWWWWWWWCK.",
  ".KCWKKWWKKWCK.",
  ".KCWKKWWKKWCK.",
  ".KCWWWWWWWWCK.",
  ".KCWWKKKKWWCK.",
  ".KCCCCCCCCCCK.",
  "..KKKKKKKKKK..",
  "KDKCCCYYCCCKDK",
  "KDKCCCYYCCCKDK",
  "KDKCCCCCCCCKDK",
  "...KKKKKKKK...",
  "...KGGGGGGK...",
  "...KKKKKKKK...",
];
const COULEURS_ROB = { K: NUIT, C: "#38e8ff", D: "#1a8fb5", W: "#e8f7ff", M: "#ff3ea5", Y: "#ffd23f", G: "#6b7aa8" };

// Un cristal : C = couleur, D = couleur sombre, W = reflet.
const SPRITE_CRISTAL = [
  "..KKKKK..",
  ".KWCCCCK.",
  "KWCCCCCCK",
  "KCCCCCCDK",
  ".KCCCCDK.",
  "..KCCDK..",
  "...KCK...",
  "....K....",
];

function assombrir(hex) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.round(v * 0.55).toString(16).padStart(2, "0");
  return `#${f(n >> 16)}${f((n >> 8) & 255)}${f(n & 255)}`;
}

// Dessine un sprite centré sur (0, 0), avec des pixels de côté p.
function dessinerSprite(parent, sprite, palette, p, decalageY = 0) {
  const g = creer("g", { class: "pixels" }, parent);
  const largeur = sprite[0].length;
  const hauteur = sprite.length;
  sprite.forEach((ligne, j) => {
    let i = 0;
    while (i < largeur) {
      const c = ligne[i];
      if (c === ".") { i++; continue; }
      let fin = i;
      while (fin < largeur && ligne[fin] === c) fin++;
      creer("rect", {
        x: (i - largeur / 2) * p,
        y: (j - hauteur / 2) * p + decalageY,
        width: (fin - i) * p + 0.4,
        height: p + 0.4,
        fill: palette[c],
      }, g);
      i = fin;
    }
  });
  return g;
}

function dessinCristal(parent, couleur, p = 4) {
  return dessinerSprite(parent, SPRITE_CRISTAL, { K: NUIT, C: couleur, D: assombrir(couleur), W: "#ffffff" }, p);
}

// ---------- éléments de la page ----------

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
  logo: document.getElementById("logo"),
  taille: document.getElementById("taille"),
  effacer: document.getElementById("effacer"),
  commande: document.getElementById("commande"),
  lignes: document.getElementById("lignes"),
  recolte: document.getElementById("recolte"),
  go: document.getElementById("go"),
  message: document.getElementById("message"),
  pleinEcran: document.getElementById("plein-ecran"),
  zoomPlus: document.getElementById("zoom-plus"),
  zoomMoins: document.getElementById("zoom-moins"),
  zoomReset: document.getElementById("zoom-reset"),
};

const etat = {
  n: 10,           // le repère va de -n à n sur chaque axe
  objets: [],      // { x, y, couleur, noeud, ramene }
  enCours: false,
  vue: { x: 0, y: 0, c: TAILLE_VUE },  // partie visible du repère (zoom)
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
  creer("line", { x1: min - 14, y1: CENTRE, x2: max + 16, y2: CENTRE }, el.axes);
  creer("line", { x1: CENTRE, y1: max + 14, x2: CENTRE, y2: min - 16 }, el.axes);
  creer("path", { d: `M ${max + 34} ${CENTRE} l -20 -11 l 0 22 z` }, el.axes);
  creer("path", { d: `M ${CENTRE} ${min - 34} l -11 20 l 22 0 z` }, el.axes);

  for (let k = -n; k <= n; k += pas) {
    if (k === 0) continue;
    const gx = versEcranX(k);
    const gy = versEcranY(k);
    creer("line", { x1: gx, y1: CENTRE - 9, x2: gx, y2: CENTRE + 9 }, el.graduations);
    creer("line", { x1: CENTRE - 9, y1: gy, x2: CENTRE + 9, y2: gy }, el.graduations);
    creer("text", { x: gx, y: CENTRE + 42, "text-anchor": "middle" }, el.graduations).textContent = ecrire(k);
    creer("text", { x: CENTRE - 16, y: gy + 12, "text-anchor": "end" }, el.graduations).textContent = ecrire(k);
  }
  creer("text", { x: CENTRE - 16, y: CENTRE + 42, "text-anchor": "end" }, el.graduations).textContent = "0";
}

// La base de Rob, posée sur l'origine.
function dessinerBase() {
  el.base.replaceChildren();
  creer("rect", { x: CENTRE - 34, y: CENTRE - 34, width: 68, height: 68, fill: "rgba(255,62,165,0.12)", stroke: "#ff3ea5", "stroke-width": 3, "stroke-dasharray": "8 6", class: "pixels" }, el.base);
}

// ---------- Rob ----------

function dessinerRobot() {
  el.robot.replaceChildren();
  creer("rect", { x: -26, y: 38, width: 52, height: 7, fill: "rgba(0,0,0,0.35)", class: "pixels" }, el.robot);
  const corps = creer("g", { id: "robot-corps" }, el.robot);
  dessinerSprite(corps, SPRITE_ROB, COULEURS_ROB, 5, -4);
  // Le cristal transporté, au-dessus de la tête.
  el.porte = creer("g", { transform: "translate(0 -66)", class: "cache" }, corps);
  placerRobot(0, 0);

  dessinerSprite(el.logo, SPRITE_ROB, COULEURS_ROB, 1);
  el.logo.setAttribute("viewBox", "-7 -8.5 14 17");
}

function placerRobot(x, y) {
  el.robot.setAttribute("transform", `translate(${versEcranX(x)} ${versEcranY(y)})`);
}

function porter(couleur) {
  el.porte.replaceChildren();
  if (couleur) {
    dessinCristal(el.porte, couleur, 4);
    el.porte.classList.remove("cache");
  } else {
    el.porte.classList.add("cache");
  }
}

// ---------- cristaux ----------

function couleurLibre() {
  const prises = new Set(etat.objets.map((o) => o.couleur));
  return COULEURS.find((c) => !prises.has(c));
}

function ajouterObjet(x, y) {
  const couleur = couleurLibre();
  if (!couleur) return; // 8 cristaux au maximum
  const noeud = creer("g", { transform: `translate(${versEcranX(x)} ${versEcranY(y)})` }, el.objets);
  creer("rect", { x: -16, y: 22, width: 32, height: 6, fill: "rgba(0,0,0,0.35)", class: "pixels" }, noeud);
  dessinCristal(creer("g", { class: "flotte" }, noeud), couleur, 5);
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
    const icone = creer("svg", { viewBox: "-20 -18 40 36", class: o.ramene ? "" : "vide" });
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
    dessinCristal(creer("svg", { viewBox: "-20 -18 40 36" }, marque), couleur);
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
      afficherMessage("RÉESSAYE !", "rate");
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
    afficherMessage("BRAVO !", "bravo");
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

// ---------- zoom et déplacement de la vue ----------

const ZOOM_MIN = 160;  // côté visible le plus petit (zoom maximum)

function appliquerVue() {
  const v = etat.vue;
  v.c = Math.min(TAILLE_VUE, Math.max(ZOOM_MIN, v.c));
  v.x = Math.min(TAILLE_VUE - v.c, Math.max(0, v.x));
  v.y = Math.min(TAILLE_VUE - v.c, Math.max(0, v.y));
  el.plan.setAttribute("viewBox", `${v.x} ${v.y} ${v.c} ${v.c}`);
}

// Zoome d'un facteur f autour du point (px, py) du repère (le centre de la vue par défaut).
function zoomer(f, px, py) {
  const v = etat.vue;
  if (px === undefined) { px = v.x + v.c / 2; py = v.y + v.c / 2; }
  const nouveau = Math.min(TAILLE_VUE, Math.max(ZOOM_MIN, v.c / f));
  v.x = px - (px - v.x) * (nouveau / v.c);
  v.y = py - (py - v.y) * (nouveau / v.c);
  v.c = nouveau;
  appliquerVue();
}

function vueComplete() {
  etat.vue = { x: 0, y: 0, c: TAILLE_VUE };
  appliquerVue();
}

function versRepere(evenement) {
  const ctm = el.plan.getScreenCTM();
  if (!ctm) return null;
  return new DOMPoint(evenement.clientX, evenement.clientY).matrixTransform(ctm.inverse());
}

// Glisser déplace la vue ; un simple clic pose ou retire un cristal.
const glisse = { actif: false, bouge: false, x: 0, y: 0, vx: 0, vy: 0 };

function pointeurBas(evenement) {
  glisse.actif = true;
  glisse.bouge = false;
  glisse.x = evenement.clientX;
  glisse.y = evenement.clientY;
  glisse.vx = etat.vue.x;
  glisse.vy = etat.vue.y;
  el.plan.setPointerCapture(evenement.pointerId);
}

function pointeurBouge(evenement) {
  if (!glisse.actif) return;
  const dx = evenement.clientX - glisse.x;
  const dy = evenement.clientY - glisse.y;
  if (!glisse.bouge && Math.hypot(dx, dy) < 6) return;
  glisse.bouge = true;
  if (etat.vue.c >= TAILLE_VUE) return; // rien à déplacer sans zoom
  el.plan.classList.add("deplace");
  const echelle = etat.vue.c / el.plan.getBoundingClientRect().width;
  etat.vue.x = glisse.vx - dx * echelle;
  etat.vue.y = glisse.vy - dy * echelle;
  appliquerVue();
}

function pointeurHaut(evenement) {
  if (!glisse.actif) return;
  glisse.actif = false;
  el.plan.classList.remove("deplace");
  if (!glisse.bouge) pointClique(evenement);
}

function molette(evenement) {
  evenement.preventDefault();
  const p = versRepere(evenement);
  if (!p) return;
  zoomer(evenement.deltaY < 0 ? 1.15 : 1 / 1.15, p.x, p.y);
}

// ---------- clics et réglages ----------

function pointClique(evenement) {
  if (etat.enCours) return;
  const p = versRepere(evenement);
  if (!p) return;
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
  vueComplete();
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
  appliquerVue();

  el.plan.addEventListener("pointerdown", pointeurBas);
  el.plan.addEventListener("pointermove", pointeurBouge);
  el.plan.addEventListener("pointerup", pointeurHaut);
  el.plan.addEventListener("pointercancel", () => { glisse.actif = false; });
  el.plan.addEventListener("wheel", molette, { passive: false });
  el.zoomPlus.addEventListener("click", () => zoomer(1.4));
  el.zoomMoins.addEventListener("click", () => zoomer(1 / 1.4));
  el.zoomReset.addEventListener("click", vueComplete);

  el.commande.addEventListener("submit", lancer);
  el.taille.addEventListener("change", changerTaille);
  el.effacer.addEventListener("click", effacerObjets);
  el.pleinEcran.addEventListener("click", basculerPleinEcran);
}

demarrer();
