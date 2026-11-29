#!/usr/bin/env python3
"""Vérifie qu'une page suit exactement un gabarit liquid-glass-ui.

Seuls peuvent changer : les textes (dans les limites de longueur de LIMITS), les attributs de contenu
(src, alt, href, action…) et le nombre de répétitions des éléments data-repeat. Tout le reste (balises, classes, ordre, styles, scripts)
doit être identique au gabarit. liquid-glass.css, liquid-glass.js et liquid-glass-fonts.css doivent être des copies exactes.

Usage :  python3 verifier.py site/index.html [autre.html …]
         python3 verifier.py --self-test
Code de sortie 0 = conforme, 1 = non conforme.
"""
import difflib
import hashlib
import pathlib
import shutil
import sys
import tempfile
from html.parser import HTMLParser
from urllib.parse import unquote, urlsplit

SKILL = pathlib.Path(__file__).resolve().parent
FREE = {'src', 'srcset', 'sizes', 'alt', 'href', 'aria-label', 'title', 'placeholder', 'content',
        'datetime', 'aria-current', 'aria-pressed', 'width', 'height', 'lang', 'action',
        'data-open-label', 'data-close-label', 'data-nav-label'}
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
}
MENU_MAX = 6  # liens dans la barre
INLINE = {'a', 'strong', 'em', 'br'}  # libres dans un p.lg-prose, sans class ni style


class Node:
    def __init__(self, tag, attrs):
        self.tag, self.attrs, self.kids, self.src = tag, attrs, [], ''

    @property
    def repeat(self):
        return any(k == 'data-repeat' for k, _ in self.attrs)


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
        kept = tuple(sorted((k, v or '') for k, v in attrs if k not in FREE))
        node = Node(tag, kept)
        node.src = (dict(attrs).get('src') or '').strip()
        parent = self.stack[-1]
        parent.kids.append(node)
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
        if prose and inline(kid):
            continue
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


def check(page):
    page = pathlib.Path(page)
    errors = []
    tree = Tree(page.read_text(encoding='utf-8'))
    body = next((n for n in walk(tree.root) if n.tag == 'body'), None)
    name = dict(body.attrs).get('data-lg-template') if body else None
    template = SKILL / 'gabarits' / f'{name}.html'
    if not name or not template.exists():
        return [f'{page}: <body data-lg-template="vitrine|application|texte|contact|connexion"> manquant ou inconnu']
    want, got = lines(shape(Tree(template.read_text(encoding='utf-8')).root)), lines(shape(tree.root))
    if want != got:
        diff = list(difflib.unified_diff(want, got, f'gabarit {name}', str(page), n=2, lineterm=''))
        errors.append(f'{page}: structure différente du gabarit « {name} » :\n' + '\n'.join(diff[:40]))
    for classes, text in tree.texts:
        limit = min(LIMITS[c] for c in classes if c in LIMITS)
        if len(text) > limit:
            errors.append(f'{page}: texte trop long ({len(text)} > {limit} caractères) pour .{classes[0]} : « {text[:50]}… »')
    links = sum(1 for n in walk(tree.root) for k in n.kids if n.tag == 'ul' and ('class', 'lg-nav__list') in n.attrs)
    if links > MENU_MAX:
        errors.append(f'{page}: {links} liens dans le menu (maximum {MENU_MAX})')
    for n in walk(tree.root):
        url = urlsplit(n.src)
        if n.tag == 'img' and not url.scheme and not url.netloc and not (page.parent / unquote(url.path)).is_file():
            errors.append(f'{page}: image introuvable « {n.src} »')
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


def self_test():
    with tempfile.TemporaryDirectory() as d:
        d = pathlib.Path(d)
        for f in FROZEN:
            (d / f).write_bytes((SKILL / f).read_bytes())
        shutil.copytree(SKILL / 'images', d / 'images')
        (d / 'photos').mkdir()
        (d / 'photos' / 'a.jpg').write_bytes(b'x')
        cases = []
        for name in ('vitrine', 'application', 'texte', 'contact', 'connexion'):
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
        li = '        <li data-repeat><a class="lg-nav__link" href="#contact">Contact</a></li>\n'
        cases += [
            ('vitrine lien de menu en plus', v.replace(li, li + li.replace('Contact', 'Blog')), True),
            ('vitrine lien de menu en moins', v.replace(li, ''), True),
            ('vitrine carte différente', v.replace('<h3 class="lg-h3">Deuxième point</h3>', '', 1), False),
            ('vitrine menu à 7 liens', v.replace(li, li * 4), False),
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
        ok = True
        for label, html, expect in cases:
            p = d / 'index.html'
            p.write_text(html, encoding='utf-8')
            passed = not check(p)
            ok &= passed == expect
            print(('OK    ' if passed == expect else 'ECHEC ') + label)
        (d / 'liquid-glass.js').write_text('// modifié', encoding='utf-8')
        p.write_text((SKILL / 'gabarits' / 'vitrine.html').read_text(encoding='utf-8'), encoding='utf-8')
        modified = bool(check(p))
        ok &= modified
        print(('OK    ' if modified else 'ECHEC ') + 'liquid-glass.js modifié refusé')
        return ok


if __name__ == '__main__':
    if sys.argv[1:] == ['--self-test']:
        sys.exit(0 if self_test() else 1)
    if not sys.argv[1:]:
        sys.exit(__doc__)
    problems = [e for page in sys.argv[1:] for e in check(page)]
    print('\n\n'.join(problems) if problems else 'Conforme au gabarit.')
    sys.exit(1 if problems else 0)
