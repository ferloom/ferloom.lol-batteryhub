# The change log: a card per release on GitHub, newest first. Called by build.py.
# The text is in src/changes: en.txt has everything, the other languages only the sentences to translate, in the same order.
import html, pathlib, re

GROUPS={'new':'gnew','hw':'gdev','fix':'gfix','chg':'gchg'}

def read(code): # -> its words, and the sentences of every version
    words,V={},{}
    for l in pathlib.Path(f'src/changes/{code}.txt').read_text(encoding='utf-8').splitlines():
        if l.startswith('@'): V[l[1:]]=cur=[]
        elif V and l: cur.append(l)
        elif l and l[0]!='#': k,t=l.split(' = ',1); words[k]=t
    return words,V

def page(releases,code):
    E,source=read('en'); words,T=read(code) if code!='en' else (E,source); out=[]
    say=lambda s:re.sub(r'\{(\w+)\}',lambda m:words[m[1]],html.escape(s,quote=False))
    assert words.keys()==E.keys(),code
    for n,r in enumerate(releases):
        v=r['tag_name']; assert v in source,f'src/changes has nothing about {v}'
        own=[l for l in source[v] if l[:2] in ('- ','p ')]
        mine=iter([l[2:].split(' ~ ')[0] for l in own] if code=='en' else T.get(v,[])); body=''; group=None
        assert code=='en' or len(T.get(v,[]))==len(own),(code,v,len(T.get(v,[])),len(own))
        for l in source[v]:
            if l[0]=='[':
                body+='</ul></section>' if group else ''; group=l[1:-1]; body+=f'<section class="{group}"><h3 data-t="{GROUPS[group]}"></h3><ul>'; continue
            text,_,who=l[2:].partition(' ~ '); names=l[0]=='='
            text=say(text if names else next(mine))
            if names: text=re.sub(r'^([^:(]+[:：])',r'<b>\1</b>',text)
            text+=f' <small>({html.escape(who)})</small>' if who else ''
            body+=f'<p>{text}</p>' if l[0]=='p' else f'<li>{text}</li>'
        d=r['published_at'][:10]
        out.append(f'<details class="dev ver{" big" if re.fullmatch(r"v[0-9]+.0",v) else ""}" id="{v}"{" open" if n==0 else ""}><summary><span>{v[1:]}</span>{"""<b data-t="latest"></b>""" if n==0 else ""}<time datetime="{d}">{d}</time></summary>'
            f'<div class="log">{body}</ul></section><p class="src"><a href="{r["html_url"]}">GitHub: {v}</a></p></div></details>')
    return '\n'.join(out)
