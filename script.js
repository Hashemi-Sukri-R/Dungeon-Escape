/* =====================================================
   FSA DUNGEON ESCAPE – script.js
   1) KONFIGURASI MUSIK  2) GENERATOR DUNGEON ACAK (DFA)
   3) AUDIO              4) LOGIKA GAME
   5) TAMPILAN           6) EVENT
   ===================================================== */

/* ---------- 1) KONFIGURASI MUSIK (TAMBAH LAGU DI SINI) ----------
   Taruh file lagu di folder music/ lalu tambahkan barisnya di daftar ini.
   Contoh:  { name: 'Dungeon Theme', src: 'music/dungeon.mp3' },        */
const TRACKS = [
  {name: 'Dungeon Escape', src: 'music/lagu1.mp3'},
  {name: 'Kugadaikan Cintamu', src: 'music/lagu2.mp3'},
  {name: 'Sambalado', src: 'music/lagu3.mp3'},
  {name: 'Pacar Lima Langkah', src: 'music/lagu4.mp3'},
  // { name: 'Lagu 1', src: 'music/lagu1.mp3' },
];

const $ = id => document.getElementById(id);

/* ---------- 2) GENERATOR DUNGEON ACAK ----------
   Setiap dungeon baru mengacak: letak gerbang, kunci, pintu besi, jebakan, monster,
   lorong berantai, nama ruangan, dan petunjuk. Tabel transisi δ dibangun otomatis
   dengan menjelajah semua (ruangan, kunci yang dibawa) yang bisa dicapai (BFS).      */
