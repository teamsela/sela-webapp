"""Step 2: apply the reviewed decisions (meaning-based splits, Aramaic merges, name roots).
Usage: python3 -I finalize.py <rootmap.csv from step 1> <out root_map.csv>"""
import csv,json,collections,re,sys,os
HERE=os.path.dirname(os.path.abspath(__file__)); D=lambda p:os.path.join(HERE,'decisions',p)
IN,OUT=sys.argv[1],sys.argv[2]
R=list(csv.DictReader(open(IN,encoding='utf-8')))
rid=lambda r:f"H{r['strong']}{r['aug']}"
byid={rid(r):r for r in R}
for r in R: r['notes']=''
# 1) meaning splits
split_log=[]
for i in range(1,5):
    for e in json.load(open(D(f'meaning_out_{i}.json'))):
        for gi,g in enumerate(e['groups']):
            key=e['family'] if gi==0 else f"{e['family']} ‹{g['label']}›"
            for x in g['ids']:
                if x in byid:
                    byid[x]['root']=key
                    if gi: byid[x]['notes']='split from '+e['family']+' (meaning)'
            if gi: split_log.append(key)
# 2) aramaic merges
FIN=str.maketrans('ךםןףץ','כמנפצ')
def cons(w): return re.sub(r'[^א-ת]','',w or '').translate(FIN)
heb_by_base=collections.defaultdict(set)
for r in R:
    if r['kind']=='word' and not r['root'].startswith(('arc:','word:','exact:')) and '‹' not in r['root']:
        heb_by_base[cons(re.sub(r' [IVX]+$','',r['root']))].add(r['root'])
def heb_root_of_lemma(lemma):
    c=[r for r in R if r['lang']=='heb' and r['kind']=='word' and cons(r['lemma'])==cons(lemma)]
    c.sort(key=lambda r:-int(r['occurrences'])); return c[0]['root'] if c else None
ar=json.load(open(D('review_aramaic_out.json')))
target={}
for a in ar:
    k=a['aramaic_root']; t=None
    if a['decision']=='merge': t=a['hebrew_root']
    elif a['decision']=='suggest-cognate' and a['confidence']=='medium':
        hr=a['hebrew_root'] or ''
        if hr in heb_by_base or any(hr==x for v in heb_by_base.values() for x in v): t=hr
        else:
            opts=heb_by_base.get(cons(hr),set())
            t=sorted(opts)[0] if len(opts)==1 else (sorted(opts)[0] if opts else None)
    target[k]=t
manual={'arc:בית':heb_root_of_lemma('בַּיִת'),'arc:פחה':heb_root_of_lemma('פֶּחָה'),'arc:כסא':heb_root_of_lemma('כִּסֵּא'),'arc:גין':heb_root_of_lemma('גִּיר'),'arc:קבל':'קדם','arc:דרע':heb_root_of_lemma('זְרוֹעַ'),'arc:דחל':heb_root_of_lemma('זָחַל'),'arc:קצא':heb_root_of_lemma('קָצֶה')}
target.update({k:v for k,v in manual.items() if v})
# reviewed false matches: Aramaic roots kept apart from a same-letter Hebrew root of unrelated meaning
# (Aramaic עֲלַל 'go in' vs Hebrew עֹל 'yoke')
for k in ('arc:עלל',): target[k]=None
roots_now={r['root'] for r in R}
merged=0; unresolved=[]
for r in R:
    k=r['root']
    if k in target and target[k]:
        if target[k] in roots_now: r['notes']=(r['notes']+'; ' if r['notes'] else '')+f'Aramaic {k} merged'; r['root']=target[k]; merged+=1
        else: unresolved.append((k,target[k]))
