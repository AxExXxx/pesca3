/* ---------- ELEMENTOS ---------- */
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreEl = document.getElementById("score");
const rodEl   = document.getElementById("rodLevel");
const livesEl = document.getElementById("lives");
const levelEl = document.getElementById("level");

const rodsContainer = document.getElementById("rodsContainer");
const fishListEl    = document.getElementById("fishList");

const overlay       = document.getElementById("overlay");
const overlayTitle  = document.getElementById("overlayTitle");
const overlayBtn    = document.getElementById("overlayBtn");
const musicBtn      = document.getElementById("musicBtn");

/* ---------- CANVAS FIT ---------- */
function fitCanvas(){
  const rect = canvas.parentElement.getBoundingClientRect();
  canvas.width = Math.floor(rect.width);
  canvas.height = 540;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

/* ---------- ESTADO ---------- */
let score = 0;
let lives = 3;
let rodLevel = 1;            // 1..6
let currentLevel = 1;
const MAX_LEVELS = 5;
let paused = false;

let pressed = false;
let pointerX = canvas.width/2;

/* ---------- ZONA DE SEGURIDAD ---------- */
const SAFETY_ZONE_HEIGHT = 70; // píxeles desde la superficie: no hay colisiones
// se dibuja visualmente en el canvas (franja semi-transparente + línea discontinua)

/* ---------- CAÑAS (con skins) ---------- */
const rodStats = [
  { name:"Caña 1 (Básica)", speed: 4,   length: 60,  skin: {color:"#0b1630", tip:"#0b1630"} },
  { name:"Caña 2 Azul",     speed: 5.5, length: 80,  skin: {color:"#1249c6", tip:"#1b63ff"} },
  { name:"Caña 3 Verde",    speed: 7,   length: 100, skin: {color:"#0e7a3d", tip:"#19b361"} },
  { name:"Caña 4 Roja",     speed: 8.5, length: 125, skin: {color:"#9b1c1c", tip:"#e43d3d"} },
  { name:"Caña 5 Dorada",   speed: 10,  length: 145, skin: {color:"#8a6a0b", tip:"#f2c94c"} },
  { name:"Caña 6 Mítica",   speed: 11.5,length: 165, skin: {color:"#5b2ca0", tip:"#c084fc"} }
];
const shopPrices = [2000, 5000, 10000, 15000, 20000];

/* ---------- NIVELES ---------- */
const LEVELS = [
  { fishCount:14, fishSpeedMul:1.00, fishValueMul:1.00, bombs:4, bombSpeed:1.6 },
  { fishCount:16, fishSpeedMul:1.20, fishValueMul:1.10, bombs:5, bombSpeed:1.85},
  { fishCount:18, fishSpeedMul:1.35, fishValueMul:1.20, bombs:6, bombSpeed:2.05},
  { fishCount:20, fishSpeedMul:1.55, fishValueMul:1.35, bombs:7, bombSpeed:2.25},
  { fishCount:22, fishSpeedMul:1.75, fishValueMul:1.50, bombs:8, bombSpeed:2.45}
];

/* ---------- PECES ---------- */
const fishTypes = [
  { name:"Sardina",   color:"#ffe66e", value: 100, speed:1.5, size:15, diff:"Fácil"   },
  { name:"Trucha",    color:"#7fffa3", value: 300, speed:1.9, size:17, diff:"Media"   },
  { name:"Dorado",    color:"#ff9aa2", value: 500, speed:2.2, size:18, diff:"Difícil" },
  { name:"Atún",      color:"#8bb8ff", value: 800, speed:2.6, size:19, diff:"Difícil" },
  { name:"Legendario",color:"#d7b3ff", value:1200, speed:3.0, size:20, diff:"Muy Difícil" }
];

let fishes = [];
let bombs  = [];

/* ---------- SPAWNS ---------- */
function spawnFishesForLevel(){
  const cfg = LEVELS[currentLevel-1];
  fishes = [];
  for (let i=0; i<cfg.fishCount; i++){
    const t = fishTypes[Math.floor(Math.random()*fishTypes.length)];
    const dir = Math.random()<0.5 ? -1 : 1;
    const y = SAFETY_ZONE_HEIGHT + 20 + Math.random()*(canvas.height - 150 - SAFETY_ZONE_HEIGHT);
    const x = dir<0 ? canvas.width + 40 : -40;
    const speed = (t.speed * cfg.fishSpeedMul) * dir;
    const size = Math.max(12, Math.round(t.size - (currentLevel-1)));
    fishes.push({ t, x, y, dir, vx: speed, wobble: Math.random()*6.28, size, caught:false });
  }
}
function spawnBombsForLevel(){
  const cfg = LEVELS[currentLevel-1];
  bombs = [];
  for (let i=0;i<cfg.bombs;i++){
    bombs.push({
      x: Math.random()*canvas.width,
      y: SAFETY_ZONE_HEIGHT + 30 + Math.random()*(canvas.height-170 - SAFETY_ZONE_HEIGHT),
      speed: cfg.bombSpeed
    });
  }
}

/* ---------- INPUT ---------- */
function setPressed(v){ pressed = v; }
function setPointerX(clientX){
  const r = canvas.getBoundingClientRect();
  pointerX = Math.max(0, Math.min(canvas.width, clientX - r.left));
}
canvas.addEventListener('mousedown', e => { setPressed(true); setPointerX(e.clientX); });
canvas.addEventListener('mouseup',   () => setPressed(false));
canvas.addEventListener('mousemove', e => setPointerX(e.clientX));
canvas.addEventListener('mouseleave',() => setPressed(false));
canvas.addEventListener('touchstart', e => { setPressed(true); setPointerX(e.touches[0].clientX); }, {passive:true});
canvas.addEventListener('touchmove', e => setPointerX(e.touches[0].clientX), {passive:true});
canvas.addEventListener('touchend',  () => setPressed(false));

/* ---------- TIENDA ---------- */
function renderShop(){
  rodsContainer.innerHTML = "";
  for (let i = 1; i < rodStats.length; i++) {
    const price = shopPrices[i-1];
    const bought = rodLevel > i;
    const nextUp = rodLevel === i;

    const item = document.createElement("div");
    item.className = "rodItem";
    item.innerHTML = `
      <div class="meta">
        <div><strong>${rodStats[i].name}</strong></div>
        <div class="price">${price} pts</div>
        <div style="font-size:.85rem; opacity:.85">Vel: ${rodStats[i].speed} • Largo: ${rodStats[i].length}</div>
      </div>
    `;
    const btn = document.createElement("button");
    btn.textContent = bought ? "Comprada ✓" : "Comprar";
    btn.disabled = bought || !nextUp || score < price;

    btn.addEventListener('click', ()=>{
      if (btn.disabled) return;
      score -= price;
      rodLevel++;
      updateHUD();
      renderShop();
    });

    item.appendChild(btn);
    rodsContainer.appendChild(item);
  }
}

/* ---------- TABLA DE PECES ---------- */
function renderFishTable(){
  fishListEl.innerHTML = "";
  fishTypes.forEach(ft=>{
    const c = document.createElement('canvas');
    c.width = 72; c.height = 32; const cx = c.getContext('2d');
    drawFishIcon(cx,36,16, ft.color);
    const row = document.createElement('div');
    row.className = 'fishRow';
    row.innerHTML = `
      <div class="left">
        <img class="fishIcon" src="${c.toDataURL()}" alt="pez"/>
        <div>
          <div><strong>${ft.name}</strong></div>
          <div style="font-size:.85rem; opacity:.8">${ft.diff}</div>
        </div>
      </div>
      <div><strong>${ft.value}</strong> pts</div>
    `;
    fishListEl.appendChild(row);
  });
}
function drawFishIcon(cx, x, y, color){
  cx.save();
  cx.translate(x,y);
  cx.fillStyle = color;
  cx.beginPath(); cx.ellipse(0,0, 18,10,0,0,Math.PI*2); cx.fill();
  cx.beginPath(); cx.moveTo(-18,0); cx.lineTo(-28,-8); cx.lineTo(-28,8); cx.closePath(); cx.fill();
  cx.fillStyle="#fff"; cx.beginPath(); cx.arc(8,-3,2.8,0,Math.PI*2); cx.fill();
  cx.fillStyle="#111"; cx.beginPath(); cx.arc(9,-3,1.4,0,Math.PI*2); cx.fill();
  cx.restore();
}

/* ---------- HUD ---------- */
function updateHUD(){
  scoreEl.textContent = score;
  rodEl.textContent   = rodLevel;
  livesEl.textContent = lives;
  levelEl.textContent = currentLevel;
}

/* ---------- AGUA ---------- */
const waves = [
  {amp:12, len:180, spd:0.015, phase:0},
  {amp:7,  len:90,  spd:0.028, phase:Math.PI/2},
  {amp:4,  len:45,  spd:0.04,  phase:Math.PI}
];
function drawWater(t){
  const g = ctx.createLinearGradient(0,0,0,canvas.height);
  g.addColorStop(0,'#2aa1ff'); g.addColorStop(1,'#0b4f90');
  ctx.fillStyle = g; ctx.fillRect(0,0,canvas.width,canvas.height);

  // superficie
  ctx.beginPath();
  for (let x=0;x<=canvas.width;x+=8){
    let y=18; for(const w of waves){ y+= w.amp*Math.sin((x/w.len)+w.phase); }
    if(x===0) ctx.moveTo(0,y); else ctx.lineTo(x,y);
  }
  ctx.lineTo(canvas.width,0); ctx.lineTo(0,0); ctx.closePath();
  ctx.fillStyle='rgba(255,255,255,.18)'; ctx.fill();
  waves.forEach(w=>w.phase+=w.spd);

  // zona de seguridad (visual)
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, 0, canvas.width, SAFETY_ZONE_HEIGHT);

  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.setLineDash([6,6]);
  ctx.beginPath(); ctx.moveTo(0, SAFETY_ZONE_HEIGHT); ctx.lineTo(canvas.width, SAFETY_ZONE_HEIGHT); ctx.stroke();
  ctx.setLineDash([]);
}

