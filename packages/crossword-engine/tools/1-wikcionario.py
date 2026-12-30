import gzip,json,collections
c=collections.Counter();labs=collections.Counter();out=open('dl/es.small.jsonl','w')
for l in gzip.open('dl/es.jsonl.gz','rt'):
    if '"lang_code": "es"' not in l: continue
    d=json.loads(l)
    if d.get('lang_code')!='es' or 'word' not in d: continue
    s=[(x.get('glosses'),x.get('tags',[])+x.get('raw_tags',[]),x.get('topics',[]),x.get('categories',[]),bool(x.get('form_of'))) for x in d.get('senses',[]) if x.get('glosses')]
    c[d.get('pos')]+=1
    for x in s:
        for t in x[2]+x[1]+[k if isinstance(k,str) else k.get('name') for k in x[3]]: labs[t]+=1
    syn=[x['word'] for x in d.get('synonyms',[]) if 'word' in x]
    ant=[x['word'] for x in d.get('antonyms',[]) if 'word' in x]
    cats=[k if isinstance(k,str) else k.get('name') for k in d.get('categories',[])]
    out.write(json.dumps([d['word'],d.get('pos'),d.get('tags',[]),s,syn,ant,cats],ensure_ascii=False)+'\n')
print(c.most_common(30));print(labs.most_common(140))
