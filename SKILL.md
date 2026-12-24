---
name: "liquid-glass-ui"
description: "Créer un site en vrai Liquid Glass façon Apple à partir de treize gabarits figés (Vitrine, Application, Texte, Contact, Connexion avec code, Galerie, Articles, Tarifs, FAQ, Libre à blocs au choix, Calendrier jour/semaine/mois, Fenêtre et Confirmation en pop-up plein écran), jusqu'à 10 pages dans le menu : même charte graphique et même disposition pour tous les sites. Réfraction WebGL avec repli translucide, thème clair/sombre automatique, barre en haut + onglets à icônes en bas sur mobile, ressorts, lisibilité à la demande, mise en page sans chevauchement, une même action jamais deux fois sur une page."
---

# Liquid Glass UI : kit figé

À utiliser quand l'utilisateur veut un site ou une interface « liquid glass ».

**Règle d'or : on ne dessine rien.** Tous les sites faits avec ce skill, par n'importe quelle instance de Claude, ont exactement la même charte graphique et la même disposition. On choisit un gabarit par page, on le copie, et on ne change **que les textes et les images** (le gabarit « Libre » laisse en plus choisir ses blocs). Un script vérifie le résultat.

## Fichiers du skill
- `gabarits/vitrine.html` : site de présentation (accueil, services, à propos, contact).
- `gabarits/application.html` : interface d'application (tableau de bord, liste, détail).
- `gabarits/texte.html` : page de texte (mentions légales, confidentialité, article).
- `gabarits/contact.html` : formulaire de contact + coordonnées.
- `gabarits/connexion.html` : écran de code à 4 chiffres (OTP) animé.
- `gabarits/galerie.html` : grille d'images avec titre et légende (portfolio, produits, photos).
- `gabarits/articles.html` : liste d'articles ou d'actualités (image, date, titre, résumé, lien).
- `gabarits/tarifs.html` : formules côte à côte (nom, prix, avantages, bouton).
- `gabarits/faq.html` : questions et réponses, toutes visibles.
- `gabarits/libre.html` : page propre au site, composée avec les blocs du kit.
- `gabarits/calendrier.html` : agenda façon Google Agenda (vues Jour, Semaine, Mois, ligne de l'heure actuelle, une couleur par calendrier).
- `gabarits/fenetre.html` : pop-up plein écran de contenu (annonce, détail, information importante) au-dessus d'une page courte.
- `gabarits/confirmation.html` : pop-up plein écran de confirmation (une question, une action) au-dessus d'une page courte.
- `liquid-glass.css` : charte graphique complète (couleurs claires et sombres, polices, tailles, espacements, composants, points de rupture). **Figé.**
- `liquid-glass.js` : moteur de rendu (réfraction WebGL, aberration, liseré, ressorts, lisibilité, tiroir, onglets du bas, garde anti-chevauchement) et montage automatique. **Figé.**
- `liquid-glass-fonts.css` : polices Outfit et Figtree intégrées (WOFF2 en data-URI, licence SIL OFL 1.1). **Figé.**
- `images/` : images d'exemple (logo, icône, avatar, image), à remplacer.
- `verifier.py` : vérifie qu'une page respecte son gabarit à l'identique et qu'aucune action n'y apparaît deux fois.

## Avant de choisir les pages

Déduire de la demande le public, sa tâche principale et ce qui lui permettra de savoir qu’il a réussi. Poser une question seulement si une information manquante change le parcours. Pour chaque page, identifier la question du visiteur, la réponse à donner dès le premier écran et la destination de l’action principale, si elle existe.

- **Vitrine** — Nommer l’offre et son bénéfice concret. Pour des ateliers de jardinage, préférer « Apprenez à cultiver sur votre balcon » et « Voir les ateliers » à « Bienvenue » et « Découvrir ». Le bouton doit mener à la liste annoncée. Ne jamais inventer de prix, de chiffres ou de témoignages.
- **Navigation** — Placer les tâches fréquentes dans les cinq premières positions pour qu’elles restent accessibles avant « Plus ». Si la page courante est masquée, vérifier qu’on la repère dans la feuille. Garder les mêmes mots dans le menu, les liens et les titres.
- **Libre** — Ordonner les blocs selon les questions du visiteur. Pour une offre, présenter le résultat attendu, les conditions, puis l’étape suivante. Omettre les blocs sans contenu utile.

## Procédure (toujours la même)
1. **Choisir le gabarit de chaque page** :
   - « Vitrine » (`index.html`) pour un site qui présente quelque chose (entreprise, produit, portfolio, association, événement) ;
   - « Application » pour un outil où l'on consulte ou gère des données (tableau de bord, gestion, suivi) ;
   - « Texte » pour les mentions légales, la confidentialité ou un article ;
   - « Contact » pour la page de contact ;
   - « Connexion » pour la saisie d'un code reçu (vérification, connexion en deux étapes) ;
   - « Galerie », « Articles », « Tarifs », « FAQ » pour les pages de ces types ;
   - « Calendrier » pour un agenda (rendez-vous, cours, événements) ;
   - « Fenêtre » ou « Confirmation » pour un pop-up plein écran (voir « Fenêtres plein écran ») ;
   - « Libre » pour toute autre page (voir « Page libre »). Préférer un gabarit dédié quand il convient.
   - Un gabarit peut servir à plusieurs pages d'un même site. Chaque article d'une liste est une page « Texte ».
   - Un site vitrine type : `index.html` (Vitrine) + `contact.html` (Contact) + `mentions-legales.html` (Texte). Les liens du menu et du pied de page pointent vers ces fichiers. La page d'accueil s'appelle toujours `index.html`.
   - Si la demande ne permet pas de choisir, demander à l'utilisateur. Ne jamais mélanger deux gabarits dans une page.
2. **Écrire d'abord la barre et le pied de page du site** (nom, logo, menu, action, liens de pied de page) puis les recopier à l'identique dans toutes les pages (voir « Menu et pages »).
   **Créer le dossier du site** : copier le gabarit en `index.html` (une page par fichier si plusieurs pages, chacune copiée d'un gabarit), copier `liquid-glass.css`, `liquid-glass.js`, `liquid-glass-fonts.css` et le dossier `images/` à côté, **sans les modifier**.
3. **Remplacer uniquement le contenu**, dans la langue de l'utilisateur (français s'il écrit en français) :
   - les textes entre les balises (titres, paragraphes, liens, libellés de boutons, valeurs, « Aller au contenu », « Rechercher ») ;
   - les libellés invisibles : `aria-label` (navigation, bouton menu) et, sur le bouton menu, `data-open-label`, `data-close-label`, `data-nav-label`, `data-more-label` (texte du bouton « Plus ») ;
   - `<title>` et `<meta name="description" content>` ;
   - les images : attribut `src` (fichier de l'utilisateur ou image adaptée dans `images/`) et `alt` (description réelle ; `alt=""` pour un logo ou une icône décorative) ;
   - l'icône de chaque lien du menu, **obligatoire** : `data-icon` (voir « Menu et pages ») ;
   - les destinations des liens (`href`), l'`action` des formulaires, le `placeholder` du champ de recherche, `lang` de la page ;
   - l'état de départ : `aria-current="page"` sur le lien de menu de la page affichée (sur chaque page d'un site à plusieurs pages), `aria-pressed="true"` sur la ligne sélectionnée au départ (une seule) ;
   - le nombre d'éléments marqués `data-repeat` (liens du menu, cartes, avantages, indicateurs, lignes, propriétés, boutons d'une liste d'actions, visuels, articles, formules, questions, cases et jours du calendrier, liens du pied de page) : dupliquer ou retirer un élément en gardant exactement sa structure. Au moins un élément par liste, sauf `data-repeat="0"` (événements du calendrier, ligne de l'heure actuelle) : de 0 à autant que voulu ;
   - seule balise ajoutable : dans un paragraphe courant (`p.lg-prose` : pages « Texte », « FAQ », « Fenêtre » et blocs « Libre »), des liens `<a href>`, `<strong>`, `<em>` et `<br>`, sans `class` ni `style` ;
   - en respectant l'unicité des actions (voir « Une action, une seule fois par page ») ;
