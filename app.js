// Repbot : un robot part de l'origine d'un repère et se déplace selon un couple de nombres.
// Le sens des deux nombres n'est jamais affiché : c'est aux élèves de le découvrir.

const SVG_NS = "http://www.w3.org/2000/svg";
const TAILLE_VUE = 1000;   // côté du viewBox
const MARGE = 60;          // place pour les graduations
const CENTRE = TAILLE_VUE / 2;

const el = {
  plan: document.getElementById("plan"),
  grille: document.getElementById("grille"),
  axes: document.getElementById("axes"),
  graduations: document.getElementById("graduations"),
  trace: document.getElementById("trace"),
  drapeau: document.getElementById("drapeau"),
  robot: document.getElementById("robot"),
  taille: document.getElementById("taille"),
  commande: document.getElementById("commande"),
  n1: document.getElementById("n1"),
  n2: document.getElementById("n2"),
  go: document.getElementById("go"),
  message: document.getElementById("message"),
  pleinEcran: document.getElementById("plein-ecran"),
};

const etat = {
  n: 10,               // le repère va de -n à n sur chaque axe
  cible: null,         // {x, y} du drapeau
  robot: { x: 0, y: 0 },
  enCours: false,
};

// ---------- conversions repère <-> écran ----------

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

// Pas des graduations écrites : environ 10 nombres par demi-axe au maximum.
function pasGraduation(n) {
  if (n <= 10) return 1;
  if (n <= 20) return 2;
  if (n <= 50) return 10;
  return 20;
}

// ---------- dessin du repère ----------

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

  // Graduations et nombres.
  for (let k = -n; k <= n; k += pas) {
    if (k === 0) continue;
    const gx = versEcranX(k);
    const gy = versEcranY(k);
    creer("line", { x1: gx, y1: CENTRE - 7, x2: gx, y2: CENTRE + 7 }, el.graduations);
    creer("line", { x1: CENTRE - 7, y1: gy, x2: CENTRE + 7, y2: gy }, el.graduations);
    const tx = creer("text", { x: gx, y: CENTRE + 30, "text-anchor": "middle" }, el.graduations);
    tx.textContent = ecrire(k);
    const ty = creer("text", { x: CENTRE - 14, y: gy + 7, "text-anchor": "end" }, el.graduations);
    ty.textContent = ecrire(k);
  }
  const zero = creer("text", { x: CENTRE - 14, y: CENTRE + 30, "text-anchor": "end" }, el.graduations);
  zero.textContent = "0";
}

// Signe moins typographique, comme dans un manuel.
function ecrire(nombre) {
  return String(nombre).replace("-", "−").replace(".", ",");
}

// ---------- robot et drapeau ----------

function dessinerRobot() {
  el.robot.replaceChildren();
  const corps = creer("g", { id: "robot-corps" }, el.robot);
  // antenne
  creer("line", { x1: 0, y1: -44, x2: 0, y2: -32, stroke: "#1d2433", "stroke-width": 3 }, corps);
  creer("circle", { cx: 0, cy: -47, r: 5, fill: "#e04848" }, corps);
  // tête
  creer("rect", { x: -20, y: -32, width: 40, height: 26, rx: 7, fill: "#5b8def", stroke: "#1d2433", "stroke-width": 2.5 }, corps);
  creer("circle", { cx: -6, cy: -20, r: 4.5, fill: "#fff" }, corps);
  creer("circle", { cx: 12, cy: -20, r: 4.5, fill: "#fff" }, corps);
  creer("circle", { cx: -4, cy: -20, r: 2.2, fill: "#1d2433" }, corps);
  creer("circle", { cx: 14, cy: -20, r: 2.2, fill: "#1d2433" }, corps);
  // corps
  creer("rect", { x: -16, y: -6, width: 32, height: 24, rx: 5, fill: "#7aa6ff", stroke: "#1d2433", "stroke-width": 2.5 }, corps);
  creer("rect", { x: -6, y: 1, width: 12, height: 8, rx: 2, fill: "#ffd447" }, corps);
  // roues
  creer("circle", { cx: -10, cy: 22, r: 6, fill: "#1d2433" }, corps);
  creer("circle", { cx: 10, cy: 22, r: 6, fill: "#1d2433" }, corps);
  placerRobot(0, 0, 1);
}

// Le centre du robot (entre les roues et le corps) est posé sur le point.
function placerRobot(x, y, sens) {
  etat.robot = { x, y };
  el.robot.setAttribute("transform", `translate(${versEcranX(x)} ${versEcranY(y) - 6})`);
  if (sens !== undefined) {
    document.getElementById("robot-corps").setAttribute("transform", `scale(${sens} 1)`);
  }
}

function dessinerDrapeau() {
  el.drapeau.replaceChildren();
  creer("circle", { cx: 0, cy: 0, r: 7, fill: "#e04848" }, el.drapeau);
  creer("line", { x1: 0, y1: 0, x2: 0, y2: -58, stroke: "#1d2433", "stroke-width": 3.5 }, el.drapeau);
  creer("path", { d: "M 0 -58 L 34 -48 L 0 -38 Z", fill: "#e04848", stroke: "#1d2433", "stroke-width": 2 }, el.drapeau);
}

function placerDrapeau(x, y) {
  etat.cible = { x, y };
  el.drapeau.setAttribute("transform", `translate(${versEcranX(x)} ${versEcranY(y)})`);
  el.drapeau.classList.remove("cache");
}