/* ---------- PECES (dib y update) ---------- */
function drawFish(f){
  const s=f.size;
  ctx.save(); ctx.translate(f.x,f.y);
  const flip = f.dir<0 ? -1 : 1; ctx.scale(flip,1);

  ctx.fillStyle = f.t.color; ctx.beginPath(); ctx.ellipse(0,0, s*1.9, s, 0, 0, Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-s*1.9,0); ctx.lineTo(-s*2.6,-s*0.9); ctx.lineTo(-s*2.6,s*0.9); ctx.closePath(); ctx.fill();

  const shine = ctx.createLinearGradient(-s,0,s,0);
  shine.addColorStop(0,'rgba(255,255,255,0)'); shine.addColorStop(0.5,'rgba(255,255,255,.35)'); shine.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle = shine; ctx.beginPath(); ctx.ellipse(0,-s*0.2, s*1.6, s*0.55, 0, 0, Math.PI*2); ctx.fill();

  ctx.fillStyle="#fff"; ctx.beginPath(); ctx.arc(s*0.9,-s*0.25, s*0.25,0,Math.PI*2); ctx.fill();
  ctx.fillStyle="#111"; ctx.beginPath(); ctx.arc(s*0.95,-s*0.25, s*0.13,0,Math.PI*2); ctx.fill();
  ctx.restore();
}
function updateFishes(){
  for (const f of fishes){
    if (f.caught) continue;
    f.wobble += 0.02 + Math.abs(f.vx)*0.01;
    f.y += Math.sin(f.wobble) * 0.6;
    f.x += f.vx;
    if ((f.dir>0 && f.x > canvas.width+50) || (f.dir<0 && f.x < -50)){
      f.dir *= -1; f.vx *= -1;
      f.y = SAFETY_ZONE_HEIGHT + 20 + Math.random()*(canvas.height-150 - SAFETY_ZONE_HEIGHT);
    }
  }
}

