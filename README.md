# Hameau — colonie insulaire

Jeu de simulation de colonie en pixel art (vue isométrique), jouable sur mobile et PC, installable sur l’écran d’accueil (PWA).

**Jouer :** https://erwannn007.github.io/PIweqd6755578/

## Installer sur l’écran d’accueil
- **iPhone / iPad (Safari)** : bouton Partager → « Sur l’écran d’accueil ».
- **Android (Chrome)** : menu ⋮ → « Installer l’application ».
- **PC (Chrome / Edge)** : icône d’installation dans la barre d’adresse.

## Contenu du prototype
- Île générée aléatoirement, agrandissable (remblai case par case ou anneau complet).
- Construction : maison, grande maison, entrepôt, champ, cabane du bûcheron, atelier du carrier, taverne, marché, tour de garde.
- Décoration : arbres, fleurs, rochers, lanternes, clôtures, bancs, puits, statues, meubles d’intérieur, sols et chemins.
- Intérieurs visibles (bouton 🏠/🏚️ ou en sélectionnant un bâtiment).
- Créateur de personnages complet + bouton Aléatoire. Chaque habitant est créé par le joueur.
- Habitants autonomes : besoins (faim, énergie, social, santé), métiers, routines jour/nuit, discussions et amitiés, commerce, combats contre les loups la nuit, mort possible.
- Sauvegarde automatique (localStorage) et fonctionnement hors ligne.

## Architecture (JavaScript pur, sans build)
```
src/data/      catalogue (bâtiments, objets, métiers, traits) et options d’apparence
src/world/     grille du monde, placement, pathfinding A*
src/sim/       simulation (temps, économie, loups) et IA des habitants
src/render/    pixel art procédural, tuiles, bâtiments, personnages, rendu
src/ui/        interface, inspecteur, créateur de personnages
```
Ajouter un bâtiment ou un objet : une entrée dans `src/data/catalog.js` (+ un sprite dans `src/render/objects.js` pour un objet).

Après une mise à jour, changer `VERSION` dans `sw.js`.

Développement local : `python3 -m http.server` puis ouvrir http://localhost:8000.