# 2b) false-match audit (decisions/audit_fixes.json, reviewed): a word whose meaning is unrelated to its
# family gets a group of its own ("split") or joins the Hebrew family of the same word ("move"); a
# proper name or gentilic filed as a word becomes a name ("name": it matches only itself), and a
# word filed as a name becomes a word ("word").
af=D('audit_fixes.json')
import unicodedata
NFC=lambda k: unicodedata.normalize('NFC',k)
root_by_nfc={NFC(r['root']):r['root'] for r in R}  # decision keys may differ in Unicode mark order
for e in (json.load(open(af)) if os.path.exists(af) else []):
    r=byid.get(e['id'])
    if not r: continue
    e['family']=root_by_nfc.get(NFC(e['family']),e['family'])
    if 'to' in e: e['to']=root_by_nfc.get(NFC(e['to']),e['to'])
    if e['action']=='name': r['kind']='name'; r['notes']=(r['notes']+'; ' if r['notes'] else '')+'name (audit)'
    elif e['action']=='word': r['kind']='word'; r['notes']=(r['notes']+'; ' if r['notes'] else '')+'not a name (audit)'
    elif e['action']=='move' and r['root']==e['family']:  # the same word as another family's (Aramaic twin, other spelling, by-form)
        # the chip's root letters come from the family it joins (a moved חָבָה shows חבא, not חבה)
        disp=next((x['root_display'] for x in R if x['root']==e['to'] and x['root_display'] and x['lang']=='heb'),None)
        if disp is not None and r['lang']=='heb': r['root_display']=disp
        r['root']=e['to']; r['notes']=(r['notes']+'; ' if r['notes'] else '')+'moved from '+e['family']+' (audit)'
    elif e['action']=='split' and r['root']==e['family']:
        r['root']=f"{e['family']} ‹{e['new_label']}›"; r['notes']=(r['notes']+'; ' if r['notes'] else '')+'split from '+e['family']+' (audit)'
# 2c) names Sela's text treats as words (decisions/name_words.json, reviewed): a name whose occurrences
# are all tagged as ordinary words joins the family BDB files it under (Abaddon 'destruction' with אבד);
# a name written as two words from different roots (Allon-bacuth 'oak of weeping') joins its first
# part's family here, and generate_app_data.py gives each later part its own family.
nw=json.load(open(D('name_words.json'),encoding='utf-8')) if os.path.exists(D('name_words.json')) else {}
def make_word(r,key,note):
    key=root_by_nfc.get(NFC(key),key)
    if key not in roots_now and not any(x['root']==key for x in R): raise SystemExit(f'name_words.json: unknown family {key} for H{r["strong"]}{r["aug"]}')
    disp=next((x['root_display'] for x in R if x['root']==key and x['kind']=='word' and x['root_display'] and x['lang']=='heb'),'')
    r['kind']='word'; r['root']=key; r['root_display']=disp; r['notes']=(r['notes']+'; ' if r['notes'] else '')+note
for e in nw.get('words',{}).get('entries',[]):
    if e['id'] in byid: make_word(byid[e['id']],e['root'],'name read as a word (name_words)')
for e in nw.get('parts',{}).get('entries',[]):
    if e['id'] in byid: make_word(byid[e['id']],e['parts'][0][1],'name in parts: '+' + '.join(p[1] for p in e['parts'])+' (name_words)')
# 3) names -> final roots of their source words
best={}
for r in R:
    s=int(r['strong'])
    if r['kind']=='word' and (s not in best or int(r['occurrences'])>int(best[s]['occurrences'])): best[s]=r
for r in R:
    if r['kind']=='name':
        rs=[best[int(x[1:])]['root'] for x in r['name_root_strongs'].split('|') if x and int(x[1:]) in best]
        r['name_roots']='|'.join(dict.fromkeys(rs))
    else: r['name_roots']=''
# root labels / glosses
gl={}
for r in R:
    if r['kind']=='word':
        if '‹' in r['root']: gl.setdefault(r['root'],r['root'].split('‹')[1].rstrip('›'))
        elif r['root_gloss']: gl.setdefault(r['root'],r['root_gloss'])
out=['strong','aug','in_db','occurrences','lemma','lang','kind','gloss','root','root_display','root_gloss','name_roots','notes','root_source','strongs_etymology','bdb_ids']
with open(OUT,'w',newline='',encoding='utf-8-sig') as fh:
    w=csv.DictWriter(fh,fieldnames=out,extrasaction='ignore'); w.writeheader()
    for r in R: r['root_gloss']=gl.get(r['root'],r['root_gloss']) if r['kind']=='word' else ''; w.writerow(r)
db=[r for r in R if r['in_db']=='yes']; W=[r for r in db if r['kind']=='word']
fam=collections.Counter(r['root'] for r in W)
print('splits created',len(split_log),'| aramaic rows merged',merged,'| unresolved',unresolved)
print('word root groups',len(fam),' multi-member',sum(1 for v in fam.values() if v>1),' singletons',sum(1 for v in fam.values() if v==1))
N=[r for r in db if r['kind']=='name']; print('names with roots',sum(bool(r['name_roots']) for r in N),'/',len(N))
for k in ['ענה I','דבר','בקר','זכר','שנה I','גוה','קדם','שלש','שוב']:
    m=[r for r in W if r['root'].startswith(k)]
    print(k, sorted({r['root'] for r in m})[:6], [(r['lemma'],r['lang']) for r in m if r['root']==k][:8])
