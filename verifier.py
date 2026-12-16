#!/usr/bin/env python3
"""Vérifie qu'une page suit exactement un gabarit liquid-glass-ui.

Seuls peuvent changer : les textes (dans les limites de longueur de LIMITS), les attributs de contenu
(src, alt, href, action…) et le nombre de répétitions des éléments data-repeat. Tout le reste (balises, classes, ordre, styles, scripts)
doit être identique au gabarit. Seul le gabarit « libre » laisse choisir ses blocs, leur ordre et leur nombre.
Chaque lien du menu porte data-icon, une icône du jeu ICONS de liquid-glass.js (onglets du bas sur mobile).
Les pages d'un même dossier doivent avoir la même barre (donc le même menu) et le même pied de page. liquid-glass.css, liquid-glass.js et liquid-glass-fonts.css doivent être des copies exactes.
Une même action (lien ou bouton de même libellé et de même cible) n'apparaît qu'une fois par page.

Usage :  python3 verifier.py [--livraison] site/index.html [autre.html …]
         python3 verifier.py --self-test
Code de sortie 0 = conforme, 1 = non conforme.
"""
import difflib
import hashlib
import pathlib
import re
import shutil
import sys
import tempfile
from html.parser import HTMLParser
from urllib.parse import unquote, urljoin, urlsplit

SKILL = pathlib.Path(__file__).resolve().parent
FREE = {'src', 'srcset', 'sizes', 'alt', 'href', 'aria-label', 'title', 'placeholder', 'content',
        'datetime', 'aria-current', 'aria-pressed', 'width', 'height', 'lang', 'action',
        'data-open-label', 'data-close-label', 'data-nav-label', 'data-more-label', 'data-icon', 'data-out'}
# Calendrier : l'attribut style de ces éléments ne peut porter que leur place dans la grille et leur couleur.
STYLED = {'lg-cal__ev', 'lg-cal__now', 'lg-cal__chip', 'lg-cal__view'}
STYLE_OK = re.compile(r'(?:(?:grid-(?:column|row):\s*\d+(?:\s*/\s*\d+)?|--[cnik]:\s*(?:#[0-9a-fA-F]{3,8}|[\d.]+))\s*(?:;\s*|$))+')
ACTIONS_MAX = 3  # boutons d'une liste .lg-actions--list
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
RAW = {'style', 'script'}
FROZEN = ('liquid-glass.css', 'liquid-glass.js', 'liquid-glass-fonts.css')
# Longueur maximale (en caractères) du texte d'un élément portant l'une de ces classes : au-delà,
# la mise en page dérive d'un site à l'autre. Un élément absent de la liste n'a pas de limite.
LIMITS = {
    'lg-brand__name': 24, 'lg-nav__link': 18, 'lg-topbar__cta': 22, 'lg-btn': 24,
    'lg-eyebrow': 32, 'lg-display': 60, 'lg-title': 48, 'lg-h2': 64, 'lg-h3': 48,
    'lg-lead': 220, 'lg-text': 280, 'lg-prose': 1200,
    'lg-stat__label': 32, 'lg-stat__value': 12, 'lg-stat__delta': 32,
    'lg-row__title': 40, 'lg-row__meta': 48, 'lg-badge': 14,
    'lg-footer__brand': 32, 'lg-footer__legal': 120, 'lg-field__label': 32,
    'lg-cal__title': 32, 'lg-cal__btn': 14, 'lg-cal__what': 40, 'lg-cal__when': 24, 'lg-cal__chip': 40,
    'lg-cal__label': 12, 'lg-cal__hour': 6, 'lg-cal__wd': 6, 'lg-cal__date': 2, 'lg-cal__num': 2, 'lg-next__day': 2,
}
MENU_MAX = 10  # pages dans le menu ; au-delà de 6, la barre en montre 5 et un bouton « Plus »


