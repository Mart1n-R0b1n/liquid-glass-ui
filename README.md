# liquid-glass-ui

Un skill pour Claude Code qui crée des sites au rendu « Liquid Glass » à partir de gabarits figés : tous les sites ont la même charte graphique et la même disposition. On change les textes et les images, et la page « Libre » laisse choisir ses blocs.

- 12 gabarits : Vitrine, Application, Texte, Contact, Connexion (code à 4 chiffres), Galerie, Articles, Tarifs, FAQ, Libre (blocs au choix), et deux pop-up plein écran : Fenêtre et Confirmation
- Jusqu'à 10 pages dans le menu, chacune avec une icône obligatoire choisie parmi 22 ; au-delà de 6, la barre en montre 5 et un bouton « Plus »
- Même barre et même pied de page sur toutes les pages d'un site, contrôlés par le vérificateur
- Une même action (lien ou bouton de même libellé et de même cible) n'apparaît qu'une fois par page, contrôlé par le vérificateur
- Réfraction en WebGL, repli translucide si WebGL est indisponible
- Thème clair et sombre automatique, barre en haut ; sur mobile, onglets à icônes en bas et bouton « ⋯ » au-delà de 6 pages
- Fond plein écran dessiné par le moteur : un ciel en thème clair, une ville fictive la nuit en thème sombre
- Polices intégrées : les sites s'ouvrent sans serveur ni connexion

## Exemple

![Page d'accueil d'exemple : ordinateur en thème clair, mobile en thème sombre](exemple/apercu.png)

Le dossier [exemple/](exemple) contient un site fictif de trois pages (accueil, contact, mentions légales) obtenu en ne changeant que les textes des gabarits. Après avoir cloné le dépôt, ouvrez `exemple/index.html` dans un navigateur.

Une demande comme celle-ci suffit :

> Fais-moi un site « liquid glass » pour des ateliers de jardinage, avec une page de contact et des mentions légales.

## Installation

```bash
git clone https://github.com/Mart1n-R0b1n/liquid-glass-ui.git ~/.claude/skills/liquid-glass-ui
```

Demandez ensuite à Claude un site « liquid glass ». Les instructions complètes sont dans [SKILL.md](SKILL.md).

## Vérifier un site

```bash
python3 ~/.claude/skills/liquid-glass-ui/verifier.py mon-site/*.html
```

Auto-test du vérificateur : `python3 verifier.py --self-test`.

## État des tests

Des sites de test de 10 et 6 pages passent dans Chrome (6 largeurs, animations coupées). Les onglets du bas (4 et 8 pages, 320 et 390 px, clair et sombre) ont été contrôlés dans Chromium. Non testé sur Safari, Firefox ni sur un vrai téléphone.

## Licences

Code : [MIT](LICENSE). Polices Outfit et Figtree : [SIL Open Font License 1.1](OFL.txt).

Projet indépendant, sans lien avec Apple.
