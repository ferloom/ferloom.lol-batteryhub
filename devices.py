# Turns the rows of DEVICES.md into brands and models. src/models.txt answers for the rows that name whole families; the rest is read here.
# Used by build.py. Run alone it prints every model it finds: python devices.py <DEVICES.md>
import re, sys, pathlib
BRANDS='''8BitDo|A4Tech Bloody=A4Tech|A4Tech|Bloody=A4Tech|AJAZZ|AKG|Akko|Alienware|Anker Soundcore=Soundcore|Apple|AQIRYS|Ardor Gaming|Ardor=Ardor Gaming|ASTRO=Logitech ASTRO|ASUS|ROG=ASUS ROG|TUF Gaming=ASUS TUF Gaming|TUF=ASUS TUF|TX Gaming=ASUS TX Gaming|ATK|Attack Shark|Audeze|AULA|AUSDOM|Bang & Olufsen|Beoplay=Bang & Olufsen Beoplay|Baseus|BEITONG|BETOP|BIGBIG WON|BigBigWon=BIGBIG WON|Black Shark|CAROTMAS|CHERRY|CIDOO|Cooler Master|Corsair|CROCIRIS|Cyberlynx|DaiLing|DAREU|Dark Project|Darmoshark|Dell|DELUX|Ducky|Edifier HECATE=HECATE|Edifier|HECATE|Endgame Gear|ENDORFY|EPOMAKER|EWEADN|EVISION|Fantech|FIFINE|Finalmouse|FL ESPORTS|Flydigi|FNATIC|Force One|Fractal|FURYCUBE|G-Wolves|GAMEBOOSTER|GameSir|Genesis|Glorious|GravaStar|HATOR|Havit|HELLYBERRY|Hitscan|HUAWEI|HyperX|iKBC|Incott|INPHIC|INZONE=Sony INZONE|IO|IPI|IQUNIX|Jabra|JamesDonkey|JBL|Kensington|Keychron|Lemokey|Kreo|Kysona|LAMZU|Lenovo|Legion=Lenovo Legion|LEOBOG|LINGBAO|Lofree|Logitech|Lunacy|Machenike|MADLIONS|MAONO|Marshall|MCHOSE|Meetion|MelGeek|Microsoft|Mionix|MOJHON|Monka|MOONDROP|Motorola|Moto=Motorola Moto|Motospeed|MSI|Newmen|NiceBoy|Ninjutso|Nintendo|Nothing|NuPhy|NZXT|ONIKUMA|OPPO|Orbital|Philips|picun|Poly|Press Play|Pulsar|PWNage|QCY|QwertyKey|Rapoo|RAWM|Razer|Redragon|Red Square|Rexus|ROCCAT|Royal Kludge|RK=Royal Kludge RK|Samsung|SCYROX|Sharkoon|Solakaka|Sony|PULSE=Sony PULSE|SPC Gear|Sprime|SteelSeries|Steam=Valve Steam|Teevolution|Teevo=Teevolution|Thunderobot|Turtle Beach|Ulanzi|Valve|VANCER|VAXEE|VGN|VK|VXE|WAIZOWL|WEIKAV|WLMouse|WOBKEY|Xbox|XIBERIA|Xiaomi|XTRFY=CHERRY XTRFY|Xtrfy=CHERRY XTRFY|Yealink|Zaopin|ZD|Zebronics|ZhuAudio|ZOWIE|ZYWOO=Pulsar ZYWOO|HP|UGREEN|Trust|ELECOM|Nacon|RAKK|Armaggeddon|EVGA|Lethal Gaming Gear|Smailwolf|Lunacy|KRUX|Creative|Acer|Varmilo|Misiom|ThinkPad=Lenovo ThinkPad|ProtoArc|EKSA|beyerdynamic|OnePlus|Mad Dog|BINNUNE|DJI|Genius|NUBWO|Zifriend|EGA|Rampage|Ulu Games|LingBao=LINGBAO|LEADJOY|BOGASING|Urzus|KRUX|GANSS|WEIKAV|Mode'''
MAP={a.lower():(a,c) for a,_,c in (b.partition('=') for b in BRANDS.split('|'))}
KEYS=sorted(MAP,key=len,reverse=True)
def brand_of(name): # ('SteelSeries','Rival 3') out of 'SteelSeries Rival 3'; ('',name) when it starts with no brand
    n=name.strip()
    for k in KEYS:
        if n.lower().startswith(k) and (len(n)==len(k) or not n[len(k)].isalnum()):
            a,c=MAP[k]; rest=n[len(k):].strip(' /')
            if not c: return a,rest
            base=next((x for x in KEYS if x!=k and (c.lower()+' ').startswith(x+' ')),None)
            return (MAP[base][0],(c[len(base):].strip()+' '+rest).strip()) if base else (c,rest)
    return '',n