def icons():
    """Noms des icônes de menu, lus dans le jeu ICONS de liquid-glass.js (une seule source)."""
    js = (SKILL / 'liquid-glass.js').read_text(encoding='utf-8')
    block = js[js.index('const ICONS = {'):]
    return set(re.findall(r'^\s{4}(\w+):', block[:block.index('\n  };')], re.M))


ICONS = icons()
TEMPLATES = ('vitrine', 'application', 'texte', 'contact', 'connexion', 'galerie', 'articles', 'tarifs', 'faq', 'libre',
             'fenetre', 'confirmation', 'calendrier')
INLINE = {'a', 'strong', 'em', 'br'}  # libres dans un p.lg-prose, sans class ni style


class Node:
    def __init__(self, tag, attrs):
        self.tag, self.attrs, self.kids, self.full, self.text = tag, attrs, [], {}, ''
        self.parts = []  # textes et éléments enfants, dans l'ordre du document

    @property
    def repeat(self):
        return any(k == 'data-repeat' for k, _ in self.attrs)

    @property
    def optional(self):  # data-repeat="0" : de 0 à n exemplaires (événements du calendrier)
        return ('data-repeat', '0') in self.attrs


class Tree(HTMLParser):
    def __init__(self, text):
        super().__init__(convert_charrefs=True)
        self.root = Node('#document', ())
        self.stack = [self.root]
        self.texts = []  # (classes, texte) des éléments limités
        self.open = []   # éléments limités en cours de lecture
        self.feed(text)
        self.close()

    def handle_starttag(self, tag, attrs):
        a = {k: v or '' for k, v in attrs}
        # Code à 4 ou à 6 chiffres : seules variantes admises du champ de l'écran de connexion.
        if 'lg-otp__input' in a.get('class', '').split() and a.get('maxlength') in ('4', '6') \
                and a.get('pattern') == '[0-9]{%s}' % a['maxlength']:
            attrs = [(k, '4' if k == 'maxlength' else '[0-9]{4}' if k == 'pattern' else v) for k, v in attrs]
        placed = set(classes_of(attrs)) & STYLED and STYLE_OK.fullmatch((dict(attrs).get('style') or '').strip())
        kept = tuple(sorted((k, v or '') for k, v in attrs if k not in FREE and not (k == 'style' and placed)))
        node = Node(tag, kept)
        node.full = {k: v or '' for k, v in attrs}
        parent = self.stack[-1]
        parent.kids.append(node)
        parent.parts.append(node)
        if tag not in VOID:
            self.stack.append(node)
            classes = classes_of(attrs)
            if 'lg-swap' in classes_of(parent.attrs):
                classes = classes_of(parent.attrs)  # chaque état d'un .lg-swap est mesuré seul
            if any(c in LIMITS for c in classes):
                self.open.append([node, classes, ''])

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, 0, -1):
            if self.stack[i].tag == tag:
                for item in [o for o in self.open if o[0] in self.stack[i:]]:
                    self.open.remove(item)
                    self.texts.append((item[1], ' '.join(item[2].split())))
                del self.stack[i:]
                return

    def handle_data(self, data):  # le texte est libre, sauf le code des <style> et <script>
        for item in self.open:
            if item[0] is self.stack[-1] or 'lg-swap' not in item[1]:
                item[2] += data
        self.stack[-1].text += data
        self.stack[-1].parts.append(data)
        if self.stack[-1].tag in RAW and data.strip():
            self.stack[-1].kids.append(Node('#code', (('code', data.strip()),)))


def classes_of(attrs):
    return (dict(attrs).get('class') or '').split()


def inline(node):
    return node.tag in INLINE and not node.attrs and all(map(inline, node.kids))


def shape(node):
    """Structure normalisée : répétitions consécutives identiques de data-repeat fusionnées,
    mise en forme en ligne des paragraphes courants ignorée."""
    kids, prev = [], None
    prose = node.tag == 'p' and 'lg-prose' in classes_of(node.attrs)
    for kid in node.kids:
        if prose and inline(kid) or kid.optional:
            continue  # un élément facultatif est vérifié à part (check_optional)
        s = shape(kid)
        if kid.repeat and s == prev:
            continue
        kids.append(s)
        prev = s if kid.repeat else None
    return (node.tag, node.attrs, tuple(kids))


