#!/usr/bin/env python3
"""How much body wording two industry pages share, or two state limit pages. Body = <main> without forms, scripts and drawings.
A word counts as shared when it sits inside a run of 5 words that the other page also has.
Fails if any pair shares more than 30 percent (of the shorter-shared page). Run from the repo root: python3 tools/page-overlap.py"""
import glob,re,html,sys,itertools
N,LIMIT=5,30.0
TRAILERS={'flatbed','step-deck','conestoga','hotshot','rgn'}
def words(f):
    t=open(f,encoding='utf-8').read()
    t=t[t.index('<main'):t.index('</main>')]
    t=re.sub(r'<(form|script|style|svg)\b.*?</\1>',' ',t,flags=re.S)
    t=re.sub(r'<[^>]+>',' ',t)
    return re.findall(r"[a-z0-9]+(?:[.'\"][a-z0-9]+)*",html.unescape(t).lower())
def shared(a,b):
    have={tuple(b[i:i+N]) for i in range(len(b)-N+1)};hit=[False]*len(a)
    for i in range(len(a)-N+1):
        if tuple(a[i:i+N]) in have: hit[i:i+N]=[True]*N
    return 100*sum(hit)/len(a)
def family(name,files):
    P={f:words(f) for f in files}
    R=sorted(((max(shared(P[a],P[b]),shared(P[b],P[a])),a,b) for a,b in itertools.combinations(P,2)),reverse=True)
    for s,a,b in R[:8]: print(f'{s:5.1f}%  {a}  {b}')
    over=sum(s>LIMIT for s,_,_ in R)
    print(f'{name}: pages {len(P)} | pairs {len(R)} | highest {R[0][0]:.1f}% | average {sum(r[0] for r in R)/len(R):.1f}% | pairs over {LIMIT:.0f}%: {over} | words per page {sum(map(len,P.values()))//len(P)}')
    if '-v' in sys.argv:
        a,b=[P[x] for x in R[0][1:]]
        have={tuple(b[i:i+N]) for i in range(len(b)-N+1)};run=[];last=-1
        for i in range(len(a)-N+1):
            if tuple(a[i:i+N]) in have:
                if i>last and run: print('  -',' '.join(run));run=[]
                run+=a[max(i,last):i+N] if not run or i<=last else a[i:i+N];last=i+N
        if run: print('  -',' '.join(run))
    return over
over=family('industry',[f for f in sorted(glob.glob('*-freight.html')) if f[:-13] not in TRAILERS])
over+=family('state limits',[f for f in sorted(glob.glob('size-weight-limits-*.html')) if f!='size-weight-limits-by-state.html'])
over+=family('machine moves',['machine-moves.html','branch-transfers.html','auction-pickup.html','seller-to-buyer.html','equipment-rental-freight.html','machinery-freight.html','agricultural-equipment-freight.html'])
sys.exit(1 if over else 0)
