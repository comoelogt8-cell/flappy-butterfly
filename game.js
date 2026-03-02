const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const bestScoreEl = document.getElementById("best-score");
const statusLineEl = document.getElementById("status-line");

const STORAGE_KEY = "flappy-butterfly-best";
const state = {
  mode: "start",
  score: 0,
  best: Number.parseInt(localStorage.getItem(STORAGE_KEY) || "0", 10) || 0,
  lastTime: 0,
  pipes: [],
  pipeTimer: 0,
  clouds: [],
  flowers: [],
  sparkleOffset: 0,
  butterfly: null
};

const world = {
  width: canvas.width,
  height: canvas.height,
  gravity: 1120,
  flapForce: -360,
  scrollSpeed: 160,
  pipeGap: 170,
  pipeWidth: 76,
  pipeSpacing: 250,
  floorHeight: 94
};

function syncScores() {
  scoreEl.textContent = String(state.score);
  bestScoreEl.textContent = String(state.best);
}

function setStatus(text) {
  statusLineEl.textContent = text;
}

function resizeCanvas() {
  const ratio = 2 / 3;
  const maxWidth = Math.min(window.innerWidth - 20, 520);
  const maxHeight = window.innerHeight - 180;
  let width = Math.min(maxWidth, maxHeight * ratio);
  width = Math.max(280, width);

  canvas.style.width = `${width}px`;
  canvas.style.height = `${width / ratio}px`;
}

function createClouds() {
  state.clouds = Array.from({ length: 6 }, (_, index) => ({
    x: (index / 6) * world.width,
    y: 70 + (index % 3) * 70,
    size: 26 + (index % 4) * 8,
    speed: 10 + (index % 3) * 6
  }));
}

function createFlowers() {
  state.flowers = Array.from({ length: 9 }, (_, index) => ({
    x: (index / 9) * world.width + 18,
    size: 14 + (index % 3) * 8,
    petal: ["#ff8aa1", "#ffd166", "#ff9ff0"][index % 3]
  }));
}

function resetButterfly() {
  state.butterfly = {
    x: world.width * 0.3,
    y: world.height * 0.42,
    vy: 0,
    rotation: 0,
    wingPhase: 0,
    radius: 18
  };
}

function resetGame(mode = "start") {
  state.mode = mode;
  state.score = 0;
  state.pipes = [];
  state.pipeTimer = 0;
  state.sparkleOffset = 0;
  resetButterfly();
  syncScores();

  if (mode === "start") {
    setStatus("Tap, click, or press Space to start.");
  } else if (mode === "playing") {
    setStatus("Flap through the gaps.");
  }
}

function startGame() {
  resetGame("playing");
  flap();
}

function flap() {
  if (state.mode === "start") {
    startGame();
    return;
  }

  if (state.mode === "gameover") {
    resetGame("playing");
    flap();
    return;
  }

  if (state.mode !== "playing") {
    return;
  }

  state.butterfly.vy = world.flapForce;
  state.butterfly.wingPhase += 0.9;
}

function spawnPipe() {
  const minTop = 90;
  const maxTop = world.height - world.floorHeight - world.pipeGap - 120;
  const topHeight = minTop + Math.random() * (maxTop - minTop);

  state.pipes.push({
    x: world.width + world.pipeWidth,
    topHeight,
    scored: false
  });
}

function gameOver() {
  state.mode = "gameover";
  if (state.score > state.best) {
    state.best = state.score;
    localStorage.setItem(STORAGE_KEY, String(state.best));
    syncScores();
  }
  setStatus("Game over. Tap, click, or press Space to restart.");
}

