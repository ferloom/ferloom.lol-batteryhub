# Builds index.html and devices-list.html (the name BatteryHub links to) from the latest release: its README, its numbers.
# Run: python build.py   (needs the GitHub CLI, signed in)
# Before a release: python build.py <its DEVICES.md> <its version>   builds the page as if that version were out, for a look; deploy.ps1 refuses it.
import sys, zlib, re, html, json, subprocess, pathlib, base64
import ferloom, changelog
from devices import models, refused, brand_of, key
REPO='ferloom/Wireless-Device-Battery-Monitor'; GH='https://github.com/'+REPO
BASE='https://batteryhub.dev/' # the only place with the site's own address
DC='https://discord.gg/aVp2E7a9tb'; DONATE='https://ferloom.lol/donate'; AUTHOR='https://github.com/ferloom'

def gh(path,*a):
    return subprocess.run(['gh','api',path,*a],capture_output=True,text=True,encoding='utf-8',check=True).stdout
repo=json.loads(gh(f'repos/{REPO}'))
rel=[json.loads(x) for x in gh(f'repos/{REPO}/releases','--paginate','--jq','.[]|{tag_name,published_at,html_url,d:([.assets[].download_count]|add)}').splitlines()]
latest=json.loads(gh(f'repos/{REPO}/releases/latest'))
# The lists as they were at that release, so they match what people download.
LISTED=latest['tag_name']
# In DEVICES.md; until 3.0 in the README.
try: doc=gh(f"repos/{REPO}/contents/DEVICES.md?ref={LISTED}")
except Exception: doc=gh(f"repos/{REPO}/readme?ref={LISTED}")
README=base64.b64decode(json.loads(doc)['content']).decode('utf-8')
if len(sys.argv)>1: README,LISTED=pathlib.Path(sys.argv[1]).read_text(encoding='utf-8'),sys.argv[2]
else: assert f'BatteryHub-Taskbar-Setup-{LISTED}.exe' in [a['name'] for a in latest['assets']], 'the setup has another name now, see WITH'
X64,ARM=[next(a['browser_download_url'] for a in latest['assets'] if re.fullmatch(p,a['name'])) for p in (r'BatteryHub-Taskbar-Setup-v[\d.]+\.exe',r'BatteryHub-.*arm64\.exe')]
S=dict(stars=repo['stargazers_count'],forks=repo['forks_count'],downloads=sum(r['d'] or 0 for r in rel),releases=len(rel),version=LISTED)

def md(s):
    s=html.escape(s.replace('\\|','|'),quote=False)
    def link(m):
        u=m[2]
        if u.startswith('../../'): u=GH+'/'+u[6:]
        elif u.startswith('#'): u=GH+u
        elif not u.startswith('http'): u=GH+'/blob/main/'+u
        return f'<a href="{html.escape(u)}" target="_blank" rel="noopener">{m[1]}</a>'
    codes=[]
    s=re.sub(r'`([^`]*)`',lambda m:(codes.append(m[1]),f'\0{len(codes)-1}\0')[1],s)
    s=re.sub(r'\[((?:[^\[\]]|\[[^\]]*\])*)\]\(([^)\s]+)\)',link,s)
    s=re.sub(r'\*\*([^*]+)\*\*',r'<b>\1</b>',s)
    s=re.sub(r'(?<!\w)\*([^*\n]+)\*(?!\w)',r'<i>\1</i>',s)
    return re.sub('\0(\\d+)\0',lambda m:f'<code>{codes[int(m[1])]}</code>',s)

def days():
    h=.9
    for i in range(30):
        yield f'{h:.2f}',' class="chg"' if h==1 else ' class="low"' if h<.2 else ''
        h=1 if h<.2 else h-(.07,.12,.09)[i%3]
def section(name,doc=None):
    return (doc or README).split(f'\n## {name}\n',1)[1].split('\n## ',1)[0]
def rows(text):
    out=[]
    for l in text.splitlines():
        if not l.startswith('|') or re.match(r'\|[\s:|-]+\|?$',l): continue
        c=[x.strip() for x in re.split(r'(?<!\\)\|',l.strip().strip('|'))]
        if c[0] in ('Family','Device','Brand'): continue
        out.append(c)
    return out
def supports(doc): # the table, and the few devices described above it
    s=section('Supported devices',doc)
    return [r if len(r)==2 else [r[0],r[1]+' — '+r[2]] for r in rows(s)]+[[f'{n} ({i})',t] for n,i,t in re.findall(r'^\*\*(.+?) \((`[^`]+`)\)\*\* — (.+)$',s,re.M)]