def lines(s, depth=0):
    tag, attrs, kids = s
    out = ['  ' * depth + tag + ''.join(f' {k}="{v}"' for k, v in attrs)]
    for k in kids:
        out += lines(k, depth + 1)
    return out


def split_main(s):
    """(structure sans le contenu de <main>, blocs de <main>)."""
    tag, attrs, kids = s
    if tag == 'main':
        return (tag, attrs, ()), kids
    out, blocks = [], ()
    for kid in kids:
        kid, found = split_main(kid)
        out.append(kid)
        blocks += found
    return (tag, attrs, tuple(out)), blocks


def check_blocks(page, catalogue, blocks):
    """Gabarit libre : titre de page (ou accueil de la Vitrine), blocs du catalogue au choix, pied de page."""
    head, *middle, foot = catalogue
    vitrine = Tree((SKILL / 'gabarits' / 'vitrine.html').read_text(encoding='utf-8'))
    hero = split_main(shape(vitrine.root))[1][0]
    errors = []
    if len(blocks) < 2 or blocks[0] not in (head, hero) or blocks[-1] != foot:
        errors.append(f'{page}: une page libre commence par le titre de page ou le bloc d\'accueil '
                      'de la Vitrine et finit par le pied de page')
    for number, block in enumerate(blocks[1:-1], 2):
        if block not in middle:
            close = max(middle, key=lambda m: difflib.SequenceMatcher(None, lines(m), lines(block)).ratio())
            diff = list(difflib.unified_diff(lines(close), lines(block), 'bloc le plus proche', f'bloc {number}',
                                             n=2, lineterm=''))
            errors.append(f'{page}: bloc {number} absent du gabarit « libre » :\n' + '\n'.join(diff[:30]))
    return errors


def frame(node, page):
    """Barre ou pied de page tels qu'ils doivent être identiques d'une page à l'autre (page courante à part)."""
    attrs = sorted((k, urljoin(page, v) if k == 'href' else v) for k, v in node.full.items() if k != 'aria-current')
    return node.tag, attrs, ' '.join(node.text.split()), [frame(k, page) for k in node.kids]


def check_site(pages):
    """Les pages d'un même dossier forment un site : même barre et même pied de page."""
    errors, first = [], {}
    for page in map(pathlib.Path, pages):
        tree = Tree(page.read_text(encoding='utf-8'))
        for cls, label in (('lg-topbar', 'barre du haut (menu)'), ('lg-footer', 'pied de page')):
            node = next((n for n in walk(tree.root) if cls in n.full.get('class', '').split()), None)
            if node is None:
                continue  # check() le signale déjà
            seen = frame(node, page.name)
            ref, expected = first.setdefault((page.parent.resolve(), cls), (page, seen))
            if seen != expected:
                errors.append(f'{page}: {label} différent de celui de {ref.name}')
    return errors


def label(node):
    """Libellé d'une action : aria-label, sinon son texte (et le texte de remplacement de ses images)."""
    if node.full.get('aria-label', '').strip():
        return ' '.join(node.full['aria-label'].split())
    def text(n):
        return n.full.get('alt', '') if n.tag == 'img' else ''.join(p if isinstance(p, str) else ' ' + text(p) + ' '
                                                                    for p in n.parts)
    return ' '.join(text(node).split())