function update(delta) {
  state.sparkleOffset += delta * 24;

  for (const cloud of state.clouds) {
    cloud.x -= cloud.speed * delta;
    if (cloud.x < -80) {
      cloud.x = world.width + Math.random() * 70;
    }
  }

  if (state.mode === "start") {
    state.butterfly.wingPhase += delta * 8;
    state.butterfly.y = world.height * 0.42 + Math.sin(state.sparkleOffset * 0.08) * 10;
    return;
  }

  if (state.mode !== "playing") {
    state.butterfly.rotation = Math.min(state.butterfly.rotation + delta * 2.6, 1.2);
    return;
  }

  const b = state.butterfly;
  b.vy += world.gravity * delta;
  b.y += b.vy * delta;
  b.rotation = Math.max(-0.7, Math.min(1.15, b.vy / 420));
  b.wingPhase += delta * (14 + Math.max(0, -b.vy * 0.02));

  state.pipeTimer += delta * world.scrollSpeed;
  if (state.pipeTimer >= world.pipeSpacing) {
    state.pipeTimer = 0;
    spawnPipe();
  }

  for (const pipe of state.pipes) {
    pipe.x -= world.scrollSpeed * delta;

    if (!pipe.scored && pipe.x + world.pipeWidth < b.x) {
      pipe.scored = true;
      state.score += 1;
      if (state.score > state.best) {
        state.best = state.score;
        localStorage.setItem(STORAGE_KEY, String(state.best));
      }
      syncScores();
    }

    const inPipeX = b.x + b.radius > pipe.x && b.x - b.radius < pipe.x + world.pipeWidth;
    const hitsTop = b.y - b.radius < pipe.topHeight;
    const hitsBottom = b.y + b.radius > pipe.topHeight + world.pipeGap;
    if (inPipeX && (hitsTop || hitsBottom)) {
      gameOver();
    }
  }

  state.pipes = state.pipes.filter((pipe) => pipe.x + world.pipeWidth > -30);

  const floorY = world.height - world.floorHeight;
  if (b.y + b.radius >= floorY || b.y - b.radius <= 0) {
    gameOver();
  }
}

function drawRoundedRect(x, y, width, height, radius, fill) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawCloud(cloud) {
  ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
  ctx.beginPath();
  ctx.arc(cloud.x, cloud.y, cloud.size, 0, Math.PI * 2);
  ctx.arc(cloud.x + cloud.size * 0.9, cloud.y + 2, cloud.size * 0.8, 0, Math.PI * 2);
  ctx.arc(cloud.x - cloud.size * 0.8, cloud.y + 8, cloud.size * 0.72, 0, Math.PI * 2);
  ctx.fill();
}

function drawFlower(x, y, size, petal) {
  ctx.save();
  ctx.translate(x, y);
  for (let i = 0; i < 6; i += 1) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.ellipse(0, size * 0.55, size * 0.4, size * 0.8, 0, 0, Math.PI * 2);
    ctx.fillStyle = petal;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.34, 0, Math.PI * 2);
  ctx.fillStyle = "#fff6b2";
  ctx.fill();
  ctx.restore();
}