4. **Ne rien changer d'autre** (hors choix des blocs d'une page « Libre ») : aucune balise, classe, attribut `style`, `<style>`, `<script>`, police, couleur, taille, section, ordre, ni CSS ou JS en plus. Une section du gabarit dont le site n'a pas besoin garde quand même sa place : lui donner un contenu pertinent.
5. **Vérifier** : `python3 <dossier du skill>/verifier.py --livraison <dossier du site>/*.html` doit afficher « Conforme au gabarit. ». Il contrôle la structure, les fichiers figés, les longueurs maximales des textes, le nombre de liens du menu (10 au plus), l'icône de chaque lien du menu, la présence des images locales, l'unicité des actions de chaque page et, entre les pages d'un même dossier, la même barre et le même pied de page. Le mode livraison refuse les liens vides ou « # » et vérifie les pages HTML relatives et leurs ancres. Tester séparément les URL externes, chemins absolus et téléchargements. Toujours passer toutes les pages en une seule commande. Sinon, corriger (raccourcir un texte plutôt que toucher au CSS) jusqu'à ce que ce soit le cas.
6. **Contrôler les deux écrans** dans un navigateur (voir « Contrôle avant livraison »).

Si l'utilisateur demande un changement de charte, de disposition ou un bloc qui n'existe pas : expliquer que le skill impose une charte unique, et proposer de modifier le kit lui-même (les fichiers du skill), ce qui changera tous les futurs sites.

