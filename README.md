# Repbot

Petit logiciel pour introduire le repérage dans le plan (5e, chapitre 5.17 « Se repérer dans le plan »).

Rob, une petite roue qui roule avec son visage dedans, part de sa base au centre du repère. Il doit rapporter à sa base tous les joyaux posés sur le repère,
**un seul à la fois**. Les élèves lui donnent des couples de nombres ( … ; … ).
L'application ne dit jamais ce que représentent les deux nombres : c'est aux élèves de le deviner.

## Utilisation en classe

1. Choisir la grille (de 5 × 5 à 100 × 100 : les axes vont de −n à n).
2. Cliquer sur des points du repère pour poser des joyaux (petits losanges de couleurs différentes, 8 au maximum).
   Cliquer sur un joyau le retire. Chaque cristal ajoute une ligne de déplacement.
3. Écrire les couples proposés par les élèves, puis appuyer sur **Go** (ou Entrée).
4. Pour chaque ligne, Rob part de la base, avance à l'horizontale avec le premier nombre, puis à la verticale avec le second.
   - S'il tombe sur un joyau, il le prend et le ramène à la base : la ligne se colore et l'emplacement du joyau
     reste dessiné en pointillés, pour vérifier qu'il correspond bien aux coordonnées.
   - Sinon : « Réessaye ! », il revient à la base les mains vides et **le jeu s'arrête** :
     le message et le trajet raté restent affichés pour qu'on puisse en discuter avant de corriger.
5. Quand tous les joyaux sont à la base : « Bravo ! », l'écran du repère passe au vert et des paillettes scintillent.
   En cas d'erreur, l'écran passe au rouge et Rob fait une petite mine triste.

Appuyer de nouveau sur **Go** remet les joyaux en place et rejoue toutes les lignes.
Les boutons + / − / ⌂ (ou la molette) zooment sur le repère ; on peut faire glisser la vue quand elle est zoomée.
Le bouton **+ 0,5** ajoute des lignes en pointillés aux demi-unités : on peut alors poser les joyaux sur des points comme (2,5 ; −1,5).
Le bouton ⛶ passe en plein écran pour le vidéoprojecteur. Les nombres décimaux (avec virgule) et négatifs sont acceptés.

## Lancer

Aucune installation : ouvrir `index.html` dans un navigateur, ou utiliser la page GitHub Pages du dépôt.

Les polices (VT323, Press Start 2P, licence SIL OFL) sont incluses dans `fonts/` : l'application marche aussi sans internet.