/* ---------- BOMBAS ---------- */
function drawBomb(b){ ctx.fillStyle="#000"; ctx.beginPath(); ctx.arc(b.x,b.y,14,0,Math.PI*2); ctx.fill(); ctx.fillStyle="red"; ctx.fillRect(b.x-3,b.y-22,6,12); }
function updateBombs(){ for (const b of bombs){ b.x += b.speed; if (b.x > canvas.width+20){ b.x = -20; b.y = SAFETY_ZONE_HEIGHT + 30 + Math.random()*(canvas.height-170 - SAFETY_ZONE_HEIGHT); } } }

/* ---------- ANZUELO (skins) ---------- */
const hook = { x: canvas.width/2, y: 0, vy: 0 };
function updateHook(){
  hook.x += (pointerX - hook.x) * 0.18;
  const stat = rodStats[rodLevel-1];
  const targetVy = pressed ? stat.speed : -stat.speed;
  hook.vy += (targetVy - hook.vy) * 0.35;
  hook.y = Math.max(0, Math.min(hook.y + hook.vy, canvas.height - stat.length));
}
function drawHook(){
  const stat = rodStats[rodLevel-1];
  ctx.strokeStyle = "rgba(230,242,255,.95)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(hook.x,0); ctx.lineTo(hook.x,hook.y); ctx.stroke();

  ctx.fillStyle = stat.skin.color;
  ctx.fillRect(hook.x - 3, hook.y, 6, stat.length);

  ctx.fillStyle = stat.skin.tip;
  ctx.beginPath();
  ctx.arc(hook.x, hook.y + stat.length, 8 + (rodLevel>4?2:0), 0, Math.PI*2); ctx.fill();
  if (rodLevel >= 5){ ctx.beginPath(); ctx.moveTo(hook.x-10, hook.y + stat.length - 6); ctx.lineTo(hook.x-18, hook.y + stat.length); ctx.lineTo(hook.x-10, hook.y + stat.length + 6); ctx.closePath(); ctx.fill(); }
}

