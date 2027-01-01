# The only things a skin-stealer may ever be made to say. Turns each approved line into what the voice model reads, so that the game
# never holds a free-text box: what is not in this list cannot be said. python3 tools/voice_lines.py <pocket-tts folder> assets/voice
import json,sys,numpy as np,onnxruntime as o
S,OUT=sys.argv[1:3]
LINES={'lure':['Come here.','Over here.','Help me.','Come over here, quick.','Can somebody help me?','I am over here.','This way.','I found something.','Come look at this.','I found the way out.','Wait for me.','Do not leave me here.'],
'near':['Hello?','Where are you?','Is that you?','Did you hear that?','Stay with me.','Where is everybody?','Are you still there?','Follow me.'],
'rage':['I can see you.','Do not run.','Stay still.']}
v=json.load(open(S+'/vocab.json'));s=json.load(open(S+'/token_scores.json'))
def enc(t):
    t='▁'+t.replace(' ','▁');n=len(t);B=[(-1e9,None)]*(n+1);B[0]=(0,None)
    for i in range(n):
        if B[i][0]<-1e8:continue
        for j in range(i+1,min(n,i+24)+1):
            w=t[i:j]
            if w in v and B[i][0]+s[w]>B[j][0]:B[j]=(B[i][0]+s[w],i)
    r=[];j=n
    while j:i=B[j][1];r.append(v[t[i:j]]);j=i
    return r[::-1]
c=o.InferenceSession(S+'/text_conditioner.onnx',providers=['CPUExecutionProvider']);L=[];D=[];at=0
for k,ls in LINES.items():
    for t in ls:
        e=c.run(None,{'token_ids':np.array([enc(t)],np.int64)})[0][0].astype(np.float32);L.append({'t':t,'k':k,'at':at,'n':e.shape[0]});D.append(e);at+=e.shape[0]
E=np.concatenate(D).astype('<f4');E.tofile(OUT+'/lines.bin');json.dump(L,open(OUT+'/lines.json','w'));print(len(L),'lines',E.shape)