def actions(node, page, form=None):
    """(libellé, cible) de chaque lien et bouton de la page. Cible d'un lien : son adresse complète ; d'un bouton
    d'envoi : l'action de son formulaire ; d'un autre bouton : l'élément qu'il commande (aria-controls)."""
    if node.tag == 'form':
        form = node
    if node.tag == 'a' and 'href' in node.full:
        yield label(node), urljoin(page, node.full['href'].strip())
    elif node.tag == 'button':
        kind = node.full.get('type', 'submit').strip().lower()
        if kind == 'submit':
            target = 'envoi vers ' + urljoin(page, (form.full.get('action', '') if form else '').strip())
        else:
            target = 'commande ' + (node.full.get('aria-controls', '').strip() or 'de la page')
        yield label(node), target
    for kid in node.kids:
        yield from actions(kid, page, form)


def check_unique(page, tree):
    """Règle d'unicité : une même action (même libellé, même cible) n'apparaît qu'une fois sur une page.
    Les copies faites par le moteur (tiroir, onglets du bas, « Plus ») ne sont pas dans le fichier et ne comptent pas."""
    count, shown = {}, {}
    for text, target in actions(tree.root, page.name):
        if text:  # une action sans libellé ne se compare pas (lien d'image décorative, par exemple)
            key = (text.casefold(), target)
            count[key] = count.get(key, 0) + 1
            shown.setdefault(key, (text, target))
    return [f'{page}: action en double ({n} fois) « {shown[k][0]} » vers {shown[k][1]} : une même action '
            'n\'apparaît qu\'une fois par page (changer le libellé ou la cible, ou retirer les doublons)'
            for k, n in count.items() if n > 1]


def check_links(pages):
    """Contrôle hors ligne des liens relatifs entre les pages livrées."""
    trees = {pathlib.Path(p).resolve(): Tree(pathlib.Path(p).read_text(encoding='utf-8')) for p in pages}
    ids = {p: {n.full.get('id') for n in walk(t.root)} for p, t in trees.items()}
    errors = []
    for page, tree in trees.items():
        for node in walk(tree.root):
            if node.tag != 'a':
                continue
            href = node.full.get('href', '').strip()
            if href in ('', '#'):
                errors.append(f'{page}: lien sans destination « {label(node)} »')
                continue
            try:
                url = urlsplit(href)
            except ValueError:
                errors.append(f'{page}: lien invalide {href}')
                continue
            if url.scheme or url.netloc or url.path.startswith('/'):
                continue
            target = (page.parent / unquote(url.path)).resolve() if url.path else page
            if target.suffix.lower() not in ('.html', '.htm'):
                continue
            if target not in trees:
                errors.append(f'{page}: page absente de la livraison {href}')
            elif url.fragment and unquote(url.fragment) not in ids[target]:
                errors.append(f'{page}: ancre introuvable {href}')
    return errors


def check_optional(page, want, got):
    """Éléments data-repeat="0" : chacun doit avoir la structure d'un élément facultatif du gabarit."""
    allowed = {shape(n) for n in walk(want) if n.optional}
    return [f'{page}: élément facultatif absent du gabarit :\n' + '\n'.join(lines(shape(n))[:6])
            for n in walk(got) if n.optional and shape(n) not in allowed]


def check_all(pages):
    return [e for page in pages for e in check(page)] + check_site(pages)


