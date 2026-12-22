"""audio.json 목록대로 효과음과 대사를 만든다. 이미 있는 파일은 건너뛴다. 키는 ELEVENLABS_API_KEY 환경 변수에서 읽는다."""
import json,os,sys,subprocess,urllib.request,urllib.error
from concurrent.futures import ThreadPoolExecutor
H=os.path.dirname(os.path.abspath(__file__)); A=os.path.join(H,'..','assets'); D=json.load(open(os.path.join(H,'audio.json'),encoding='utf-8'))
def post(url,body): 
    q=urllib.request.Request('https://api.elevenlabs.io/v1/'+url,json.dumps(body).encode(),{'xi-api-key':os.environ['ELEVENLABS_API_KEY'],'Content-Type':'application/json'})
    r=urllib.request.urlopen(q,timeout=100); return r.read(),int(r.headers.get('character-cost') or 0)
def one(job):
    kind,n,url,body=job; out=os.path.join(A,kind,n+'.mp3')
    if os.path.exists(out): return 0
    try: raw,cost=post(url,body)
    except urllib.error.HTTPError as e: print(n,e.code,e.read()[:200].decode('utf-8','replace')); return 0
    f='silenceremove=start_periods=1:start_threshold=-45dB,'+('loudnorm=I=-16:TP=-2' if kind=='voice' else 'loudnorm=I=-18:TP=-2')+',areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse'
    subprocess.run(['ffmpeg','-v','error','-y','-i','pipe:0','-af',f,'-ac','1','-ar','44100','-b:a','80k',out],input=raw,check=True); return cost
J=[('sfx',n,'sound-generation?output_format=mp3_44100_128',{'text':t,'duration_seconds':s,'prompt_influence':.5,'model_id':'eleven_text_to_sound_v3'}) for n,(s,t) in D['sfx'].items()]
J+=[('voice',n,f"text-to-speech/{D['voices'][v]}?output_format=mp3_44100_128",{'text':t,'model_id':'eleven_v4','language_code':'ko'}) for n,(v,t) in D['voice'].items()]
with ThreadPoolExecutor(4) as p: print('쓴 크레딧',sum(p.map(one,J)),'파일',sum(len(os.listdir(os.path.join(A,k))) for k in('sfx','voice')))
import re
L={n:re.sub(r'\[.*?\]\s*','',t) for n,(v,t) in D['voice'].items()}
open(os.path.join(H,'..','lines.js'),'w',encoding='utf-8',newline='\n').write('/* tools/audio.py가 만든다. 대사 자막 */\nwindow.LINES = '+json.dumps(L,ensure_ascii=False,indent=1)+';\n')
