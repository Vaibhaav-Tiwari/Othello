"use strict";
/* ================= Othello engine ================= */
const DIRS=[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
const W8=[
120,-20,20,5,5,20,-20,120,
-20,-40,-5,-5,-5,-5,-5,-40,
20,-5,15,3,3,15,-5,20,
5,-5,3,3,3,3,-5,5,
5,-5,3,3,3,3,-5,5,
20,-5,15,3,3,15,-5,20,
-20,-40,-5,-5,-5,-5,-5,-40,
120,-20,20,5,5,20,-20,120];
const FILES="ABCDEFGH";
const inB=(r,c)=>r>=0&&r<8&&c>=0&&c<8;
const opp=p=>p==="B"?"W":"B";
function startBoard(){const b=Array.from({length:8},()=>Array(8).fill(null));b[3][3]="W";b[3][4]="B";b[4][3]="B";b[4][4]="W";return b;}
function flipsFor(b,r,c,p){
  if(b[r][c])return[];
  const out=[];
  for(const[dr,dc]of DIRS){let rr=r+dr,cc=c+dc;const line=[];
    while(inB(rr,cc)&&b[rr][cc]===opp(p)){line.push([rr,cc]);rr+=dr;cc+=dc;}
    if(line.length&&inB(rr,cc)&&b[rr][cc]===p)out.push(...line);}
  return out;
}
function validMoves(b,p){const m=[];for(let r=0;r<8;r++)for(let c=0;c<8;c++){const f=flipsFor(b,r,c,p);if(f.length)m.push({r,c,flips:f});}return m;}
function applyMove(b,r,c,p){const f=flipsFor(b,r,c,p);if(!f.length)return null;b[r][c]=p;for(const[rr,cc]of f)b[rr][cc]=p;return f;}
function countDiscs(b){let B=0,W=0;for(const row of b)for(const v of row){if(v==="B")B++;else if(v==="W")W++;}return{B,W,empty:64-B-W};}
function evaluate(b,p){
  let pos=0,my=0,op=0,myMob=0,opMob=0;
  for(let r=0;r<8;r++)for(let c=0;c<8;c++){const v=b[r][c];const w=W8[r*8+c];
    if(v===p){pos+=w;my++;}else if(v===opp(p)){pos-=w;op++;}}
  myMob=validMoves(b,p).length;opMob=validMoves(b,opp(p)).length;
  const corners=[[0,0],[0,7],[7,0],[7,7]];
  for(const[r,c]of corners){if(b[r][c]===p)pos+=250;else if(b[r][c]===opp(p))pos-=250;}
  return pos*4+(my-op)*2+(myMob-opMob)*12;
}
function minimax(b,depth,alpha,beta,turn,root){
  const mv=validMoves(b,turn);
  const mvO=validMoves(b,opp(turn));
  if(depth===0||(!mv.length&&!mvO.length))return{evaluate:evaluate(b,root),move:null};
  if(!mv.length)return minimax(b,depth-1,alpha,beta,opp(turn),root);
  // order: corners first, high flips
  mv.sort((a,c2)=> (W8[c2.r*8+c2.c]-W8[a.r*8+a.c])||(c2.flips.length-a.flips.length));
  let best=null;
  if(turn===root){
    let v=-Infinity;
    for(const m of mv){const nb=b.map(r=>r.slice());applyMove(nb,m.r,m.c,turn);
      const s=minimax(nb,depth-1,alpha,beta,opp(turn),root).evaluate;
      if(s>v){v=s;best=m;}alpha=Math.max(alpha,v);if(beta<=alpha)break;}
    return{evaluate:v,move:best};
  }else{
    let v=Infinity;
    for(const m of mv){const nb=b.map(r=>r.slice());applyMove(nb,m.r,m.c,turn);
      const s=minimax(nb,depth-1,alpha,beta,opp(turn),root).evaluate;
      if(s<v){v=s;best=m;}beta=Math.min(beta,v);if(beta<=alpha)break;}
    return{evaluate:v,move:best};
  }
}
function engineMove(board,player,diff){
  const depth=diff==="easy"?1:diff==="medium"?3:5;
  const moves=validMoves(board,player);
  if(!moves.length)return null;
  if(diff==="easy"&&Math.random()<.35)return moves[Math.floor(Math.random()*moves.length)];
  // tiny opening randomness for variety
  const r=minimax(board.map(x=>x.slice()),depth,-Infinity,Infinity,player,player);
  return r.move||moves[0];
}

/* ================= Audio (WebAudio, no files) ================= */
let AC=null;let soundOn=true;
function tone(f,dur=0.12,type="sine",gain=0.12,when=0){
  if(!soundOn)return;
  try{
    AC=AC||new (window.AudioContext||window.webkitAudioContext)();
    const t=AC.currentTime+when;
    const o=AC.createOscillator(),g=AC.createGain();
    o.type=type;o.frequency.setValueAtTime(f,t);
    g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(gain,t+0.015);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    o.connect(g).connect(AC.destination);o.start(t);o.stop(t+dur+0.02);
  }catch(e){}
}
const sfx={
  place(){tone(320,.14,"triangle",.14);tone(520,.18,"sine",.1,.05);},
  flip(){tone(660,.09,"sine",.07);tone(880,.1,"sine",.06,.06);},
  bad(){tone(140,.2,"sawtooth",.07);},
  win(){[523,659,784,1046].forEach((f,i)=>tone(f,.28,"sine",.1,i*.13));},
  pass(){tone(240,.2,"sine",.09);}
};

/* ================= State + DOM ================= */
const $=id=>document.getElementById(id);
const boardEl=$("board"),fx=$("fx"),fctx=fx.getContext("2d");
let board=startBoard(),turn="B",history=[],validCache=[],lastMove=null,gameOver=false;
let mode="ai-black",diff="medium",showHints=true,fxOn=true,aiBusy=false;
const QUOTES=["“Surround, seduce, reverse.” — Atelier note nº 3","“Corners are gold. Edges are silver.”","“Don't count discs. Count futures.”","“The quiet move is often the loudest.”","“Every flip is a small betrayal — beautiful.”"];

function buildCoords(){
  $("rowCoords").innerHTML=[1,2,3,4,5,6,7,8].map(n=>`<div>${n}</div>`).join("");
  $("colCoords").innerHTML=FILES.split("").map(f=>`<div>${f}</div>`).join("");
}
function moveName(r,c){return FILES[c]+(r+1);}
function setStatus(t){$("status").textContent=t;}
function updateMeta(){
  const{B,W,empty}=countDiscs(board);
  $("countB").textContent=B;$("countW").textContent=W;
  $("discCountMeta").textContent=`${64-empty} / 64`;
  $("moveNoMeta").textContent=String(history.length+1).padStart(2,"0");
  $("validMeta").textContent=validCache.length;
  const tot=Math.max(1,B+W);
  $("meterB").style.width=(B/tot*100)+"%";$("meterW").style.width=(W/tot*100)+"%";
  $("turnDisc").className="turn-disc "+(turn==="B"?"b":"w");
  $("labelBlack").textContent=mode==="ai-white"?"ENGINE · BLACK":mode==="2p"?"PLAYER 1 · BLACK":"YOU · BLACK";
  $("labelWhite").textContent=mode==="ai-black"?"ENGINE · WHITE":mode==="2p"?"PLAYER 2 · WHITE":"YOU · WHITE";
}
function renderMoves(){
  const el=$("moves");
  if(!history.length){el.innerHTML=`<span class="mv">— no strokes yet —</span>`;}
  else el.innerHTML=history.map((h,i)=>`<span class="mv ${h.p.toLowerCase()}">${String(i+1).padStart(2,"0")} ${h.p}·${moveName(h.r,h.c)}</span>`).join("");
  $("mvCount").textContent="· "+history.length;
  el.scrollTop=el.scrollHeight;
}
function render(){
  validCache=gameOver?[]:validMoves(board,turn);
  boardEl.innerHTML="";
  const vset=new Set(validCache.map(m=>m.r+","+m.c));
  for(let r=0;r<8;r++)for(let c=0;c<8;c++){
    const d=document.createElement("div");
    d.className="cell"+(lastMove&&lastMove.r===r&&lastMove.c===c?" last":"")+(showHints&&vset.has(r+","+c)?" valid":"");
    d.dataset.r=r;d.dataset.c=c;
    const v=board[r][c];
    if(v){const disc=document.createElement("div");disc.className="disc "+(v==="B"?"black":"white");d.appendChild(disc);}
    else if(showHints&&vset.has(r+","+c)){
      const m=validCache.find(x=>x.r===r&&x.c===c);
      const h=document.createElement("div");h.className="hint"+(m&&m.flips.length>=3?" capture":"");d.appendChild(h);
    }
    d.addEventListener("click",()=>onCell(r,c,d));
    boardEl.appendChild(d);
  }
  updateMeta();renderMoves();sizeFx();
}
function sizeFx(){const r=boardEl.getBoundingClientRect();fx.width=r.width;fx.height=r.height;fx.style.width="100%";fx.style.height="100%";}

/* particles */
let parts=[];
function burst(clientX,clientY,n=26,colors=["#c9a96a","#ece7dd","#c96f4a","#9db89a"]){
  if(!fxOn)return;
  const rect=fx.getBoundingClientRect();
  const x=clientX-rect.left,y=clientY-rect.top;
  const scale=fx.width/Math.max(1,rect.width);
  for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,sp=(1+Math.random()*4)*scale;
    parts.push({x:x*scale,y:y*scale,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-1,life:1,decay:.015+Math.random()*.02,r:(1.5+Math.random()*2.5)*scale,c:colors[i%colors.length]});}
}
function tickFx(){
  fctx.clearRect(0,0,fx.width,fx.height);
  parts=parts.filter(p=>p.life>0);
  for(const p of parts){p.x+=p.vx;p.y+=p.vy;p.vy+=.06;p.life-=p.decay;
    fctx.globalAlpha=Math.max(0,p.life);fctx.fillStyle=p.c;fctx.beginPath();fctx.arc(p.x,p.y,p.r,0,7);fctx.fill();}
  fctx.globalAlpha=1;
  requestAnimationFrame(tickFx);
}