const IN = { MAJU:['⬆️','↑'], KIRI:['⬅️','←'], KANAN:['➡️','→'], MUNDUR:['⬇️','↓'], CARI:['🔍','🔍'], KUNCI:['🗝️','🗝'], SENYAP:['🤫','🤫'], RESTART:['🔄','↺'] };
const SIGMA = ['MAJU','KIRI','KANAN','MUNDUR','CARI','KUNCI','SENYAP'];
const FIN = ['ESCAPED','TRAPPED','CAUGHT'];
const OPP = { MAJU:'MUNDUR', MUNDUR:'MAJU', KIRI:'KANAN', KANAN:'KIRI' };
const ITEM = { A:'Kunci Perunggu 🥉', B:'Kunci Emas 🥇' };
const THEMES = [
  {id:'PERPUS',n:'Perpustakaan Tua',art:'📚🕸️📜',bg:['#35281a','#100b06'],em:'📚'},
  {id:'LAB',n:'Laboratorium Gelap',art:'⚗️🧪🔮',bg:['#1d3a33','#07120f'],em:'⚗️'},
  {id:'KUIL',n:'Kuil Terlupakan',art:'🗿🕯️🪔',bg:['#3a3320','#120f06'],em:'🗿'},
  {id:'DAPUR',n:'Dapur Kuno',art:'🍖🍲🔪',bg:['#3a2a26','#120b09'],em:'🍲'},
  {id:'GUDANG',n:'Gudang Senjata',art:'⚔️🛡️🏹',bg:['#2b3138','#0b0d10'],em:'⚔️'},
  {id:'KRIPTA',n:'Kripta Tulang',art:'⚰️💀🕯️',bg:['#2a2a3a','#0a0a12'],em:'⚰️'},
  {id:'HARTA',n:'Ruang Harta',art:'💰👑💎',bg:['#3d3516','#120f04'],em:'💰'},
  {id:'MENARA',n:'Menara Penyihir',art:'🔮🌙✨',bg:['#2d2150','#0b0716'],em:'🔮'}
];
const CLUE = {
  key:['Ada kilau logam kecil di sela tumpukan barang. Coba CARI!','Telingamu menangkap denting logam dari balik rak. Coba CARI!','Ada bekas kunci tergores di lantai berdebu. Coba CARI!'],
  trap:['Ada tulang berserakan dan bau racun. Lantainya terasa berongga...','Dinding penuh lubang panah kecil. Ada benda berkilau di tengah ruangan, terlalu mudah diambil...','Debu di lantai membentuk garis aneh seperti ada tuas tersembunyi...'],
  safe:['Ruangan kosong dan sunyi. Sepertinya tidak ada apa-apa di sini.','Hanya debu dan sarang laba-laba. Buntu.','Tidak ada yang menarik. Sebaiknya cari tempat lain.'],
  mon:['Lorong sempit. Monster besar tertidur mendengkur di tengahnya! Melangkah biasa pasti membangunkannya... mungkin bisa SENYAP.','Bau busuk menyengat. Seekor monster tidur melintang di lorong. Kamu harus bergerak SENYAP agar tidak membangunkannya.'],
  iron:['Pintu besi berat menghadang di depan. Lubang kuncinya kecil dan berwarna perunggu.','Sebuah pintu besi terkunci. Ukiran di kunci-nya mirip logam perunggu. Coba KUNCI jika kamu punya.']
};
let T, Q, P, INFO, DG, ROOMS, WIN_PATH, rnd;
function mulberry(a){ return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const shuffle=arr=>{ const a=[...arr]; for(let i=a.length-1;i>0;i--){ const j=Math.floor(rnd()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
const pick=arr=>arr[Math.floor(rnd()*arr.length)];
const base=s=>s.split('_')[0];                 // nama ruangan
const keysIn=s=>s.split('_')[1]||'';           // kunci yang dibawa: '', 'A', 'AB'
const sid=(r,k)=>r+(k?'_'+k:'');

function generate(seed){
  rnd=mulberry(seed);
  const dirs=shuffle(['MAJU','KIRI','KANAN','MUNDUR']), th=shuffle(THEMES); let ti=0; const tk=()=>th[ti++];
  const gd=dirs[0], kinds=shuffle(['key','iron','extra']), keyBehindMonster=rnd()<.5, extra=pick(['trap','safe','monsterSafe']);
  const off={ MAJU:[100,0], KIRI:[0,-120], KANAN:[0,120], MUNDUR:[-100,-120] }, off2={ MAJU:[200,0], KIRI:[0,-240], KANAN:[0,240], MUNDUR:[-100,-240] };
  ROOMS={ HALL:{ exits:{}, pos:[0,0] } };
  const add=(t,o)=>{ ROOMS[t.id]={ th:t, ...o }; return ROOMS[t.id]; };
  const chain=(d,first,second)=>{            // lorong berantai: ruangan 1 lalu ruangan 2 di belakangnya
    const a=tk(), b=tk(); ROOMS.HALL.exits[d]=a.id;
    add(a,{ ...first, fwd:d, deep:b.id, exits:{[OPP[d]]:'HALL'}, pos:off[d] });
    add(b,{ ...second, exits:{[OPP[d]]:a.id}, pos:off2[d] });
  };
  const single=(d,o)=>{ const a=tk(); ROOMS.HALL.exits[d]=a.id; add(a,{ ...o, exits:{[OPP[d]]:'HALL'}, pos:off[d] }); };
  ROOMS.GATE={ th:{id:'GATE'}, kind:'gate', fwd:gd, exits:{[OPP[gd]]:'HALL'}, pos:off[gd] }; ROOMS.HALL.exits[gd]='GATE';
  dirs.slice(1).forEach((d,i)=>{
    const k=kinds[i];
    if(k==='key'){ if(keyBehindMonster) chain(d,{kind:'monster',clue:'mon'},{cari:'A',clue:'key'}); else single(d,{cari:'A',clue:'key'}); }
    else if(k==='iron') chain(d,{kind:'iron',clue:'iron'},{cari:'B',clue:'key'});
    else if(extra==='monsterSafe') chain(d,{kind:'monster',clue:'mon'},{clue:'safe'});
    else single(d, extra==='trap'?{cari:'TRAP',clue:'trap'}:{clue:'safe'});
  });
  // fungsi transisi δ((ruangan, kunci), input)
  const step=(r,k,a)=>{
    const m=ROOMS[r];
    if(m.exits[a]) return [m.exits[a],k];
    if(a==='CARI'&&m.cari){ if(m.cari==='TRAP') return 'TRAPPED'; if(!k.includes(m.cari)) return [r,[...k+m.cari].sort().join('')]; }
    if(m.kind==='iron'&&a==='KUNCI'&&k.includes('A')) return [m.deep,k];
    if(m.kind==='monster'){ if(a===m.fwd) return 'CAUGHT'; if(a==='SENYAP') return [m.deep,k]; }
    if(m.kind==='gate'){ if(a===m.fwd) return 'CAUGHT'; if(a==='KUNCI'&&k.includes('B')) return 'ESCAPED'; }
    return null;
  };
  T={ CELL:{ MAJU:'HALL' } }; const queue=[['HALL','']], done=new Set(['HALL|']);
  while(queue.length){ const [r,k]=queue.shift(); const id=sid(r,k); T[id]={};
    SIGMA.forEach(a=>{ const x=step(r,k,a); if(!x) return;
      if(typeof x==='string') T[id][a]=x; else { T[id][a]=sid(x[0],x[1]); const key=x[0]+'|'+x[1]; if(!done.has(key)){ done.add(key); queue.push(x); } } }); }
  FIN.forEach(f=>T[f]={ RESTART:'CELL' });
  Q=Object.keys(T);
  // info ruangan
  const doors=Object.entries(ROOMS.HALL.exits).map(([d,r])=>`${IN[d][1]} ${r==='GATE'?'Gerbang Besar':ROOMS[r].th.n}`).join(' · ');
  INFO={
    CELL:{n:'Sel Penjara',art:'⛓️🛏️🪣',bg:['#2a2833','#0d0c12'],em:'⛓️',d:'Kamu terbangun di sel dingin. Pintu besi terbuka sedikit. Ayo keluar: tekan MAJU!'},
    HALL:{n:'Aula Utama',art:'🏛️🕯️🗿',bg:['#3a2f4a','#120e1a'],em:'🏛️',d:`Aula dengan 4 pintu: ${doors}. Pilih satu!`},
    GATE:{n:'Gerbang Dungeon',art:'🚪🔒⛓️',bg:['#26332e','#080d0b'],em:'🚪',d:'Gerbang raksasa terkunci. Lubang kuncinya besar dan berwarna emas. Tanpa kunci itu, jangan dipaksa!'},
    ESCAPED:{n:'Dunia Luar',art:'🌄☀️🌳',bg:['#f5a742','#4a2a6b'],em:'🌅'},
    TRAPPED:{n:'Ruang Jebakan',art:'💀🗡️🩸',bg:['#4a0e0e','#0a0000'],em:'💀'},
    CAUGHT:{n:'Dimakan Bahaya',art:'👹🪓🔥',bg:['#3d1a05','#0a0300'],em:'👹'}
  };
  Object.entries(ROOMS).forEach(([id,m])=>{ if(!m.clue) return; const back=Object.keys(m.exits).join('/');
    INFO[id]={ n:m.th.n, art:m.th.art, bg:m.th.bg, em:m.th.em, d:pick(CLUE[m.clue])+` (Jalan kembali: ${back})` }; });
  // posisi node: kolom 1 = tanpa kunci, 2 = punya Kunci Perunggu, 3 = punya dua kunci
  P={ CELL:[45,285], ESCAPED:[1160,285], CAUGHT:[1160,150], TRAPPED:[1160,420] };
  Q.forEach(q=>{ if(FIN.includes(q)||q==='CELL') return; const L=['','A','AB'].indexOf(keysIn(q)); P[q]=[145+360*L+ROOMS[base(q)].pos[0], 285+ROOMS[base(q)].pos[1]]; });
  // jalur menang terpendek (BFS) untuk tombol Demo
  const prev={ CELL:null }, qq=['CELL'];
  while(qq.length){ const s=qq.shift(); Object.entries(T[s]).forEach(([a,n])=>{ if(a!=='RESTART'&&!(n in prev)){ prev[n]=[s,a]; qq.push(n); } }); }
  WIN_PATH=[]; for(let c='ESCAPED'; prev[c]; c=prev[c][0]) WIN_PATH.unshift(prev[c][1]);
  DG={ seed, n:Q.length };
}

/* ---------- 3) AUDIO: EFEK SUARA & MUSIK ---------- */
let sfxOn=true, AC, S, hist, seen, last, typer, busy=false;
function tone(f,d,type='square',delay=0,v=.08){
  try{ AC=AC||new (window.AudioContext||window.webkitAudioContext)(); const o=AC.createOscillator(),g=AC.createGain(),t=AC.currentTime+delay;
    o.type=type;o.frequency.setValueAtTime(f,t);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(AC.destination);o.start(t);o.stop(t+d);}catch(e){}
}
const SFX={
  step:()=>{ tone(110,.08,'triangle'); tone(90,.08,'triangle',.12); },
  no:()=>tone(80,.25,'sawtooth'),
  key:()=>[660,880,1320].forEach((f,i)=>tone(f,.15,'triangle',i*.1)),
  win:()=>[523,659,784,1047,784,1047].forEach((f,i)=>tone(f,.22,'square',i*.14)),
  lose:()=>[300,240,180,100].forEach((f,i)=>tone(f,.3,'sawtooth',i*.18))
};
const play=n=>{ if(sfxOn) SFX[n](); };

// --- pemutar musik (hanya memutar lagu dari daftar TRACKS) ---
const bgm=$('bgm'), sel=$('trackSel');
let wantMusic=false;
function fillTracks(){
  sel.innerHTML=TRACKS.map((t,i)=>`<option value="${i}">${t.name}</option>`).join('');
  const none=!TRACKS.length; sel.style.display=none?'none':''; $('playBtn').disabled=none; $('vol').disabled=none;
  $('trackInfo').textContent=none?'Belum ada lagu. Tambahkan di daftar TRACKS pada script.js, file lagunya taruh di folder music/.':'';
}
function loadTrack(i){ if(!TRACKS[i]) return; bgm.src=TRACKS[i].src; bgm.volume=+$('vol').value; $('trackInfo').textContent=''; if(wantMusic) bgm.play().catch(()=>{}); }
bgm.addEventListener('error',()=>{ if(bgm.getAttribute('src')) $('trackInfo').textContent='File lagu tidak ditemukan: '+bgm.getAttribute('src'); });
function toggleMusic(){
  wantMusic=!wantMusic; $('playBtn').textContent=wantMusic?'⏸ Jeda':'▶ Putar';
  if(!wantMusic){ bgm.pause(); return; }
  const go=()=>bgm.play().catch(()=>{ bgm.load(); bgm.play().catch(()=>{ wantMusic=false; $('playBtn').textContent='▶ Putar'; $('trackInfo').textContent='Lagu gagal diputar. Cek nama/format file (disarankan .mp3) dan jalankan lewat server lokal.'; }); });
  if(bgm.error) bgm.load();   // pulihkan jika elemen audio sempat error
  go();
}
// matikan tombol unduh/cast bawaan browser pada pemutar
bgm.setAttribute('controlsList','nodownload noplaybackrate'); bgm.disableRemotePlayback=true; bgm.oncontextmenu=e=>e.preventDefault();
if('mediaSession' in navigator){ ['play','pause','stop','seekbackward','seekforward','previoustrack','nexttrack'].forEach(a=>{ try{ navigator.mediaSession.setActionHandler(a,a==='play'||a==='pause'?()=>toggleMusic():null); }catch(e){} }); }

/* ---------- 4) LOGIKA GAME ---------- */
const END={ ESCAPED:'🌅 KAMU BERHASIL KABUR! 🌅', TRAPPED:'💀 TEWAS TERKENA JEBAKAN 💀', CAUGHT:'👹 KAMU CELAKA 👹' };
const items=s=>[...keysIn(s)].map(c=>c==='A'?'🥉':'🥇').join('');
function msgFor(p,a,n){
  if(a==='RESTART') return INFO.CELL.d;
  if(n==='ESCAPED') return 'Kunci Emas berputar... KLIK! Gerbang terbuka, matahari menyambutmu!';
  if(n==='TRAPPED') return 'Kamu meraih benda berkilau itu. KLIK! Panah beracun melesat! 💀';
  if(n==='CAUGHT') return ROOMS[base(p)].kind==='monster'?'Kamu melangkah ceroboh... monster terbangun dan menerkammu!':'Kamu memaksa gerbang tanpa Kunci Emas. KLANG! Penjaga raksasa terbangun!';
  if(a==='CARI'&&keysIn(n)!==keysIn(p)) return 'Kamu menemukan '+ITEM[keysIn(n).replace(keysIn(p),'')]+'! Sekarang kamu ada di state '+n+'.';
  if(a==='KUNCI') return 'Kunci Perunggu berputar, pintu besi terbuka dan kamu masuk lebih dalam!';
  if(a==='SENYAP') return 'Kamu menyelinap pelan melewati monster yang tertidur... aman! 🤫';
  const b=base(n), m=ROOMS[b]||{};
  if(b==='GATE'&&keysIn(n).includes('B')) return 'Gerbang terkunci di depanmu, tapi kamu membawa Kunci Emas. Tekan KUNCI untuk membukanya!';
  if(m.kind==='iron'&&keysIn(n).includes('A')) return INFO[b].d+' Kamu punya Kunci Perunggu: coba KUNCI!';
  return INFO[b].d;
}
const sleep = ms => new Promise(r=>setTimeout(r,ms));
function log(t,c){ const L=$('log'); L.insertAdjacentHTML('beforeend',`<div class="${c}">${t}</div>`); L.scrollTop=L.scrollHeight; }
function say(t){ clearInterval(typer); const m=$('msg'); m.textContent=''; let i=0; typer=setInterval(()=>{ m.textContent=t.slice(0,++i); if(i>=t.length) clearInterval(typer); },14); }
function anim(c){ const h=$('hero'); h.className=''; void h.offsetWidth; h.className=c; }

function send(a){            // satu langkah DFA: δ(S, a)
  const nx=(T[S]||{})[a], prev=S;
  if(!nx){
    log(`✖ δ(${S}, ${a}) tidak terdefinisi → ditolak`,'x');
    say(`Tidak bisa ${a} di ${INFO[base(S)].n}. Aturan transisi untuk kombinasi ini tidak ada, jadi state tidak berubah.`);
    play('no'); anim('no'); explain(prev,a,null); return false;
  }
  log(`δ(${S}, ${a}) → ${nx}`,'d'); last=[S,nx,a];
  if(a!=='RESTART') hist.push(a); else { hist=[]; seen=new Set(); last=null; }
  S=nx; seen.add(S);
  if(a==='CARI'&&keysIn(nx)!==keysIn(prev)) play('key'); else if(FIN.includes(S)) play(S==='ESCAPED'?'win':'lose'); else play('step');
  anim('go'); say(msgFor(prev,a,nx)); explain(prev,a,nx); render();
  if(FIN.includes(S)){ log(`${S}: state akhir (${S==='ESCAPED'?'accepting ✔':'non-accepting ✘'})`,S==='ESCAPED'?'g':'x');
    setTimeout(()=>{ if(FIN.includes(S)) say(S==='ESCAPED'?'ESCAPED! DFA menerima string inputmu. Selamat!':'Gagal! Tekan Coba Lagi (dungeon sama) atau Dungeon Baru. Perhatikan petunjuk di tiap ruangan.'); },2300); }
  return true;
}
function newDungeon(){ if(busy) return; generate(Math.floor(Math.random()*90000)+10000); newGame(); log('🎲 Dungeon baru #'+DG.seed+' ('+DG.n+' state): tata letak, kunci, monster, dan jebakan diacak!','g'); }
function newGame(){ $('seedInfo').textContent=`🎲 Dungeon #${DG.seed} · ${DG.n} state`; S='CELL'; hist=[]; seen=new Set([S]); last=null; $('log').innerHTML=''; log('Mulai di state awal q₀ = CELL','b'); say(INFO.CELL.d); explain(null); render(); }
async function runSeq(arr,delay=1000){   // dipakai Demo & Tes String
  if(busy) return; busy=true; setLock(true);
  if(S!=='CELL'){ if(FIN.includes(S)) send('RESTART'); else newGame(); await sleep(500); }
  for(const a of arr){ if(!SIGMA.includes(a)){ log(`✖ input "${a}" tidak ada di alfabet Σ`,'x'); say(`"${a}" bukan input yang dikenal DFA ini.`); await sleep(delay); continue; } send(a); await sleep(delay); }
  busy=false; setLock(false); render();
}
function setLock(v){ document.querySelectorAll('#pad button,#hint,#auto,#strRun,#newD').forEach(b=>b.disabled=v); }

/* ---------- 5) TAMPILAN ---------- */
function explain(p,a,n){
  const E=$('explain');
  if(!p){ E.innerHTML='<div id="why">Tekan sebuah tombol! Di sini akan muncul penjelasan: <b>state lama → input → state baru</b>.</div>'; return; }
  const why=!n?'':n in {ESCAPED:1,TRAPPED:1,CAUGHT:1}?(n==='ESCAPED'?'State akhir DITERIMA (accepting state). DFA menerima string inputmu!':'State akhir GAGAL: tidak ada transisi keluar kecuali RESTART.'):
    keysIn(n)!==keysIn(p)?'Kamu mendapat kunci, jadi DFA pindah ke state "versi membawa kunci". Begitulah DFA mengingat sesuatu: lewat state.':base(n)!==base(p)?'Pindah ruangan.':'Tetap di ruangan yang sama, tapi state berubah.';
  E.innerHTML=`<div class="ex q1"><small>state lama</small>${p}</div><span class="arr">➜</span><div class="ex a"><small>input</small>${IN[a][0]} ${a}</div><span class="arr">➜</span>`+
   (n?`<div class="ex q2"><small>state baru</small>${n}</div><div id="why">δ(${p}, ${a}) = ${n}.<br>${why}</div>`
      :`<div class="ex bad"><small>state baru</small>✖ tidak ada</div><div id="why">δ(${p}, ${a}) tidak terdefinisi. Di DFA, input tanpa aturan ditolak (state tetap ${p}).</div>`);
}
function render(){
  const r=INFO[base(S)], isF=FIN.includes(S);
  $('scene').style.background=`linear-gradient(${r.bg[0]},${r.bg[1]})`;
  $('room').textContent=r.n; $('art').textContent=r.art;
  const mon=(ROOMS[base(S)]||{}).kind==='monster';
  $('hero').textContent = S==='ESCAPED'?'🥳':isF?'😵':'🧙';
  $('art').textContent = mon&&!isF ? '👾'+r.art : r.art;
  $('hud').textContent = `${items(S)||'✋ Tanpa kunci'} · q = ${S}`;
  const fx=$('fx'); fx.className=isF?(S==='ESCAPED'?'win':'lose'):''; fx.textContent=isF?END[S]:'';
  $('chips').innerHTML=Q.map(q=>`<span class="chip ${FIN.includes(q)?'f':''} ${q===S?'on':''}">${q}</span>`).join('');
  $('pad').innerHTML=SIGMA.map(a=>`<button data-a="${a}" ${isF||busy?'disabled':''}>${IN[a][0]} ${a}<b>${IN[a][1]}</b></button>`).join('');
  $('restart').disabled=!isF||busy;
  // misi
  const ks=[...seen].map(keysIn).join(''), gotA=ks.includes('A'), gotB=ks.includes('B');
  [gotA,gotB,S==='ESCAPED'].forEach((d,i)=>$('m'+(i+1)).className='mis '+(d?'done':''));
  const nowIdx=!gotA?1:!gotB?2:S==='ESCAPED'?0:3; if(nowIdx) $('m'+nowIdx).classList.add('now');
  $('word').innerHTML=`<span class="b">w =</span> ${hist.join(' · ')||'ε (kosong)'}<br>`+(isF?(S==='ESCAPED'?'<span class="g">w ∈ L(M) → DITERIMA ✔</span>':'<span class="x">w ∉ L(M) → DITOLAK ✘</span>'):`<span class="b">|w| = ${hist.length} · belum di state akhir</span>`);
  drawGraph(); drawTable();
}
function drawGraph(){
  let e='',n='',st=''; const grp={}, BAD=['CAUGHT','TRAPPED'];
  Q.forEach(a=>Object.entries(T[a]).forEach(([i,b])=>{ if(i!=='RESTART'&&!BAD.includes(b)) (grp[a+'>'+b]=grp[a+'>'+b]||[]).push(i); }));
  Object.entries(grp).forEach(([k,ins])=>{
    const [a,b]=k.split('>'),[x1,y1]=P[a],[x2,y2]=P[b],dx=x2-x1,dy=y2-y1,L=Math.hypot(dx,dy),ux=dx/L,uy=dy/L,off=grp[b+'>'+a]?24:0;
    const sx=x1+ux*27,sy=y1+uy*27,ex=x2-ux*32,ey=y2-uy*32,cx=(x1+x2)/2-uy*off*1.6,cy=(y1+y2)/2+ux*off*1.6;
    const out=a===S&&!FIN.includes(S), ls=last&&last[0]===a&&last[1]===b;
    e+=`<path class="ed ${out?'out':''} ${ls?'last':''}" d="M${sx} ${sy} Q${cx} ${cy} ${ex} ${ey}" marker-end="url(#${out?'ag':'a'})"/><text class="el ${out?'out':''}" x="${.25*sx+.5*cx+.25*ex}" y="${.25*sy+.5*cy+.25*ey-4}">${ins.map(i=>IN[i][1]).join(' ')}</text>`;
  });
  // jalur gagal digambar sebagai "ujung pendek" ke ikon 💀/👹 di samping ruangan (supaya peta tidak berantakan)
  Q.forEach(q=>{ if(FIN.includes(q)||q==='CELL') return; const [x,y]=P[q], pos=ROOMS[base(q)].pos, v=pos[0]<0?[-1,0]:pos[0]===0?[1,0]:[0,-1];
    Object.entries(T[q]).forEach(([i,b])=>{ if(!BAD.includes(b)) return;
      const out=q===S, ls=last&&last[0]===q&&last[1]===b, ex=x+v[0]*66, ey=y+v[1]*58;
      st+=`<path class="ed bad ${out?'out':''} ${ls?'last':''}" d="M${x+v[0]*24} ${y+v[1]*24} L${x+v[0]*44} ${y+v[1]*40}" marker-end="url(#${out?'ag':'ar'})"/><text class="stub" x="${ex}" y="${ey+6}">${b==='CAUGHT'?'👹':'💀'}</text><text class="el ${out?'out':''}" x="${x+v[0]*36+(v[0]?0:16)}" y="${y+v[1]*30-(v[0]?8:0)}">${IN[i][1]}</text>`; }); });
  Q.forEach(q=>{ const [x,y]=P[q],f=FIN.includes(q),c=q===S?'cur':seen.has(q)?'vis':'', it=items(q);
    n+=`<g class="nd ${c} ${f?'fin':''}">${f?`<circle class="o" cx="${x}" cy="${y}" r="30" stroke="${q==='ESCAPED'?'#3ddc84':'#ff5a5f'}"/>`:''}<circle class="m" cx="${x}" cy="${y}" r="25"/><text class="em" x="${x}" y="${y+9}">${q==='CELL'?'⛓️':INFO[base(q)].em}</text><text class="nm" x="${x}" y="${y+46}">${q}</text></g>`; });
  const mk=(id,col)=>`<marker id="${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto"><path d="M0 0L10 5L0 10z" fill="${col}"/></marker>`;
  const bands=[['✋ TANPA KUNCI',0],['🥉 PUNYA KUNCI PERUNGGU',1],['🥉🥇 PUNYA DUA KUNCI',2]].map(([t,i])=>`<rect class="band" x="${20+360*i}" y="4" width="350" height="582" rx="14"/><text class="bt" x="${195+360*i}" y="26">${t}</text>`).join('');
  $('graph').innerHTML=`<defs>${mk('a','#7a73b0')}${mk('ag','#ffc857')}${mk('ar','#ff5a5f')}</defs>${bands}<text class="bt" x="1160" y="26" style="fill:#7a73b0">AKHIR</text>`+e+st+n;
}
function drawTable(){
  const cols=[...SIGMA,'RESTART'];
  const rows=Q.map(q=>`<tr class="${q===S?'cur':''}"><td class="q">${q==='CELL'?'→ ':''}${FIN.includes(q)?'* ':''}${q}</td>${cols.map(a=>T[q][a]?`<td class="${q===S?'cur':''}">${T[q][a]}</td>`:'<td class="no">—</td>').join('')}</tr>`).join('');
  $('tt').innerHTML=`<table><tr><th>State</th>${cols.map(a=>`<th>${IN[a][1]} ${a}</th>`).join('')}</tr>${rows}</table>
  <p class="tiny">M = (Q, Σ, δ, q₀, F)<br>|Q| = ${Q.length} state · Σ = {${cols.join(', ')}}<br>q₀ = CELL · F = {ESCAPED}<br>→ awal · * akhir · — tidak terdefinisi (ditolak)<br>Akhiran _A = membawa Kunci Perunggu, _AB = membawa dua kunci.</p>`;
}

/* ---------- 6) EVENT ---------- */
$('pad').addEventListener('click',ev=>{ const b=ev.target.closest('button'); if(b&&!b.disabled&&!busy) send(b.dataset.a); });
$('restart').onclick=()=>{ if(FIN.includes(S)&&!busy){ send('RESTART'); render(); } };
$('hint').onclick=()=>{ const ok=Object.keys(T[S]); log(`💡 Input valid di ${S}: ${ok.join(', ')}`,'b');
  document.querySelectorAll('#pad button').forEach(b=>{ if(ok.includes(b.dataset.a)){ b.classList.add('hint'); setTimeout(()=>b.classList.remove('hint'),2200); } }); };
$('auto').onclick=()=>{ say('Demo dimulai! Perhatikan state berpindah di peta.'); runSeq(WIN_PATH,1400); };
$('strRun').onclick=()=>runSeq($('strIn').value.toUpperCase().split(/[\s,·]+/).filter(Boolean),1000);
$('newD').onclick=newDungeon;
$('sfxBtn').onclick=()=>{ sfxOn=!sfxOn; $('sfxBtn').textContent=sfxOn?'🔊 Efek: ON':'🔇 Efek: OFF'; };
$('playBtn').onclick=toggleMusic;
sel.onchange=()=>loadTrack(+sel.value);
$('vol').oninput=e=>{ bgm.volume=+e.target.value; };
const KEY={ArrowUp:'MAJU',ArrowLeft:'KIRI',ArrowRight:'KANAN',ArrowDown:'MUNDUR',c:'CARI',k:'KUNCI',s:'SENYAP'};
document.addEventListener('keydown',e=>{ if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT'||busy) return;
  const k=e.key.length===1?e.key.toLowerCase():e.key;
  if(k==='n'){ newDungeon(); return; }
  if(k==='r'){ if(FIN.includes(S)) $('restart').click(); return; }
  const a=KEY[k]; if(a&&!FIN.includes(S)){ e.preventDefault(); send(a); } });

fillTracks(); loadTrack(0); generate(Math.floor(Math.random()*90000)+10000); newGame();
