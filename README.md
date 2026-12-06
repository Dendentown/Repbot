# Repbot

Petit logiciel pour introduire le repérage dans le plan (5e, chapitre 5.17 « Se repérer dans le plan »).

Un robot part de l'origine d'un repère. Les élèves proposent un couple de nombres ( … ; … ) pour l'amener jusqu'au drapeau.
L'application ne dit jamais ce que représentent les deux nombres : c'est aux élèves de le deviner.

## Utilisation en classe

1. Choisir la grille (de 5 × 5 à 100 × 100 : les axes vont de −n à n).
2. Cliquer sur un point du repère : le drapeau s'y place.
3. Écrire le couple proposé par les élèves dans « Déplacement du robot », puis appuyer sur **Go** (ou Entrée).
4. Le robot avance de façon horizontale avec le premier nombre, puis de façon verticale avec le second.
   - S'il arrive sur le drapeau : « Bravo ! ».
   - Sinon : « Réessaye ! », le robot fait demi-tour et revient à l'origine.

Le bouton ⛶ passe en plein écran pour le vidéoprojecteur. Les nombres décimaux (avec virgule) et négatifs sont acceptés.

## Lancer

Aucune installation : ouvrir `index.html` dans un navigateur, ou utiliser la page GitHub Pages du dépôt.