ID=r'`(?:[0-9A-Fa-f]{4}:)?[0-9A-Fa-f]{4}`'
STOP=re.compile(r"^(?:on|over|its|the|and|or|a|an|in|of|as|with|for|by|both|same|cable|cables|receiver|receivers|dongle|dongles|usb|wired|wireless|keyboard|keyboards|mouse|mice|headset|headsets|2\.4|ghz|2\.4g|hz|1k|2k|4k|8k|id|ids|second|newer|older|also|from|e\.g\.|to|at|headphones|base|station|bluetooth|link|their|whichever|level|only|adapter|controller|transceiver|other|others|speednova|shared|new|adapters|usb-c|pc|mode|is|are|it|this|these|supported|asked|vendor|hyperspeed|lightspeed|variants?|combined|or|playstation|unit|units)\b[\s:/]*",re.I)
def clean(s):
    s=re.sub(r'\[([^\]]*)\]\([^)]*\)',r'\1',s).replace('*','').replace('\\','')
    for _ in range(4): s=re.sub(r'\((?:(?!'+ID+r')[^()])*\)','',s) # remarks without an id
    return re.sub(r'\s+',' ',s)
def tidy(n):
    n=n.strip(' .:;,/-–—"')
    while True:
        m=STOP.match(n)
        if not m or m.end()==len(n) and not m[0]: break
        n=n[m.end():].strip(' .:;,/-"')
        if not n: return ''
    return re.sub(r'\s+(?:on|over|and|with|in|or|for|its?|the|a|receiver|dongle|cable|usb|wireless receiver|2\.4 GHz|headset|mouse|keyboard)\s*$','',re.sub(r'\s+(?:on|over|with|to|behind|when|paired|as)\s+.*$','',n)).strip(' .:;,/-"')
def good(n): return bool(re.match(r'^[A-Z0-9i][^`]{1,58}$|^picun',n)) and bool(re.search(r'[A-Za-z]',n)) and len(n.split())<=9 and not re.match(r'(?:Listen|Level|Battery|Protocol|Read|Uses|Shared|Reports|Tested|Left|Close|Report|Not|Only|When|Newer|Older|Same|Windows|CompX|Checked|Needs|Asked|Charging|PR|MIT|GPL|Dongle|Receiver|Vendor|Cable)\b',n)
KINDS=r'(?:mice|mouse|keyboards?|headsets?|gamepads?|receivers?|controllers?|and|or|other|others|mouse NANO|earbuds|headphones|speakers|,|/|\s)+'
def titles(t):
    t=re.sub(r'\([^)]*\)','',re.sub(r'`[^`]*`','',t))
    return [y for x in re.split(r'[,;]| and (?=[A-Z])',t) if (y:=re.sub(r'\s+(?:on (?:its|the)|and other|family\b|receivers?\b).*$','',x).strip(' "'))]