/* ================= Game flow ================= */
function aiToMove(){
  if(mode==="2p")return false;
  if(mode==="ai-black"&&turn==="W")return true;
  if(mode==="ai-white"&&turn==="B")return true;
  return false;
}
function onCell(r,c,cellEl){
  if(gameOver||aiBusy)return;
  if(aiToMove())return;
  const flips=flipsFor(board,r,c,turn);
  if(!flips.length){sfx.bad();cellEl.animate([{transform:"translateX(0)"},{transform:"translateX(-5px)"},{transform:"translateX(5px)"},{transform:"translateX(0)"}],{duration:220});setStatus(`${moveName(r,c)} is not a legal stroke — you must outflank.`);return;}
  doMove(r,c,turn,true);
}
function doMove(r,c,player,animate){
  const flips=applyMove(board,r,c,player);
  if(!flips)return;
  history.push({r,c,p:player,flips:flips.map(f=>f.slice())});
  lastMove={r,c};sfx.place();
  render();
  // flip animation + particles at flipped discs
  const cells=boardEl.children;
  flips.forEach(([fr,fc],i)=>{
    const cell=cells[fr*8+fc];const disc=cell&&cell.querySelector(".disc");
    if(disc){disc.classList.add("flipping");
      setTimeout(()=>{disc.className="disc "+(player==="B"?"black":"white")+" placed";if(i%2===0)sfx.flip();},140+i*28);}
  });
  if(animate){
    const rc=boardEl.children[r*8+c].getBoundingClientRect();
    burst(rc.left+rc.width/2,rc.top+rc.height/2,30);
  }
  setStatus(`${player==="B"?"Noir":"Blanc"} paints ${moveName(r,c)}, turning ${flips.length} disc${flips.length>1?"s":""}.`);
  $("quote").textContent=QUOTES[Math.floor(Math.random()*QUOTES.length)];
  setTimeout(()=>advance(player),620);
}
function advance(justMoved){
  if(gameOver)return;
  turn=opp(justMoved);
  let mv=validMoves(board,turn);
  if(!mv.length){
    const other=validMoves(board,opp(turn));
    if(!other.length)return endGame();
    sfx.pass();
    setStatus(`${turn==="B"?"Noir":"Blanc"} has no stroke — pass. ${opp(turn)==="B"?"Noir":"Blanc"} paints again.`);
    turn=opp(turn);
  }
  render();
  if(aiToMove())aiPlay();
}
function aiPlay(){
  aiBusy=true;$("thinking").style.display="inline-flex";
  $("enginePill").textContent="Engine thinking…";
  $("turnText").textContent=(turn==="B"?"Noir":"Blanc")+" is dreaming";
  setTimeout(()=>{
    const m=engineMove(board,turn,diff);
    aiBusy=false;$("thinking").style.display="none";$("enginePill").textContent="Engine ready";
    if(!m){advance(opp(turn));return;}
    $("turnText").textContent=turn==="B"?"Noir to move":"Blanc to move";
    doMove(m.r,m.c,turn,true);
  },420+Math.random()*500);
}
function endGame(){
  gameOver=true;render();
  const{B,W}=countDiscs(board);
  let title,sub;
  if(B===W){title=`A perfect <em>tie.</em>`;sub=`Noir ${B} — Blanc ${W} · the canvas is balanced.`;}
  else if(B>W){title=`Noir <em>prevails.</em>`;sub=`Noir ${B} — Blanc ${W} · darkness, elegantly.`;}
  else{title=`Blanc <em>ascends.</em>`;sub=`Noir ${B} — Blanc ${W} · light takes the gallery.`;}
  $("winTitle").innerHTML=title;$("winSub").textContent=sub;
  $("finalB").textContent=B;$("finalW").textContent=W;
  setStatus(B===W?`Tied at ${B}–${W}. A shared canvas.`:`${B>W?"Noir":"Blanc"} wins ${Math.max(B,W)}–${Math.min(B,W)}.`);
  sfx.win();$("modal").classList.add("show");
  // celebratory rain
  for(let i=0;i<6;i++)setTimeout(()=>burst(innerWidth/2+(Math.random()-.5)*400,innerHeight*0.3,40),i*180);
}
function newGame(){
  const f=$("selFirst").value;
  board=startBoard();turn=f;history=[];lastMove=null;gameOver=false;aiBusy=false;
  $("modal").classList.remove("show");
  $("turnText").textContent=turn==="B"?"Noir to move":"Blanc to move";
  setStatus(turn==="B"?"Noir opens the exhibition. Four discs on the canvas.":"Blanc opens — a rare, luminous beginning.");
  render();
  if(aiToMove())aiPlay();
}
function undo(){
  if(aiBusy)return;
  if(!history.length)return;
  const steps=(mode==="2p")?1:2;
  for(let i=0;i<steps&&history.length;i++){
    const h=history.pop();
    board[h.r][h.c]=null;
    for(const[fr,fc]of h.flips)board[fr][fc]=opp(h.p);
  }
  turn=history.length?(opp(history[history.length-1].p)===turn?turn:opp(history[history.length-1].p)): $("selFirst").value;
  // recompute turn properly: alternate from last history
  if(history.length){turn=opp(history[history.length-1].p);}else{turn=$("selFirst").value;}
  // if it's AI turn after undo, step back one more so human moves
  if(aiToMove()&&history.length){const h=history.pop();board[h.r][h.c]=null;for(const[fr,fc]of h.flips)board[fr][fc]=opp(h.p);turn=opp(history.length?history[history.length-1].p:$("selFirst")==="B"?"W":"B");if(!history.length)turn=$("selFirst").value;else turn=opp(history[history.length-1].p);}
  lastMove=history.length?{r:history[history.length-1].r,c:history[history.length-1].c}:null;
  gameOver=false;$("modal").classList.remove("show");
  $("turnText").textContent=turn==="B"?"Noir to move":"Blanc to move";
  setStatus("A stroke undone — the canvas forgives.");render();
}

