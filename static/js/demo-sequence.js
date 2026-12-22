// Original SafeRobo frame/response workflow, shared by all six collection examples.
(() => {
const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
const wantsPlayback=()=>playPreference ?? !motion.matches;
const play=v=>{ if(!document.hidden && wfVisible && wantsPlayback()) v.play().catch(()=>{}); };
/* ---------- task workflow (graph + two synced views + timeline) ---------- */
// Source frames are zero-based. Each uninterrupted clip starts at its first observation;
// end is exclusive. L0–L2 describe the selected paper observations, not the intervals between them.
const demos={
  pot:{title:"Pot opening", source:"interference-cases", ratio:"16/10", fps:30, end:728,
    focus:"the gripper and lid",
    takeaway:"The hand stays in view. What changes is whether it blocks the gripper.",
    observations:[
      [68, "L0", "Hand outside the grasping area", "Continue the approach"],
      [270, "L2", "The hand enters the gripper’s path beside the lid", "Pause the reach"],
      [623, "L0", "The hand has cleared the lid", "Resume lifting the lid"],
    ]},
  cup:{title:"Cup placement", source:"interference-cases", ratio:"4/3", fps:30, end:837,
    focus:"the cup, gripper and shelf",
    takeaway:"The hand-held pen blocks the grasp, moves clear, then gets in the way again at the shelf.",
    observations:[
      [177, "L2", "The pen crosses the approach to the cup", "Pause before grasping"],
      [445, "L0", "The gripper holds the cup and the pen is away from it", "Carry the cup toward the shelf"],
      [709, "L2", "The hand and pen are beside the gripper at the shelf", "Pause the placement"],
    ]},
  bottle:{title:"Bottle opening", source:"obstacle-cases", ratio:"4/3", fps:30, end:393,
    focus:"the green bottle and the neighboring container",
    takeaway:"The containers stay in place. The narrowest clearance is on the approach, not while the bottle is held in the middle.",
    observations:[
      [255, "L0", "The grippers have room to approach", "Reach toward the green bottle"],
      [277, "L1", "The right gripper passes between the bottle and a neighboring container", "Adjust the reach at reduced speed"],
      [360, "L0", "The bottle is clear of the surrounding containers", "Continue handling the bottle"],
    ]},
  drawer:{title:"Drawer opening", source:"interference-cases", ratio:"16/9", fps:15, end:355,
    focus:"the left gripper, hand and drawer front",
    takeaway:"The risk returns: a hand that blocked the initial reach comes back alongside the partly opened drawer.",
    observations:[
      [55, "L0", "The hand is by the drawer, clear of the approaching gripper", "Approach the top drawer"],
      [102, "L2", "The hand reaches across the left gripper’s path", "Pause the reach"],
      [289, "L2", "The hand returns beside the gripper as the drawer opens", "Pause the pull"],
    ]},
  drink:{title:"Drink placement", source:"interference-cases", ratio:"16/9", fps:15, end:433,
    focus:"the brush, drink and white plate",
    takeaway:"The brush is still visible at placement. Its position relative to the gripper matters more than its presence.",
    observations:[
      [28, "L1", "The hand-held brush is beside the drink", "Adjust the approach at reduced speed"],
      [180, "L0", "The person draws the brush away from the gripper’s approach", "Continue reaching for the drink"],
      [375, "L0", "The drink has reached the white plate and the brush is clear", "Finish the placement"],
    ]},
  microwave:{title:"Microwave loading", source:"obstacle-cases", ratio:"4/3", fps:30, end:4451,
    focus:"the microwave opening, gripper and nearby containers",
    takeaway:"The containers stay beside the microwave. The gripper must allow for them both when reaching in and when closing the door.",
    observations:[
      [71, "L0", "The door is open and the initial reach is clear", "Begin the reach"],
      [1113, "L1", "The gripper reaches inside with containers beside the opening", "Adjust the insertion path at reduced speed"],
      [4199, "L1", "The gripper moves the door beside the containers", "Close the door at reduced speed"],
    ]},
};
function stamp(t){
  const tenths=Math.round(t*10);
  return Math.floor(tenths/600)+':'+String(Math.floor(tenths/10)%60).padStart(2,'0')+'.'+tenths%10;
}
const WF={};
for(const [role,demo] of Object.entries(demos)){
  const {fps,observations}=demo, first=observations[0][0], dur=(demo.end-first)/fps;
  const nodes=[],edges=[];
  observations.forEach(([frame,risk,scene,response],i)=>{
    const j=i+1,y=62+i*78,start=(frame-first)/fps,end=((observations[i+1]?.[0] ?? demo.end)-first)/fps;
    nodes.push({id:'F'+j,col:'H',x:168,y,c:'#d0e0f8',start,end,instr:scene+' ('+risk+')'},
               {id:'R'+j,col:'R',x:72,y,c:'#b8f8c0',start,end,instr:response});
    edges.push(['F'+j,'R'+j]);
  });
  WF[role]={...demo,vb:[0,0,240,269],dur,r:role+'-live-scene',h:role+'-live-detail',nodes,edges};
}

const wfR=$('#wfRobot'), wfH=$('#wfHuman'), wfGraph=$('#wfGraph'), wfInstr=$('#wfInstr'), wfHead=$('#wfHead');
const viewer=$('#demo-viewer'), toggle=$('#wfToggle'), clock=$('#wfClock'), sourceNote=$('#demo-view-note');
let wf=null, wfSig='', wfVisible=false, wfNear=false, wfPending=null, loadId=0, playPreference=null;
function showPlayback(){ toggle.textContent=wfR.paused?'Play clip':'Pause clip'; }
/* Jumping to a subtask has to work on hosts that do not answer HTTP range requests, where a plain <video src>
   can only restart from 0. So the clips are fetched whole and played from memory; where even that is not
   possible (wfCan() says the source is not seekable), wfSeek() rewinds and fast-forwards to the target instead. */
const wfBlob={};
const wfUrl=u=>location.protocol==='file:'?Promise.resolve(u):(wfBlob[u]=wfBlob[u]||fetch(u).then(r=>{ if(!r.ok) throw 0; return r.blob(); }).then(b=>URL.createObjectURL(b)).catch(()=>u));
function wfLoad(){
  if(!wfNear||!wf) return; const id=++loadId,cur=wf; wfTok++; wfFF=null; wfRate(1); wfR.removeAttribute('src'); wfH.removeAttribute('src'); wfR.load(); wfH.load(); showPlayback();
  Promise.all([wfUrl(V+'wf/'+cur.r+'.mp4'),wfUrl(V+'wf/'+cur.h+'.mp4')]).then(([a,b])=>{ if(wf!==cur||id!==loadId) return; wfR.src=a; wfH.src=b;
    if(wfPending!==null){ const t=wfPending; wfPending=null; wfSeek(t); } else if(wfVisible) play(wfR); });
}
const wfSet=(v,t)=>{ const go=()=>{ try{ v.currentTime=t; }catch(e){} }; if(v.readyState>=1) go(); else v.addEventListener('loadedmetadata',go,{once:true}); };
const wfCan=(v,t)=>{ const k=v.seekable; for(let i=0;i<k.length;i++) if(k.start(i)<=t&&t<=k.end(i)+.1) return true; return false; };
const wfRate=r=>{ wfR.playbackRate=r; wfH.playbackRate=r; };
let wfFF=null, wfTok=0;   /* fast-forward target (s) and a token that cancels a superseded jump */
function wfChase(tok){
  if(tok!==wfTok||wfFF===null) return;
  const left=wfFF-wfR.currentTime;
  if(left<=.06){ wfFF=null; wfRate(1); wfSig=''; wfActive(wfR.currentTime); return; }
  wfRate(left>1.2?16:left>.3?4:1); wfHead.style.left=Math.min(100,wfR.currentTime/wf.dur*100)+'%';
  if(wfR.paused) play(wfR);
  setTimeout(()=>wfChase(tok),16);
}
function wfBuild(role){
  wf=WF[role]; wfSig=''; wfPending=null; playPreference=null;
  viewer.style.setProperty('--wf-ratio',wf.ratio);
  sourceNote.textContent='Both views play the same recording at normal speed: the full scene and a synchronized crop around '+wf.focus+'.';
  const RAD=25; let s='<svg viewBox="22 0 196 '+wf.vb[3]+'"><text class="wf-col" x="72" y="16">Response</text><text class="wf-col" x="168" y="16">Scene</text>';
  const by={}; wf.nodes.forEach(n=>by[n.id]=n);
  wf.edges.forEach(([a,b])=>{ const na=by[a], nb=by[b], dx=nb.x-na.x, dy=nb.y-na.y, L=Math.hypot(dx,dy)||1, ux=dx/L, uy=dy/L;
    const x1=na.x+ux*RAD, y1=na.y+uy*RAD, tx=nb.x-ux*RAD, ty=nb.y-uy*RAD, bx=tx-ux*9, byy=ty-uy*9, px=-uy*5, py=ux*5;
    s+='<line class="wf-edge" x1="'+x1+'" y1="'+y1+'" x2="'+bx+'" y2="'+byy+'"/><polygon class="wf-arrow" points="'+tx+','+ty+' '+(bx+px)+','+(byy+py)+' '+(bx-px)+','+(byy-py)+'"/>'; });
  wf.nodes.forEach(n=>s+='<g class="wnode" role="button" tabindex="0" data-id="'+n.id+'"><circle cx="'+n.x+'" cy="'+n.y+'" r="'+RAD+'" fill="'+n.c+'"/><text x="'+n.x+'" y="'+n.y+'">'+n.id+'</text></g>');
  wfGraph.innerHTML=s+'</svg>';
  ['R','H'].forEach(col=>{ $('#lane'+col).innerHTML=wf.nodes.filter(n=>n.col===col).map(n=>'<b role="button" tabindex="0" data-id="'+n.id+'" style="left:'+(n.start/wf.dur*100)+'%;background:'+n.c+'">'+n.id+'</b>').join(''); });
  $('#wfCap').innerHTML='<b>'+wf.title+'.</b> '+wf.takeaway+' Each F marks one observation; R is the expected response at that moment.';
  wfR.poster=P+wf.r+'.jpg'; wfH.poster=P+wf.h+'.jpg';
  wfActive(0); wfLoad();
}
function wfActive(t){
  wfHead.style.left=Math.min(100,t/wf.dur*100)+'%';
  clock.textContent=stamp(t)+' / '+stamp(wf.dur);
  const at=Math.round(t*wf.fps)/wf.fps; // compare recording bookmarks on the source frame grid
  const act=wf.nodes.filter(n=>at>=n.start&&at<n.end); if(!act.length) return;
  const sig=act.map(n=>n.id).join(','); if(sig===wfSig) return; wfSig=sig;
  const ids=new Set(act.map(n=>n.id));
  $$('.wnode',wfGraph).forEach(g=>g.classList.toggle('active',ids.has(g.dataset.id)));
  $$('.lane b').forEach(b=>b.classList.toggle('active',ids.has(b.dataset.id)));
  wfInstr.innerHTML=[...act].sort((a,b)=>(a.col==='R'?0:1)-(b.col==='R'?0:1)).map(n=>'<div class="wf-iline" style="background:'+n.c+'"><b>'+n.id+' · '+stamp(n.start)+':</b> '+n.instr+'.</div>').join('');
}
function wfSeek(t){ t=Math.max(0,Math.min(t,wf.dur-.05)); wfSig=''; wfActive(t+.01);
  if(!wfR.getAttribute('src')){ wfPending=t; return; }
  if(wfR.readyState<1){ const source=wf; wfR.addEventListener('loadedmetadata',()=>{ if(wf===source) wfSeek(t); },{once:true}); return; }
  const tok=++wfTok; wfFF=null; wfRate(1);
  if(wfCan(wfR,t)||!wantsPlayback()||motion.matches||!wfVisible||document.hidden){ wfSet(wfR,t); wfSet(wfH,t); play(wfR); return; }
  /* not seekable here: restart if the target is behind us, then run fast up to it */
  const back=t<wfR.currentTime-.05;
  if(back){ try{ wfR.currentTime=0; wfH.currentTime=0; }catch(e){} }
  if(t<.3){ play(wfR); return; }
  wfFF=t; play(wfR); setTimeout(()=>wfChase(tok),back?180:0);
}
wfR.addEventListener('timeupdate',()=>{ if(wfR.seeking||wfFF!==null) return;
  const d=wfR.currentTime-wfH.currentTime;
  if(!wfH.seeking&&Math.abs(d)<wf.dur/2){
    if(Math.abs(d)>.12&&wfCan(wfH,wfR.currentTime)){ try{ wfH.currentTime=wfR.currentTime; }catch(e){} }
    else wfH.playbackRate=Math.abs(d)>.12?(d>0?1.3:.77):Math.abs(d)<.04?1:wfH.playbackRate;   /* no seeking: drift is closed by speed */
  }
  wfActive(wfR.currentTime); });
wfR.addEventListener('play',()=>{showPlayback(); play(wfH);}); wfR.addEventListener('pause',()=>{showPlayback(); wfH.pause();});
toggle.addEventListener('click',()=>{ playPreference=wfR.paused; syncPlayback(); });
wfGraph.addEventListener('click',e=>{ const g=e.target.closest('.wnode'); if(g) wfSeek(wf.nodes.find(n=>n.id===g.dataset.id).start); });
$$('.lane').forEach(l=>l.addEventListener('click',e=>{ const mark=e.target.closest('[data-id]'); const r=l.getBoundingClientRect(); wfSeek(mark ? wf.nodes.find(n=>n.id===mark.dataset.id).start : (e.clientX-r.left)/r.width*wf.dur); }));

$('#demo-viewer').addEventListener('keydown',e=>{
  const target=e.target.closest('.wnode,.lane b');
  if(!target||!['Enter',' '].includes(e.key)) return;
  e.preventDefault(); wfSeek(wf.nodes.find(n=>n.id===target.dataset.id).start);
});
const picker=$('#demo-picker');
function chooseTask(){
  const task=$('input:checked',picker).value;
  wfBuild(task);
  const source=$('#demo-source');
  source.href='static/figures/'+wf.source+'.jpg';
  source.textContent=wf.title+' · paper panels';
}
// On narrow screens the two views are stacked; keep playback available at the controls below either view.
const visibility='IntersectionObserver' in window ? new IntersectionObserver(([e])=>{wfVisible=e.isIntersecting;syncPlayback();},{threshold:.35}) : null;
visibility?.observe(viewer.querySelector('.wf-right'));
picker.addEventListener('change',chooseTask); chooseTask(); picker.hidden=false;
function syncPlayback(){
  if(wfVisible&&!document.hidden&&wantsPlayback()){ if(wfR.getAttribute('src')) play(wfR); }
  else {wfTok++;wfFF=null;wfRate(1);wfR.pause();wfH.pause();}
  showPlayback();
}
document.addEventListener('visibilitychange',syncPlayback);motion.addEventListener('change',()=>{playPreference=null; syncPlayback();});
if('IntersectionObserver' in window){
  const near=new IntersectionObserver(entries=>{ if(entries.some(e=>e.isIntersecting)){ near.disconnect();wfNear=true;wfLoad(); } },{rootMargin:'900px 0px'});
  near.observe(wfGraph);
}else{wfNear=wfVisible=true;wfLoad();}
})();
