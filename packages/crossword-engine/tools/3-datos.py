import pathlib,csv,re,json,collections,random
src=open(pathlib.Path(__file__).with_name('2-definiciones.py')).read(); ns={}
exec(src[:src.index("out={};stat")],ns); norm,leaks,SEX,freq=ns['norm'],ns['leaks'],ns['SEX'],ns['freq']
rows={}
BLOCK=re.compile(r'criminal|delincuent|mafios|narco|dictador|genocid|guerrill|\bSS\b|Tercer Reich|pornogr|yihad|abus|estafador|ejecutad|condenad|fascis|Al Qaeda|infanticid|playboy|cannibal|masacre',re.I)
def add(disp,clue,theme,lvl,w=0):
    disp=disp.strip(); a=norm(disp)
    if re.fullmatch('[IVXL]+',disp): return
    if not re.fullmatch(r"[A-Za-zÀ-ÿ]{3,13}",disp) or not re.fullmatch('[a-zA-ZáéíóúüñÁÉÍÓÚÜÑ]+',disp) or not 3<=len(a)<=13: return
    clue=re.sub(r'\s+',' ',clue).strip(' .;,')
    if not 9<=len(clue)<=100 or leaks(a,clue) or SEX.search(clue) or BLOCK.search(clue): return
    if re.search(r'[一-鿿Ѐ-ӿ؀-ۿ{}|:]',clue): return
    clue=clue[0].upper()+clue[1:]
    rows.setdefault((a,clue),[disp,a,clue,theme,lvl,w,'fact',0])
def rd(f):
    with open(f'dl/wd_{f}.csv',newline='') as h:
        for r in list(csv.reader(h))[1:]:
            if len(r)>=3: yield r
base=lambda t: re.sub(r'\s*\([^)]*\)$','',t).strip()
FUERA=re.compile(r'Imperio|Unión Soviética|Checoslov|Yugoslav|Reino de|República Popular de|Confederaci|Antigua Roma|antiguo|Mandato|Protectorado|Alemania (nazi|Oriental|Occidental)|Unión Europea',re.I)
def pais(p): return {'República Popular China':'China','Reino de Dinamarca':'Dinamarca','Reino de los Países Bajos':'Países Bajos'}.get(p,p)
def last(n):
    t=n.split(); return (t[0],t[1]) if len(t)==2 else None
for l,cap,cont,cur,n in rd('paises'):
    k=1 if int(n)>285 else 2
    cont=cont.replace(' insular','')
    if cap: 
        add(l,f'País cuya capital es {cap}','lugares',k); add(cap,f'Capital de {l}','lugares',k)
    if cont: add(l,f'País de {cont} que empieza por {norm(l)[0]} y termina en {norm(l)[-1]}','lugares',2)
    if cur and cur.lower().split()[0] not in norm(l).lower() : add(l,f'Su moneda es: {cur}'.replace(':',''),'lugares',2)
nc=collections.Counter()
for f,que,cn in(('ciudades','Ciudad',150),('rios','Río',120),('islas','Isla',120),('montanas','Montaña o volcán',120)):
    by=collections.defaultdict(set); N={}
    for l,c,n in rd(f): 
        c=pais(c)
        if not FUERA.search(c): by[base(l)].add(c); N[base(l)]=int(n)
    for l,cs in by.items():
        d=re.sub(r'^(Isla|Monte|Río|Islas) (de )?','',l)
        if len(cs)>3 or not norm(d): continue
        c=' y '.join(sorted(cs)) if len(cs)<3 else ', '.join(sorted(cs)[:2])+' y '+sorted(cs)[2]
        add(d,f'{que} de {c}: empieza por {norm(d)[0]} y termina en {norm(d)[-1]}'.replace(':',','),'lugares',1 if N[l]>230 and f=='ciudades' else 2)
seen=set(); film=collections.defaultdict(lambda:[set(),9999,0])
for r in rd('peliculas'):
    l,d,y,n=r; m=re.match(r'\d{4}',y)
    if m: x=film[l]; x[0].add(d); x[1]=min(x[1],int(m[0])); x[2]=int(n)
def autor(name,clue,k,theme='cultura'):
    p=last(name)
    if p: add(p[1],f'{p[0]} ___, {clue}',theme,k)
    elif ' ' not in name: add(name,re.sub('^que ','',clue),theme,k)
for l,(ds,y,n) in film.items():
    if len(ds)>2: continue
    d=' y '.join(sorted(ds)); k=1 if n>95 else 2
    add(base(l),f'Película de {y} dirigida por {d}','cultura',k)
    if n>=58 and len(ds)==1 and len(l)<45 and '«' not in l: autor(d,f'que dirigió «{base(l)}»',2)
def obras(f,titulo,autoria,k0,claro=None):
    by=collections.defaultdict(set);N={}
    for l,a,n in rd(f):
        if re.match(r'Q\d+$',l) or re.match(r'Q\d+$',a): continue
        by[l].add(a);N[l]=int(n)
    for l,s in by.items():
        if len(s)>2: continue
        a=' y '.join(sorted(s)); k=1 if N[l]>k0 else 2
        add(base(l),titulo.format(a),'cultura',k)
        if autoria and len(s)==1 and len(l)<45 and '«' not in l: autor(a,autoria.format(base(l)),k)
obras('libros','Obra literaria de {}','que escribió «{}»',90)
obras('cuadros','Cuadro de {}','que pintó «{}»',50)
obras('canciones','Canción de {}','que canta «{}»',60)
obras('albumes','Disco de {}','que grabó el disco «{}»',60)
obras('juegos','Videojuego de {}',None,60)
obras('series','Serie de televisión de {}',None,90)
obras('bandas','Banda musical de {}',None,90)
obras('empresas','Empresa de {}',None,110)
by=collections.defaultdict(set)
for l,a,n in rd('clubes'): by[l].add(a)
for l,s in by.items():
    if len(s)==1:
        t=[x for x in re.sub(r'\b(F|C|A|S|U|R|D|B|V|K|SS|AC|FC|CF|AS|SK|FK|SV|SL|SC|CD|UD|RC)\b\.?','',l).split() if len(x)>2]
        if len(t)==1: add(t[0],f'Club de fútbol que juega en {next(iter(s))}','cultura',2)
for l,s,z,n in rd('elementos'):
    z=int(float(z))
    if z>103: continue
    k=1 if z in(1,2,6,7,8,11,13,17,20,26,29,47,50,79,80,82) else 2
    add(l.lower(),f'Elemento químico de símbolo {s}','ciencia',k); add(l.lower(),f'Elemento químico de número atómico {z}','ciencia',2)
D=collections.defaultdict(list)
for l,o,n in rd('gente'):
    o=re.sub(r'\s*\([^)]*\)','',o).strip()
    if BLOCK.search(o) or len(o)<9: continue
    k=1 if int(n)>165 else 2; p=last(l)
    o=o[0].lower()+o[1:]
    if p and norm(p[0]) and len(p[0])>1: autor(l,o,k)
    elif ' ' not in l: add(l,o,'cultura',k)
rows=list(rows.values()); json.dump(rows,open('dl/facts.json','w'),ensure_ascii=False)
print(len(rows),collections.Counter((r[3],r[4]) for r in rows))
random.seed(5)
for r in random.sample(rows,75): print(r[0],'|',r[2],'|',r[3],r[4])