supported=supports(README)
unsupported=[(r+['—'])[:4] for r in rows(section('Unsupported devices'))]
assert len(supported)>100 and len(unsupported)>50, (len(supported),len(unsupported))
assert all(len(r)==2 for r in supported) and all(len(r)==4 for r in unsupported)
supported.sort(key=lambda r:r[0].lower()); unsupported.sort(key=lambda r:r[0].lower())
BRANDS='Logitech Razer SteelSeries Corsair HyperX ASUS Sony Xbox Apple Samsung Keychron Pulsar LAMZU ATK VXE Rapoo Glorious 8BitDo GameSir JBL Jabra ROCCAT ZOWIE MCHOSE AULA AJAZZ Redragon DAREU Akko NuPhy'.split()
names=' '.join(r[0]+' '+r[1] for r in supported)
assert all(b in names for b in BRANDS), [b for b in BRANDS if b not in names]

fill=dict(GH=GH,X64=X64,ARM=ARM,DC=DC,DONATE=DONATE,AUTHOR=AUTHOR,VERSION=S['version'],
    **{k.upper():f'{v:,}' for k,v in S.items() if k!='version'})
half=len(BRANDS)//2
fill['BRANDS_A']=''.join(f'<li>{b}</li>' for b in BRANDS[:half]); fill['BRANDS_B']=''.join(f'<li>{b}</li>' for b in BRANDS[half:])
top=max(r['d'] or 0 for r in rel)
fill['BARS']=''.join(f'<li style="--v:{max((r["d"] or 0)/top,.006):.4f}" data-v="{r["tag_name"]}" data-n="{r["d"] or 0:,}"></li>' for r in reversed(rel))
fill['CHIPS']=''.join(f'<button type="button" data-brand="{b}">{b}</button>' for b in BRANDS[:14])
fill['BUILD']=f"{zlib.crc32(b''.join(pathlib.Path(p).read_bytes() for p in ('style.css','app.js',*sorted(p for d in ('img','vid') for p in pathlib.Path(d).iterdir())))):x}" # browsers keep the old look otherwise
fill['DAYS']=''.join(f'<i style="--h:{h}"{c}></i>' for h,c in days())
fill['DOTS_US']='<i></i>'*154; fill['DOTS_OLD']='<i></i>'*279

def issues(s): return '' if s in ('—','-','') else f'<p class="issues">{md(s)}</p>'
def note(k,n,t): return f'<div class="note" data-r="{k}"><h4>{md(n)}</h4><p>{md(t)}</p></div>' # a row of DEVICES.md as it is
# Every model once, under its brand, with the rows it came from.
brands={}; notes={}; wide=set()
for k,(n,t) in enumerate(supported):
    got,more=models(n,t); wide|=more
    for b,m,i in got:
        d=brands.setdefault(b,{}).setdefault(key(b,m),dict(name=m,ids=[],rows=[]))
        d['name']=max(d['name'],m,key=len); d['ids']=list(dict.fromkeys(d['ids']+i)); d['rows'].append(k)
    own={b for b,_,_ in got} or {brand_of(n)[0]}
    notes.setdefault(own.pop() if len(own)==1 else '',[]).append(note(k,n,t))
for b in [b for b in notes if b not in brands]: notes.setdefault('',[]).extend(notes.pop(b))
def natural(s): return [(0,int(x),'') if x.isdigit() else (1,0,x) for x in re.split(r'(\d+)',s.lower()) if x]
def short(i): # 1038:2202 2206
    return ' '.join(x if j==0 or x[:4]!=i[j-1][:4] else x[5:] for j,x in enumerate(i))
def brand(b,n,body): # the rest without a brand comes last
    head=html.escape(b) if b else '<span data-t="rest"></span>'
    return f'<details class="dev"><summary><span>{head}</span><i>{n}</i></summary>{body}</details>'
def order(d): return sorted(d,key=lambda b:(not b,b.lower()))
def group(b):
    M=sorted(brands[b].values(),key=lambda d:natural(d['name']))
    tiles=''.join(f'<li class="model" data-r="{" ".join(map(str,d["rows"]))}"><b>{html.escape(d["name"])}</b>{"<code>"+short(d["ids"])+"</code>" if d["ids"] else ""}</li>' for d in M)
    more='<p class="more" data-t="more"></p>' if b in wide else ''
    tech=f'<details class="tech"><summary data-t="tech"></summary>{"".join(notes[b])}</details>' if b in notes else ''
    return brand(b,len(M),f'<ul class="models">{tiles}</ul>{more}{tech}')