def check(page):
    page = pathlib.Path(page)
    errors = []
    tree = Tree(page.read_text(encoding='utf-8'))
    body = next((n for n in walk(tree.root) if n.tag == 'body'), None)
    name = dict(body.attrs).get('data-lg-template') if body else None
    template = SKILL / 'gabarits' / f'{name}.html'
    if not name or not template.exists():
        names = '|'.join(TEMPLATES)
        return [f'{page}: <body data-lg-template="{names}"> manquant ou inconnu']
    model = Tree(template.read_text(encoding='utf-8')).root
    errors += check_optional(page, model, tree.root)
    want, got = shape(model), shape(tree.root)
    if name == 'libre':
        (want, catalogue), (got, blocks) = split_main(want), split_main(got)
        errors += check_blocks(page, catalogue, blocks)
    want, got = lines(want), lines(got)
    if want != got:
        diff = list(difflib.unified_diff(want, got, f'gabarit {name}', str(page), n=2, lineterm=''))
        errors.append(f'{page}: structure différente du gabarit « {name} » :\n' + '\n'.join(diff[:40]))
    for classes, text in tree.texts:
        limit = min(LIMITS[c] for c in classes if c in LIMITS)
        if len(text) > limit:
            errors.append(f'{page}: texte trop long ({len(text)} > {limit} caractères) pour .{classes[0]} : « {text[:50]}… »')
    errors += check_unique(page, tree)
    for n in walk(tree.root):
        if 'lg-actions--list' in n.full.get('class', '').split() and not 1 <= len(n.kids) <= ACTIONS_MAX:
            errors.append(f'{page}: {len(n.kids)} boutons dans une liste d\'actions (de 1 à {ACTIONS_MAX})')
    links = sum(1 for n in walk(tree.root) for k in n.kids if n.tag == 'ul' and ('class', 'lg-nav__list') in n.attrs)
    if links > MENU_MAX:
        errors.append(f'{page}: {links} liens dans le menu (maximum {MENU_MAX})')
    for n in walk(tree.root):
        if n.tag == 'a' and 'lg-nav__link' in n.full.get('class', '').split():
            name = n.full.get('data-icon', '').strip()
            if name not in ICONS:
                errors.append(f'{page}: lien de menu « {" ".join(n.text.split())} » sans icône connue '
                              f'(data-icon="{name}") ; icônes possibles : {", ".join(sorted(ICONS))}')
    for n in walk(tree.root):
        src = n.full.get('src', '').strip()
        url = urlsplit(src)
        if n.tag == 'img' and not url.scheme and not url.netloc and not (page.parent / unquote(url.path)).is_file():
            errors.append(f'{page}: image introuvable « {src} »')
    for f in FROZEN:
        copy = page.parent / f
        if not copy.exists():
            errors.append(f'{page}: {f} manquant à côté de la page')
        elif hashlib.sha256(copy.read_bytes()).digest() != hashlib.sha256((SKILL / f).read_bytes()).digest():
            errors.append(f'{page}: {f} a été modifié (doit être une copie exacte du skill)')
    return errors


def walk(n):
    yield n
    for k in n.kids:
        yield from walk(k)


def libre_src():
    return (SKILL / 'gabarits' / 'libre.html').read_text(encoding='utf-8')