## Menu et pages
- Toutes les pages d'un site ont **la même barre et le même pied de page** : on choisit sa page au même endroit partout. Seul `aria-current="page"` change, sur le lien de la page affichée. Les liens utilisent les mêmes destinations partout (`index.html#services`, pas `#` ni une adresse propre à la page).
- **10 pages au plus dans le menu.** Jusqu'à 6, la barre les montre toutes. À partir de 7, elle montre les **5 premières** puis un bouton **« Plus »** (ajouté par le moteur) qui ouvre un petit panneau avec les autres ; placer les pages importantes en premier. Si la page affichée est dans ce panneau, « Plus » est mis en évidence. Le contenu de la page s'efface pendant que le panneau est ouvert ; Échap, « Plus » ou un clic à côté le ferment.
- **Chaque lien du menu a une icône** (`data-icon`, obligatoire), choisie dans le jeu figé du kit : `accueil`, `services`, `tarifs`, `galerie`, `articles`, `faq`, `apropos`, `contact`, `equipe`, `boutique`, `agenda`, `lieu`, `telephone`, `compte`, `recherche`, `favoris`, `avis`, `projets`, `documents`, `statistiques`, `messages`, `reglages`. Prendre la plus proche du sens de la page (Ateliers → `services` ou `agenda`, Blog → `articles`) ; deux liens peuvent avoir la même icône. Le vérificateur refuse un lien sans icône ou une icône inconnue. On n'ajoute ni ne dessine d'icône.
- **Sur mobile (moins de 860 px), les pages sont en onglets en bas** (ajoutés par le moteur à partir des liens de la barre) : une capsule de verre qui ne montre que les icônes (le nom reste lu par les lecteurs d'écran), l'onglet de la page affichée en couleur d'accent. Jusqu'à 6 pages, toutes sont dans la capsule. À partir de 7, la capsule montre les **5 premières** et un **bouton rond « ⋯ »** à côté ouvre une feuille de tuiles (icône + nom) avec les autres ; il se change en croix, est coloré si la page affichée est dans la feuille, et se ferme avec la croix, Échap, une tuile ou un clic à côté. Le contenu s'efface pendant que la feuille est ouverte. L'action principale reste dans la barre du haut (en plus petit), qui ne garde que logo, nom et action.
- Sur ordinateur, si la barre est trop étroite pour ses liens, le tiroir (bouton menu) montre toutes les pages.
- Un site peut avoir plus de pages que le menu : les autres sont reliées depuis le pied de page ou le contenu (articles, mentions légales).

## Une action, une seule fois par page (règle d'unicité)
**Une même action n'apparaît jamais deux fois sur une même page.** Est une action tout lien (`<a href>`) ou bouton (`<button>`) ; deux actions sont la même quand elles ont **le même libellé et la même cible** :
- **libellé** : le texte visible (ou l'`aria-label` s'il y en a un), sans tenir compte des majuscules ni des espaces en trop ;
- **cible** : pour un lien, l'adresse complète (`#services` écrit dans `index.html` est la même cible que `index.html#services`) ; pour un bouton d'envoi, l'`action` de son formulaire ; pour un autre bouton, l'élément qu'il commande (`aria-controls`), sinon la page elle-même.

En pratique :
- le pied de page ne répète pas un lien du menu (la page « Contact » du menu ne revient pas en bas) ; ce qui n'est pas dans le menu peut y être (mentions légales, confidentialité) ;
- un bloc de la page ne reprend pas le bouton de la barre : même cible, libellé différent (« Réserver » en haut, « Choisir mon atelier » dans l'appel à l'action), ou autre cible ;
- éléments répétés (`data-repeat`) : chaque bouton a sa propre cible (un article = sa page) ou un libellé qui le distingue (« Choisir Essentiel », « Choisir Pro » plutôt que trois « Choisir ») ;
- une fenêtre plein écran n'a qu'une croix pour se fermer : pas de bouton « Fermer » ou « Annuler » en plus.

Ne comptent pas : les copies faites par le moteur (tiroir, onglets du bas, panneau « Plus », feuille « ⋯ »), qui reprennent le menu écrit une seule fois ; deux actions de même libellé vers des cibles différentes, ou de même cible avec des libellés différents. `verifier.py` signale chaque doublon (« action en double ») : changer le libellé ou la cible, ou retirer le doublon.

## Boutons répétables (listes d'actions)
Le panneau de détail du gabarit Application et la carte « Prochain événement » (bloc de la page Libre) ont une **liste d'actions** (`.lg-actions--list`) : **1 à 3 boutons** identiques marqués `data-repeat`. Pour ajouter un bouton, copier une ligne et changer son libellé ; pour en retirer un, supprimer la ligne. Le premier est l'action principale (couleur d'accent), les suivants sont secondaires. Chaque bouton a un libellé différent (règle d'unicité). `verifier.py` refuse une liste vide ou de plus de 3 boutons.

## Calendrier (gabarit « Calendrier »)
Un panneau de verre : barre (titre de la période, ‹ Aujourd’hui ›, boutons de vue Jour / Semaine / Mois), puis les trois vues ; une seule est visible.
- **Jour et Semaine** : une colonne d'heures (0 h à 23 h) et une colonne par jour (`style="--n:1"` ou `"--n:7"` sur la vue), la ligne « Journée » pour les événements sur la journée entière, puis la grille en quarts d'heure (96 lignes). Un événement est placé par son attribut `style` : `grid-column` (2 = premier jour), `grid-row` (ligne de début / de fin : `heure × 4 + minutes ÷ 15 + 1`), `--c` (couleur de son calendrier). Deux événements qui se chevauchent se partagent la largeur : `--k` (combien) et `--i` (rang, à partir de 0). La ligne rouge `.lg-cal__now` se place de la même façon, seulement le jour affiché qui est aujourd'hui.
- **Mois** : 7 jours de la semaine puis 42 cases (6 semaines) ; `aria-current="date"` sur aujourd'hui, `data-out` sur les jours d'un autre mois ; dans chaque case, une puce par événement (`--c`), trois au plus conseillées.
- Dans `style`, rien d'autre que ces propriétés (`verifier.py` le contrôle). Événements, puces et ligne de l'heure actuelle sont facultatifs (`data-repeat="0"`).
- Moteur (rien à écrire) : le bouton de vue pressé (`aria-pressed="true"`, état de départ) montre sa vue (`aria-controls`), le titre change (états `.lg-swap` nommés par l'id de la vue) et la grille défile jusqu'à l'heure actuelle (sinon le premier événement, sinon 8 h). Aucune animation continue : la ligne de l'heure est posée au chargement.
- ‹, › et « Aujourd’hui » ne changent pas de période dans le kit : comme la liste du gabarit Application, relier de vraies données demande du code hors kit (le dire).

## Fenêtres plein écran (gabarits « Fenêtre » et « Confirmation »)
Un pop-up qui **occupe tout l'écran** : une seule surface de verre, du haut au bas de l'écran (marges et zones sûres comprises), sur ordinateur comme sur mobile.
- **« Fenêtre »** : en-tête (étiquette, titre, croix) → contenu qui défile (image 21:9, 16:10 sur mobile ; intertitres et paragraphes répétables ; liste de propriétés) → pied avec **une** action. Pour une annonce, une nouveauté, le détail d'un élément, une information à lire avant de continuer.
- **« Confirmation »** : en-tête (étiquette, croix) → icône, question en titre, une ou deux phrases, centrées → pied avec **une** action (« Confirmer », « Valider »…). Pour confirmer un choix ou annoncer la réussite d'une étape.
- Sous la fenêtre, une page courte : barre, un panneau (titre, phrase, bouton qui rouvre la fenêtre), pied de page. Son bouton porte un libellé propre (« Revoir l'annonce »), jamais celui de l'action de la fenêtre.
- Comportement (moteur, rien à écrire) : la fenêtre **s'ouvre à l'arrivée sur la page** en fondu (0,45 s) ; la croix ou Échap la ferment, le bouton de la page la rouvre. Ouverte, la barre, la page et les onglets s'effacent (rien ne passe derrière le verre) et deviennent inertes ; le focus va sur la fenêtre, Tab mène à la croix puis à l'action ; fermée, il revient au bouton qui la rouvre.
- On change : les textes (dont l'`aria-label` de la croix), l'image, le lien de l'action, le nombre de sections, de paragraphes et de propriétés (`data-repeat`). Une seule action dans le pied, une seule croix : la croix est la seule façon de fermer (règle d'unicité).

## Page libre
`gabarits/libre.html` contient un exemplaire de chaque bloc. Dans `<main>` :
1. **en premier**, le titre de page, ou à sa place le bloc d'accueil de `gabarits/vitrine.html` (`section.lg-hero`) copié tel quel ;
2. puis **les blocs voulus**, dans l'ordre et le nombre voulus : cartes, image + texte, galerie, articles, formules, questions, texte, indicateurs, prochain événement (ligne condensée + 1 à 3 boutons), appel à l'action ;
3. **en dernier**, le pied de page.

Chaque bloc est copié en entier : on n'y change que textes, images, liens et nombre d'éléments `data-repeat`. Pas d'`id`, de classe ou de balise en plus, pas de bloc inventé ni de mélange de deux blocs.

## Longueurs maximales (vérifiées par `verifier.py`)
Pour que tous les sites gardent la même mise en page, chaque texte a une longueur maximale (en caractères, espaces comprises) :

| Élément | Max | Élément | Max |
|---|---|---|---|
| Nom du site (barre) | 24 | Lien du menu | 18 |
| Bouton (barre ou page) | 22 / 24 | Étiquette au-dessus d'un titre | 32 |
| Grand titre d'accueil | 60 | Titre de page | 48 |
| Titre de section | 64 | Titre de carte, panneau, intertitre | 48 |
| Chapeau d'accueil | 220 | Paragraphe court (cartes, sections) | 280 |
| Paragraphe de page de texte | 1200 | Indicateur : libellé / valeur / évolution | 32 / 12 / 32 |
| Ligne de liste : titre / détail | 40 / 48 | Badge | 14 |
| Prix d'une formule (valeur d'indicateur) | 12 | Question de la FAQ (titre de carte) | 48 |
| Pied de page : nom / mentions | 32 / 120 | Libellé de champ | 32 |
| Calendrier : titre de période / bouton de vue | 32 / 14 | Calendrier : titre d'événement / horaire | 40 / 24 |

Pour un titre ou une phrase à plusieurs états (`data-state`, pages Connexion et Contact), la limite s'applique à chaque état séparément.

Au plus 10 liens dans le menu. Un texte plus long se découpe en plusieurs paragraphes (`data-repeat`) ou se raccourcit.

## Champs remplis automatiquement
Un champ `.lg-field` rempli par le navigateur ou un gestionnaire de mots de passe garde le dessin du kit (jamais le jaune ou le bleu du navigateur) et porte la mention « Rempli automatiquement » à droite de son libellé. C'est fait par la feuille de style : ne rien ajouter. Site dans une autre langue : poser `--lg-autofill-label: "Filled automatically"` sur `:root`.

## Formulaire de contact
- Champs fixes : nom, e-mail, sujet, message, tous obligatoires (vérifiés par le navigateur).
- Destination dans l'attribut `action` du formulaire :
  - adresse d'un service de formulaires ou d'un script serveur (`https://…`) : envoi en arrière-plan, « Envoi en cours… » puis « Message envoyé » ou « L'envoi a échoué » selon la vraie réponse du serveur ;
  - `mailto:adresse@exemple.fr` : ouvre la messagerie du visiteur avec le message prêt ;
  - `#` (gabarit tel quel) : le formulaire annonce « Formulaire non relié » et n'envoie rien. Ne jamais livrer un site en `#` sans le dire à l'utilisateur, ni faire croire qu'un message est parti.
- Demander à l'utilisateur quelle destination utiliser. Aucune adresse ni service tiers inventés.

## Écran de connexion (code à 4 chiffres)
Chorégraphie figée, entièrement dans le moteur :
1. Un seul champ invisible (clavier numérique, remplissage automatique du code reçu par SMS) au-dessus de 4 cases de verre ; chaque chiffre apparaît avec un petit rebond, un curseur clignote dans la case active.
2. Au 4e chiffre, les cases glissent en carré 2×2 (ressort), puis 4 barres se dessinent l'une après l'autre entre les cases (haut gauche→droite, droite haut→bas, bas droite→gauche, gauche bas→haut).
3. Code accepté : cases et barres passent au vert, les cases convergent au centre et disparaissent, une case-coche apparaît en ressort avec la coche qui se dessine, un anneau qui s'étend et des particules. Titre, phrase d'état et boutons changent en fondu croisé (aucun texte remplacé d'un coup, aucune hauteur qui change).
4. Réponse 400, 401, 403 ou 422 — code refusé avec secousse. Réponse 429 — attendre avant de réessayer. Autre échec, réseau coupé ou délai de 15 s dépassé — vérification indisponible. Dans chaque cas, les cases reviennent en ligne, le champ se vide et reprend le focus. Confirmer cette convention avec le service utilisé.
- `action="#"` (gabarit tel quel) : **démonstration**, tout code est accepté, la mention « Mode démo » et le bouton « Rejouer » (séquence inversée en douceur) sont visibles. Avec une vraie adresse dans `action`, le code est envoyé au serveur, le résultat dépend de sa réponse (2xx = accepté), et la mention démo et « Rejouer » disparaissent.
- La vérification réelle d'un code se fait toujours côté serveur, jamais dans la page.
- **Code à 6 chiffres** (codes mail ou d'application d'authentification) : passer à 6 les cases `.lg-otp__cell` **et** les barres `.lg-otp__bar` (`data-repeat`), `maxlength="6"`, `pattern="[0-9]{6}"`, et le texte « Saisissez les 6 chiffres reçus. ». Seules 4 ou 6 cases sont prévues. Au 6e chiffre, les cases glissent en grille 2 × 3 et 6 barres se dessinent autour (haut gauche→droite, droite, bas droite→gauche, gauche), même coche et même secousse ; budget inchangé (moins de 3 s).
- **Vérification par la page** (application qui appelle sa propre API) : la page pose `racine.lgVerify = async code => true | false` (ou `'limited'` / `'unavailable'` ; une exception vaut `'unavailable'`) sur l'élément `.lg-otp` ; le moteur l'appelle au lieu d'envoyer le formulaire. À la fin de la coche, l'élément émet l'événement `lg-otp-done` ; `racine.lgReset()` remet l'écran à zéro sans animation (nouvelle étape).
- **Toujours les cases animées** : tout code à 4 ou 6 chiffres demandé dans l'interface (connexion, confirmation d'une action protégée, liaison d'un nouveau téléphone) utilise ce composant `.lg-otp`, avec les mêmes cases, la même animation et les mêmes messages que l'écran de connexion. Jamais un simple champ texte ou numérique. Dans une fenêtre (dialog) plus étroite que la page, poser sur la fenêtre `--lg-otp-fit: calc((largeur intérieure − 50px) / 6)` : les 6 cases tiennent toujours dedans, même sur un écran de 320 px.
- **Dans une fenêtre** (`<dialog>`, confirmation d'une action) : eyebrow, titre, phrase qui dit pourquoi le code est demandé, puis le bloc `.lg-otp` **hors** du `<form method="dialog">` (pas de formulaires imbriqués), et seulement un bouton « Annuler » en dessous (pas de bouton « Valider » : le 6e chiffre valide). `lgVerify` lance l'action elle-même : un code refusé renvoie `false` (secousse, message d'erreur du serveur dans `[data-state="error"]`, fenêtre ouverte pour réessayer) ; une autre erreur ferme la fenêtre et s'affiche comme d'habitude ; un code accepté ferme la fenêtre à `lg-otp-done`. Appeler `lgReset()` à chaque ouverture. Un QR code à scanner se place au-dessus des cases, dans la même fenêtre.
- **Toujours explicite et clair, sur tout** : chaque écran, fenêtre, bouton et message dit en mots simples ce qui se passe, pourquoi et quoi faire ensuite. Une demande de code dit pour quelle action il sert (« Pour retirer GitHub. ») ; un bouton nomme son action (« Relier GitHub », jamais « OK ») ; une action longue dit ce qu'elle fait (« Vérification… », « Ouverture de GitHub… ») ; une erreur dit ce qui n'a pas marché et comment s'en sortir (« Code incorrect. Réessayez. ») ; une action qui ne se défait pas annonce ses conséquences avant la confirmation. Aucune icône seule sans libellé ni aide, aucun jargon technique, aucun état muet.

## Les deux écrans
Le point de rupture est **860 px**. Les deux écrans sont réglés par le kit : rien à adapter à la main.

| | Ordinateur (860 px et plus) | Mobile et petite tablette (moins de 860 px) |
|---|---|---|
| Menu | barre complète, « Plus » au-delà de 6 pages (tiroir seulement si les liens ne tiennent pas) | en haut logo + nom + action ; en bas onglets à icônes, « ⋯ » au-delà de 6 pages |
| Nom long | affiché en entier | raccourci par des points de suspension |
| Accueil, image + texte, liste + détail, formulaire + coordonnées, article | côte à côte | l'un sous l'autre |
| Page de texte, connexion | colonne centrée (780 px / 540 px max) | pleine largeur |
| Cartes et indicateurs | autant de colonnes que la largeur le permet (260 px et 220 px minimum) | idem, le plus souvent une colonne sur téléphone |
| Haut de la zone de contenu | coupe sous la barre, jamais derrière | fondu courbe sous la barre, sans coupure nette |
| Bas de la zone de contenu | bas de l'écran | fondu au-dessus des onglets, jamais derrière |
| Lumière du liseré | suit le curseur | suit le défilement |
| Survol | surfaces qui gonflent, bouton principal qui se soulève | pas de survol, écrasement au toucher |
| Résolution du verre | jusqu'à 2 × | jusqu'à 1,5 × (batterie) |

Un écran tactile large (860 px et plus) a la disposition « ordinateur » avec la lumière et la résolution « tactile ».

## Fil du jour (listes chronologiques)
Pour toute liste d'éléments datés qui arrivent au fil du temps (messages, mails, journal, notifications), utiliser ce modèle, choisi par l'utilisateur le 22/12/2026 :
- **Filtres** en capsule de verre `.lg-filter` en haut : un bouton par catégorie, avec son nombre (« Envoyés · 3 »), le filtre actif en `aria-pressed="true"`. Le premier est toujours « Tout ».
- **Un panneau par jour** `.lg-day` avec son titre `.lg-day__title` (« Aujourd'hui », « Hier », puis la date), et dedans la liste `.lg-feed`.
- **Chaque ligne** `.lg-feed__row` est un bouton : barre de couleur `.lg-feed__bar` à gauche, titre `.lg-feed__title` (« Expéditeur · sujet »), une ligne de texte `.lg-feed__text`, heure `.lg-feed__time` à droite. La couleur dit la catégorie, et la catégorie est toujours écrite aussi en mots dans le filtre ou le texte : `is-ok` (traité), `is-wait` (à surveiller), `is-err` (problème), `is-accent` (action faite par l'app).
- **Le détail** se lit comme une conversation `.lg-thread` : bulle `.lg-bubble` pour ce qui est reçu, `.lg-bubble.is-out` pour ce que l'app ou ses agents ont fait, chacune avec `.lg-bubble__meta` (qui, quand, quoi). En dessous, un panneau `.lg-day` « Ce qui s'est passé » liste chaque étape avec son heure.
- Tout reste posé sur du verre ; un élément ajouté après le chargement est passé à `LiquidGlass.attach(el)` (sans réglage, il prend celui du gabarit de sa classe : `lg-day`, `lg-filter`, `lg-thread`…), et à `handle.detach()` quand on le retire de la page.

## Mobile sans scintillement (assuré par le kit)
- Fond **fixe** (jamais animé), dessiné dans un canvas `position: fixed` de hauteur `100lvh` : il ne se redimensionne pas quand la barre d'adresse bouge.
- Paysage dessiné une seule fois par taille d'écran et par thème, aucun `filter: blur()` sur de grandes formes.
- `overscroll-behavior: none`, pas de défilement horizontal (`overflow-x: clip` sur la zone de contenu).
- Aucun suivi du doigt ni parallaxe ; le verre n'est redessiné que si quelque chose change.
- Marges qui respectent les zones sûres (`env(safe-area-inset-*)`, `viewport-fit=cover`).

## Ce que le kit impose (identique partout)
- **Menus** : barre de verre en haut, flottante (logo + nom à gauche, liens au centre, action principale à droite). Sous 860 px de large, les liens passent dans des **onglets à icônes en bas** (capsule de verre + bouton rond « ⋯ » au-delà de 6 pages, voir « Menu et pages ») et l'action reste en haut. Sur ordinateur, si les liens ne tiennent pas dans la barre, les liens et l'action passent dans un **tiroir** ouvert par le bouton menu (deux traits qui deviennent une croix). Le tiroir est rempli automatiquement à partir des liens de la barre : on ne les écrit qu'une fois. Échap ferme le tiroir, le focus y entre à l'ouverture et revient au bouton à la fermeture, le contenu derrière devient inerte.
- **Gabarit Vitrine** : barre → bloc d'accueil (panneau de verre avec étiquette, grand titre, chapeau, deux boutons + image) → section de cartes → section image + texte avec liste d'avantages → bloc d'appel à l'action → pied de page.
- **Gabarit Application** : barre → en-tête (étiquette, titre, deux boutons) → indicateurs → liste avec recherche + panneau de détail (côte à côte sur grand écran, l'un sous l'autre sous 860 px) → pied de page. Cliquer une ligne la sélectionne (une seule à la fois). La liste et le détail sont une maquette : la recherche ne filtre pas et le détail ne change pas au clic ; relier de vraies données demande du code hors kit (le dire).
- **Gabarit Texte** : barre → en-tête (étiquette, titre, date de mise à jour) → panneau de texte (intertitres et paragraphes répétables) → pied de page.
- **Gabarit Contact** : barre → en-tête → formulaire + panneau de coordonnées (image et liste de propriétés) → pied de page.
- **Gabarit Connexion** : barre → panneau centré avec le code à 4 chiffres → pied de page.
- **Gabarits Galerie, Tarifs** : barre → en-tête → grille de cartes (autant de colonnes que la largeur le permet) → pied de page.
- **Gabarit Articles** : barre → en-tête → une carte par article, image à gauche et texte à droite (l'un sous l'autre sous 860 px) → pied de page.
- **Gabarit FAQ** : barre → en-tête → une carte par question → pied de page.
- **Gabarit Libre** : barre → en-tête ou bloc d'accueil → blocs au choix → pied de page.
- **Gabarit Calendrier** : barre → panneau du calendrier (barre de période, vue Jour, Semaine ou Mois) → pied de page.
- **Gabarits Fenêtre, Confirmation** : barre → panneau (titre, phrase, bouton qui rouvre) → pied de page, puis la fenêtre plein écran au-dessus de tout (voir « Fenêtres plein écran »).
- **Zone de contenu** : elle défile sous la barre, jamais derrière (rien ne passe sous le verre de la barre). Sur mobile (< 860 px), pas de coupure nette : les éléments qui montent s'effacent en fondu (24 px) en suivant la courbure du bas de la barre, texte et images (masque CSS) comme surfaces de verre (shader). La disposition au repos est inchangée.
- **Tout texte est posé sur du verre** (barre, panneaux, cartes, en-têtes de section, pied de page) : la lisibilité automatique s'applique donc à tous les textes. Seules les images sont posées directement sur le fond.
- **Thème clair ou sombre automatique** selon le réglage de l'appareil (`prefers-color-scheme`) ; bascule en direct si l'utilisateur change de réglage. Les deux palettes sont dans `liquid-glass.css`, le moteur les lit (fond, teinte du verre, voile, liseré, ombre).
- **Polices** : Outfit (titres, chiffres, graisses 700/800) + Figtree (texte, 400/600/700), intégrées au kit (latin et latin étendu). Aucune requête vers Google Fonts ni un autre service ; ne jamais ajouter de lien de police externe. Repli système pour les autres alphabets.
- **Fond** : un paysage fictif plein écran, dessiné par le moteur (aucune image à charger), le même sur tous les sites : **un ciel** avec soleil et nuages en thème clair, **une ville la nuit** (lune, étoiles, immeubles aux fenêtres éclairées) en thème sombre. Réglage `--lg-scene` dans `liquid-glass.css`. Jamais de barres, rayures ou rubans en travers, ni de texte ou de lettres dans le fond.

## Moteur Liquid Glass (dans `liquid-glass.js`, rien à écrire)
- Un canvas WebGL plein écran dessine le fond et toutes les surfaces `.lg-glass` en une passe. WebGL 1 existe sur Chrome, Edge, Safari (macOS, iOS), Firefox et Android : réfraction lorsque le contexte WebGL est disponible.
- Par surface : **réfraction convexe** dans le biseau (effet loupe, bords courbés), **aberration chromatique** sur les zones de forte courbure, **liseré** fin et asymétrique qui suit la lumière (curseur sur ordinateur, défilement sur tactile), **ombre portée** douce.
- Réglages figés par type de surface (barre, tiroir, onglets du bas et leur feuille, panneaux, calendrier, cartes, indicateurs, bouton de verre, fenêtre plein écran) dans `PRESETS` ; leurs rayons sont égaux aux `border-radius` du CSS.
- Seules les surfaces visibles à l'écran comptent (au moins 13 en même temps sur la plupart des appareils) ; la barre, les onglets, le tiroir et la feuille des onglets passent toujours au-dessus, et la fenêtre plein écran au-dessus de tout.
- Repli translucide (sans réfraction) seulement si WebGL est absent ou perdu, ou pour les surfaces en trop au-delà de la limite ; retour automatique. Dans ce repli, le flou CSS n'apparaît que si la lisibilité l'exige.
- Interdit : `backdrop-filter: blur()` seul, `backdrop-filter: url()`, faux verre en `rgba` + bordure, `ease`/`ease-in-out` sur les transformations.

## Lisibilité du texte (automatique)
**Par défaut le verre est net, sans flou.** Le flou n'apparaît que :
1. si le fond rend un texte d'une surface peu lisible (le moteur mesure le contraste WCAG sous chaque texte 5 fois par seconde, une fois par seconde au repos ; flou au-delà de 8 % de fond gênant, retiré sous 3 % après 1,5 s) ;
2. en mode accessibilité : réglage système (`prefers-reduced-transparency`, `prefers-contrast: more`, `forced-colors`) ou `LiquidGlass.accessibility = true`.
Alors le centre de la surface montre le fond très flou (~30 px, force 1) sous un voile aux couleurs du thème (0,65, ou 0,75 en mode accessibilité) ; le biseau garde la réfraction ; fondu progressif. Ne jamais ajouter de flou, voile ou halo en CSS, ne pas baisser ces valeurs. Les gabarits n'ont pas de bouton « accessibilité » : c'est le réglage système qui l'active.

L'analyse lit le texte HTML et les champs remplis, pas le texte contenu dans une image : ne jamais mettre d'information écrite dans une image.

## Durées des animations (règle figée)
- **Animation régulière** (vue souvent : survol, clic, écrasement et onde au toucher, secousse d'un refus, rebond des surfaces, tiroir, bouton menu, feuille et bouton « ⋯ » des onglets, fondu des textes d'état, apparition d'un chiffre, flou de lisibilité) : **0,5 s au plus**.
- **Animation occasionnelle** (vue rarement : la séquence du code à 4 chiffres, du 4e chiffre jusqu'à la fin de la coche, de l'anneau et des particules ; « Rejouer » ; code refusé) : **3 s au plus en tout**. Aujourd'hui 2,3 à 2,7 s pour un code accepté. L'attente de la réponse du serveur n'est pas comptée.
- La fin d'un ressort est l'instant où il reste moins de 0,1 % de la course. Les raideurs du moteur et `--lg-spring` (≈ 0,45 s) sont réglées pour respecter la règle : ne jamais allonger une animation.
- Hors règle : les indicateurs continus (curseur qui clignote dans la case active, roue d'attente, lignes fantômes) et l'animation du fond (désactivée dans les gabarits).

## Retour d'action (tout ce qui s'actionne)
Chaque bouton, ligne de liste, lien du menu, onglet et tuile répond au toucher, sans rien écrire :
- **écrasement en ressort** au toucher (`scale` 0,95, retour en ressort) ; les boutons de verre gardent leur gonflement du moteur ;
- **onde** qui part du doigt ou du curseur (0,5 s), blanche sur un bouton principal ;
- **attente** : pendant un envoi, la page met `aria-busy="true"` sur le bouton (et un texte d'attente, « Envoi… ») : une roue tourne à gauche du texte et le bouton ne réagit plus ; on retire l'attribut à la réponse ;
- **chargement d'une liste** : des `li.lg-skeleton` (avec un `span` vide) dans la liste `.lg-rows` montrent des lignes fantômes qui pulsent, remplacées par les vraies lignes ;
- **refus** : la classe `lg-shake` sur un panneau le fait trembler (0,4 s).
`prefers-reduced-motion` coupe onde, secousse et pulsation.

## Physique organique
Cartes, indicateurs, grands panneaux et boutons de verre gonflent au survol, s'écrasent au clic et rebondissent en ressort (propriété `scale`) ; barre, tiroir, en-têtes et pied de page ne bougent pas. Les transitions CSS du kit (tiroir, menu, survols) utilisent la courbe de ressort `--lg-spring` injectée par le moteur : aucune apparition brutale. `prefers-reduced-motion` coupe ressorts et transitions.

## Mise en page sans chevauchement
Assurée par le kit : grilles et flex avec `gap`, conteneurs `data-no-overlap`, aucun positionnement absolu pour la mise en page. La garde du moteur (`LiquidGlass.guard()`) repasse un conteneur en colonne si deux éléments se touchent et signale chevauchements et débordements dans la console. Des textes trop longs peuvent la déclencher : raccourcir le texte, ne jamais toucher au CSS.

## Images
- Formats web (JPEG, PNG, WebP, SVG). Elles sont recadrées par le kit (`object-fit: cover`) aux proportions fixes : accueil 4:3, image + texte 5:4, détail 16:10, fenêtre plein écran 21:9 (16:10 sur mobile), icônes et avatars carrés.
- Placer les fichiers dans `images/` et changer seulement `src`. Une image n'est jamais derrière une surface de verre.

## Accessibilité (déjà dans le kit)
Lien « Aller au contenu », repères (`header`, `nav`, `main`, `footer`), focus visible, tiroir et feuille des onglets accessibles au clavier, fenêtre plein écran annoncée comme boîte de dialogue (`role="dialog"`, `aria-modal`, Échap, page inerte derrière), onglets à icônes nommés pour les lecteurs d'écran, lignes sélectionnables annoncées (`aria-pressed`), contrastes vérifiés dans les deux thèmes. À la charge du contenu : des `alt` qui décrivent vraiment les images, des libellés de liens explicites.

## Livraison
Un dossier : `index.html` (et autres pages éventuelles), `liquid-glass.css`, `liquid-glass.js`, `liquid-glass-fonts.css`, `images/`. Le site s'ouvre directement dans un navigateur, sans serveur, installation ni connexion.

## Contrôle avant livraison (les deux écrans)
Partout (chaque page) : `verifier.py` conforme, aucune erreur console, `LiquidGlass.guard()` renvoie `[]`, images toutes affichées, thème clair **et** sombre.

**Ordinateur** (1024 et 1280 px) :
- barre complète sur une ligne, rien qui dépasse ;
- plus de 6 pages : 5 liens puis « Plus » ; son panneau montre les autres et se ferme avec « Plus », Échap ou un clic à côté ;
- blocs côte à côte, survol des surfaces ;
- le contenu défile sous la barre sans passer derrière.

**Mobile** (320, 390 et 768 px) :
- onglets à icônes en bas, l'onglet de la page affichée en couleur ; action principale visible en haut, pas de bouton menu ;
- plus de 6 pages : 5 onglets et le bouton rond « ⋯ » ; la feuille montre les autres pages en tuiles et se ferme avec la croix, une tuile, Échap ou un clic à côté ;
- une page défilée jusqu'en bas : les éléments s'effacent au-dessus des onglets, rien ne passe derrière ;
- une page défilée : les éléments s'effacent en suivant la courbure de la barre, sans bord net ;
- au repos, 28 px entre la barre et le premier bloc (sauf page Connexion : la carte est centrée verticalement, l'écart est plus grand sur un écran haut) ; aucun défilement horizontal.

**Deux modes de rendu** — Avec WebGL actif, vérifier `LiquidGlass.refraction === true`. Recharger avec WebGL désactivé et vérifier le repli translucide, la lisibilité et l’accès aux mêmes actions. Consigner séparément les résultats. Un repli réussi ne valide pas la réfraction.

**Parcours** — À 200 % de zoom, puis au clavier seul, rejoindre l’action principale et vérifier sa destination. Tester les onglets avec 5, 6 et 7 pages lors des changements du kit. Avec mouvement réduit, vérifier que les états restent compréhensibles sans animation. Simuler les erreurs de connexion et la reprise sans envoyer de données réelles. Pour le contact, vérifier que les champs restent remplis après échec.

**Pages particulières** : formulaire de contact (champ vide refusé, message selon la destination), écran de code (saisie de 4 chiffres, animation jusqu'à la coche en 3 s au plus, « Rejouer » en démo), fenêtre plein écran (ouverte à l'arrivée et bord à bord à toutes les largeurs, fermée par la croix et Échap, rouverte par le bouton de la page, `LiquidGlass.guard()` vide ouverte et fermée).

**Durées** : animations régulières ≤ 0,5 s, séquence du code ≤ 3 s (voir « Durées des animations »).

Si un point ne peut pas être contrôlé (pas de navigateur, pas de téléphone réel), le dire à l'utilisateur.

## Limites à annoncer
- « Identique » veut dire même charte et même disposition. Des textes plus longs changent les retours à la ligne et peuvent faire passer la barre en tiroir plus tôt.
- Les polices intégrées couvrent les alphabets latins ; un texte en grec, cyrillique, arabe, etc. s'affiche avec la police du système.
- Le verre ne réfracte que le fond du moteur, pas les images de la page.
- Le kit a treize gabarits. Pour un besoin que les blocs ne couvrent pas (panier, inscription avec mot de passe, carte, vidéo…), le dire et proposer d'ajouter un gabarit ou un bloc figé au kit.
- La FAQ ne se replie pas, la galerie n'agrandit pas les images, les listes ne filtrent pas.
- Une fenêtre plein écran est propre à sa page et s'ouvre à l'arrivée : on y accède par un lien vers cette page (pas d'ouverture depuis une autre page sans la recharger). Une seule fenêtre par page.