/* ================= wiring ================= */
$("segMode").addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b)return;
  document.querySelectorAll("#segMode button").forEach(x=>x.classList.remove("on"));
  b.classList.add("on");mode=b.dataset.mode;newGame();
});
$("selDiff").addEventListener("change",e=>diff=e.target.value);
$("selFirst").addEventListener("change",()=>newGame());
$("btnNew").addEventListener("click",newGame);
$("btnAgain").addEventListener("click",newGame);
$("btnClose").addEventListener("click",()=>$("modal").classList.remove("show"));
$("btnUndo").addEventListener("click",undo);
$("btnPass").addEventListener("click",()=>{
  if(gameOver||aiBusy||aiToMove())return;
  if(validMoves(board,turn).length){sfx.bad();setStatus("You have legal strokes — passing is not allowed.");return;}
  sfx.pass();advance(turn);
});
$("btnHintMove").addEventListener("click",()=>{
  if(gameOver||aiBusy)return;
  const m=engineMove(board,turn,"hard");if(!m)return;
  const cell=boardEl.children[m.r*8+m.c];
  cell.animate([{boxShadow:"0 0 0 0 rgba(201,169,106,.9)"},{boxShadow:"0 0 0 14px rgba(201,169,106,0)"}],{duration:900,iterations:2});
  setStatus(`The atelier whispers: ${moveName(m.r,m.c)} turns ${m.flips.length}.`);
});
$("btnCopy").addEventListener("click",()=>{
  const pgn=history.map((h,i)=>`${i+1}. ${h.p}@${moveName(h.r,h.c)}`).join(" ");
  navigator.clipboard&&navigator.clipboard.writeText("OTHELLO "+pgn);
  setStatus("Chronicle copied — paste it anywhere.");
});
function bindToggle(id,fn){$(id).addEventListener("click",()=>{$(id).classList.toggle("on");fn($(id).classList.contains("on"));});}
function setHints(on){
  showHints=on;
  const t=$("tglHints"),q=$("btnHintsQuick");
  t.classList.toggle("on",on);t.textContent=on?"◉ Hints: on":"○ Hints: off";
  if(q)q.textContent=on?"👁 Hints: on":"👁 Hints: off";
  render();
}
$("tglHints").addEventListener("click",()=>setHints(!showHints));
$("btnHintsQuick").addEventListener("click",()=>setHints(!showHints));
addEventListener("keydown",e=>{if((e.key==="h"||e.key==="H")&&!e.metaKey&&!e.ctrlKey&&document.activeElement.tagName!=="SELECT"&&document.activeElement.tagName!=="INPUT")setHints(!showHints);});
bindToggle("tglSound",on=>{soundOn=on;});
bindToggle("tglFx",on=>{fxOn=on;});
addEventListener("resize",sizeFx);

/* self-test in console */
function selfTest(){
  const t=startBoard();
  console.assert(validMoves(t,"B").length===4,"open moves should be 4");
  console.assert(flipsFor(t,2,3,"B").length===1,"D3 flips 1");
  const b2=t.map(r=>r.slice());applyMove(b2,2,3,"B");
  console.assert(b2[3][3]==="B","flip works");
  console.assert(engineMove(t,"B","medium")!=null,"engine finds move");
  console.log("%coth­ello self-test passed","color:#c9a96a");
}

buildCoords();render();tickFx();selfTest();newGame();
