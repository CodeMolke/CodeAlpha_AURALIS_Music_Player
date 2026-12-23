"""Render original instrumental demo tracks and waveform summaries.
Requires numpy and ffmpeg only for regeneration, not player playback.
No recordings or melodies from other artists are used.
"""
import numpy as np, subprocess, wave, json, tempfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
SR=32000
TRACKS=[
  dict(id="afterglow",title="Afterglow",artist="Auralis Studio",genre="Chill electronic",bpm=88,key="Am",color="coral",chords=[[57,60,64,67],[53,57,60,64],[60,64,67,71],[55,59,62,65]],mel=[69,72,76,74,72,69,67,69],bars=24),
  dict(id="lunar",title="Lunar Bloom",artist="Auralis Studio",genre="Ambient",bpm=72,key="Dm",color="blue",chords=[[50,57,60,65],[46,53,57,62],[53,60,64,69],[48,55,59,64]],mel=[74,77,81,79,77,74,72,69],bars=20),
  dict(id="nightdrive",title="Night Drive",artist="Auralis Studio",genre="Synthwave",bpm=112,key="Em",color="violet",chords=[[52,55,59,62],[48,52,55,59],[55,59,62,66],[50,54,57,60]],mel=[76,79,83,86,83,79,76,71],bars=32),
  dict(id="coastline",title="Coastline",artist="Auralis Studio",genre="Lo-fi",bpm=82,key="Cmaj",color="green",chords=[[60,64,67,71],[57,60,64,67],[53,57,60,64],[55,59,62,65]],mel=[72,76,79,76,74,72,69,67],bars=24),
  dict(id="orbit",title="Into Orbit",artist="Auralis Studio",genre="Deep electronic",bpm=104,key="Fm",color="amber",chords=[[53,56,60,63],[49,53,56,60],[56,60,63,67],[51,55,58,61]],mel=[77,80,84,87,84,80,79,75],bars=28)
]
def freq(midi): return 440*2**((midi-69)/12)
def env(t,d,a=.02,r=.18):
    return np.minimum(1,t/max(a,.001))*np.minimum(1,np.maximum(0,d-t)/max(r,.001))
def add(dest,start,signal,pan=0):
    p=int(start*SR); n=min(len(signal),len(dest)-p)
    if n>0:
        dest[p:p+n,0]+=signal[:n]*np.cos((pan+1)*np.pi/4)
        dest[p:p+n,1]+=signal[:n]*np.sin((pan+1)*np.pi/4)
def tone(note,d,style,amp):
    t=np.arange(int(d*SR))/SR; f=freq(note)
    if style=="pad":
        v=np.sin(2*np.pi*f*t+.12*np.sin(2*np.pi*.35*t))+.3*np.sin(2*np.pi*f*2.003*t)+.16*np.sin(2*np.pi*f*.997*t)
        e=env(t,d,.25,.55)
    elif style=="bass":
        v=np.sin(2*np.pi*f*t)+.24*np.sin(4*np.pi*f*t)+.12*np.sin(6*np.pi*f*t)
        e=env(t,d,.009,.12)*np.exp(-t/(d*.72))
    else:
        v=np.sin(2*np.pi*f*t+.5*np.exp(-t*9)*np.sin(2*np.pi*f*2*t))+.27*np.sin(2*np.pi*f*2.01*t)
        e=env(t,d,.008,.12)*np.exp(-t/(d*.6))
    return (v*e*amp).astype(np.float32)
def kick():
    t=np.arange(int(.33*SR))/SR
    return (.46*np.sin(2*np.pi*(46*t+46*(1-np.exp(-t*30))/30))*np.exp(-t*15)).astype(np.float32)
def noise_drum(rng,d,kind):
    t=np.arange(int(d*SR))/SR;n=rng.standard_normal(len(t));high=np.concatenate(([0],np.diff(n)))
    if kind=="hat": return (.028*high*np.exp(-t*46)*env(t,d,.002,.025)).astype(np.float32)
    return (.09*(.7*high+.3*np.sin(2*np.pi*175*t))*np.exp(-t*19)*env(t,d,.002,.04)).astype(np.float32)
def render(track,i):
    rng=np.random.default_rng(431+i); beat=60/track["bpm"]; duration=track["bars"]*4*beat
    dest=np.zeros((int(duration*SR),2),np.float32); k=kick()
    for b in range(track["bars"]):
        start=b*4*beat; chord=track["chords"][b%4]; active=b>=2 and b<track["bars"]-2
        for j,n in enumerate(chord):
            add(dest,start,tone(n,beat*4.12,"pad",.045 if i==1 else .031),(j-1.5)*.38)
        if active:
            for step in range(8):
                if i!=1 or step%2==0: add(dest,start+step*beat/2,noise_drum(rng,.09,"hat"),(-1)**step*.24)
            for s in ([0,2] if i in [0,1,3] else [0,1,2,3]): add(dest,start+s*beat,k*(.42 if i==1 else 1))
            if i!=1:
                for s in [1,3]: add(dest,start+s*beat,noise_drum(rng,.2,"snare"),.12)
            for s in ([0,1.5,2,3.5] if i in [2,4] else [0,2]):
                add(dest,start+s*beat,tone(chord[0]-12,beat*.85,"bass",.18 if i!=1 else .1))
        if b%4!=3 or b<4:
            for step in range(8):
                if (i==1 and step%2!=0) or (step in [3,7] and i in [0,3]): continue
                n=track["mel"][(step+b*2)%8]
                if b%4 in [1,3]: n=chord[(step+b)%4]+12
                s=start+step*beat/2; lead=tone(n,beat*(.7 if i==1 else .39),"lead",.07 if active else .045)
                add(dest,s,lead,(-1)**step*.2);add(dest,s+beat*.73,lead*.26,.5)
    fade=np.minimum(1,np.arange(len(dest))/(SR*1.2))*np.minimum(1,np.arange(len(dest))[::-1]/(SR*2.4))
    dest*=fade[:,None]; dest=np.tanh(dest*1.4);dest*=.91/(np.max(np.abs(dest)) or 1)
    # Relative RMS levels, used by waveform view when live spectrum is unavailable.
    chunks=np.array_split(dest,256)
    waveforms=[round(float(np.sqrt(np.mean(x*x))),4) for x in chunks]
    maxv=max(waveforms) or 1; waveforms=[round(v/maxv,3) for v in waveforms]
    with tempfile.TemporaryDirectory() as temp:
        wav=Path(temp)/"track.wav"
        with wave.open(str(wav),'wb') as w:
            w.setnchannels(2); w.setsampwidth(2);w.setframerate(SR);w.writeframes((dest*32767).astype('<i2').tobytes())
        mp3=ROOT/"assets"/"tracks"/(track["id"]+".mp3")
        subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y","-i",str(wav),"-c:a","libmp3lame","-b:a","96k","-metadata","title="+track["title"],"-metadata","artist="+track["artist"],str(mp3)],check=True)
    return {k:v for k,v in track.items() if k not in ["chords","mel","bars"]}|{"duration":round(duration,3),"src":"assets/tracks/"+track["id"]+".mp3","wave":waveforms}
if __name__=="__main__":
    tracks=[render(t,i) for i,t in enumerate(TRACKS)]
    (ROOT/"js"/"tracks.js").write_text("window.AURALIS_TRACKS = "+json.dumps(tracks,separators=(',',':'))+";\n")
    print("Rendered",len(tracks),"original stereo MP3 tracks.")
