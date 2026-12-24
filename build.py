# Builds index.html and devices-list.html (the name BatteryHub links to) from the latest release: its README, its numbers.
# Run: python build.py   (needs the GitHub CLI, signed in)
# Before a release: python build.py <its README.md> <its version>   takes the device lists from that file instead.
import sys, zlib, re, html, json, subprocess, pathlib, base64
REPO='ferloom/Wireless-Device-Battery-Monitor'; GH='https://github.com/'+REPO
DC='https://discord.gg/aVp2E7a9tb'; DONATE='https://ferloom.lol/donate'; AUTHOR='https://github.com/ferloom'

def gh(path,*a):
    return subprocess.run(['gh','api',path,*a],capture_output=True,text=True,encoding='utf-8',check=True).stdout
repo=json.loads(gh(f'repos/{REPO}'))
rel=[json.loads(x) for x in gh(f'repos/{REPO}/releases','--paginate','--jq','.[]|{tag_name,d:([.assets[].download_count]|add)}').splitlines()]
latest=json.loads(gh(f'repos/{REPO}/releases/latest'))
# The README as it was at that release, so the lists match what people download.
if len(sys.argv)>1: README,LISTED=pathlib.Path(sys.argv[1]).read_text(encoding='utf-8'),sys.argv[2]
else:
    # In DEVICES.md; until 3.0 in the README.
    LISTED=latest['tag_name']
    try: doc=gh(f"repos/{REPO}/contents/DEVICES.md?ref={LISTED}")
    except Exception: doc=gh(f"repos/{REPO}/readme?ref={LISTED}")
    README=base64.b64decode(json.loads(doc)['content']).decode('utf-8')
S=dict(stars=repo['stargazers_count'],forks=repo['forks_count'],downloads=sum(r['d'] or 0 for r in rel),releases=len(rel),version=latest['tag_name'])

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
def section(name):
    return README.split(f'\n## {name}\n',1)[1].split('\n## ',1)[0]
def rows(text):
    out=[]
    for l in text.splitlines():
        if not l.startswith('|') or re.match(r'\|[\s:|-]+\|?$',l): continue
        c=[x.strip() for x in re.split(r'(?<!\\)\|',l.strip().strip('|'))]
        if c[0] in ('Family','Device','Brand'): continue
        out.append(c)
    return out

supported=[r if len(r)==2 else [r[0],r[1]+' — '+r[2]] for r in rows(section('Supported devices'))]
unsupported=[(r+['—'])[:4] for r in rows(section('Unsupported devices'))]
assert len(supported)>100 and len(unsupported)>50, (len(supported),len(unsupported))
assert all(len(r)==2 for r in supported) and all(len(r)==4 for r in unsupported)
supported.sort(key=lambda r:r[0].lower()); unsupported.sort(key=lambda r:r[0].lower())
BRANDS='Logitech Razer SteelSeries Corsair HyperX ASUS Sony Xbox Apple Samsung Keychron Pulsar LAMZU ATK VXE Rapoo Glorious 8BitDo GameSir JBL Jabra ROCCAT ZOWIE MCHOSE AULA AJAZZ Redragon DAREU Akko NuPhy'.split()
names=' '.join(r[0]+' '+r[1] for r in supported)
assert all(b in names for b in BRANDS), [b for b in BRANDS if b not in names]

fill=dict(GH=GH,DC=DC,DONATE=DONATE,AUTHOR=AUTHOR,VERSION=S['version'],SUP=str(len(supported)),UNS=str(len(unsupported)),
    **{k.upper():f'{v:,}' for k,v in S.items() if k!='version'})
half=len(BRANDS)//2
fill['BRANDS_A']=''.join(f'<li>{b}</li>' for b in BRANDS[:half]); fill['BRANDS_B']=''.join(f'<li>{b}</li>' for b in BRANDS[half:])
top=max(r['d'] or 0 for r in rel)
fill['BARS']=''.join(f'<li style="--v:{max((r["d"] or 0)/top,.006):.4f}" data-v="{r["tag_name"]}" data-n="{r["d"] or 0:,}"></li>' for r in reversed(rel))
fill['CHIPS']=''.join(f'<button type="button" data-brand="{b}">{b}</button>' for b in BRANDS[:14])
fill['BUILD']=f"{zlib.crc32(b''.join(pathlib.Path(p).read_bytes() for p in ('style.css','app.js',*sorted(p for d in ('src/lang','img','vid') for p in pathlib.Path(d).iterdir())))):x}" # browsers keep the old look otherwise
fill['DAYS']=''.join(f'<i style="--h:{h}"{c}></i>' for h,c in days())
fill['DOTS_US']='<i></i>'*154; fill['DOTS_OLD']='<i></i>'*279