def rowmodels(title,text):
    out=[]; vid=''; c=clean(text); pos=0; cur=None; skip=False; T=titles(title); loose=[]
    for m in re.finditer(ID,c):
        code=m[0].strip('`').upper(); gap=c[pos:m.start()]; pos=m.end()
        if code[:2]=='FF' and code[:4]!='FFFE': continue
        if ':' in code: vid=code[:4]
        else: code=vid+':'+code
        if re.search(r'\b(?:and their cables|other receivers|dongle$)',gap.strip()) and 'other' in gap+' other'*('their cables' in gap): skip=True
        name=tidy(re.split(r'[,;:]|\. |\)|\(\s*$| and (?=[A-Z])',re.sub(r'\(\s*$','',gap))[-1])
        if name and good(name): cur={'name':name,'ids':[code]}; out.append(cur); skip=False
        elif cur and not skip and re.fullmatch(r'[\s/,()]*|[^;.]*\b(?:cables?|receiver|dongle|and|or)\b[^;.]*',gap): cur['ids'].append(code)
        else: loose.append(code)
    got=[]; last='' if title.startswith('More known') else brand_of(re.sub('^More ','',(T or [''])[0]))[0]
    for x in out:
        b,n=brand_of(x['name']); b=b or last; last='' if title.startswith('More known') else b
        if n and not re.fullmatch(KINDS,n,re.I): got.append((b,n,x['ids']))
    if not got:
        last=''
        for i,t in enumerate(T):
            b,n=brand_of(t); b=b or last; last=b
            if n and not re.fullmatch(KINDS,n,re.I): got.append((b,n,loose if len(T)==1 else [loose[i]] if len(loose)==len(T) else []))
    return got
FIXED={}
for l in (pathlib.Path(__file__).parent/'src/models.txt').read_text(encoding='utf-8').splitlines():
    if l[:1]!='#': k,_,v=l.partition(' = '); FIXED[k]=v
def models(title,text): # ([(brand, model, ids)], the brands the row covers beyond them)
    v=FIXED.get(title)
    if v is None:
        out=[]
        for b,n,i in rowmodels(title,text):
            f=FIXED.get(f"~{b or '?'}: {n}"); out+=[(b,n,i)] if f is None else [(x,y,i) for x,y,_ in listed(f)[0]]
        return out,set()
    return listed(v)
def listed(v):
    if v=='-': return [],set()
    out=[]; more=set()
    for part in v.split(' || '):
        b,_,rest=part.partition(': '); b=b.strip()
        if b[-1]=='+': b=b[:-1]; more.add(b)
        for x in rest.split('; '):
            n,_,i=x.strip().partition(' ['); vid=''; ids=[]
            for w in i.strip(']').split(): vid=w[:4] if ':' in w else vid; ids.append(w if ':' in w else f'{vid}:{w}')
            out.append(('' if b=='?' else b,n,ids))
    return out,more
def refused(title): # the same for a row of the unsupported table
    v=FIXED.get('!'+title)
    if v: return [(b,n) for b,n,_ in listed(v)[0]]
    out=[]; last=''
    for x in re.split(r',\s+(?![^()]*\))| and (?=other keyboards on)',title):
        x=re.sub(r'\s*\(and other .*?\)$|\s+and the same dongle in .*$','',x.strip()); b,n=brand_of(x.strip('"')if x.count('"')==1 else x)
        if not x.startswith(('other','"')): b=b or last; last=b
        if n and not x.startswith('other keyboards'): out.append((b,n[0].upper()+n[1:]))
    return out
def key(b,n): # the same model, written another way
    n=re.sub(r'-(?=\s|$)','minus',n.lower()); n=n if b=='SteelSeries' else re.sub(r'wireless|lightspeed'+'|dragonfly'*(b=='ATK'),'',n)
    return b.lower(),re.sub(r"[^a-z0-9+]",'',n)
if __name__=='__main__':
    seen={}
    for l in pathlib.Path(sys.argv[1]).read_text(encoding='utf-8').split('\n## Supported devices\n')[1].split('\n## ')[0].split('\n'):
        if l.startswith('| ') and not l.startswith('| Family'):
            c=[x.strip() for x in re.split(r'(?<!\\)\|',l.strip().strip('|'))]
            for b,n,i in models(c[0],' — '.join(c[1:]))[0]: seen.setdefault(b,{}).setdefault(key(b,n),n)
    for b in sorted(seen,key=str.lower): print(f'{b or "?"} ({len(seen[b])}):',' ; '.join(seen[b].values()))
    print(sum(map(len,seen.values())))
