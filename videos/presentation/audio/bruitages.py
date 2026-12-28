# /// script
# dependencies=["numpy","scipy","soundfile"]
# ///
"""Place les bruitages (dossier SONS) sur les temps du film, ajoute les notes de sfx_notes.wav, écrit sfx.wav.
Bruitages : Epidemic Sound, licence liée au compte Higgsfield ; fichiers non fournis dans ce dépôt."""
import os,sys,numpy as np,soundfile as sf
from pathlib import Path
from scipy.signal import butter,sosfilt,resample
A=Path(__file__).resolve().parent;D=Path(os.environ["SONS"]);SR=48000;B=.6;N=int(26.4*SR)
# nom, instant du pic (s) dans le fichier
PIC=dict(boom=.03,carte=.08,clic=.0,eclat=.98,montee=4.12,poussiere=.3,souffle=.72,transition=.86)
S={}
for k in PIC:
    x,_=sf.read(D/f"{k}.wav");S[k]=x/np.abs(x).max()
out=np.zeros((N,2))
def pose(k,beat,db,pan=0,v=1.,fin=None,hp=0,lp=0):
    """v : vitesse de lecture ; fin : durée gardée après le pic, avec fondu"""
    x=S[k]; p=PIC[k]/v
    if v!=1: x=resample(x,int(len(x)/v))
    if fin: 
        e=int((p+fin)*SR);x=x[:e].copy();f=min(len(x),int(fin*.7*SR));x[-f:]*=(np.linspace(1,0,f)**2)[:,None]
    if hp: x=sosfilt(butter(2,hp,'hp',fs=SR,output='sos'),x,axis=0)
    if lp: x=sosfilt(butter(2,lp,'lp',fs=SR,output='sos'),x,axis=0)
    g=10**(db/20)*np.array([min(1,1-pan),min(1,1+pan)]);i=int((beat*B-p)*SR);a=max(0,-i);i=max(0,i);x=x[a:][:N-i]
    if a: r=min(len(x),480);x=x.copy();x[:r]*=np.linspace(0,1,r)[:,None]
    out[i:i+len(x)]+=x*g
pose('souffle',1.2,-15,v=.8,lp=1800)                                   # ouverture
pose('souffle',4.7,-7); pose('poussiere',4.3,-13,fin=3.2,hp=1500)      # les courbes deviennent l'Afrique
pose('boom',6,-10,fin=.5); pose('carte',7.05,0,v=.75)                 # Investir, surlignage
pose('montee',12,-7,fin=.06); pose('boom',12,-3)                       # entrée dans le point d'or
pose('boom',13.5,-6,fin=.6,v=1.1); pose('boom',15,-5,fin=.8)          # Comparer, Puis décider
pose('transition',16.95,-1); pose('transition',20.95,-2,v=1.08)        # défilements
pose('eclat',19.9,-8,fin=1.2)                                         # fin de la courbe
for i in range(5): pose('clic',22.5+.35*i,-3+.6*i,v=1+.03*i)          # curseur
pose('transition',24.75,-4,v=1.1)
for i,b in enumerate((25.05,25.8,26.55)): pose('carte',b,2,pan=.35-.2*i,v=.9+.05*i)
pose('souffle',29.05,-4,pan=.25)
for i,b in enumerate((30,30.75,31.5)): pose('clic',b,-1)
pose('souffle',33.75,-4); pose('transition',34.6,-4,v=.85)             # le blanc s'ouvre, les points tournent
pose('montee',36,-11,fin=.06); pose('boom',36,-4,v=.92)                # logo
pose('eclat',36.7,-3); pose('poussiere',36.2,-14,fin=3.5,hp=2500)
n,_=sf.read(A/"sfx_notes.wav");out[:min(N,len(n))]+=n[:N]*1.0
f=int(.8*SR);out[-f:]*=np.linspace(1,0,f)[:,None]
print("crête",round(20*np.log10(np.abs(out).max()),1));out*=.5
sf.write(A/"sfx.wav",out,SR,subtype="PCM_24")
# contrôle : bruitages face à la musique, par événement
m,_=sf.read(A/"music.wav")
rms=lambda x:20*np.log10(np.sqrt((x**2).mean())+1e-9)
for b in(1,4.7,6,7,8,9.5,12,13.5,15,17,19.9,21,22.5,23.9,25,25.8,26.5,29,30,31.5,33.8,34.6,36,36.7,38):
    a=int(max(0,b*B-.05)*SR);z=a+int(.15*SR);print(f"t{b*B:5.2f}s bruitage {rms(out[a:z]):.0f} musique {rms(m[a:z]):.0f}",end=' | ')
print()