/* ---------- COLISIONES (RESPETANDO ZONA SEGURA) ---------- */
const sparks = [];
function spawnSpark(x,y){ for (let i=0;i<10;i++) sparks.push({x,y,vx:(Math.random()*2-1)*2, vy:(Math.random()*2-1)*2, life:22}); }
function updateSparks(){ for (let i=sparks.length-1;i>=0;i--){ const p=sparks[i]; p.x+=p.vx; p.y+=p.vy; p.vx*=0.95; p.vy*=0.95; p.life--; if(p.life<=0) sparks.splice(i,1); } }
function drawSparks(){ ctx.save(); for (const p of sparks){ ctx.globalAlpha = Math.max(0,p.life/22); ctx.fillStyle="#fff"; ctx.fillRect(p.x,p.y,2,2);} ctx.restore(); }

function checkCatch(){
  // Si el anzuelo está dentro de la zona segura -> NO detectar colisiones
  if (hook.y < SAFETY_ZONE_HEIGHT) return;

  const stat = rodStats[rodLevel-1];
  const hx = hook.x, hy1 = hook.y, hy2 = hook.y + stat.length;

  // peces
  for (const f of fishes){
    if (f.caught) continue;
    const hitX = (hx > f.x - f.size*2 && hx < f.x + f.size*2);
    const hitY = (hy2 > f.y - f.size && hy1 < f.y + f.size);
    if (hitX && hitY){
      f.caught = true;
      const cfg = LEVELS[currentLevel-1];
      score += Math.round(f.t.value * cfg.fishValueMul);
      updateHUD();
      renderShop();
      spawnSpark(f.x, f.y);
    }
  }

  // bombas
  for (const b of bombs){
    const hitX = (hx > b.x - 14 && hx < b.x + 14);
    const hitY = (hy2 > b.y - 14 && hy1 < b.y + 14);
    if (hitX && hitY){
      lives -= 1; updateHUD(); b.x = -30;
      if (lives <= 0){ showOverlay("💀 Game Over", "Reintentar", resetGame); }
    }
  }
}

/* ---------- NIVELES / OVERLAY ---------- */
function initLevel(n){
  currentLevel = n;
  levelEl.textContent = currentLevel;
  spawnFishesForLevel();
  spawnBombsForLevel();
  hook.y = 0; hook.vy = 0;
  paused = false;
}
function levelCompleted(){
  if (currentLevel < MAX_LEVELS){
    showOverlay(`✅ Nivel ${currentLevel} Completado`, "Siguiente nivel", ()=>{
      // reset vidas al pasar nivel
      lives = 3; updateHUD();
      initLevel(currentLevel+1);
    });
  } else {
    showOverlay("🏆 ¡Has completado los 5 niveles!", "Jugar de nuevo", resetGame);
  }
}
function showOverlay(title, buttonText, onClick){
  paused = true;
  overlayTitle.textContent = title;
  overlayBtn.textContent = buttonText;
  overlay.classList.remove("hidden");
  overlayBtn.onclick = ()=>{
    overlay.classList.add("hidden");
    onClick();
  };
}
function resetGame(){
  score = 0; lives = 3; rodLevel = 1;
  updateHUD(); renderShop();
  initLevel(1);
}