// ---------- interactions ----------

function pointClique(evenement) {
  if (etat.enCours) return;
  const ctm = el.plan.getScreenCTM();
  if (!ctm) return;
  const p = new DOMPoint(evenement.clientX, evenement.clientY).matrixTransform(ctm.inverse());
  const x = Math.round((p.x - CENTRE) / unite());
  const y = Math.round((CENTRE - p.y) / unite());
  if (Math.abs(x) > etat.n || Math.abs(y) > etat.n) return;
  if (x === 0 && y === 0) return; // le robot y est déjà
  cacherMessage();
  ramenerSansAnimation();
  placerDrapeau(x, y);
}

function lireNombre(champ) {
  const texte = champ.value.trim().replace(",", ".").replace("−", "-");
  if (texte === "" || !/^[-+]?\d*\.?\d+$/.test(texte)) {
    champ.classList.remove("erreur");
    void champ.offsetWidth; // relance l'animation
    champ.classList.add("erreur");
    return null;
  }
  champ.classList.remove("erreur");
  return Number(texte);
}

async function lancer(evenement) {
  evenement.preventDefault();
  if (etat.enCours) return;
  const a = lireNombre(el.n1);
  const b = lireNombre(el.n2);
  if (a === null || b === null) return;

  etat.enCours = true;
  el.go.disabled = true;
  cacherMessage();
  ramenerSansAnimation();

  // Aller : d'abord le premier nombre (horizontal), puis le second (vertical).
  const points = [[0, 0]];
  await deplacer(0, 0, a, 0, points);
  await deplacer(a, 0, a, b, points);

  const reussi = etat.cible && proche(a, etat.cible.x) && proche(b, etat.cible.y);
  if (etat.cible) {
    afficherMessage(reussi ? "Bravo !" : "Réessaye !", reussi ? "bravo" : "rate");
  }

  if (!reussi) {
    await attendre(900);
    // Demi-tour puis retour à l'origine par le même chemin.
    await deplacer(a, b, a, 0, points, true);
    await deplacer(a, 0, 0, 0, points, true);
    placerRobot(0, 0, 1);
    el.trace.setAttribute("d", "");
    await attendre(300);
    cacherMessage();
  }

  etat.enCours = false;
  el.go.disabled = false;
}

function proche(u, v) {
  return Math.abs(u - v) < 1e-9;
}

// Déplacement animé d'un point à un autre (horizontal ou vertical).
function deplacer(x0, y0, x1, y1, points, retour = false) {
  const distance = Math.hypot(x1 - x0, y1 - y0);
  if (distance === 0) return Promise.resolve();
  const sens = x1 < x0 ? -1 : x1 > x0 ? 1 : undefined;
  // Durée qui dépend de la longueur sur l'écran, entre 0,5 s et 3 s.
  const duree = Math.min(3000, Math.max(500, distance * unite() * 3.2));

  if (!retour) points.push([x1, y1]);

  return new Promise((resolve) => {
    const debut = performance.now();
    function etape(maintenant) {
      const t = Math.min(1, (maintenant - debut) / duree);
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const x = x0 + (x1 - x0) * e;
      const y = y0 + (y1 - y0) * e;
      placerRobot(x, y, sens);
      if (!retour) dessinerTrace(points.slice(0, -1).concat([[x, y]]));
      if (t < 1) requestAnimationFrame(etape);
      else resolve();
    }
    requestAnimationFrame(etape);
  });
}

function dessinerTrace(points) {
  const d = points
    .map(([x, y], i) => `${i === 0 ? "M" : "L"} ${versEcranX(x)} ${versEcranY(y)}`)
    .join(" ");
  el.trace.setAttribute("d", d);
}

function ramenerSansAnimation() {
  placerRobot(0, 0, 1);
  el.trace.setAttribute("d", "");
}

function afficherMessage(texte, classe) {
  el.message.textContent = texte;
  el.message.className = `message ${classe}`;
}

function cacherMessage() {
  el.message.className = "message cache";
}

function attendre(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function changerTaille() {
  if (etat.enCours) {
    el.taille.value = String(etat.n);
    return;
  }
  etat.n = Number(el.taille.value);
  try { localStorage.setItem("repbot-taille", el.taille.value); } catch (e) { /* stockage indisponible */ }
  etat.cible = null;
  el.drapeau.classList.add("cache");
  cacherMessage();
  dessinerRepere();
  ramenerSansAnimation();
}

function basculerPleinEcran() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.();
  }
}

// ---------- démarrage ----------

function demarrer() {
  try {
    const memo = localStorage.getItem("repbot-taille");
    if (memo && el.taille.querySelector(`option[value="${memo}"]`)) el.taille.value = memo;
  } catch (e) { /* stockage indisponible */ }
  etat.n = Number(el.taille.value);

  dessinerRepere();
  dessinerDrapeau();
  dessinerRobot();

  el.plan.addEventListener("click", pointClique);
  el.commande.addEventListener("submit", lancer);
  el.taille.addEventListener("change", changerTaille);
  el.pleinEcran.addEventListener("click", basculerPleinEcran);
  for (const champ of [el.n1, el.n2]) {
    champ.addEventListener("input", () => champ.classList.remove("erreur"));
  }
}

demarrer();
