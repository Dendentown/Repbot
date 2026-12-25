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

// Rob : une roue qui roule, avec son visage à l'intérieur.
const ROUE_R = 24;            // rayon de la roue (unités du repère complet)
const COULEURS_JETS = ["#38e8ff", "#ff3ea5", "#ffd23f", "#c9d3f2"];

// Un joyau en losange : C = couleur, D = couleur sombre, W = reflet. Son pixel central est sur le point.
const SPRITE_CRISTAL = [
  "....K....",
  "...KWK...",
  "..KWCCK..",
  ".KWCCCCK.",
  "KCCCCCCDK",
  ".KCCCCDK.",
  "..KCCDK..",
  "...KDK...",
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
  particules: document.getElementById("particules"),
  crampons: null,
  porte: null,
  logo: document.getElementById("logo"),
  taille: document.getElementById("taille"),
  demi: document.getElementById("demi"),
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
  demi: false,     // lignes en pointillés aux demi-unités (et joyaux posés au 0,5 près)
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

  // Demi-unités en pointillés, si l'option est activée et qu'elles restent lisibles.
  if (etat.demi && u / 2 >= 4) {
    for (let k = -n + 0.5; k < n; k += 1) {
      creer("line", { x1: versEcranX(k), y1: min, x2: versEcranX(k), y2: max, class: "demi" }, el.grille);
      creer("line", { x1: min, y1: versEcranY(k), x2: max, y2: versEcranY(k), class: "demi" }, el.grille);
    }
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
  creer("rect", { x: CENTRE - 30, y: CENTRE - 30, width: 60, height: 60, fill: "rgba(255,62,165,0.12)", stroke: "#ff3ea5", "stroke-width": 3, "stroke-dasharray": "8 6", class: "pixels" }, el.base);
}

// ---------- Rob ----------

// Rob en pixel art : une roue de 16 × 16 pixels, avec son visage au milieu.
// 4 images : les crampons se décalent d'une image à l'autre, ce qui donne l'effet de roulement.
const PIX = 3;                 // taille d'un pixel de Rob
const TAILLE_ROUE = 16;
const COULEURS_ROUE = { K: NUIT, P: "#3a4590", T: "#c9d3f2", C: "#38e8ff", R: "#ff3ea5", W: "#ffffff", L: "#2f6dff" };

// humeur : "content" (sourire) ou "triste" (bouche à l'envers et larmes).
function imageRoue(phase, humeur = "content") {
  const lignes = [];
  const c = TAILLE_ROUE / 2;
  for (let j = 0; j < TAILLE_ROUE; j++) {
    let ligne = "";
    for (let i = 0; i < TAILLE_ROUE; i++) {
      const dx = i + 0.5 - c;
      const dy = j + 0.5 - c;
      const d = Math.hypot(dx, dy);
      if (d > 7.9) { ligne += "."; continue; }
      if (d > 5.4) {
        // pneu : 8 crampons clairs qui avancent avec la phase
        const angle = (Math.atan2(dy, dx) * 180) / Math.PI + 360;
        ligne += Math.floor((angle + phase * 22.5) / 45) % 2 === 0 ? "T" : "P";
        continue;
      }
      ligne += d > 4.4 ? "K" : "C";
    }
    lignes.push(ligne.split(""));
  }
  // visage (symétrique)
  for (const [x, y] of [[6, 6], [6, 7], [9, 6], [9, 7]]) lignes[y][x] = "K";
  if (humeur === "triste") {
    for (const [x, y] of [[7, 9], [8, 9], [6, 10], [9, 10]]) lignes[y][x] = "K";
    lignes[5][5] = "K"; lignes[5][10] = "K";     // sourcils tombants
    lignes[8][6] = "L"; lignes[8][9] = "L";      // larmes
  } else {
    for (const [x, y] of [[7, 9], [8, 9]]) lignes[y][x] = "K";
    lignes[5][6] = "W"; lignes[5][9] = "W";
    lignes[8][5] = "R"; lignes[8][10] = "R";
  }
  return lignes.map((l) => l.join(""));
}

const IMAGES_ROUE = {
  content: [0, 1, 2, 3].map((p) => imageRoue(p, "content")),
  triste: [0, 1, 2, 3].map((p) => imageRoue(p, "triste")),
};

// Dessine Rob centré sur (0, 0) : renvoie ses images, par humeur (une seule visible à la fois).
function dessinRoue(parent, p = PIX) {
  const images = {};
  for (const humeur of ["content", "triste"]) {
    images[humeur] = IMAGES_ROUE[humeur].map((image, k) => {
      const g = dessinerSprite(parent, image, COULEURS_ROUE, p);
      if (humeur !== "content" || k > 0) g.classList.add("cache");
      return g;
    });
  }
  return images;
}

let humeurRob = "content";
let imageRob = 0;

function montrerImageRob() {
  for (const humeur of ["content", "triste"]) {
    el.crampons[humeur].forEach((g, k) => g.classList.toggle("cache", humeur !== humeurRob || k !== imageRob));
  }
}

function changerHumeur(humeur) {
  humeurRob = humeur;
  montrerImageRob();
}

function dessinerRobot() {
  el.robot.replaceChildren();
  creer("rect", { x: -18, y: ROUE_R, width: 36, height: 3, fill: "rgba(0,0,0,0.45)", class: "pixels" }, el.robot);
  const corps = creer("g", { id: "robot-corps" }, el.robot);
  el.crampons = dessinRoue(corps);
  // Le cristal transporté, au-dessus de la roue.
  el.porte = creer("g", { transform: `translate(0 ${-ROUE_R - 16})`, class: "cache" }, corps);
  placerRobot(0, 0);

  el.logo.replaceChildren();
  dessinRoue(el.logo, 1);
  el.logo.setAttribute("viewBox", "-8 -8 16 16");
}

let angleRoue = 0;
let dernierePosition = null;

// Place Rob ; s'il a avancé, la roue tourne d'autant (sens selon la direction).
function placerRobot(x, y, roule = false) {
  const sx = versEcranX(x);
  const sy = versEcranY(y);
  if (roule && dernierePosition) {
    const d = (sx - dernierePosition.sx) + (sy - dernierePosition.sy);
    angleRoue += (d / ROUE_R) * (180 / Math.PI);
    imageRob = ((Math.floor(angleRoue / 22.5) % 4) + 4) % 4;
    montrerImageRob();
  }
  dernierePosition = { sx, sy };
  el.robot.setAttribute("transform", `translate(${sx} ${sy})`);
}

// ---------- petits jets de cubes derrière Rob ----------

const jets = [];
let boucleJets = false;

function lancerJets(sx, sy, dirX, dirY, n) {
  for (let k = 0; k < n; k++) {
    const vitesse = 70 + Math.random() * 90;
    const ecart = (Math.random() - 0.5) * 140;
    const taille = 4 + Math.random() * 4;
    const noeud = creer("rect", {
      width: taille, height: taille,
      fill: COULEURS_JETS[Math.floor(Math.random() * COULEURS_JETS.length)],
      class: "pixels",
    }, el.particules);
    jets.push({
      noeud, taille,
      x: sx - dirX * (ROUE_R - 6) + (dirY !== 0 ? (Math.random() - 0.5) * 16 : 0),
      y: sy - dirY * (ROUE_R - 6) + (dirX !== 0 ? ROUE_R - 4 : 0),
      vx: -dirX * vitesse + (dirY !== 0 ? ecart : ecart * 0.3),
      vy: -dirY * vitesse + (dirX !== 0 ? -40 - Math.random() * 60 : ecart * 0.3),
      vie: 0, duree: 400 + Math.random() * 350,
    });
  }
  if (!boucleJets) {
    boucleJets = true;
    let avant = performance.now();
    const etape = (maintenant) => {
      const dt = Math.min(50, maintenant - avant) / 1000;
      avant = maintenant;
      for (let k = jets.length - 1; k >= 0; k--) {
        const j = jets[k];
        j.vie += dt * 1000;
        if (j.vie >= j.duree) { j.noeud.remove(); jets.splice(k, 1); continue; }
        j.vy += 260 * dt; // petite retombée
        j.x += j.vx * dt;
        j.y += j.vy * dt;
        const reste = 1 - j.vie / j.duree;
        j.noeud.setAttribute("x", j.x - j.taille / 2);
        j.noeud.setAttribute("y", j.y - j.taille / 2);
        j.noeud.setAttribute("opacity", reste.toFixed(2));
      }
      if (jets.length) requestAnimationFrame(etape);
      else boucleJets = false;
    };
    requestAnimationFrame(etape);
  }
}

function porter(couleur) {
  el.porte.replaceChildren();
  if (couleur) {
    dessinCristal(el.porte, couleur, 3);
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
  // L'emplacement en pointillés, affiché une fois le joyau ramassé.
  const empreinte = creer("g", { class: "empreinte cache" }, noeud);
  creer("polygon", { points: "0,-18 18,0 0,18 -18,0", fill: "none", stroke: couleur, "stroke-width": 3, "stroke-dasharray": "5 4" }, empreinte);
  creer("rect", { x: -2.5, y: -2.5, width: 5, height: 5, fill: couleur, class: "pixels" }, empreinte);
  // Le joyau, centré pile sur le croisement.
  const joyau = creer("g", {}, noeud);
  dessinCristal(joyau, couleur, 3.8);
  etat.objets.push({ x, y, couleur, noeud, joyau, empreinte, ramene: false });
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
    o.joyau.classList.remove("cache");
    o.empreinte.classList.add("cache");
  }
  el.robot.classList.remove("content", "roule");
  el.traces.replaceChildren();
  porter(null);
  placerRobot(0, 0);
  changerHumeur("content");
  cacherMessage();
  for (const ligne of el.lignes.querySelectorAll(".ligne")) marquerLigne(ligne, null);
  afficherRecolte();
}

// Les cristaux déjà rapportés à la base, affichés dans le panneau.
function afficherRecolte() {
  el.recolte.replaceChildren();
  for (const o of etat.objets) {
    const icone = creer("svg", { viewBox: "-19 -19 38 38", class: o.ramene ? "" : "vide" });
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
    dessinCristal(creer("svg", { viewBox: "-19 -19 38 38" }, marque), couleur);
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
      objet.joyau.classList.add("cache");
      objet.empreinte.classList.remove("cache");
      porter(objet.couleur);
      el.robot.classList.add("content");
      await attendre(700);
      el.robot.classList.remove("content");
    } else if (etat.objets.length) {
      afficherMessage("RÉESSAYE !", "rate");
      changerHumeur("triste");
      await attendre(900);
    }

    // Retour à la base par le même chemin, à l'envers.
    el.robot.classList.add("roule");
    await deplacer(arrivee, coin);
    await deplacer(coin, base);
    el.robot.classList.remove("roule");

    if (!objet && etat.objets.length) {
      // Raté : le jeu s'arrête. On garde « RÉESSAYE ! » et le trajet affichés
      // jusqu'à ce qu'on corrige et qu'on relance.
      marquerLigne(ligne, "ratee");
      break;
    }

    el.traces.replaceChildren();
    cacherMessage();
    if (objet) {
      objet.ramene = true;
      porter(null);
      marquerLigne(ligne, "reussie", objet.couleur);
      afficherRecolte();
    } else {
      marquerLigne(ligne, null);
    }
    await attendre(250);
  }

  if (etat.objets.length && etat.objets.every((o) => o.ramene)) {
    afficherMessage("BRAVO !", "bravo");
    el.robot.classList.add("content");
    lancerPaillettes();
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

  // Direction du mouvement à l'écran (pour les jets de cubes).
  const dirX = Math.sign(vers.x - de.x);
  const dirY = -Math.sign(vers.y - de.y);

  return new Promise((resolve) => {
    const debut = performance.now();
    let dernierJet = 0;
    function etape(maintenant) {
      const t = Math.min(1, (maintenant - debut) / duree);
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const x = de.x + (vers.x - de.x) * e;
      const y = de.y + (vers.y - de.y) * e;
      placerRobot(x, y, true);
      if (maintenant - dernierJet > 45 && t > 0.03 && t < 0.97) {
        dernierJet = maintenant;
        lancerJets(versEcranX(x), versEcranY(y), dirX, dirY, 3);
      }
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

// Le message s'affiche sous GO ; l'écran du repère devient vert (réussi) ou rouge (raté).
function afficherMessage(texte, classe) {
  el.message.textContent = texte;
  el.message.className = `message ${classe}`;
  el.plan.classList.remove("ecran-vert", "ecran-rouge");
  el.plan.classList.add(classe === "bravo" ? "ecran-vert" : "ecran-rouge");
}

function cacherMessage() {
  el.message.className = "message cache";
  el.plan.classList.remove("ecran-vert", "ecran-rouge");
}

// ---------- paillettes quand tout est réussi ----------

const SPRITE_PAILLETTE = [
  "..W..",
  "..W..",
  "WWYWW",
  "..W..",
  "..W..",
];
const COULEURS_PAILLETTES = ["#ffffff", "#ffd23f", "#7dff5a", "#38e8ff", "#ff3ea5"];

function lancerPaillettes() {
  const v = etat.vue;
  let n = 0;
  const minuteur = setInterval(() => {
    for (let k = 0; k < 3; k++) {
      const x = v.x + 30 + Math.random() * (v.c - 60);
      const y = v.y + 30 + Math.random() * (v.c - 60);
      const couleur = COULEURS_PAILLETTES[Math.floor(Math.random() * COULEURS_PAILLETTES.length)];
      const place = creer("g", { transform: `translate(${x} ${y})` }, el.particules);
      const p = (3 + Math.random() * 3) * (v.c / TAILLE_VUE);
      dessinerSprite(creer("g", { class: "paillette" }, place), SPRITE_PAILLETTE, { W: couleur, Y: "#ffffff" }, p);
      setTimeout(() => place.remove(), 900);
    }
    if (++n >= 26) clearInterval(minuteur);
  }, 90);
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
  const pas = etat.demi ? 0.5 : 1;
  const x = Math.round((p.x - CENTRE) / unite() / pas) * pas;
  const y = Math.round((CENTRE - p.y) / unite() / pas) * pas;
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

function basculerDemi() {
  etat.demi = !etat.demi;
  el.demi.classList.toggle("actif", etat.demi);
  el.demi.setAttribute("aria-pressed", String(etat.demi));
  try { localStorage.setItem("repbot-demi", etat.demi ? "1" : "0"); } catch (e) { /* stockage indisponible */ }
  dessinerRepere();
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
  try { etat.demi = localStorage.getItem("repbot-demi") === "1"; } catch (e) { /* stockage indisponible */ }
  el.demi.classList.toggle("actif", etat.demi);
  el.demi.setAttribute("aria-pressed", String(etat.demi));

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
  el.demi.addEventListener("click", basculerDemi);
  el.pleinEcran.addEventListener("click", basculerPleinEcran);
}

demarrer();

// ---------- version DEV (dev/repbot/) : place des joyaux au hasard et écrit les bons couples ----------
if (top === self && /[?&]dev\b/.test(location.search) && /^http/.test(location.protocol)) location.replace('/Repbot/dev/repbot/');
if (/[?&]dev\b/.test(location.search)) {
  document.querySelector(".marque span").append(" DEV");
  const bouton = document.createElement("button");
  bouton.type = "button"; bouton.className = "discret"; bouton.id = "dev-solution"; bouton.textContent = "Solution";
  el.effacer.before(bouton);
  bouton.addEventListener("click", () => {
    if (etat.enCours) return;
    remettreAZero();
    const pas = etat.demi ? 0.5 : 1, tirer = () => Math.round((Math.random() * 2 - 1) * etat.n / pas) * pas;
    if (!etat.objets.length) while (etat.objets.length < 4) {
      const x = tirer(), y = tirer();
      if ((x || y) && !etat.objets.some((o) => o.x === x && o.y === y)) ajouterObjet(x, y);
    }
    el.lignes.querySelectorAll(".ligne").forEach((ligne, i) => {
      ligne.querySelector(".n1").value = String(etat.objets[i].x).replace(".", ",");
      ligne.querySelector(".n2").value = String(etat.objets[i].y).replace(".", ",");
    });
  });
}