def issues(s): return '' if s in ('—','-','') else f'<p class="issues">{md(s)}</p>'
fill['SUPPORTED']=''.join(f'<details class="dev"><summary>{md(n)}</summary><p>{md(t)}</p></details>' for n,t in supported)
fill['UNSUPPORTED']=''.join(f'<article class="dev"><h3>{md(n)}</h3><p class="ids">{md(v)}</p><p><b data-t="why">Why:</b> {md(w)}</p>{issues(i)}</article>' for n,v,w,i in unsupported)

# Languages: src/lang/<code>.txt, one "key = text" per line. {v} {L} {n} {l} {f} {D} {O} are filled in here, {q} {t} by app.js.
ver=f'<span data-stat="version">{S["version"]}</span>'
WITH={'v':ver,'L':LISTED,'n':str(len(supported)),'l':'<b id="wl">15%</b>','f':f'<code>BatteryHub-Taskbar-Setup-{ver}.exe</code>',
    'D':f'<a href="{DC}">Discord</a>','O':'<a href="https://github.com/krisgfx9/Wireless-Device-Battery-Monitor">BatteryHub (krisgfx9)</a>'}
def headline(s): # each word rises on its own; "|" splits where a language has no spaces
    return ('' if '|' in s else ' ').join(f'<span><b style="animation-delay:{i*.08:.2f}s">{w}</b></span>' for i,w in enumerate(re.split(r'[| ]',s)))
def lang(code):
    t=dict(l.split(' = ',1) for l in pathlib.Path(f'src/lang/{code}.txt').read_text(encoding='utf-8').splitlines())
    t={k:re.sub(r'\{([vLnlfDO])\}',lambda m:WITH[m[1]],v) for k,v in t.items()}
    return {**t,'h1':headline(t['h1'])}
FLAGS='bn cs de en es fr hu id it ja ko nl pl pt-BR ro ru sv th tr uk vi zh-CN zh-TW'.split() # the order in img/flags.webp
LANGS={c:lang(c) for c in FLAGS}; EN=LANGS['en']
pathlib.Path('lang').mkdir(exist_ok=True)
for c,t in LANGS.items():
    assert t.keys()==EN.keys(), (c,t.keys()^EN.keys())
    pathlib.Path(f'lang/{c}.js').write_text('var T = '+json.dumps(t,ensure_ascii=False)+';\n',encoding='utf-8')
fill['CODES']=' '.join(FLAGS)
fill['LANGS']=''.join(f'<button type="button" data-lang="{c}" lang="{c}"><i class="flag" style="--f:{FLAGS.index(c)}"></i>{LANGS[c]["@name"]}</button>' for c in ['en']+[c for c in FLAGS if c!='en'])

for name in ('index','devices-list'):
    t=pathlib.Path(f'src/{name}.html').read_text(encoding='utf-8')
    for part in ('head','footer'): t=t.replace('{{'+part+'}}',pathlib.Path(f'src/{part}.html').read_text(encoding='utf-8'))
    t=re.sub(r'\{\{(\w+)\}\}',lambda m:fill[m[1]],t)
    t=re.sub(r'(<(\w+)[^>]*? data-t="(\w+)"[^>]*>)(?=</\2>)',lambda m:m[1]+EN[m[3]],t)
    t=re.sub(r'data-ta="([^"]+)"',lambda m:m[0]+''.join(' {}="{}"'.format(a,html.escape(EN[k])) for a,k in (p.split('=') for p in m[1].split())),t)
    t=re.sub(r'(="(?:vid|img)/[\w-]+\.(?:webp|mp4))"',lambda m:f'{m[1]}?v={fill["BUILD"]}"',t)
    pathlib.Path(f'{name}.html').write_text(t,encoding='utf-8')
subprocess.run(['node','test.mjs'],check=True)
print(len(supported),len(unsupported),S)
