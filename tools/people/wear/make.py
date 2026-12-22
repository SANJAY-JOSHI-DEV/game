"""usage: make.py <out dir> <work dir> <name>... [--preview full,back,side,top,face,legs] [--card <folder>]"""
import sys
from people_spec import CAST
from base import reset
import look
TINT=dict(ranger='#8a5a34',trailblazer='#6f7a3c',skyline='#2f6cc0',blossom='#c2587c',sentinel='#b9831f',viper='#2f8a3f',rescue='#d2571c',forge='#5a6f8e',nomad='#8d3b30',horizon='#6d3a55')
if __name__=='__main__':
    a=sys.argv[1:];opt=lambda k:a[a.index(k)+1] if k in a else None;pv,card=opt('--preview'),opt('--card');names=[n for n in a[2:] if n in CAST];out,tmp=a[:2]
    for n in names:
        p=CAST[n]();p.finish(n,out,tmp,preview=pv or card)
        if pv: reset();look.show(tmp+'/',n,f'{tmp}/look_{n}.png',pv.split(','))
        if card: reset();look.portrait(tmp+'/',n,f'{card}/{n}.webp',TINT[n],p.sex if hasattr(p,'sex') else 'm')
