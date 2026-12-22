/* Liquid Glass engine v3 — moteur WebGL : réfraction optique réelle partout (Chrome, Safari, Firefox,
   iOS, Android), aberration chromatique, liseré spéculaire réactif, ombre portée, ressorts,
   flou de lisibilité à la demande, thème clair/sombre automatique, garde anti-chevauchement,
   menu à « Plus » au-delà de 6 pages, onglets à icônes en bas sur mobile, et montage automatique des gabarits « Vitrine »,
   « Application », « Texte », « Contact », « Connexion », « Galerie », « Articles », « Tarifs »,
   « FAQ », « Libre », « Calendrier », « Fenêtre » et « Confirmation » (fenêtres plein écran). Aucune dépendance.
   FICHIER FIGÉ : à copier tel quel, ne jamais le modifier dans un site.

   Usage :
     <body data-lg-template="…">  -> tout est monté automatiquement
     LiquidGlass.attach(el, { radius, cutTL, cutBR, bezel, scale, aberration, frost, legibility, veil, stretch, layer })
     LiquidGlass.accessibility = true   // mode accessibilité manuel : flou de lisibilité sur tous les verres
     LiquidGlass.guard()                -> [] si aucun chevauchement (sinon liste + console.warn)
     LiquidGlass.spring(from, to, { stiffness, damping, mass }, onUpdate) -> Promise
     LiquidGlass.springEasing(stiffness, damping) -> { easing: 'linear(...)', duration }

   Principe : le fond est dessiné dans un canvas 2D, envoyé en texture WebGL, et un seul shader plein
   écran le réfracte à travers toutes les surfaces .lg. Couleurs lues dans les variables CSS --lg-*
   (thème clair ou sombre selon prefers-color-scheme). Seul ce fond est réfracté : rien d'autre ne
   doit passer derrière une surface vitrée. Le verre reste net ; le flou n'apparaît que si le fond
   gêne un texte, ou en mode accessibilité. */
