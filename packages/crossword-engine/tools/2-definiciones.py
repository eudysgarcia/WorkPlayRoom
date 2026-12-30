import json,re,unicodedata,collections,sys,random
def norm(t):
    t=unicodedata.normalize('NFC',t).upper().replace('Ñ','\1'); t=unicodedata.normalize('NFD',t).replace('\1','Ñ'); return re.sub('[^A-ZÑ]','',t)
freq={}
for i,l in enumerate(open('dl/freq.txt')):
    w,n=l.rsplit(' ',1); freq.setdefault(w,int(n))
BAD={'vulgar','derogatory','rare','obsolete','outdated','archaic','offensive','slur','slang','Lunfardo','Germanía','dated','historical'}
BADCAT=re.compile(r'malsonante|despectiv|anticuad|obsolet|infrecuent|Variantes|Sexualidad|Sexo|Drogas|Eufemismo|poco usad|Lunfardo|Formas |Apellido|Antropón|Jergas|Términos coloquiales')
REG=re.compile(r'^ES:(América|Argentina|Chile|España|México|Venezuela|Colombia|Uruguay|Europa|Honduras|Perú|Bolivia|Cuba|El Salvador|Nicaragua|Ecuador|Guatemala|Costa Rica|Paraguay|Puerto Rico|Andalucía|Aragón|Panamá|Filipinas|Canarias|.*Rioplat.*|Salamanca|Asturias|Murcia|Cantabria|León|Navarra|Extremadura|Galicia|Centroam.*|Caribe|Dialect.*)')
SEX=re.compile(r'\banal\b|esfínter|pubertad|^falo$|^chocho$|^mamando$|genitales|órgano que presenta el macho|heces|sexual|\bsexo\b|coito|prostitu|\bpene\b|vagina|vulva|genital|testícul|excrement|semen\b|mastur|eyacul|erótic|porno|ramera|\bputa|\bano\b|nalga|\bvello|violaci|violador|suicid|nazi|homosex|desnud|sin ropa|mujer(es)? (fácil|público|pública|que)|prostíb|burdel|muerte violenta|raza|judí[oa]|gitan|moros?\b|minusv|retras(o|ado) mental|lesbian|marihuana|coca[íi]na|hero[íi]na\b.*drog|droga|pederas|incesto|\braza\b|\bnegros?\b.*persona|persona.*\bnegr|esclav|defecar|defecac|orina|menstru|\bcondón|preservativo|terroris|genocid|asesin|tortur|violenci|copular|cópula',re.I)
META=re.compile(r'^(la misma |el mismo |variante|forma|grafía|véase|ver |apócope|abreviat|acrónimo|sigla|apellido|nombre (de|propio|común|masc|fem|que)|diminutivo|aumentativo|superlativo|plural|participio|gerundio|femenino|masculino|uso|úsase|usado|usada|se usa|se emplea|empleado|expresa|letra|contracción|voz|primera persona|segunda|tercera persona|antropónimo|hipocor|otra|otro|error|interjecci|término|palabra|símbolo|deformaci|como |también|pronombre|adverbio|en especial|por ext|por anto|él mismo|dicha|dicho (elem|act|inst)|ese|esa|esta|este |lo mismo|idem|ídem|aquel(la)? (acep|sent)|elemento compos)',re.I)
THEME=[('animales',r'ES:(Mamíferos|Aves|Peces|Insectos|Animales|Reptiles|Anfibios|Zoología|Moluscos|Crustáceos|Arácnidos|Ornitología|Entomología|Ictiología|Felinos|Perros|Caballos|Équidos|Invertebrados|Roedores|Primates|Dinosaurios|Artrópodos)'),
('comida',r'ES:(Alimentos|Gastronomía|Frutas|Frutos|Bebidas|Verduras|Hortalizas|Condimentos|Dulces|Postres|Quesos|Especias|Legumbres|Cocina|Culinaria|Panes|Carnes|Vinos|Panadería|Repostería|Enología)'),
('lugares',r'ES:(Países|Ciudades|Capitales|Continentes|Ríos|Islas|Geografía|Montañas|Mares|Topónimos|Gentilicios|Estados|Provincias|Urbanismo|Edificios|Edificaciones|Océanos|Lugares|Geomorf|Pueblos)'),
('ciencia',r'ES:(Medicina|Biología|Química|Física|Matemáticas|Astronomía|Anatomía|Botánica|Informática|Geología|Elementos|Minerales|Mineralogía|Plantas|Árboles|Flores|Meteorología|Geometría|Bioquímica|Genética|Tecnología|Electrónica|Electricidad|Enfermedades|Fisiología|Planetas|Ecología|Metales|Ciencia|Internet|Farmac|Psicología|Óptica|Unidades|Ingeniería)'),
('casa',r'ES:(Mobiliario|Vestimenta|Cubertería|Hogar|Herramientas|Utensilios|Calzado|Colores|Familia|Parentesco|Ocupaciones|Oficinas?|Economía|Comercio|Ropa|Textil|Telas|Vajilla|Recipientes|Electrodom|Carpintería|Construcción|Arquitectura|Papelería|Costura|Muebles|Finanzas|Contabilidad|Automo|Vehículos|Transporte|Peinados|Joyería)'),
('cultura',r'ES:(Música|Instrumentos|Deporte|Religión|Historia|Literatura|Teatro|Danza|Bailes?|Arte|Pintura|Cine|Mitología|Fútbol|Ajedrez|Juegos?|Filosofía|Béisbol|Baloncesto|Tenis|Náutica|Milicia|Política|Derecho|Poesía|Retórica|Escultura|Fotografía|Televisión|Heráldica|Boxeo|Esgrima|Ciclismo|Tauromaquia|Cristianismo|Festividades|Fiestas|Periodismo|Educación|Lingüística|Gramática|Naipes)')]
THEME=[(a,re.compile('^'+b)) for a,b in THEME]
TXT=[('animales',re.compile(r'^(Pequeño |Gran |Cierto |Cierta )?(mamífero|ave|pez|insecto|reptil|anfibio|roedor|felino|cánido|molusco|crustáceo|arácnido|pájaro|serpiente|cetáceo|animal|cría del?|hembra del?|macho del?)\b',re.I)),
('comida',re.compile(r'^(Fruta|Fruto comestible|Bebida|Plato|Pan|Dulce|Postre|Embutido|Salsa|Queso|Guiso|Carne|Pastel|Bollo|Condimento|Especia|Sopa|Licor|Comida|Alimento|Hortaliza|Legumbre)\b')),
('lugares',re.compile(r'^(Una |El |La )?(País|Ciudad|Capital|Isla|Río|Provincia|Continente|Región|Municipio|Estado de|Localidad|Población|Natural de|Originari[oa]|Persona originaria|Edificio|Lugar|Terreno|Habitante)\b',re.I))]
# Pistas de enciclopedia o de sentidos lejanos: no son para el nivel fácil.
DOCTA=re.compile(r'familia de|género de|especies? de|filo |endémic|nativo de|clase de los|pez |cría de|araliác|antigu|moneda|heráldic|dicho de|medicamento|R\. D\.',re.I)
def leaks(ans,clue):
    stem=ans[:max(4,-(-len(ans)*6//10))]
    for t in re.split(r'[^\wáéíóúüñ]+',clue):
        t=norm(t)
        if not t: continue
        if t==ans or (len(ans)<=4 and t in(ans+'S',ans+'ES')) : return True
        if len(ans)>=4 and len(t)>=4 and (t[:4]==ans[:4] or t.startswith(stem) or (len(t)>=5 and t[:-1] in ans)): return True
    return False
def tidy(g):
    g=re.sub(r'\s+',' ',g.replace('^()','')).strip()
    g=re.sub(r'^(\([^)]*\)\s*)+','',g); g=re.sub(r'\s*\((?=[A-Z])[^)]*\)','',g); g=re.sub(r'\s*\[[^]]*\]','',g)
    g=g.replace('^()','').replace('..','.').strip()
    if len(g)>88:
        m=[x for x in re.split(r'(?<=[a-záéíóúñ]{3})[.;:] ',g)]
        g=m[0]
        if len(g)>88:
            c=[g[:k.start()] for k in re.finditer(r', ',g) if 30<=k.start()<=88]
            # solo se corta en un inciso final que empieza por relativo o participio
            c=[g[:k.start()] for k in re.finditer(r', (?:que|cuyo|cuya|de|con|generalmente|especialmente|usado|usada|utilizado|normalmente|por lo general|en especial|donde|como|propio|típic[oa]) ',g) if 30<=k.start()<=88]
            if not c: return None
            g=c[-1]
    g=re.sub(r'^(Es |Se dice de |Dícese de )(un |una )?','',g.strip(' .;:,'),flags=re.I)
    if not 4<=len(g)<=88 or g.count('(')!=g.count(')') or '"' in g and g.count('"')%2 or re.search(r'\btal(es)?$|\btal (planta|animal|cosa|lugar|arte|acción)|\b(est[ae]s?|es[ae]s?|dich[oa]s?|estos|esos|aquell?[oa]s?|anterior|el mismo|la misma|homónim[oa]|éste|ésta|también)\b(?! (vez|que))|(^| )(de|que|a|y|o|en|con|para|por|la|el|los|las|un|una|del|al|e|se|su|como|cantidad de)$|[{}<>|=*_]|https?|\.{2}|acepción|acep\.|etc$|\d\)',g): return None
    return g[0].upper()+g[1:]
out={};stat=collections.Counter()
POS={'noun','adj','verb','adv','name','num'}
for l in open('dl/es.small.jsonl'):
    w,pos,tags,senses,syn,ant,cats=json.loads(l)
    if pos not in POS or not re.fullmatch('[A-Za-záéíóúüñÁÉÍÓÚÑ]{3,13}',w): continue
    if any(BADCAT.search(c or '') for c in cats if c and not c.startswith('ES:Formas')and 'Términos coloquiales' not in c and'Variantes'not in c): stat['cat']+=1; continue
    f=freq.get(w.lower(),0); 
    if f<40 or f>400000: continue
    ans=norm(w); prop=w[0].isupper()
    if any(x[4] for x in senses) and not any(not x[4] for x in senses): continue
    good=0;plain=0
    for i,(gl,tg,tp,sc,fo) in enumerate(senses):
        sc=[c if isinstance(c,str) else c.get('name','') for c in sc]
        if fo or 'form-of' in tg or BAD&set(tg) or any(BADCAT.search(c) for c in sc): continue
        if any(REG.match(c) for c in sc) and not any('Dominicana' in c for c in sc): continue
        if i>4 or (i>1 and f<150): continue
        g=tidy(gl[-1])
        if not g or META.match(g) or SEX.search(g) or SEX.search(w) or leaks(ans,g): stat['drop']+=1; continue
        n=len(g.split())
        if n<3:
            if n==1 and freq.get(g.lower(),0)>800: pass
            elif n==2 and all(freq.get(x.lower(),0)>800 for x in g.split()): pass
            else: continue
        th=next((a for a,r in TXT if r.search(g)),None) or next((a for a,r in THEME if any(r.match(c) for c in sc)),None)
        if any('Dominicana' in c for c in sc): g+=' (R. D.)'
        good+=1
        lvl=1 if f>2500 and i<3 and len(ans)<=10 else 2
        out.setdefault((ans,g),[w,ans,g,th or 'lengua',lvl,f,'def',i]); stat['def']+=1
        plain+=1
    if plain and f>400:
        for kind,ls in(('Sinónimo de',syn[:4]),('Lo contrario de',ant[:3])):
            for s in ls:
                if re.fullmatch('[a-záéíóúüñ]{3,14}',s) and freq.get(s,0)>1500 and not leaks(ans,s) and not leaks(norm(s),w) and not SEX.search(s):
                    out.setdefault((ans,kind+s),[w,ans,f'{kind} «{s}»','lengua',1 if f>2500 else 2,f,'syn',0]); stat['syn']+=1
syns=collections.defaultdict(set)
for l in open('dl/es.small.jsonl'):
    if '"form-of"' in l and '[], []' in l: continue
    d=json.loads(l); syns[d[0]]|=set(d[4])
rows=[r for r in out.values() if r[6]!='syn' or 'contrario' in r[2] or r[0] in syns[r[2].split('«')[1][:-1]]]
rows=[r for r in rows if not(r[6]=='def' and r[7]>0 and r[5]>1500 and re.search(r'^(\w+ )?(árbol|arbusto|planta|ave|pez|hierba|especie de (ave|planta))',r[2],re.I))]
for r in rows:
    if r[6]=='def': r[4]=1 if (r[5]>2500 and r[7]<2 or r[3]!='lengua' and r[5]>300 and r[7]<1) and len(r[1])<=9 and len(r[2])<=75 and not DOCTA.search(r[2]) else 2
json.dump(rows,open('dl/defs.json','w'),ensure_ascii=False)
print(stat,len(rows),'palabras',len({r[1] for r in rows}))
for t in(60,150,300,600,1500,5000): print(t,sum(r[5]>=t for r in rows),len({r[1] for r in rows if r[5]>=t}))
print(collections.Counter((r[3],r[4]) for r in rows))
random.seed(int(sys.argv[1]) if len(sys.argv)>1 else 1)
for lo,hi in((60,150),(150,400),(400,2500),(2500,10**9)):
    print('---',lo,hi)
    for r in random.sample([r for r in rows if lo<=r[5]<hi],28): print(r[0],'|',r[2],'|',r[3],r[4],r[7])
