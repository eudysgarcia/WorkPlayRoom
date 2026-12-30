import pathlib,json,re,collections,sys
hand=open(pathlib.Path(__file__).parent.parent/'src/bank.ts').read()
hc={l.split(': ',1)[1] for l in hand.splitlines() if re.match(r'^\*?\w+: ',l)}
D=json.load(open('dl/defs.json'));F=json.load(open('dl/facts.json'))
T=['animales','comida','lugares','ciencia','casa','cultura','lengua']
seen={};amb=set();best={}
for r in sorted(D+F,key=lambda r:-r[5]):
    k=(r[2]);
    if k in hc or '`' in k or re.search(r'[\\<>^]',k) or '${' in k or len(k)<4: continue
    if k in best: continue   # una pista, una respuesta
    best[k]=r
g=collections.defaultdict(list)
for r in best.values(): g[r[3],r[4]].append(f'{r[0]}:{r[2]}')
o=['/**',' * Generado por `tools/`; no se edita a mano. Una entrada por línea: `palabra:pista`.',' * Definiciones de Wikcionario (CC BY-SA 4.0) y datos de Wikidata (CC0). Ver NOTICE.md.',' */',"import type { CrosswordThemeId } from './bank';",'','/** Por tema: primero lo común y directo, después lo que exige más. */','export const OPEN_SOURCE: Readonly<Record<CrosswordThemeId, readonly [string, string]>> = {']
for t in T: o.append(f"  {t}: [`{chr(10).join(sorted(g[t,1]))}`, `{chr(10).join(sorted(g[t,2]))}`],")
o.append('};')
open(sys.argv[1],'w').write('\n'.join(o)+'\n')
print(len(best),{k:len(v) for k,v in g.items()},len({r[1] for r in best.values()}))
print([x for v in g.values() for x in v if '(R. D.)' in x])
print(sorted(best,key=len)[:40])