fill['SUPPORTED']=''.join(map(group,order(brands)))
SUP=sum(map(len,brands.values()))
cannot={}
for n,v,w,i in unsupported:
    for b,m in refused(n):
        k=key(b,re.sub(r'\([^)]*\)|headset$','',m) if b else m); d=cannot.setdefault(b,{}).setdefault(k,[m,''])
        d[1]+=f'<p class="ids">{md(v)}</p><p><b data-t="why"></b> {md(w)}</p>{issues(i)}'
UNS=sum(map(len,cannot.values()))
fill['UNSUPPORTED']=''.join(brand(b,len(cannot[b]),'<ul class="models no">'+''.join(f'<li class="model"><b>{md(m)}</b>{t}</li>' for m,t in sorted(cannot[b].values(),key=lambda x:natural(x[0])))+'</ul>') for b in order(cannot))
assert SUP>700 and UNS>100, (SUP,UNS)
assert all(note(k,n,t) in fill['SUPPORTED'] for k,(n,t) in enumerate(supported)), 'a row got lost'
fill.update(SUP=str(SUP),UNS=str(UNS),NB=str(sum(map(bool,brands))))
# "The most devices" is true above 910, the highest count among the 8 apps compared on 26 December 2026. deploy.ps1 refuses data-wait: the page tells of 3.1, which is not out.
fill['MOST']=' data-wait hidden' if SUP<=910 else ' data-wait' if len(sys.argv)>1 else ''

# Languages: src/lang/<code>.txt, one "key = text" per line. {v} {L} {n} {l} {f} {D} {O} are filled in here, {q} {t} by app.js.
ver=f'<span data-stat="version">{S["version"]}</span>'
WITH={'v':ver,'L':LISTED,'n':str(SUP),'l':'<b id="wl">15%</b>','f':f'<code>BatteryHub-Taskbar-Setup-{ver}.exe</code>',
    'D':f'<a href="{DC}">Discord</a>','O':'<a href="https://github.com/krisgfx9/Wireless-Device-Battery-Monitor">BatteryHub (krisgfx9)</a>'}
def headline(s): # each word rises on its own; "|" splits where a language has no spaces
    return ('' if '|' in s else ' ').join(f'<span><b style="animation-delay:{i*.08:.2f}s">{w}</b></span>' for i,w in enumerate(re.split(r'[| ]',s)))
def lang(code):
    t=dict(l.split(' = ',1) for l in pathlib.Path(f'src/lang/{code}.txt').read_text(encoding='utf-8').splitlines())
    t={k:re.sub(r'\{([vLnlfDO])\}',lambda m:WITH[m[1]],v) for k,v in t.items()}
    return {**t,'h1':headline(t['h1'])}
FLAGS='bn cs de en es fr hu id it ja ko nl pl pt-BR ro ru sv th tr uk vi zh-CN zh-TW'.split() # the order in img/flags.webp
LANGS={c:lang(c) for c in FLAGS}; EN=LANGS['en']
for c,t in LANGS.items(): assert t.keys()==EN.keys(), (c,t.keys()^EN.keys())
USED='recharge mouse headset keyboard controller earbuds now ago in fam sup uns'.split() # what app.js reads from T
assert set(re.findall(r'\bT\.(\w+)',pathlib.Path('app.js').read_text(encoding='utf-8')))==set(USED)
folder=lambda c:'' if c=='en' else c.lower()+'/'
GUIDES=['mouse-battery-windows-11','headset-battery-taskbar','battery-without-g-hub-synapse','windows-11-battery-widget'] # what people type into a search engine
LABEL={'compare':'','logitech':'Logitech','razer':'Razer','steelseries':'SteelSeries','attack-shark':'Attack Shark',**{p:'' for p in GUIDES}} # src/pages, in the order of the footer
assert {p.stem for p in pathlib.Path('src/pages').glob('*.html')}==set(LABEL)
ADDRESS={'index':'',**{p:p for p in ('devices-list','privacy','changelog',*LABEL)}} # the address of a page, without .html
plain=lambda s:html.escape(html.unescape(re.sub(r'<[^>]+>','',s)))