def self_test():
    with tempfile.TemporaryDirectory() as d:
        d = pathlib.Path(d)
        for f in FROZEN:
            (d / f).write_bytes((SKILL / f).read_bytes())
        shutil.copytree(SKILL / 'images', d / 'images')
        (d / 'photos').mkdir()
        (d / 'photos' / 'a.jpg').write_bytes(b'x')
        cases = []
        for name in TEMPLATES:
            src = (SKILL / 'gabarits' / f'{name}.html').read_text(encoding='utf-8')
            cases += [
                (f'{name} tel quel', src, True),
                (f'{name} textes changés', src.replace('Titre', 'Autre titre').replace('Premier', 'Un'), True),
                (f'{name} image changée', src.replace('images/image.svg', 'photos/a.jpg'), True),
                (f'{name} classe changée', src.replace('class="lg-topbar lg-glass"', 'class="lg-topbar lg-glass x"', 1), False),
                (f'{name} style ajouté', src.replace('<main ', '<main style="gap:0" ', 1), False),
                (f'{name} balise ajoutée', src.replace('</main>', '<div></div></main>', 1), False),
                (f'{name} titre trop long', src.replace('<span class="lg-brand__name">', '<span class="lg-brand__name">' + 'x' * 30, 1), False),
            ]
        v = (SKILL / 'gabarits' / 'vitrine.html').read_text(encoding='utf-8')
        li = '        <li data-repeat><a class="lg-nav__link" data-icon="contact" href="contact.html">Contact</a></li>\n'
        assert li in v  # sinon les cas de menu ne testent rien
        cases += [
            ('vitrine lien de menu en plus', v.replace(li, li + li.replace('Contact', 'Blog')), True),
            ('vitrine lien de menu en moins', v.replace(li, ''), True),
            ('vitrine carte différente', v.replace('<h3 class="lg-h3">Deuxième point</h3>', '', 1), False),
            ('vitrine menu à 10 liens', v.replace(li, ''.join(li.replace('>Contact<', f'>Page {i}<') for i in range(7))), True),
            ('vitrine menu à 11 liens', v.replace(li, ''.join(li.replace('>Contact<', f'>Page {i}<') for i in range(8))), False),
            ('vitrine autre icône de menu', v.replace(li, li.replace('"contact"', '"agenda"')), True),
            ('vitrine icône de menu inconnue', v.replace(li, li.replace('"contact"', '"fusee"')), False),
            ('vitrine lien de menu sans icône', v.replace(li, li.replace(' data-icon="contact"', '')), False),
            ('vitrine traduite (libellés du menu)', v.replace('Ouvrir le menu', 'Open menu').replace('Fermer le menu', 'Close menu').replace('lang="fr"', 'lang="en"'), True),
        ]
        t = (SKILL / 'gabarits' / 'texte.html').read_text(encoding='utf-8')
        c = (SKILL / 'gabarits' / 'connexion.html').read_text(encoding='utf-8')
        prose = lambda new: t.replace('des liens et des mots', new, 1)
        cases += [
            ('texte lien, gras, italique et saut de ligne',
             prose('<a href="#x"><strong>des liens</strong></a><br>et <em>des</em> mots'), True),
            ('texte balise avec classe', prose('<strong class="x">des liens</strong> et des mots'), False),
            ('texte balise avec style', prose('<a href="#" style="color:red">des liens</a> et des mots'), False),
            ('texte autre balise dans un lien', prose('<a href="#"><span>des liens</span></a> et des mots'), False),
            ('texte gras hors paragraphe courant', t.replace('<h1 class="lg-title">', '<h1 class="lg-title"><strong>a</strong>', 1), False),
            ('connexion deux états de 40 caractères',
             c.replace('Entrez votre code', 'x' * 40).replace("C'est vérifié", 'y' * 40), True),
            ('connexion un état de 60 caractères', c.replace('Entrez votre code', 'x' * 60), False),
            ('vitrine image absente', v.replace('images/image.svg', 'images/absente.jpg', 1), False),
            ('vitrine image en ligne', v.replace('images/image.svg', 'https://exemple.fr/a.jpg'), True),
            ('connexion texte trop long hors des états',
             c.replace('<span data-state="idle">Entrez', 'x' * 60 + '<span data-state="idle">Entrez', 1), False),
        ]
        f = (SKILL / 'gabarits' / 'fenetre.html').read_text(encoding='utf-8')
        cta = '<a class="lg-btn lg-btn--primary lg-topbar__cta" href="contact.html">Action principale</a>'
        assert cta in v and 'href="#">Passer à l\'action</a>' in v and '>Choisir la deuxième</a>' in libre_src()
        cases += [
            ('unicité menu en double', v.replace(li, li * 2), False),
            ('unicité action de la barre répétée dans la page', v.replace('href="#">Passer à l\'action</a>', 'href="contact.html">Action principale</a>'), False),
            ('unicité même libellé, autre casse', v.replace('href="#">Passer à l\'action</a>', 'href="contact.html">ACTION principale</a>'), False),
            ('unicité même libellé, autre cible', v.replace('href="#">Passer à l\'action</a>', 'href="texte.html">Action principale</a>'), True),
            ('unicité même cible, autre libellé', v.replace('href="#">Passer à l\'action</a>', 'href="contact.html">Nous écrire</a>'), True),
            ('unicité même ancre écrite autrement', v.replace('href="#">Passer à l\'action</a>', 'href="index.html#services">Action secondaire</a>'), False),
            ('unicité formules au même libellé', libre_src().replace('>Choisir la deuxième</a>', '>Choisir la première</a>'), False),
            ('unicité pied de page qui répète le menu', v.replace('<li data-repeat><a href="texte.html">Confidentialité</a></li>',
                                                               '<li data-repeat><a href="contact.html">Contact</a></li>'), False),
            ('unicité fenêtre : action reprise de la barre', f.replace('href="contact.html">Action de la fenêtre</a>', 'href="contact.html">Action principale</a>'), False),
            ('unicité deux boutons identiques sans cible', (SKILL / 'gabarits' / 'application.html').read_text(encoding='utf-8')
             .replace('>Action secondaire</button>', '>Action principale</button>'), False),
            ('fenêtre sans bouton fermer', f.replace('<button class="lg-modal__close" type="button" aria-label="Fermer la fenêtre"><span></span><span></span></button>', ''), False),
        ]
        cal = (SKILL / 'gabarits' / 'calendrier.html').read_text(encoding='utf-8')
        app = (SKILL / 'gabarits' / 'application.html').read_text(encoding='utf-8')
        ev = '<p class="lg-cal__ev" data-repeat="0" style="grid-column:3;grid-row:57/60;--c:#0b7a50">'
        btn = '<button class="lg-btn" type="button" data-repeat>Partager</button>'
        assert ev in cal and btn in app
        cases += [
            ('calendrier sans événement', ''.join(l for l in cal.splitlines(True) if 'data-repeat="0"' not in l), True),
            ('calendrier événement en plus', cal.replace(ev, ev.replace('57/60', '9/13') + 'Sport</span></p>' + ev, 1)
             .replace(ev.replace('57/60', '9/13') + 'Sport</span></p>', ev.replace('57/60', '9/13') + '<span class="lg-cal__what">Sport</span><span class="lg-cal__when">2 h – 3 h</span></p>', 1), True),
            ('calendrier style interdit', cal.replace('--c:#0b7a50">', '--c:#0b7a50;color:red">', 1), False),
            ('calendrier style d\'un autre élément', cal.replace('<p class="lg-cal__label">', '<p class="lg-cal__label" style="--c:#fff">', 1), False),
            ('calendrier événement inventé', cal.replace(ev, '<p class="lg-cal__ev" data-repeat="0"><b>x</b></p>' + ev, 1), False),
            ('calendrier titre d\'événement trop long', cal.replace('>Dentiste<', '>' + 'x' * 41 + '<', 1), False),
            ('application trois boutons', app.replace(btn, btn + btn.replace('Partager', 'Archiver')), True),
            ('application quatre boutons', app.replace(btn, btn + btn.replace('Partager', 'Archiver') + btn.replace('Partager', 'Copier')), False),
            ('application un bouton', app.replace(btn, ''), True),
            ('application deux boutons identiques', app.replace(btn, btn.replace('Partager', 'Ouvrir')), False),
        ]
        libre = (SKILL / 'gabarits' / 'libre.html').read_text(encoding='utf-8')
        found = [m[0] for m in re.finditer(r'^    <(\w+)\b[^\n]*\n.*?^    </\1>\n',
                                          libre[libre.index('<main'):], re.S | re.M)]
        head, *middle, foot = found
        vit = (SKILL / 'gabarits' / 'vitrine.html').read_text(encoding='utf-8')
        hero = re.search(r'^    <section class="lg-hero">.*?^    </section>\n', vit, re.S | re.M)[0]
        start, end = libre.index(head), libre.index(foot) + len(foot)
        page = lambda *blocks: libre[:start] + '\n'.join(blocks) + libre[end:]
        cases += [
            ('libre blocs inversés', page(head, *reversed(middle), foot), True),
            ('libre un seul bloc', page(head, middle[0], foot), True),
            ('libre bloc répété', page(head, middle[0], middle[0], foot), True),
            ('libre ouverture par le bloc d\'accueil', page(hero, middle[0], foot), True),
            ('libre bloc d\'accueil au milieu', page(head, hero, foot), False),
            ('libre sans titre de page', page(middle[0], foot), False),
            ('libre sans pied de page', page(head, middle[0]), False),
            ('libre pied de page pas à la fin', page(head, foot, middle[0]), False),
            ('libre bloc modifié', page(head, middle[0].replace('class="lg-h2"', 'class="lg-h3"'), foot), False),
            ('libre bloc inventé', page(head, '    <section class="lg-panel lg-glass">\n    </section>\n', foot), False),
            ('libre bloc avec style', page(head, middle[0].replace('<section ', '<section style="gap:0" ', 1), foot), False),
        ]
        ok = True
        for label, html, expect in cases:
            p = d / 'index.html'
            p.write_text(html, encoding='utf-8')
            passed = not check(p)
            ok &= passed == expect
            print(('OK    ' if passed == expect else 'ECHEC ') + label)
        site = {f'{n}.html' if n != 'vitrine' else 'index.html':
                (SKILL / 'gabarits' / f'{n}.html').read_text(encoding='utf-8') for n in TEMPLATES}
        c = site['contact.html']
        for label, changes, expect in [
            ('site de 10 pages, gabarits tels quels', {}, True),
            ('site même ancre écrite depuis l\'accueil', {'index.html': site['index.html'].replace('href="index.html#services"', 'href="#services"')}, True),
            ('site autre page courante', {'contact.html': c.replace(' aria-current="page"', '')}, True),
            ('site icône de menu différente', {'contact.html': c.replace('data-icon="apropos"', 'data-icon="equipe"')}, False),
            ('site libellé de menu différent', {'contact.html': c.replace('>Services</a>', '>Boutique</a>')}, False),
            ('site destination de menu différente', {'contact.html': c.replace('href="index.html#services"', 'href="faq.html"')}, False),
            ('site pied de page différent', {'contact.html': c.replace('>Confidentialité</a>', '>Vie privée</a>')}, False),
            ('site logo différent', {'contact.html': c.replace('images/logo.svg', 'images/icone.svg')}, False),
        ]:
            paths = []
            for file, html in {**site, **changes}.items():
                (d / file).write_text(html, encoding='utf-8')
                paths.append(d / file)
            problems = check_all(paths)
            passed = not problems
            ok &= passed == expect
            print(('OK    ' if passed == expect else 'ECHEC ') + label + ('' if passed == expect else f' : {problems[:1]}'))
        p = d / "liens.html"
        (d / "index.html").write_text('<section id="services"></section>', encoding="utf-8")
        for href, expected in [('index.html#services', True), ('#', False), ('absent.html', False),
                               ('index.html#absent', False), ('https://example.org', True)]:
            p.write_text(f'<a href="{href}">Voir</a>', encoding='utf-8')
            valid = not check_links([p, d / 'index.html'])
            ok &= valid == expected
            print(('OK    ' if valid == expected else 'ECHEC ') + 'lien ' + href)
        (d / 'liquid-glass.js').write_text('// modifié', encoding='utf-8')
        p.write_text((SKILL / 'gabarits' / 'vitrine.html').read_text(encoding='utf-8'), encoding='utf-8')
        modified = bool(check(p))
        ok &= modified
        print(('OK    ' if modified else 'ECHEC ') + 'liquid-glass.js modifié refusé')
        return ok


if __name__ == '__main__':
    if sys.argv[1:] == ['--self-test']:
        sys.exit(0 if self_test() else 1)
    args = sys.argv[1:]
    delivery = args[:1] == ['--livraison']
    if delivery:
        args = args[1:]
    if not args:
        sys.exit(__doc__)
    problems = check_all(args)
    if delivery:
        problems.extend(check_links(args))
    print('\n\n'.join(problems) if problems else 'Conforme au gabarit.')
    sys.exit(1 if problems else 0)