(() => {
  const mq = q => matchMedia(q).matches;
  const FINE = mq('(pointer: fine)');
  const REDUCE = mq('(prefers-reduced-motion: reduce)');
  const panels = [];
  const NARROW = matchMedia('(max-width: 859px)');
  const FADE = 24; // = --lg-bar-fade de liquid-glass.css
  let gl, U, canvas, bg, bgCtx, s4, s8, MAX = 0, ready = false, started = false, scroller = null;
  let W = 0, H = 0, DPR = 1, bgDirty = true, sig = '', warnedMax = false;
  const opts = { background: null, animate: false };
  const light = { x: -1, y: -1, tx: -1, ty: -1, ptr: false };
  const t0 = performance.now();
  // Au repos la boucle ne travaille qu'une image sur six ; évènement, ressort ou redessin : pleine cadence.
  let awake = 30, idle = 0, nextRead = 0;
  const wake = () => { awake = 30; nextRead = Math.min(nextRead, performance.now() + 200); };

  /* ---------- CSS du moteur (le reste du style est dans liquid-glass.css) ---------- */
  const css = `
.lg-canvas{position:fixed;top:0;left:0;width:100vw;height:100lvh;z-index:-1;pointer-events:none;display:block}
:where(.lg){position:relative}/* sans priorité : le tiroir garde position:fixed */
.lg{transform-origin:center;will-change:scale;background:transparent}
.lg--flat{background:var(--lg-flat-bg,rgba(255,255,255,.45));
  box-shadow:0 22px 44px -20px rgba(0,0,0,.35),inset 0 0 0 1px rgba(255,255,255,.3),inset 0 0 24px -6px rgba(255,255,255,.35)}
.lg--flat.lg--read{-webkit-backdrop-filter:blur(22px) saturate(1.6);backdrop-filter:blur(22px) saturate(1.6)}
[data-no-overlap]{min-width:0}
[data-no-overlap]>*{min-width:0;max-width:100%;overflow-wrap:anywhere;box-sizing:border-box}
.lg-reflow{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:var(--lg-gap,16px)!important}
.lg-reflow>*{position:static!important;inset:auto!important;margin:0!important;float:none!important;width:auto!important}
.lg-overlap-debug{outline:2px dashed #e5484d!important;outline-offset:-2px}
@media (prefers-reduced-motion: reduce){.lg{will-change:auto}}`;

  /* ---------- Thème (variables CSS --lg-*) ---------- */
  const theme = {};
  let dot;
  function toRGB(color) { // le canvas convertit n'importe quel format CSS (hex, rgb, oklch…) en RVB
    dot ||= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    dot.clearRect(0, 0, 1, 1); dot.fillStyle = '#000'; dot.fillStyle = color; dot.fillRect(0, 0, 1, 1);
    return [...dot.getImageData(0, 0, 1, 1).data];
  }
  function readTheme() {
    const cs = getComputedStyle(document.documentElement), v = (n, d) => cs.getPropertyValue(n).trim() || d;
    theme.page = v('--lg-page', '#eaf2fd');
    theme.night = v('--lg-scene', 'ciel') === 'ville';
    theme.tint = toRGB(v('--lg-glass-tint', '#ffffff'));
    theme.tintAmt = parseFloat(v('--lg-glass-tint-amount', '0.1'));
    theme.veil = toRGB(v('--lg-glass-veil', '#f6f9ff'));
    theme.rim = parseFloat(v('--lg-glass-rim', '1'));
    theme.shadow = parseFloat(v('--lg-glass-shadow', '0.2'));
    colors.clear(); bgDirty = true; sig = ''; wake();
  }

  /* ---------- Fond par défaut : paysage fictif plein écran ----------
     Ciel en thème clair, ville la nuit en thème sombre. Dessiné ici (aucune image à charger : une image
     lue depuis file:// serait refusée par WebGL) ; tirage à graine fixe : le même sur tous les sites. */
  function defaultBackground(ctx, w, h) {
    if (!theme.page) readTheme();
    let seed = 7;
    const rnd = (a = 0, b = 1) => a + (b - a) * ((seed = seed * 16807 % 2147483647) / 2147483647);
    const sky = (...stops) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    };
    const glow = (x, y, r, rgb, a) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    };
    const disc = (x, y, r) => { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 2 * Math.PI); };
    (theme.night ? city : clouds)({ ctx, w, h, rnd, sky, glow, disc });
  }

  function clouds({ ctx, w, h, rnd, sky, glow, disc }) {
    sky('#69aaf0', '#a6d0fa', '#eef7ff');
    glow(w * 0.82, h * 0.14, Math.max(w, h) * 0.4, '255,244,214', 0.95);
    ctx.fillStyle = '#fffaea'; ctx.beginPath(); disc(w * 0.82, h * 0.14, Math.min(w, h) * 0.06); ctx.fill();
    const cloud = (x, y, size, alpha) => { // bosses réunies en une seule forme, base arrondie légèrement ombrée
      const g = ctx.createLinearGradient(0, y - size * 0.36, 0, y + size * 0.06);
      g.addColorStop(0, `rgba(255,255,255,${alpha})`); g.addColorStop(1, `rgba(206,228,252,${alpha})`);
      ctx.fillStyle = g; ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const u = i / 5 - 0.5, r = size * (0.2 - 0.18 * Math.abs(u)) * rnd(0.85, 1.2);
        disc(x + u * size * 0.78, y - r * 0.55, r);
      }
      ctx.moveTo(x + size * 0.52, y); ctx.ellipse(x, y, size * 0.52, size * 0.085, 0, 0, 2 * Math.PI);
      ctx.fill();
    };
    // Un nuage par case, décalé au hasard : tout l'écran est occupé sans paquets. D'abord les lointains.
    const cols = Math.max(2, Math.round(w / 340)), rows = Math.max(4, Math.round(h / 190));
    for (const [scale, alpha, shift] of [[0.55, 0.6, 0.5], [1, 0.95, 0]])
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        if (rnd() < 0.3) continue;
        cloud((i + shift + rnd(0.1, 0.9) - (j % 2) * 0.3) * w / cols, (j + shift + rnd(0.2, 0.8)) * h / rows,
          rnd(150, 300) * scale, alpha);
      }
  }

  function city({ ctx, w, h, rnd, sky, glow, disc }) {
    sky('#050918', '#111a42', '#342560');
    for (let i = w * h / 5000; i > 0; i--) {
      ctx.fillStyle = `rgba(215,226,255,${rnd(0.2, 0.75)})`;
      const d = rnd(0.8, 1.8); ctx.fillRect(rnd(0, w), rnd(0, h * 0.65), d, d);
    }
    const mx = w * 0.8, my = h * 0.14, mr = Math.min(w, h) * 0.05;
    glow(mx, my, mr * 5, '160,180,255', 0.35);
    ctx.fillStyle = '#c9d4f5'; ctx.beginPath(); disc(mx, my, mr); ctx.fill();
    glow(w * 0.25, h, Math.max(w, h) * 0.55, '123,92,255', 0.45);
    glow(w * 0.8, h * 0.95, Math.max(w, h) * 0.45, '44,107,255', 0.4);
    // Trois rangées, de la plus lointaine à la plus proche : [couleur, hauteurs, largeurs, éclat des fenêtres]
    for (const [color, low, high, thin, wide, light] of [
      ['#222a5e', 0.35, 0.75, 34, 80, 0.3], ['#161c45', 0.22, 0.52, 48, 100, 0.4], ['#0a0e26', 0.08, 0.3, 60, 130, 0.48],
    ]) {
      for (let x = rnd(-40, 0); x < w;) {
        const bw = rnd(thin, wide), top = h * (1 - rnd(low, high)), roof = rnd();
        ctx.fillStyle = color; ctx.beginPath();
        ctx.rect(x, top, bw, h - top);
        if (roof < 0.2) { ctx.moveTo(x, top); ctx.lineTo(x + bw / 2, top - bw * 0.7); ctx.lineTo(x + bw, top); ctx.rect(x + bw / 2 - 1, top - bw * 1.1, 2, bw * 0.5); }
        else if (roof < 0.4) { ctx.rect(x + bw * 0.18, top - 18, bw * 0.64, 19); ctx.rect(x + bw * 0.34, top - 32, bw * 0.32, 15); }
        else if (roof < 0.5) { ctx.moveTo(x + bw, top); ctx.arc(x + bw / 2, top, bw / 2, 0, Math.PI, true); }
        ctx.fill();
        // Fenêtres petites et éparses : le texte posé sur le verre reste lisible.
        for (let wy = top + 10; wy < h - 8; wy += 15) for (let wx = x + 7; wx < x + bw - 9; wx += 11) {
          if (rnd() > 0.2) continue;
          ctx.fillStyle = `rgba(${rnd() < 0.75 ? '255,205,130' : '150,200,255'},${light * rnd(0.6, 1)})`;
          ctx.fillRect(wx, wy, 4, 6);
        }
        x += bw + rnd(-4, 12);
      }
    }
  }

  /* ---------- Shader ---------- */
  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FS = (prec, n) => `precision ${prec} float;
#define N ${n}
uniform sampler2D uBg;uniform sampler2D uBlur;uniform vec2 uRes;uniform float uDpr;uniform int uCount;
uniform vec4 uLight;     // x, y de la lumière, force de l'ombre
uniform vec4 uTint;      // teinte du verre (rvb), quantité
uniform vec4 uVeil;      // voile de lisibilité (rvb), force du liseré
uniform vec4 uClip;      // zone de défilement (x, y, w, h) qui découpe les surfaces défilantes
uniform vec4 uCurve;     // mobile : barre (gauche, bas, droite, rayon) ; rayon 0 = pas de fondu
uniform float uFoot;     // mobile : bas de la zone de défilement, au-dessus des onglets ; 0 = pas de fondu
uniform vec4 uRect[N];   // x, y, w, h (px CSS, origine haut-gauche)
uniform vec4 uShape[N];  // rayon, coupe haut-gauche, coupe bas-droite, biseau
uniform vec4 uOpt[N];    // déplacement max, aberration, givre, opacité
uniform vec4 uRead[N];   // flou de lisibilité, voile, découpée par uClip (0/1)
float sdBox(vec2 q,vec2 b,float r){vec2 d=abs(q)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
float smax(float a,float b,float k){float h=clamp(.5+.5*(a-b)/k,0.,1.);return mix(b,a,h)+k*h*(1.-h);}
float sdPanel(vec2 p,vec4 rc,vec4 sh){
  vec2 hb=rc.zw*.5;float r=min(sh.x,min(hb.x,hb.y));float k=max(r*.5,1.);
  float d=sdBox(p-rc.xy-hb,hb,r);
  if(sh.y>0.){vec2 l=p-rc.xy;d=smax(d,(sh.y-l.x-l.y)*.7071,k);}
  if(sh.z>0.){vec2 l=rc.xy+rc.zw-p;d=smax(d,(sh.z-l.x-l.y)*.7071,k);}
  return d;}
vec3 bg(vec2 p){return texture2D(uBg,clamp(p/uRes,0.,1.)).rgb;}
vec3 frost(vec2 p,float r){
  if(r<=0.)return bg(p);
  vec2 a=vec2(r,0.),b=vec2(0.,r),c=vec2(.7071*r),e=vec2(c.x,-c.y);
  return bg(p)*.2+(bg(p+a)+bg(p-a)+bg(p+b)+bg(p-b)+bg(p+c)+bg(p-c)+bg(p+e)+bg(p-e))*.1;}
vec3 bl(vec2 p){return texture2D(uBlur,clamp(p/uRes,0.,1.)).rgb;}
vec3 soft(vec2 p){ // flou large (~30 px) : texture réduite 1/8 + 9 points
  vec2 a=vec2(10.,0.),b=vec2(0.,10.),c=vec2(7.),e=vec2(7.,-7.);
  return bl(p)*.2+(bl(p+a)+bl(p-a)+bl(p+b)+bl(p-b)+bl(p+c)+bl(p-c)+bl(p+e)+bl(p-e))*.1;}
float overTabs(vec2 p){ // même fondu que le masque CSS au-dessus des onglets
  return uFoot>0.?smoothstep(0.,${FADE}.,uFoot-p.y):1.;}
float underBar(vec2 p){ // même fondu que le masque CSS : suit le contour bas de la barre
  float R=uCurve.w;if(R<=0.)return overTabs(p);
  float x=clamp(p.x,uCurve.x,uCurve.z);            // dans les marges : même profil qu'au bord de la barre
  vec2 q=vec2(x-clamp(x,uCurve.x+R,uCurve.z-R),p.y-(uCurve.y-R));
  return smoothstep(R,R+${FADE}.,length(q))*overTabs(p);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uRes.y*uDpr-gl_FragCoord.y)/uDpr;
  bool outClip=p.x<uClip.x||p.y<uClip.y||p.x>uClip.x+uClip.z||p.y>uClip.y+uClip.w;
  vec3 col=bg(p);float shadow=0.;vec4 glass=vec4(0.);float fade=underBar(p),gf=1.;
  for(int i=0;i<N;i++){
    if(i>=uCount)break;
    vec4 rc=uRect[i],sh=uShape[i],op=uOpt[i],rd=uRead[i];
    if(rc.z<1.||op.w<.004||(rd.z>.5&&outClip))continue;
    vec2 hb=rc.zw*.5,far=abs(p-rc.xy-hb-vec2(0.,12.))-hb;
    if(max(far.x,far.y)>=28.)continue;               // hors de portée du verre et de son ombre
    float f0=rd.z>.5?fade:1.;                       // seules les surfaces défilantes s'effacent
    shadow=max(shadow,(1.-smoothstep(-8.,28.,sdPanel(p-vec2(0.,12.),rc,sh)))*uLight.z*op.w*f0);
    float d=sdPanel(p,rc,sh);
    if(d<.5){
      vec2 n=vec2(0.);                              // centre plat : ni normale, ni réfraction, ni liseré
      if(d>-max(sh.w,2.))n=normalize(vec2(sdPanel(p+vec2(1.,0.),rc,sh)-sdPanel(p-vec2(1.,0.),rc,sh),
                            sdPanel(p+vec2(0.,1.),rc,sh)-sdPanel(p-vec2(0.,1.),rc,sh))+1e-5);
      float m=pow(1.-clamp(-d/sh.w,0.,1.),1.6);   // profil convexe : fort au bord, nul au centre
      vec2 off=-n*m*op.x;                          // échantillonne vers l'intérieur = loupe
      vec3 g=frost(p+off,op.z);
      float k=rd.x*(1.-m);                          // centre plat = zone de texte : fond très flou
      if(k>.001)g=mix(g,soft(p+off),k);
      if(m>0.){                                    // aberration : le bleu dévie le plus
        g.r=mix(g.r,bg(p+off*(1.-op.y)).r,m);
        g.b=mix(g.b,bg(p+off*(1.+op.y)).b,m);
      }
      float l=dot(g,vec3(.299,.587,.114));g=mix(vec3(l),g,1.25)*1.04;
      g=mix(g,uTint.rgb,uTint.a);
      g=mix(g,uVeil.rgb,rd.y*(1.-m));               // voile : baisse le contraste du fond sous le texte
      vec2 L=normalize(uLight.xy-(rc.xy+rc.zw*.5)+1e-4);float f=dot(n,L);
      float rim=1.-smoothstep(0.,1.7,-d);           // liseré fin, asymétrique, suit la lumière
      g+=uVeil.a*rim*(.22+.78*pow(max(f,0.),3.)+.35*pow(max(-f,0.),4.));
      g+=uVeil.a*.1*m*max(f,0.);
      glass=vec4(min(g,1.),op.w*clamp(.5-d,0.,1.));gf=f0; // la dernière surface (couche la plus haute) gagne
    }
  }
  col*=1.-shadow;
  gl_FragColor=vec4(mix(col,glass.rgb,glass.a*gf),1.);
}`;

  function compile(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }

  function setupGL() {
    gl = canvas.getContext('webgl', { alpha: false, antialias: false, premultipliedAlpha: false, powerPreference: 'low-power' })
      || canvas.getContext('experimental-webgl');
    if (!gl) return false;
    // 4 vec4 par surface + 9 globaux ; la plupart des GPU offrent 64+ vec4 (iOS compris) -> 13 surfaces visibles ou plus.
    MAX = Math.max(1, Math.min(16, Math.floor((gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS) - 9) / 4)));
    const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT).precision > 0;
    const pr = gl.createProgram();
    try {
      gl.attachShader(pr, compile(gl.VERTEX_SHADER, VS));
      gl.attachShader(pr, compile(gl.FRAGMENT_SHADER, FS(hp ? 'highp' : 'mediump', MAX)));
    } catch (e) { console.warn('[LiquidGlass] shader', e); return false; }
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    for (const unit of [1, 0]) { // 1 = fond flou (lisibilité), 0 = fond net ; on finit sur l'unité 0
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    }
    U = {};
    for (const n of ['uBg', 'uBlur', 'uRes', 'uDpr', 'uCount', 'uLight', 'uTint', 'uVeil', 'uClip', 'uCurve', 'uFoot', 'uRect', 'uShape', 'uOpt', 'uRead'])
      U[n] = gl.getUniformLocation(pr, n);
    gl.uniform1i(U.uBg, 0); gl.uniform1i(U.uBlur, 1);
    W = H = 0; bgDirty = true; sig = ''; wake();
    return true;
  }

  function flatAll(on) { panels.forEach(p => p.el.classList.toggle('lg--flat', on)); }

  function init(o = {}) {
    Object.assign(opts, o);
    bgDirty = true;
    if (started) return api;
    started = true;
    const st = document.createElement('style'); st.textContent = css; document.head.append(st);
    canvas = document.createElement('canvas'); canvas.className = 'lg-canvas'; canvas.setAttribute('aria-hidden', 'true');
    document.body.prepend(canvas);
    bg = document.createElement('canvas'); bgCtx = bg.getContext('2d');
    // Flou sans ctx.filter (absent de vieux Safari) : réductions successives 1/4 puis 1/8, lissage bilinéaire.
    s4 = document.createElement('canvas'); s8 = document.createElement('canvas');
    s4.getContext('2d', { willReadFrequently: true }); // relu par l'analyse de lisibilité
    readTheme();
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', readTheme);
    // Safari peut lancer le script avant d'appliquer liquid-glass.css : relire le thème une fois tout chargé.
    if (document.readyState !== 'complete') addEventListener('load', readTheme);
    ready = setupGL();
    api.refraction = ready;
    if (!ready) console.warn('[LiquidGlass] WebGL indisponible : repli translucide.');
    flatAll(!ready);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = false; flatAll(true); });
    canvas.addEventListener('webglcontextrestored', () => { ready = setupGL(); flatAll(!ready); });
    document.fonts?.ready.then(() => { bgDirty = true; wake(); scheduleGuard(); });
    for (const t of ['scroll', 'resize', 'pointermove', 'pointerdown', 'pointerup', 'pointerout', 'click', 'keydown',
      'input', 'focusin', 'focusout', 'transitionrun', 'animationstart']) addEventListener(t, wake, { capture: true, passive: true });
    for (const m of A11Y) m.addEventListener('change', wake);
    addEventListener('resize', scheduleGuard, { passive: true });
    if (document.readyState === 'complete') scheduleGuard(); else addEventListener('load', scheduleGuard);
    requestAnimationFrame(frame);
    return api;
  }

  /* ---------- Ressorts ---------- */
  const spr = x => ({ x, v: 0, t: x });
  /* Règle des durées : une animation régulière (survol, clic, tiroir, menu, fondu de texte) dure
     0,5 s au plus ; une animation occasionnelle (séquence du code à 4 chiffres) 3 s au plus, en tout.
     Toutes les raideurs ci-dessous sont réglées pour la respecter (fin = écart < 0,1 % de la course). */
  const REGULAR = { stiffness: 600, damping: 34 }; // ~0,45 s, léger rebond
  function step(p, k, c, dt, eps = 1e-3) { // Euler semi-implicite, masse 1
    p.v += (-k * (p.x - p.t) - c * p.v) * dt; p.x += p.v * dt;
    return Math.abs(p.x - p.t) > eps || Math.abs(p.v) > eps * 10;
  }

  function spring(from, to, { stiffness = REGULAR.stiffness, damping = REGULAR.damping, mass = 1 } = {}, onUpdate = () => {}) {
    if (REDUCE) { onUpdate(to); return Promise.resolve(); }
    const p = { x: from, v: 0, t: to }, eps = 1e-3 * Math.max(1, Math.abs(to - from));
    return new Promise(res => {
      let last = performance.now();
      const tick = now => {
        let dt = Math.min((now - last) / 1000, 1 / 30); last = now;
        let live = true;
        for (; dt > 0; dt -= 1 / 240) live = step(p, stiffness / mass, damping / mass, Math.min(dt, 1 / 240), eps);
        onUpdate(live ? p.x : to); wake();
        live ? requestAnimationFrame(tick) : res();
      };
      requestAnimationFrame(tick);
    });
  }

  // Remplace ease-in-out : courbe de ressort échantillonnée en CSS linear().
  function springEasing(stiffness = REGULAR.stiffness, damping = REGULAR.damping) {
    const p = { x: 0, v: 0, t: 1 }, pts = ['0'];
    let t = 0;
    while (t < 3) {
      for (let i = 0; i < 4; i++) step(p, stiffness, damping, 1 / 240);
      t += 1 / 60; pts.push(+p.x.toFixed(4));
      if (Math.abs(1 - p.x) < 1e-3 && Math.abs(p.v) < 1e-2) break;
    }
    pts[pts.length - 1] = 1;
    return { easing: `linear(${pts.join(',')})`, duration: Math.round(t * 1000) };
  }

  /* ---------- Boucle de rendu ---------- */
  function opacity(el) { // opacité effective (élément + ancêtres) pour faire apparaître le verre en fondu
    let a = 1;
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.visibility === 'hidden' || cs.display === 'none') return 0;
      a *= +cs.opacity;
    }
    return a;
  }

  /* ---------- Lisibilité à la demande ---------- */
  const A11Y = ['(prefers-reduced-transparency: reduce)', '(prefers-contrast: more)', '(forced-colors: active)'].map(q => matchMedia(q));
  const lin = c => (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  const colors = new Map();
  let pixels = null, stale = true, lastFade = 0;

  function textLum(color) {
    if (!colors.has(color)) colors.set(color, lum(...toRGB(color)));
    return colors.get(color);
  }

  function texts(el) { // textes propres à cette surface (ceux d'un verre imbriqué sont jugés avec lui)
    const out = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange();
    for (let n; (n = walk.nextNode());) {
      const host = n.parentElement;
      if (!n.data.trim() || host.closest('.lg') !== el || !opacity(host)) continue;
      range.selectNodeContents(n);
      out.push({ host, rects: [...range.getClientRects()] });
    }
    for (const f of el.querySelectorAll('input,textarea,select'))
      if (f.closest('.lg') === el && f.value && opacity(f)) out.push({ host: f, rects: [f.getBoundingClientRect()] });
    return out;
  }

  // Part du fond, sous un texte, où le contraste vu à travers le verre passe sous le seuil WCAG.
  function badShare({ host, rects }) {
    const cs = getComputedStyle(host), size = parseFloat(cs.fontSize);
    const min = size >= 24 || (size >= 18.66 && cs.fontWeight >= 700) ? 3 : 4.5, ink = textLum(cs.color);
    const { data, width, height } = pixels, k = theme.tintAmt, tc = theme.tint;
    let bad = 0, total = 0;
    for (const r of rects) {
      const x1 = Math.max(0, Math.floor(r.left / W * width)), x2 = Math.min(width, Math.ceil(r.right / W * width));
      const y1 = Math.max(0, Math.floor(r.top / H * height)), y2 = Math.min(height, Math.ceil(r.bottom / H * height));
      for (let y = y1; y < y2; y++) for (let x = x1; x < x2; x++) {
        const i = (y * width + x) * 4, l = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        // même traitement que le shader : saturation 1.25, gain 1.04, teinte du thème
        const f = j => Math.max(0, Math.min(255, (l + (data[i + j] - l) * 1.25) * 1.04 * (1 - k) + tc[j] * k));
        const back = lum(f(0), f(1), f(2));
        total++;
        if ((Math.max(ink, back) + 0.05) / (Math.min(ink, back) + 0.05) < min) bad++;
      }
    }
    return total ? bad / total : 0;
  }

  function legibility(now) {
    if (now >= nextRead) { // analyse 5 fois par seconde au plus, 1 fois au repos
      nextRead = now + (awake ? 200 : 1000);
      const forced = api.accessibility || A11Y.some(m => m.matches);
      if (!forced && ready && stale) {
        pixels = s4.getContext('2d').getImageData(0, 0, s4.width, s4.height); stale = false;
      }
      for (const p of panels) {
        let worst = 0;
        if (!forced && pixels) for (const t of texts(p.el)) worst = Math.max(worst, badShare(t));
        // Active au-delà de 8 % de fond gênant ; hystérésis + maintien 1,5 s contre le clignotement.
        if (worst > 0.08) p.hold = now + 1500;
        p.need = forced || worst > 0.08 || (p.need && !p.forced && (worst > 0.03 || now < p.hold));
        p.forced = forced;
        p.el.classList.toggle('lg--read', p.need);
      }
    }
    const mix = REDUCE ? 1 : 1 - Math.exp((lastFade - now) / 80); lastFade = now; // ~0,45 s, même durée à toute cadence
    for (const p of panels) { // fondu : jamais d'apparition brutale
      p.read += (p.need - p.read) * mix;
      if (Math.abs(p.need - p.read) < 0.004) p.read = +p.need;
    }
  }

  let lastFrame = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - (lastFrame || now)) / 1000, 1 / 20); lastFrame = now; // temps réel : même durée à toute cadence
    if (document.hidden) return;
    if (awake > 0) awake--; else if (++idle % 6) return;
    const t = REDUCE ? 0 : (now - t0) / 1000;

    for (const p of panels) { // étirement organique (~0,35 s)
      if (REDUCE) { p.sx.x = p.sx.t; p.sy.x = p.sy.t; }
      else for (let r = dt; r > 1e-6; r -= 1 / 240) {
        const h = Math.min(r, 1 / 240);
        step(p.sx, 800, 46, h, 1e-4); step(p.sy, 800, 46, h, 1e-4);
      }
      const v = `${p.sx.x.toFixed(4)} ${p.sy.x.toFixed(4)}`;
      if (p.el.style.scale !== v) p.el.style.scale = v;
    }
    if (ready) drawBackground(t);
    legibility(now);
    if (ready) drawGlass();
  }

  function drawBackground(t) {
    // Taille : buffer en px physiques, plafonné (shortcut: DPR max 2 bureau / 1.5 tactile, pour l'autonomie ; à relever si le rendu manque de netteté).
    const dpr = Math.min(devicePixelRatio || 1, FINE ? 2 : 1.5), cw = canvas.clientWidth, ch = canvas.clientHeight;
    if (cw !== W || ch !== H || dpr !== DPR) {
      W = cw; H = ch; DPR = dpr;
      canvas.width = bg.width = Math.round(W * DPR); canvas.height = bg.height = Math.round(H * DPR);
      gl.viewport(0, 0, canvas.width, canvas.height);
      bgDirty = true;
    }
    if (bgDirty || (opts.animate && !REDUCE)) {
      bgCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
      (opts.background || defaultBackground)(bgCtx, W, H, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bg);
      s4.width = Math.max(1, Math.round(W / 4)); s4.height = Math.max(1, Math.round(H / 4));
      s8.width = Math.max(1, Math.round(W / 8)); s8.height = Math.max(1, Math.round(H / 8));
      s4.getContext('2d').drawImage(bg, 0, 0, s4.width, s4.height);
      s8.getContext('2d').drawImage(s4, 0, 0, s8.width, s8.height);
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s8);
      gl.activeTexture(gl.TEXTURE0);
      bgDirty = false; stale = true; sig = '';
    }
  }

  function drawGlass() {
    // Lumière : curseur (bureau) ; sinon point lointain qui tourne avec le défilement (tactile).
    const sc = scroller || document.scrollingElement;
    if (!(FINE && light.ptr)) {
      const a = (-135 + (sc ? sc.scrollTop : 0) * 0.15) * Math.PI / 180;
      light.tx = W / 2 + Math.cos(a) * 4000; light.ty = H / 2 + Math.sin(a) * 4000;
    }
    if (light.x < 0 || REDUCE) { light.x = light.tx; light.y = light.ty; }
    light.x += (light.tx - light.x) * 0.16; light.y += (light.ty - light.y) * 0.16;

    // Seules les surfaces visibles comptent (MAX par écran, pas par page), triées par couche.
    const clip = scroller ? scroller.getBoundingClientRect() : { left: 0, top: 0, width: W, height: H };
    const vis = [];
    for (const p of panels) {
      const r = p.el.getBoundingClientRect();
      p.rect = r;
      if (r.width && r.bottom > -40 && r.top < H + 40 && r.right > -40 && r.left < W + 40) vis.push(p);
      else p.el.classList.remove('lg--flat');
    }
    vis.sort((a, b) => a.o.layer - b.o.layer); // stable : à couche égale, l'ordre du DOM
    if (vis.length > MAX && !warnedMax) { warnedMax = true; console.warn(`[LiquidGlass] plus de ${MAX} surfaces visibles : repli pour les plus basses`); }
    const drawn = vis.slice(-MAX);
    for (const p of vis) p.el.classList.toggle('lg--flat', !drawn.includes(p));

    const n = drawn.length, R = new Float32Array(MAX * 4), S = new Float32Array(MAX * 4), O = new Float32Array(MAX * 4), L = new Float32Array(MAX * 4);
    drawn.forEach((p, i) => {
      const { el, o, read, forced, rect: r } = p;
      R.set([r.left, r.top, r.width, r.height], i * 4);
      S.set([o.radius, o.cutTL, o.cutBR, o.bezel], i * 4);
      O.set([o.scale, o.aberration, o.frost, opacity(el)], i * 4);
      L.set([(forced ? 1 : o.legibility) * read, (forced ? Math.max(o.veil, 0.75) : o.veil) * read,
        scroller && scroller.contains(el) ? 1 : 0, 0], i * 4);
    });
    const bar = scroller && NARROW.matches && document.querySelector('.lg-topbar');
    const b = bar ? bar.getBoundingClientRect() : null;
    const curve = b ? [b.left, b.bottom, b.right, parseFloat(getComputedStyle(bar).borderBottomLeftRadius) || 0] : [0, 0, 0, 0];
    const foot = scroller && NARROW.matches && document.documentElement.classList.contains('lg-has-tabbar') ? clip.bottom : 0;
    const s = `${curve},${foot | 0},${W},${H},${DPR},${light.x | 0},${light.y | 0},${clip.top | 0},${R},${S},${O},${L},${theme.page}`;
    if (s === sig) return; // rien n'a bougé : pas de redessin
    sig = s; wake();
    gl.uniform2f(U.uRes, W, H); gl.uniform1f(U.uDpr, DPR); gl.uniform1i(U.uCount, n);
    gl.uniform4f(U.uLight, light.x, light.y, theme.shadow, 0);
    gl.uniform4f(U.uTint, theme.tint[0] / 255, theme.tint[1] / 255, theme.tint[2] / 255, theme.tintAmt);
    gl.uniform4f(U.uVeil, theme.veil[0] / 255, theme.veil[1] / 255, theme.veil[2] / 255, theme.rim);
    gl.uniform4f(U.uClip, clip.left, clip.top, clip.width, clip.height);
    gl.uniform4fv(U.uCurve, curve); gl.uniform1f(U.uFoot, foot);
    gl.uniform4fv(U.uRect, R); gl.uniform4fv(U.uShape, S); gl.uniform4fv(U.uOpt, O); gl.uniform4fv(U.uRead, L);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    light.ptr = true; light.tx = e.clientX; light.ty = e.clientY;
  }, { passive: true });

  /* ---------- Surfaces ---------- */
  function attach(el, o = {}) {
    init();
    const known = panels.find(p => p.el === el);
    if (known) return known.handle; // deux attach du même élément : une seule surface
    // Sans réglage donné : celui du gabarit de sa classe (surfaces ajoutées après le chargement).
    const preset = PRESETS.find(([c]) => el.classList.contains(c))?.[1];
    o = { radius: 28, cutTL: 0, cutBR: 0, bezel: 24, scale: 40, aberration: 0.22, frost: 0, legibility: 1, veil: 0.65, stretch: 0.05, layer: 0, ...preset, ...o };
    el.classList.add('lg');
    if (!ready) el.classList.add('lg--flat');
    const p = { el, o, sx: spr(1), sy: spr(1), need: false, forced: false, read: 0, hold: 0 };
    panels.push(p);
    // Tension de surface : gonflement au survol, écrasement au clic, rebond au relâché.
    const k = o.stretch, set = (x, y) => { p.sx.t = x; p.sy.t = y; wake(); };
    const on = (t, f) => el.addEventListener(t, f, { passive: true });
    if (FINE) { on('pointerenter', () => set(1 + k / 3, 1 + k / 3)); on('pointerleave', () => set(1, 1)); }
    on('pointerdown', () => set(1 + k, 1 - k * 0.7));
    const up = () => { const r = FINE && el.matches(':hover') ? 1 + k / 3 : 1; set(r, r); };
    on('pointerup', up); on('pointercancel', up);
    scheduleGuard(); wake();
    return p.handle = {
      stretch: set,
      update(next) { Object.assign(o, next); wake(); },
      detach() {
        const i = panels.indexOf(p);
        if (i < 0) return;
        panels.splice(i, 1);
        el.classList.remove('lg', 'lg--flat', 'lg--read'); el.style.scale = ''; sig = ''; wake();
      },
    };
  }

  /* ---------- Gabarits : réglages figés par type de surface ----------
     Les rayons doivent rester égaux aux border-radius de liquid-glass.css. */
  const PRESETS = [
    ['lg-topbar', { radius: 22, bezel: 18, scale: 26, stretch: 0, layer: 10 }],
    ['lg-drawer', { radius: 28, bezel: 24, scale: 34, stretch: 0, layer: 20 }],
    ['lg-hero__panel', { radius: 32, bezel: 30, scale: 46, stretch: 0.02 }],
    ['lg-cta', { radius: 32, bezel: 30, scale: 46, stretch: 0.02 }],
    ['lg-cal', { radius: 28, bezel: 24, scale: 34, stretch: 0 }],
    ['lg-panel', { radius: 32, bezel: 30, scale: 46, stretch: 0.015 }],
    ['lg-card', { radius: 24, bezel: 22, scale: 32, stretch: 0.03 }],
    ['lg-section__head', { radius: 24, bezel: 20, scale: 28, stretch: 0 }],
    ['lg-split__text', { radius: 32, bezel: 28, scale: 40, stretch: 0 }],
    ['lg-app__head', { radius: 24, bezel: 20, scale: 28, stretch: 0 }],
    ['lg-footer', { radius: 24, bezel: 20, scale: 28, stretch: 0 }],
    ['lg-stat', { radius: 24, bezel: 22, scale: 32, stretch: 0.03 }],
    ['lg-tabbar__tabs', { radius: 999, bezel: 14, scale: 20, stretch: 0, layer: 10 }],
    ['lg-tabbar__more', { radius: 999, bezel: 14, scale: 20, stretch: 0.08, layer: 10 }],
    ['lg-tabbar__sheet', { radius: 28, bezel: 24, scale: 34, stretch: 0, layer: 20 }],
    ['lg-btn--glass', { radius: 999, bezel: 10, scale: 14, stretch: 0.08, layer: 1 }],
    ['lg-otp__cell', { radius: 16, bezel: 10, scale: 14, stretch: 0, layer: 1 }],
    ['lg-modal', { radius: 32, bezel: 30, scale: 46, stretch: 0, layer: 30 }],
    ['lg-filter', { radius: 999, bezel: 14, scale: 20, stretch: 0 }],
    ['lg-day', { radius: 24, bezel: 22, scale: 32, stretch: 0 }],
    ['lg-thread', { radius: 24, bezel: 22, scale: 32, stretch: 0 }],
  ];

  function mountDrawer() {
    const btn = document.querySelector('.lg-menu-btn'), box = document.getElementById('lg-drawer');
    if (!btn || !box) return;
    const main = document.querySelector('.lg-main'), list = document.querySelector('.lg-nav__list');
    const cta = document.querySelector('.lg-topbar__cta');
    // Le tiroir reprend le menu de la barre : un seul endroit à remplir, aucun texte en double.
    const nav = document.createElement('nav'); nav.setAttribute('aria-label', btn.dataset.navLabel || 'Menu');
    if (list) { const l = list.cloneNode(true); l.className = 'lg-drawer__list'; nav.append(l); }
    box.append(nav);
    if (cta) { const c = cta.cloneNode(true); c.classList.replace('lg-topbar__cta', 'lg-drawer__cta'); box.append(c); }
    // Plus de 6 pages : la barre en montre 5, « Plus » ouvre le tiroir (qui a déjà tout le menu).
    const rest = list && list.children.length > 6 ? [...list.children].slice(5) : [];
    let more = null, opener = btn;
    if (rest.length) {
      for (const li of rest) li.hidden = true;
      more = document.createElement('button'); more.type = 'button'; more.className = 'lg-nav__link lg-nav__more';
      more.textContent = btn.dataset.moreLabel || 'Plus';
      more.setAttribute('aria-expanded', false); more.setAttribute('aria-controls', box.id);
      if (rest.some(li => li.querySelector('[aria-current]'))) more.setAttribute('aria-current', 'true');
      const li = document.createElement('li'); li.append(more); list.append(li);
      document.documentElement.classList.add('lg-has-more');
    }
    const isOpen = () => btn.getAttribute('aria-expanded') === 'true';
    const set = open => {
      btn.setAttribute('aria-expanded', open);
      btn.setAttribute('aria-label', open ? btn.dataset.closeLabel || 'Fermer le menu' : btn.dataset.openLabel || 'Ouvrir le menu');
      document.documentElement.classList.toggle('lg-drawer-open', open);
      more?.setAttribute('aria-expanded', open);
      box.inert = !open; if (main) main.inert = open;
      if (open) [...box.querySelectorAll('a,button')].find(e => e.offsetParent)?.focus({ preventScroll: true });
    };
    box.inert = true;
    // Sous 860 px : tiroir (CSS). Au-dessus : tiroir aussi si les liens ne tiennent pas dans la barre.
    const bar = btn.closest('.lg-topbar'), root = document.documentElement;
    const fit = () => {
      root.classList.remove('lg-compact');
      if (NARROW.matches) { if (isOpen()) set(false); return; } // mobile : onglets en bas, pas de tiroir
      const compact = bar.scrollWidth > bar.clientWidth + 1;
      root.classList.toggle('lg-compact', compact);
      if (!compact && isOpen() && matchMedia('(min-width: 860px)').matches) set(false);
    };
    fit();
    addEventListener('resize', fit, { passive: true });
    document.fonts?.ready.then(fit);
    for (const b of [btn, more]) b?.addEventListener('click', () => { opener = b; set(!isOpen()); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) { set(false); opener.focus(); } });
    if (more) addEventListener('click', e => { if (isOpen() && !box.contains(e.target) && !bar.contains(e.target)) set(false); });
    box.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
    matchMedia('(min-width: 860px)').addEventListener('change', fit);
  }

  /* ---------- Onglets du bas (mobile) ----------
     Construits à partir des liens de la barre : chaque lien porte data-icon, une icône du jeu ICONS.
     Jusqu'à 6 pages, toutes en onglets ; au-delà, 5 onglets et un bouton rond « ⋯ » qui ouvre une
     feuille de tuiles (icône + nom) avec les autres pages. */
  const ICONS = {
    accueil: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>',
    services: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
    tarifs: '<path d="M4 12V5h7l9 9-7 7z"/><circle cx="8.5" cy="8.5" r="1.3"/>',
    galerie: '<rect x="3.5" y="5" width="17" height="14" rx="3"/><path d="M4 17l5-5 4 4 3-3 4 4"/>',
    articles: '<path d="M6 4h9l4 4v12H6z"/><path d="M9 12h7M9 16h5"/>',
    faq: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.5a2.5 2.5 0 114 2c-1 .6-1.6 1.1-1.6 2.3"/><path d="M12 17h.01"/>',
    apropos: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><path d="M12 7.5h.01"/>',
    contact: '<rect x="3.5" y="5.5" width="17" height="13" rx="3"/><path d="M4 7l8 6 8-6"/>',
    equipe: '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19c.7-3.3 2.9-5 5.5-5s4.8 1.7 5.5 5"/><circle cx="16.5" cy="9" r="2.5"/><path d="M16.5 14c2 0 3.6 1.3 4 4"/>',
    boutique: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6.5a3 3 0 016 0V8"/>',
    agenda: '<rect x="4" y="5.5" width="16" height="14.5" rx="3"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
    lieu: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0113 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
    telephone: '<path d="M6.5 4h3l1.5 4-2 1.5a11 11 0 005.5 5.5l1.5-2 4 1.5v3a2 2 0 01-2 2A15 15 0 014.5 6a2 2 0 012-2z"/>',
    compte: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c1-4 4-6 7-6s6 2 7 6"/>',
    recherche: '<circle cx="11" cy="11" r="6"/><path d="M15.5 15.5L20 20"/>',
    favoris: '<path d="M12 19.5s-7.5-4.6-7.5-10A4 4 0 0112 7a4 4 0 017.5 2.5c0 5.4-7.5 10-7.5 10z"/>',
    avis: '<path d="M12 4l2.4 5 5.4.6-4 3.7 1.1 5.3L12 16l-4.9 2.6 1.1-5.3-4-3.7 5.4-.6z"/>',
    projets: '<path d="M3.5 7.5a2 2 0 012-2h4l2 2.5h7a2 2 0 012 2v8a2 2 0 01-2 2h-13a2 2 0 01-2-2z"/>',
    documents: '<path d="M8 3.5h6l4 4v11a2 2 0 01-2 2H8a2 2 0 01-2-2v-13a2 2 0 012-2z"/><path d="M14 3.5V8h4"/>',
    statistiques: '<path d="M5 20V12M10 20V6M15 20v-9M20 20V4"/>',
    messages: '<path d="M4.5 6.5a2 2 0 012-2h11a2 2 0 012 2v8a2 2 0 01-2 2H10l-4.5 3.5v-3.5h0a2 2 0 01-1-1.7z"/>',
    reglages: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>',
  };
  const icon = name => {
    if (!ICONS[name]) console.warn(`[LiquidGlass] icône de menu inconnue « ${name} »`);
    return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name] || '<circle cx="12" cy="12" r="3"/>'}</svg>`;
  };

  function mountTabbar() {
    const list = document.querySelector('.lg-nav__list'), btn = document.querySelector('.lg-menu-btn');
    const main = document.querySelector('.lg-main');
    if (!list || !main) return;
    const links = [...list.querySelectorAll('.lg-nav__link')];
    if (!links.length) return;
    const root = document.documentElement, label = btn?.dataset || {};
    const nav = document.createElement('nav');
    nav.className = 'lg-tabbar'; nav.setAttribute('aria-label', label.navLabel || 'Menu');
    const copies = [];
    const make = (a, cls, withName) => {
      const c = document.createElement('a'); copies.push([a, c]);
      c.className = cls; c.href = a.getAttribute('href');
      if (a.hasAttribute('aria-current')) c.setAttribute('aria-current', a.getAttribute('aria-current'));
      c.innerHTML = icon(a.dataset.icon);
      const t = document.createElement('span'); t.textContent = a.textContent.trim();
      t.className = withName ? 'lg-tabbar__name' : 'lg-sr-only'; c.append(t);
      const li = document.createElement('li'); li.append(c); return li;
    };
    const shownLinks = links.length > 6 ? links.slice(0, 5) : links, rest = links.slice(shownLinks.length);
    const tabs = document.createElement('ul'); tabs.className = 'lg-tabbar__tabs lg-glass';
    for (const a of shownLinks) tabs.append(make(a, 'lg-tabbar__tab', false));
    nav.append(tabs);
    let more = null, sheet = null;
    if (rest.length) {
      more = document.createElement('button'); more.type = 'button'; more.className = 'lg-tabbar__more lg-glass';
      more.innerHTML = '<span></span><span></span><span></span>';
      more.setAttribute('aria-expanded', false); more.setAttribute('aria-controls', 'lg-tabsheet');
      if (rest.some(a => a.hasAttribute('aria-current'))) more.setAttribute('aria-current', 'true');
      sheet = document.createElement('div'); sheet.className = 'lg-tabbar__sheet lg-glass'; sheet.id = 'lg-tabsheet';
      sheet.setAttribute('data-overlap-ok', '');
      const grid = document.createElement('ul'); grid.className = 'lg-tabbar__grid';
      for (const a of rest) grid.append(make(a, 'lg-tabbar__tile', true));
      sheet.append(grid); sheet.inert = true;
      nav.append(sheet, more);
    }
    main.after(nav);
    root.classList.add('lg-has-tabbar');
    // Page affichée qui change sans rechargement (application d'une seule page) : les onglets suivent la barre.
    const sync = () => {
      for (const [a, c] of copies) {
        if (a.hasAttribute('aria-current')) c.setAttribute('aria-current', a.getAttribute('aria-current')); else c.removeAttribute('aria-current');
      }
      if (more) { if (rest.some(a => a.hasAttribute('aria-current'))) more.setAttribute('aria-current', 'true'); else more.removeAttribute('aria-current'); }
    };
    new MutationObserver(sync).observe(list, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });
    if (!more) return;
    const isOpen = () => more.getAttribute('aria-expanded') === 'true';
    const set = open => {
      more.setAttribute('aria-expanded', open);
      more.setAttribute('aria-label', open ? label.closeLabel || 'Fermer le menu' : label.moreLabel || 'Plus');
      root.classList.toggle('lg-sheet-open', open);
      sheet.inert = !open; main.inert = open; wake();
      if (open) sheet.querySelector('a')?.focus({ preventScroll: true });
    };
    set(false);
    more.addEventListener('click', () => set(!isOpen()));
    addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) { set(false); more.focus(); } });
    addEventListener('click', e => { if (isOpen() && !sheet.contains(e.target) && !more.contains(e.target)) set(false); });
    sheet.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
    NARROW.addEventListener('change', () => { if (!NARROW.matches && isOpen()) set(false); });
  }

  function mountRows() { // une seule ligne sélectionnée à la fois dans une liste d'application
    for (const list of document.querySelectorAll('.lg-rows')) list.addEventListener('click', e => {
      const b = e.target.closest('.lg-row');
      if (b) for (const r of list.querySelectorAll('.lg-row')) r.setAttribute('aria-pressed', r === b);
    });
  }

  /* ---------- Calendrier : un bouton de vue (aria-controls) montre sa vue, change le titre de la période
     (états .lg-swap nommés par l'id de la vue) et fait défiler la grille horaire jusqu'à l'heure actuelle
     (sinon jusqu'au premier événement, sinon 8 h). */
  function mountCal() {
    for (const cal of document.querySelectorAll('.lg-cal')) {
      const btns = [...cal.querySelectorAll('.lg-cal__views [aria-controls]')];
      const set = b => {
        for (const x of btns) {
          x.setAttribute('aria-pressed', x === b);
          const v = document.getElementById(x.getAttribute('aria-controls'));
          if (v) v.hidden = x !== b;
        }
        show(cal, b.getAttribute('aria-controls'));
        const g = document.getElementById(b.getAttribute('aria-controls'))?.querySelector('.lg-cal__grid');
        const to = g && (g.querySelector('.lg-cal__now') || g.querySelector('.lg-cal__ev') || g.children[8]);
        if (to) g.scrollTop += to.getBoundingClientRect().top - g.getBoundingClientRect().top - g.clientHeight / 3;
        wake();
      };
      if (btns.length) set(btns.find(b => b.getAttribute('aria-pressed') === 'true') || btns[0]);
      for (const b of btns) b.addEventListener('click', () => set(b));
    }
  }

  /* ---------- États de texte, formulaire de contact, code à 4 chiffres ---------- */
  function show(scope, state) {
    for (const swap of scope.querySelectorAll('.lg-swap')) {
      const next = swap.querySelector(`:scope > [data-state="${state}"]`) || swap.querySelector(':scope > [data-state="idle"]');
      for (const s of swap.children) s.classList.toggle('lg-on', s === next);
      swap.classList.add('lg-swapped');
    }
  }
  async function post(action, body) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(action, {
        method: 'POST', body, headers: { Accept: 'application/json' }, signal: controller.signal
      });
      if (response.ok) return 'done';
      if (response.status === 429) return 'limited';
      return [400, 401, 403, 422].includes(response.status) ? 'error' : 'unavailable';
    } catch {
      return 'unavailable';
    } finally {
      clearTimeout(timeout);
    }
  }

  function mountForms() {
    for (const form of document.querySelectorAll('.lg-form')) form.addEventListener('submit', async e => {
      e.preventDefault(); // le navigateur a déjà vérifié les champs obligatoires
      const action = form.getAttribute('action') || '#', data = new FormData(form), btn = form.querySelector('[type="submit"]');
      if (action.startsWith('mailto:')) {
        const body = `${data.get('message')}\n\n${data.get('nom')} <${data.get('email')}>`;
        location.href = `${action}${action.includes('?') ? '&' : '?'}subject=${encodeURIComponent(data.get('sujet'))}&body=${encodeURIComponent(body)}`;
        return show(form, 'mail');
      }
      if (action === '#') return show(form, 'unset'); // pas de destinataire : ne jamais faire croire à un envoi
      btn.disabled = true; show(form, 'busy');
      const result = await post(action, data);
      btn.disabled = false; show(form, result === 'done' ? 'done' : 'error');
      if (result === 'done') form.reset();
    });
  }

  /* ---------- Retour d'action ----------
     Tout ce qui s'actionne répond au toucher : écrasement en ressort (CSS :active) et onde qui part du doigt.
     Pendant une attente, la page met aria-busy="true" sur le bouton : roue + texte d'attente (CSS). */
  const PRESSABLE = '.lg-btn, .lg-row, .lg-nav__link, .lg-tabbar__tab, .lg-tabbar__tile, .lg-tabbar__more, .lg-menu-btn, .lg-chip';
  function mountPress() {
    addEventListener('pointerdown', e => {
      const el = e.target.closest?.(PRESSABLE);
      if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true' || REDUCE) return;
      const r = el.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2.2;
      const w = document.createElement('span'); w.className = 'lg-ripple'; w.setAttribute('aria-hidden', 'true');
      Object.assign(w.style, { width: size + 'px', height: size + 'px', left: e.clientX - r.left - size / 2 + 'px', top: e.clientY - r.top - size / 2 + 'px' });
      el.append(w); setTimeout(() => w.remove(), 500);
    }, { passive: true });
  }

  function mountOtp() {
    for (const root of document.querySelectorAll('.lg-otp')) {
      const form = root.querySelector('form'), input = root.querySelector('.lg-otp__input'), stage = root.querySelector('.lg-otp__stage');
      const cells = [...root.querySelectorAll('.lg-otp__cell')], bars = [...root.querySelectorAll('.lg-otp__bar')];
      const check = root.querySelector('.lg-otp__check'), replay = root.querySelector('.lg-otp__replay');
      // action="#" : démonstration (signalée à l'écran). La vraie vérification se fait côté serveur.
      const action = form.getAttribute('action') || '#', demo = action === '#';
      root.querySelector('.lg-otp__demo').hidden = !demo; replay.hidden = !demo;
      let busy = false, goal = [];
      const wait = ms => new Promise(r => setTimeout(r, REDUCE ? 0 : ms));
      const n = cells.length, cols = n / 2; // 4 cases : carré 2×2 ; 6 cases : 2 lignes de 3
      input.maxLength = n;
      const paint = () => cells.forEach((c, i) => {
        c.querySelector('.lg-otp__digit').textContent = input.value[i] || '';
        c.classList.toggle('lg-active', !busy && document.activeElement === input && i === input.value.length);
      });
      // Positions de la grille 2 × (n/2) (ordre de lecture) et des barres du tour, mesurées sur la mise en page.
      // Une barre par espace du pourtour : 4 pour 2×2, 6 pour 2×3.
      let at = [];
      const geometry = () => {
        const s = cells[0].offsetWidth, g = s / 2, cx = stage.offsetWidth / 2, cy = stage.offsetHeight / 2, p = s + g, d = p / 2;
        at = cells.map((_, i) => [cx + (i % cols - (cols - 1) / 2) * p, cy + (i < cols ? -d : d)]);
        goal = cells.map((c, i) => {
          const r = layoutRect(c), o = layoutRect(stage);
          return [at[i][0] - (r.x - o.x + s / 2), at[i][1] - (r.y - o.y + s / 2)];
        });
        const len = g - 8, h = 4, place = (b, x, y, w, ht, origin, axis) => {
          Object.assign(b.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: ht + 'px', transformOrigin: origin });
          b.dataset.axis = axis;
        };
        // haut : gauche→droite ; droite : haut→bas ; bas : droite→gauche ; gauche : bas→haut
        const gx = k => cx + (k - (cols - 1) / 2) * p + d; // milieu de l'espace après la colonne k
        let j = 0;
        for (let k = 0; k < cols - 1; k++) place(bars[j++], gx(k) - len / 2, cy - d - h / 2, len, h, 'left center', 'X');
        place(bars[j++], cx + (cols - 1) / 2 * p - h / 2, cy - len / 2, h, len, 'center top', 'Y');
        for (let k = cols - 2; k >= 0; k--) place(bars[j++], gx(k) - len / 2, cy + d - h / 2, len, h, 'right center', 'X');
        place(bars[j++], cx - (cols - 1) / 2 * p - h / 2, cy - len / 2, h, len, 'center bottom', 'Y');
      };
      // Budget (hors attente du serveur) : 0,12 + 0,41 + barres (4 × 0,22 ou 6 × 0,15) + 0,3 + 0,15 + 0,5 s ≈ 2,4 s, effets compris.
      const barSpring = n > 4 ? { stiffness: 2400, damping: 85 } : { stiffness: 1200, damping: 60 };
      const move = (from, to) => spring(from, to, { stiffness: 500, damping: 38 },
        t => cells.forEach((c, i) => { c.style.transform = `translate(${goal[i][0] * t}px,${goal[i][1] * t}px)`; }));
      const draw = (b, from, to) => spring(from, to, barSpring,
        t => { b.style.transform = `scale${b.dataset.axis}(${Math.max(0, t)})`; });
      const reset = async () => {
        root.classList.remove('lg-otp--ok', 'lg-otp--done');
        for (const b of bars) b.style.opacity = '';
        await Promise.all([...bars.map(b => draw(b, 1, 0)), move(1, 0)]);
        for (const b of bars) b.style.transform = '';
        for (const c of cells) c.style.transform = c.style.opacity = '';
      };

      async function run() {
        busy = true; input.readOnly = true; paint(); show(root, 'busy');
        // root.lgVerify(code) : vérification fournie par la page (appel d'API) ; sinon envoi du formulaire.
        // Réponse : true / false, ou un état ('done', 'error', 'limited', 'unavailable'). Une exception = indisponible.
        const verdict = r => (r === true ? 'done' : r === false ? 'error' : r);
        const answer = typeof root.lgVerify === 'function' ? Promise.resolve(root.lgVerify(input.value)).then(verdict).catch(() => 'unavailable')
          : demo ? Promise.resolve('done') : post(action, new FormData(form));
        geometry();
        await wait(120); await move(0, 1);
        for (const b of bars) await draw(b, 0, 1);
        const result = await answer;
        if (result !== 'done') {
          show(root, result); await reset();
          if (result === 'error') await spring(14, 0, { stiffness: 900, damping: 30 }, x => { stage.style.translate = `${x}px 0`; });
          stage.style.translate = ''; busy = false; input.readOnly = false; input.value = ''; input.focus({ preventScroll: true }); paint();
          return;
        }
        root.classList.add('lg-otp--ok'); await wait(300);
        for (const b of bars) b.style.opacity = '0';
        const cx = stage.offsetWidth / 2, cy = stage.offsetHeight / 2;
        spring(0, 1, { stiffness: 500, damping: 38 }, t => cells.forEach((c, i) => {
          const dx = (cx - at[i][0]) * t, dy = (cy - at[i][1]) * t, k = Math.max(0, 1 - 0.75 * t);
          c.style.transform = `translate(${goal[i][0] + dx}px,${goal[i][1] + dy}px) scale(${k})`;
          c.style.opacity = Math.max(0, 1 - t);
        }));
        await wait(150);
        root.classList.add('lg-otp--done'); show(root, 'done');
        await spring(0, 1, { stiffness: 500, damping: 30 }, t => { check.style.transform = `scale(${t})`; });
        input.blur();
        root.dispatchEvent(new CustomEvent('lg-otp-done', { bubbles: true }));
      }
      // root.lgReset() : retour à l'état de départ, sans animation (nouvelle étape, nouvel affichage).
      root.lgReset = () => {
        root.classList.remove('lg-otp--ok', 'lg-otp--done'); show(root, 'idle');
        for (const b of bars) { b.style.transform = ''; b.style.opacity = ''; }
        for (const c of cells) { c.style.transform = ''; c.style.opacity = ''; }
        check.style.transform = ''; busy = false; input.readOnly = false; input.value = ''; paint();
      };

      input.addEventListener('input', () => {
        if (busy) return;
        input.value = input.value.replace(/\D/g, '').slice(0, n); paint();
        const last = cells[input.value.length - 1]?.querySelector('.lg-otp__digit');
        if (last) spring(0.5, 1, { stiffness: 700, damping: 32 }, v => { last.style.scale = v; });
        if (input.value.length === n) run();
      });
      input.addEventListener('focus', paint); input.addEventListener('blur', paint);
      form.addEventListener('submit', e => e.preventDefault());
      replay.addEventListener('click', async () => {
        show(root, 'idle'); input.value = ''; paint();
        await spring(1, 0, { stiffness: 600, damping: 40 }, t => { check.style.transform = `scale(${Math.max(0, t)})`; });
        cells.forEach(c => { c.style.opacity = ''; c.style.transform = `translate(${goal[cells.indexOf(c)][0]}px,${goal[cells.indexOf(c)][1]}px)`; });
        await reset(); busy = false; input.readOnly = false; input.focus({ preventScroll: true }); paint();
      });
      addEventListener('resize', () => { // rotation de l'écran après réussite ou en cours : recalculer le carré
        if (busy && !root.classList.contains('lg-otp--done')) geometry();
      }, { passive: true });
    }
  }

  /* ---------- Fenêtre plein écran (gabarits « Fenêtre » et « Confirmation ») ----------
     Ouverte à l'arrivée sur la page. La croix ou Échap la ferment ; tout bouton de la page qui la commande
     (aria-controls) la rouvre. Ouverte, le reste de la page est effacé et inerte, le focus va sur la fenêtre ;
     fermée, il revient au bouton qui la rouvre. */
  function mountModal() {
    const box = document.querySelector('.lg-modal');
    if (!box) return;
    const root = document.documentElement, close = box.querySelector('.lg-modal__close');
    const openers = () => [...document.querySelectorAll(`[aria-controls="${box.id}"]`)].filter(b => !box.contains(b));
    const saved = new Map(); // inertie d'avant l'ouverture (le tiroir fermé reste inerte)
    let opener = null;
    const isOpen = () => root.classList.contains('lg-modal-open');
    const set = open => {
      if (open === isOpen()) return;
      root.classList.toggle('lg-modal-open', open);
      box.inert = !open;
      for (const b of openers()) b.setAttribute('aria-expanded', open);
      if (open) for (const el of document.body.children) {
        if (el === box || el.classList.contains('lg-canvas')) continue;
        saved.set(el, el.inert); el.inert = true;
      } else { for (const [el, was] of saved) el.inert = was; saved.clear(); }
      wake(); scheduleGuard();
      if (open) box.focus({ preventScroll: true });
      else (opener || openers()[0])?.focus({ preventScroll: true });
    };
    for (const b of openers()) b.addEventListener('click', () => { opener = b; set(true); });
    close?.addEventListener('click', () => set(false));
    addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) set(false); });
    set(true);
  }

  function mount() {
    init();
    scroller = document.querySelector('[data-lg-scroll]');
    mountTabbar();
    for (const el of document.querySelectorAll('.lg-glass')) {
      const pr = PRESETS.find(([c]) => el.classList.contains(c));
      if (pr) attach(el, pr[1]); else console.warn('[LiquidGlass] surface .lg-glass sans réglage de gabarit', el);
    }
    mountDrawer(); mountRows(); mountCal(); mountForms(); mountOtp(); mountModal(); mountPress();
    return api;
  }

  /* ---------- Garde anti-chevauchement ----------
     Compare les boîtes de mise en page (offset*, sans transform : les animations ne comptent pas).
     - Enfants directs de chaque [data-no-overlap] : s'ils se chevauchent, le conteneur passe en
       colonne (.lg-reflow) ; s'ils se chevauchent encore, alerte.
     - Toutes les surfaces .lg entre elles (hors imbrication) : alerte.
     - Débordement horizontal d'un enfant : alerte.
     Exemptions : [data-overlap-ok] (superposition voulue), éléments invisibles. */
  function layoutRect(el) {
    let x = 0, y = 0;
    for (let e = el; e; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight };
  }
  const hits = (a, b) => a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
  const shown = el => el instanceof HTMLElement && el.offsetWidth > 0 && el.offsetHeight > 0
    && !el.closest('[data-overlap-ok]') && getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).opacity !== '0';
  function overlaps(els) {
    const r = els.map(layoutRect), out = [];
    for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++)
      if (!els[i].contains(els[j]) && !els[j].contains(els[i]) && hits(r[i], r[j])) out.push([els[i], els[j]]);
    return out;
  }

  // Débordement horizontal. scrollWidth compte aussi les transform (ressorts) : on ne s'y fie que pour
  // un élément sans enfants ; sinon on compare les boîtes de mise en page, de proche en proche.
  function overflows(el) {
    if (!el.clientWidth || getComputedStyle(el).overflowX !== 'visible') return false;
    if (!el.children.length) return el.scrollWidth > el.clientWidth + 1;
    const box = layoutRect(el);
    return [...el.children].filter(c => shown(c) && getComputedStyle(c).display !== 'inline').some(c => {
      const r = layoutRect(c);
      return r.x < box.x - 1 || r.x + r.w > box.x + box.w + 1 || overflows(c);
    });
  }

  function guard() {
    const issues = [];
    for (const box of document.querySelectorAll('[data-no-overlap]')) {
      if (box.dataset.lgReflow) { box.classList.remove('lg-reflow'); delete box.dataset.lgReflow; }
      const kids = [...box.children].filter(shown);
      let bad = overlaps(kids);
      if (bad.length) { box.classList.add('lg-reflow'); box.dataset.lgReflow = '1'; bad = overlaps(kids); }
      for (const pair of bad) issues.push({ type: 'chevauchement', els: pair });
      const b = layoutRect(box);
      for (const k of kids) {
        const r = layoutRect(k);
        if (overflows(k) || r.x < b.x - 1 || r.x + r.w > b.x + b.w + 1) issues.push({ type: 'débordement', els: [k] });
      }
    }
    for (const pair of overlaps(panels.map(p => p.el).filter(shown))) issues.push({ type: 'chevauchement de verre', els: pair });
    document.querySelectorAll('.lg-overlap-debug').forEach(e => e.classList.remove('lg-overlap-debug'));
    for (const i of issues) {
      console.warn(`[LiquidGlass] ${i.type}`, ...i.els);
      if (api.debug) i.els.forEach(e => e.classList.add('lg-overlap-debug'));
    }
    return issues;
  }
  let gq = 0;
  function scheduleGuard() { clearTimeout(gq); gq = setTimeout(guard, 150); }

  // Courbe ressort par défaut pour les transitions CSS (opacité, couleurs, etc.).
  const ez = springEasing();
  document.documentElement.style.setProperty('--lg-spring', ez.easing);
  document.documentElement.style.setProperty('--lg-spring-dur', ez.duration + 'ms');

  const api = { init, attach, mount, guard, spring, springEasing, defaultBackground, refraction: false, accessibility: false, debug: false };
  window.LiquidGlass = api;

  // Montage automatique des gabarits.
  const auto = () => { if (document.body?.dataset.lgTemplate) mount(); };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', auto); else auto();
})();