def meta(name,c,title,about):
    url=lambda c:BASE+folder(c)+ADDRESS[name]
    m=[f'<title>{plain(title)}</title>',f'<meta name="description" content="{plain(about)}">',f'<link rel="canonical" href="{url(c)}">']
    m+=[f'<link rel="alternate" hreflang="{x}" href="{url(x)}">' for x in FLAGS]+[f'<link rel="alternate" hreflang="x-default" href="{url("en")}">']
    og=dict(type='website',site_name='BatteryHub',url=url(c),title=plain(title),description=plain(about),image=BASE+'img/og.jpg',**{'image:width':'1200','image:height':'630','image:alt':'BatteryHub'})
    m+=[f'<meta property="og:{k}" content="{v}">' for k,v in og.items()]+['<meta name="twitter:card" content="summary_large_image">']
    if c=='en': m.insert(0,ferloom.saved(FLAGS))
    if name=='index':
        app={'@context':'https://schema.org','@type':'SoftwareApplication','name':'BatteryHub','url':url(c),'description':html.unescape(plain(about)),'inLanguage':c,'image':BASE+'img/og.jpg',
            'applicationCategory':'UtilitiesApplication','operatingSystem':'Windows 10, Windows 11','processorRequirements':'x64, ARM64','softwareVersion':LISTED.lstrip('v'),
            'downloadUrl':GH+'/releases/latest','license':GH+'/blob/main/LICENSE','sameAs':GH,'author':{'@type':'Person','name':'ferloom','url':AUTHOR},'isAccessibleForFree':True,'offers':{'@type':'Offer','price':'0','priceCurrency':'USD'}}
        faq={'@context':'https://schema.org','@type':'FAQPage','inLanguage':c,'mainEntity':[{'@type':'Question','name':html.unescape(plain(LANGS[c][f'q{i}'])),'acceptedAnswer':{'@type':'Answer','text':html.unescape(plain(LANGS[c][f'a{i}']))}} for i in range(1,7)]}
        m.append('<script type="application/ld+json">'+json.dumps(faq,ensure_ascii=False).replace('<','\\u003c')+'</script>') # the same words as on the page
        if c=='en': m.append('<script type="application/ld+json">'+json.dumps({'@context':'https://schema.org','@type':'WebSite','name':'BatteryHub','alternateName':['BatteryHub for Windows','batteryhub.dev'],'url':BASE})+'</script>') # the name Google shows for the site
        m.append('<script type="application/ld+json">'+json.dumps(app,ensure_ascii=False).replace('<','\\u003c')+'</script>')
    return '\n'.join(m)

# src/pages/<page>.html is the English text; <code>.txt holds its translation, one line per text in the order below: every text once, the title, description and h1 of the brand pages as one with {B}.
TEXT=re.compile(r'(?s)(<(h1|h2|p|li|td|th)\b[^>]*>)(.*?)(?=</\2>)')
SAME=re.compile(r'<a [^>]*>[^<]*</a>|A?GPL-3\.0|MIT|Windows 11|<b>B6A4:4001:</b> X2 Pro\.') # names and licences stay as they are
def english(p): return pathlib.Path(f'src/pages/{p}.html').read_text(encoding='utf-8').split('\n',2)
def slot(p,tag,s): return '{B} '+tag if LABEL[p] and tag in ('title','about','h1') else s
ORDER=list(dict.fromkeys(k for p in LABEL for t,a,body in [english(p)] for k in [slot(p,'title',t),slot(p,'about',a)]+[slot(p,m[2],m[3]) for m in TEXT.finditer(body)] if not SAME.fullmatch(k)))
def said(c):
    l=pathlib.Path(f'src/pages/{c}.txt').read_text(encoding='utf-8').splitlines(); assert len(l)==len(ORDER),(c,len(l),len(ORDER)); return dict(zip(ORDER,l))
SAID={c:said(c) for c in FLAGS if c!='en'}
def page(p,c): # title, description, body
    t,a,body=english(p)
    if c=='en': return t,a,body
    def say(tag,s):
        if SAME.fullmatch(s): return s
        k=slot(p,tag,s); links=re.findall(r'<a [^>]*>',s); out,n=re.subn(r'\*([^*]+)\*',r'<b>\1</b>',html.escape(SAID[c][k].replace('{B}',LABEL[p]),quote=False))
        assert (n,len(re.findall(r'\[[^\]]+\]',out)))==(s.count('<b>'),len(links)),(c,s)
        return re.sub(r'\[([^\]]+)\]',lambda m:links.pop(0)+m[1]+'</a>',out)
    return say('title',t),say('about',a),TEXT.sub(lambda m:m[1]+say(m[2],m[3]),body)
