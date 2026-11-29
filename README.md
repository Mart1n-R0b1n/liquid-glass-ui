# liquid-glass-ui

Un skill pour Claude Code qui crée des sites au rendu « Liquid Glass » à partir de gabarits figés : tous les sites ont la même charte graphique et la même disposition, seuls les textes et les images changent.

- 5 gabarits : Vitrine, Application, Texte, Contact, Connexion (code à 4 chiffres)
- Réfraction en WebGL, repli translucide si WebGL est indisponible
- Thème clair et sombre automatique, barre en haut et tiroir sur mobile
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

Non testé sur Firefox ni sur un vrai téléphone.

## Licences

Code : [MIT](LICENSE). Polices Outfit et Figtree : [SIL Open Font License 1.1](OFL.txt).

Projet indépendant, sans lien avec Apple.