function drawButterfly() {
  const b = state.butterfly;
  const wingSwing = 0.45 + Math.sin(b.wingPhase) * 0.22;

  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.rotation);

  ctx.strokeStyle = "rgba(79, 47, 19, 0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.quadraticCurveTo(4, -22, 8, -24);
  ctx.moveTo(0, -10);
  ctx.quadraticCurveTo(-4, -22, -8, -24);
  ctx.stroke();

  const drawWing = (side) => {
    ctx.save();
    ctx.scale(side, 1);
    ctx.rotate(wingSwing * side * -0.6);

    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.bezierCurveTo(28, -42, 42, -16, 22, 6);
    ctx.bezierCurveTo(38, 18, 26, 44, 4, 20);
    ctx.quadraticCurveTo(-6, 12, 0, -4);
    ctx.closePath();
    ctx.fillStyle = side === 1 ? "#ff8fa3" : "#ffb3c1";
    ctx.fill();

    ctx.fillStyle = "rgba(255, 242, 180, 0.95)";
    ctx.beginPath();
    ctx.arc(20, -10, 5, 0, Math.PI * 2);
    ctx.arc(22, 12, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawWing(1);
  drawWing(-1);

  ctx.fillStyle = "#4f2f13";
  ctx.beginPath();
  ctx.ellipse(0, 4, 7, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fbe8c9";
  ctx.beginPath();
  ctx.arc(0, -12, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#3c2412";
  ctx.beginPath();
  ctx.arc(-2, -13, 1.1, 0, Math.PI * 2);
  ctx.arc(2, -13, 1.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawPipe(pipe) {
  const stem = "#77bf52";
  const cap = "#5da13e";
  const bottomY = pipe.topHeight + world.pipeGap;

  drawRoundedRect(pipe.x, 0, world.pipeWidth, pipe.topHeight, 12, stem);
  drawRoundedRect(pipe.x - 6, pipe.topHeight - 24, world.pipeWidth + 12, 24, 12, cap);

  drawRoundedRect(pipe.x, bottomY, world.pipeWidth, world.height - world.floorHeight - bottomY, 12, stem);
  drawRoundedRect(pipe.x - 6, bottomY, world.pipeWidth + 12, 24, 12, cap);

  const vineX = pipe.x + world.pipeWidth * 0.5;
  ctx.strokeStyle = "rgba(74, 138, 42, 0.7)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(vineX, pipe.topHeight - 8);
  ctx.quadraticCurveTo(vineX + 18, pipe.topHeight + 12, vineX + 8, pipe.topHeight + 28);
  ctx.stroke();

  drawFlower(vineX + 10, pipe.topHeight + 30, 8, "#ff8aa1");
}

function drawGround() {
  const groundY = world.height - world.floorHeight;
  ctx.fillStyle = "#8fce63";
  ctx.fillRect(0, groundY, world.width, world.floorHeight);

  ctx.fillStyle = "#7abc53";
  for (let i = 0; i < state.flowers.length; i += 1) {
    const flower = state.flowers[i];
    const sway = Math.sin(state.sparkleOffset * 0.04 + i) * 8;
    ctx.fillRect(flower.x + sway, groundY + 34, 3, 26);
    drawFlower(flower.x + sway + 1.5, groundY + 34, flower.size, flower.petal);
  }
}

function drawOverlay() {
  if (state.mode === "playing") {
    return;
  }

  ctx.save();
  ctx.fillStyle = "rgba(255, 250, 240, 0.72)";
  ctx.fillRect(36, 130, world.width - 72, 170);

  ctx.textAlign = "center";
  ctx.fillStyle = "#5a3d1e";
  ctx.font = "bold 34px Trebuchet MS";
  ctx.fillText(state.mode === "start" ? "Flappy Butterfly" : "Try Again", world.width / 2, 180);

  ctx.font = "20px Trebuchet MS";
  const body = state.mode === "start"
    ? "Fly through the garden gaps."
    : `Score ${state.score}  Best ${state.best}`;
  ctx.fillText(body, world.width / 2, 220);

  ctx.font = "18px Trebuchet MS";
  ctx.fillText("Space / Click / Tap", world.width / 2, 255);
  ctx.fillText(state.mode === "start" ? "to flap and start" : "to restart", world.width / 2, 282);
  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, world.width, world.height);

  const skyGradient = ctx.createLinearGradient(0, 0, 0, world.height);
  skyGradient.addColorStop(0, "#8ad7ff");
  skyGradient.addColorStop(0.62, "#effcff");
  skyGradient.addColorStop(0.63, "#d6f3a1");
  skyGradient.addColorStop(1, "#8fce63");
  ctx.fillStyle = skyGradient;
  ctx.fillRect(0, 0, world.width, world.height);

  ctx.fillStyle = "rgba(255, 244, 176, 0.75)";
  ctx.beginPath();
  ctx.arc(world.width - 70, 84, 34, 0, Math.PI * 2);
  ctx.fill();

  state.clouds.forEach(drawCloud);
  state.pipes.forEach(drawPipe);
  drawGround();
  drawButterfly();

  ctx.fillStyle = "rgba(255,255,255,0.28)";
  for (let i = 0; i < 5; i += 1) {
    const x = ((state.sparkleOffset * 12) + i * 92) % (world.width + 40) - 20;
    const y = 80 + (i % 3) * 85;
    ctx.beginPath();
    ctx.arc(x, y, 2 + (i % 2), 0, Math.PI * 2);
    ctx.fill();
  }

  drawOverlay();
}

function frame(time) {
  if (!state.lastTime) {
    state.lastTime = time;
  }

  const delta = Math.min((time - state.lastTime) / 1000, 0.03);
  state.lastTime = time;

  update(delta);
  render();
  requestAnimationFrame(frame);
}

function handleInput(event) {
  if (event.type === "keydown" && event.code !== "Space") {
    return;
  }

  if (event.cancelable) {
    event.preventDefault();
  }

  flap();
}

window.addEventListener("resize", resizeCanvas);
window.addEventListener("keydown", handleInput);
canvas.addEventListener("pointerdown", handleInput);

createClouds();
createFlowers();
resizeCanvas();
resetGame("start");
syncScores();
requestAnimationFrame(frame);