def more(c): return ''.join('<p>'+''.join(f'<a href="{p}.html">{b or re.search("<h1>(.+?)</h1>",page(p,c)[2])[1]}</a>' for p,b in LABEL.items() if (p in GUIDES)==g)+'</p>\n' for g in (False,True))
for b in LABEL.values():
    if b in brands: fill['BRAND_'+b]=group(b).replace('<details class="dev">','<details class="dev" open>',1); fill['NO_'+b]='<ul class="models no">'+''.join(f'<li class="model"><b>{md(m)}</b>{t}</li>' for m,t in cannot[b].values())+'</ul>'

def write(name,c,src,title,about):
    t=LANGS[c]; up='../' if folder(c) else ''
    here={**fill,'CHANGES':changelog.page(rel,c) if name=='changelog' else '','DONATE':DONATE if c=='en' else f'https://ferloom.lol/{folder(c)}donate/','LANG':c,'UP':up,'H1':t['h1'],'FLAG':str(FLAGS.index(c)),'META':meta(name,c,title,about),'MORE':more(c),
        'T':json.dumps({k:t[k] for k in USED},ensure_ascii=False).replace('<','\\u003c'),
        'LANGS':''.join(f'<a href="{up}{folder(x)}{name}.html" lang="{x}" hreflang="{x}" data-offer="{html.escape("|".join(LANGS[x][k] for k in ("offer","offery","offern")))}"{" aria-current=true" if x==c else ""}><i class="flag" style="--f:{FLAGS.index(x)}"></i>{LANGS[x]["@name"]}</a>' for x in ['en']+[x for x in FLAGS if x!='en'])}
    s=pathlib.Path(src).read_text(encoding='utf-8')
    for part in ('head','footer'): s=s.replace('{{'+part+'}}',pathlib.Path(f'src/{part}.html').read_text(encoding='utf-8'))
    if name in LABEL: s=s.replace('{{BODY}}',page(name,c)[2])
    s=re.sub(r'\{\{([\w ]+)\}\}',lambda m:here[m[1]],s)
    s=re.sub(r'(<(\w+)[^>]*? data-t="(\w+)"[^>]*>)(?=</\2>)',lambda m:m[1]+t[m[3]],s)
    s=re.sub(r'data-ta="([^"]+)"',lambda m:m[0]+''.join(' {}="{}"'.format(a,html.escape(t[k])) for a,k in (p.split('=') for p in m[1].split())),s)
    s=re.sub(r'(="(?:vid|img)/[\w-]+\.(?:webp|mp4))"',lambda m:f'{m[1]}?v={fill["BUILD"]}"',s)
    if up: s=re.sub(r'((?:src|href|poster|data-src)=")(?=(?:vid|img)/|style\.css|app\.js)',lambda m:m[1]+up,s)
    out=pathlib.Path(folder(c)+name+'.html'); out.parent.mkdir(exist_ok=True); out.write_text(s,encoding='utf-8')
for c,t in LANGS.items():
    write('index',c,'src/index.html',t['title'],t['lead'])
    write('devices-list',c,'src/devices-list.html',t['dtitle'],t['ds'])
    write('changelog',c,'src/changelog.html',t['chh']+': BatteryHub',t['chs'])
    write('privacy',c,'src/privacy.html',t['pvh']+': BatteryHub, ferloom.lol',t['pvs'])
    for p in LABEL: write(p,c,'src/page.html',*page(p,c)[:2])

alt=lambda a:''.join(f'<xhtml:link rel="alternate" hreflang="{x}" href="{BASE}{folder(x)}{a}"/>' for x in FLAGS)+f'<xhtml:link rel="alternate" hreflang="x-default" href="{BASE}{a}"/>'
pathlib.Path('sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'
    +''.join(f'<url><loc>{BASE}{folder(c)}{a}</loc>{alt(a)}</url>\n' for a in ADDRESS.values() for c in FLAGS)+'</urlset>\n',encoding='utf-8')
# Cloudflare may put its own text above it, see README.md.
pathlib.Path('robots.txt').write_text(f'User-agent: *\nAllow: /\n\nUser-agent: Baiduspider\nAllow: /\n\nSitemap: {BASE}sitemap.xml\n',encoding='utf-8')
ferloom.build(LANGS,FLAGS,folder,S)
subprocess.run(['node','test.mjs'],check=True)
print(SUP,UNS,len(brands),S)