/* ---------- LOOP ---------- */
function loop(){
  drawWater(performance.now());
  if (!paused){
    updateHook();
    updateFishes();
    updateBombs();
    checkCatch();
    updateSparks();
  }
  for (const f of fishes){ if (!f.caught) drawFish(f); }
  for (const b of bombs) drawBomb(b);
  drawHook();
  drawSparks();

  if (!paused && fishes.every(f=>f.caught)){
    levelCompleted();
  }
  requestAnimationFrame(loop);
}

/* ---------- START ---------- */
function start(){
  renderShop();
  renderFishTable();
  updateHUD();
  initLevel(1);
  loop();
}
start();

/* ---------- RENDER SHOP & FISH TABLE ---------- */
function renderShop(){
  rodsContainer.innerHTML = "";
  for (let i = 1; i < rodStats.length; i++) {
    const price = shopPrices[i-1];
    const bought = rodLevel > i;
    const nextUp = rodLevel === i;

    const item = document.createElement("div");
    item.className = "rodItem";
    item.innerHTML = `
      <div class="meta">
        <div><strong>${rodStats[i].name}</strong></div>
        <div class="price">${price} pts</div>
        <div style="font-size:.85rem; opacity:.85">Vel: ${rodStats[i].speed} • Largo: ${rodStats[i].length}</div>
      </div>
    `;
    const btn = document.createElement("button");
    btn.textContent = bought ? "Comprada ✓" : "Comprar";
    btn.disabled = bought || !nextUp || score < price;

    btn.addEventListener('click', ()=>{
      if (btn.disabled) return;
      score -= price;
      rodLevel++;
      updateHUD();
      renderShop();
    });

    item.appendChild(btn);
    rodsContainer.appendChild(item);
  }
}

function renderFishTable(){
  fishListEl.innerHTML = "";
  fishTypes.forEach(ft=>{
    const c = document.createElement('canvas'); c.width=72; c.height=32; const cx=c.getContext('2d');
    drawFishIcon(cx,36,16,ft.color);
    const row = document.createElement('div');
    row.className = 'fishRow';
    row.innerHTML = `
      <div class="left">
        <img class="fishIcon" src="${c.toDataURL()}" alt="pez"/>
        <div>
          <div><strong>${ft.name}</strong></div>
          <div style="font-size:.85rem; opacity:.8">${ft.diff}</div>
        </div>
      </div>
      <div><strong>${ft.value}</strong> pts</div>
    `;
    fishListEl.appendChild(row);
  });
}

/* ---------- YOUTUBE: MÚSICA ---------- */
// API ready callback
let player, musicOn=false;
window.onYouTubeIframeAPIReady = function(){
  player = new YT.Player('player', {
    height: '0', width: '0',
    videoId: 'xkUyIYfmTmg',
    playerVars: { 'playsinline': 1, 'loop': 1, 'playlist': 'xkUyIYfmTmg' }
  });
};
musicBtn.addEventListener('click', ()=>{
  if (!player) return;
  if (!musicOn){ player.playVideo(); musicOn=true; musicBtn.textContent="⏸️ Pausar música"; }
  else { player.pauseVideo(); musicOn=false; musicBtn.textContent="🎵 Reproducir música"; }
});

/* ---------- UTIL: DRAW ICON ---------- */
function drawFishIcon(cx,x,y,color){
  cx.save(); cx.translate(x,y); cx.fillStyle=color; cx.beginPath(); cx.ellipse(0,0,18,10,0,0,Math.PI*2); cx.fill();
  cx.beginPath(); cx.moveTo(-18,0); cx.lineTo(-28,-8); cx.lineTo(-28,8); cx.closePath(); cx.fill();
  cx.fillStyle="#fff"; cx.beginPath(); cx.arc(8,-3,2.8,0,Math.PI*2); cx.fill(); cx.fillStyle="#111"; cx.beginPath(); cx.arc(9,-3,1.4,0,Math.PI*2); cx.fill();
  cx.restore();
}

/* ---------- FIN DEL ARCHIVO ---------- */
