const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const scoreDisplay = document.getElementById("score-display");

ctx.imageSmoothingEnabled = false;

let penguin = { x: 180, y: 500, w: 40, h: 55, targetX: 180 };
let hearts = [];
let fallingItems = [];
let score = 0;
let lives = 3;
let gameMode = "none";
let loopId;
let spawnInterval;

// ========== SES SİSTEMİ (Web Audio API) ==========
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx;

function ensureAudio() {
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === "suspended") audioCtx.resume();
}

// Balık yakalama sesi — kısa tatlı "ding"
function sfxCollect() {
    ensureAudio();
    let o = audioCtx.createOscillator();
    let g = audioCtx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(880, audioCtx.currentTime);
    o.frequency.exponentialRampToValueAtTime(1320, audioCtx.currentTime + 0.08);
    g.gain.setValueAtTime(0.25, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.2);
    o.connect(g).connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + 0.2);
}

// Bomba çarpma sesi — düşük gürültülü patlama
function sfxBomb() {
    ensureAudio();
    let o = audioCtx.createOscillator();
    let g = audioCtx.createGain();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(150, audioCtx.currentTime);
    o.frequency.exponentialRampToValueAtTime(40, audioCtx.currentTime + 0.3);
    g.gain.setValueAtTime(0.35, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.35);
    o.connect(g).connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + 0.35);
}

// Kalp toplama sesi — yumuşak çan
function sfxHeart() {
    ensureAudio();
    let o = audioCtx.createOscillator();
    let o2 = audioCtx.createOscillator();
    let g = audioCtx.createGain();
    o.type = "sine"; o.frequency.value = 660;
    o2.type = "sine"; o2.frequency.value = 990;
    g.gain.setValueAtTime(0.2, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.4);
    o.connect(g); o2.connect(g); g.connect(audioCtx.destination);
    o.start(); o2.start();
    o.stop(audioCtx.currentTime + 0.4);
    o2.stop(audioCtx.currentTime + 0.4);
}

// Love modunda kalp patlatma — hafif pırıltı
function sfxLoveClick() {
    ensureAudio();
    let o = audioCtx.createOscillator();
    let g = audioCtx.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(1200, audioCtx.currentTime);
    o.frequency.exponentialRampToValueAtTime(600, audioCtx.currentTime + 0.15);
    g.gain.setValueAtTime(0.15, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.18);
    o.connect(g).connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + 0.18);
}

// Feed modunda tıklama — tatlı pop
function sfxFeedPop() {
    ensureAudio();
    let o = audioCtx.createOscillator();
    let g = audioCtx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(500, audioCtx.currentTime);
    o.frequency.exponentialRampToValueAtTime(800, audioCtx.currentTime + 0.06);
    o.frequency.exponentialRampToValueAtTime(400, audioCtx.currentTime + 0.12);
    g.gain.setValueAtTime(0.2, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.15);
    o.connect(g).connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + 0.15);
}

// Game Over sesi — üzgün azalan notalar
function sfxGameOver() {
    ensureAudio();
    let notes = [440, 392, 349, 261];
    notes.forEach((freq, i) => {
        let o = audioCtx.createOscillator();
        let g = audioCtx.createGain();
        o.type = "square";
        o.frequency.value = freq;
        g.gain.setValueAtTime(0.15, audioCtx.currentTime + i * 0.2);
        g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + i * 0.2 + 0.25);
        o.connect(g).connect(audioCtx.destination);
        o.start(audioCtx.currentTime + i * 0.2);
        o.stop(audioCtx.currentTime + i * 0.2 + 0.25);
    });
}

// ========== PIXEL ART SPRİTELERİ ==========

// Penguin — Normal yüz
const penguinNormal = [
    "  1111  ",
    " 122221 ",
    "12322321",
    "12522521",
    "12244221",
    " 122221 ",
    "11333311",
    "11333311",
    "11333311",
    "11111111",
    "  4444  "
];

// Penguin — Mutlu (skor 10+)
const penguinHappy = [
    "  1111  ",
    " 122221 ",
    "12322321",
    "12522521",
    "12233221",
    " 123321 ",
    "11333311",
    "11333311",
    "11333311",
    "11111111",
    "  4444  "
];

// Penguin — Aşık (skor 20+)
const penguinLove = [
    "  1111  ",
    " 122221 ",
    "12622621",
    "12622621",
    "12233221",
    " 123321 ",
    "11333311",
    "11333311",
    "11333311",
    "11111111",
    "  4444  "
];

// Penguin — Süper Mutlu (skor 30+)
const penguinSuper = [
    "  1111  ",
    " 122221 ",
    "12622621",
    "12622621",
    "12233221",
    " 133331 ",
    "11333311",
    "11333311",
    "11333311",
    "11111111",
    "  4444  "
];

// Balık
const fishArt = [
    "  11  ",
    " 14411",
    "145441",
    "14441 ",
    " 111  "
];

// Kalp (düşen item)
const heartItemArt = [
    " 66 66 ",
    "6776776",
    "6777776",
    " 67776 ",
    "  676  ",
    "   6   "
];

// Bomba
const bombArt = [
    "   55   ",
    "  5885  ",
    " 588885 ",
    " 588885 ",
    "  5885  ",
    "   55   "
];

// Kalp (love modundaki)
const heartArt = [
    " 11 11 ",
    "1441441",
    "1444441",
    " 14441 ",
    "  141  ",
    "   1   "
];

// ========== RENK PALETİ ==========
const colorMap = {
    '1': '#01579b', // Koyu Mavi
    '2': '#0288d1', // Ana Mavi
    '3': '#ffffff', // Beyaz
    '4': '#81d4fa', // Açık Mavi
    '5': '#263238', // Koyu Gri (Bomba)
    '6': '#e91e63', // Pembe (Kalp item)
    '7': '#f48fb1', // Açık Pembe
    '8': '#ff6f00', // Turuncu (Bomba fitil)
    '9': '#000000', // Siyah
};

function drawArt(art, x, y, scale = 5, palette) {
    const p = palette || colorMap;
    for (let row = 0; row < art.length; row++) {
        for (let col = 0; col < art[row].length; col++) {
            let ch = art[row][col];
            if (ch !== ' ' && p[ch]) {
                ctx.fillStyle = p[ch];
                ctx.fillRect(x + col * scale, y + row * scale, scale, scale);
            }
        }
    }
}

function drawPenguin(art, x, y, scale) {
    drawArt(art || penguinNormal, x || penguin.x, y || penguin.y, scale || 5);
}

// ========== ORTAK FONKSİYONLAR ==========

function setupInput() {
    canvas.onmousedown = null;
    canvas.ontouchstart = null;
    canvas.onmousemove = null;
    canvas.ontouchmove = null;

    if (gameMode === "love") {
        const spawnHeart = (e) => {
            let rect = canvas.getBoundingClientRect();
            let rx = canvas.width / rect.width;
            let ry = canvas.height / rect.height;
            let x = e.touches ? e.touches[0].clientX : e.clientX;
            let y = e.touches ? e.touches[0].clientY : e.clientY;
            x = (x - rect.left) * rx;
            y = (y - rect.top) * ry;
            hearts.push({ x: x - 15, y: y - 15, alpha: 1.0 });
            sfxLoveClick();
        };
        canvas.onmousedown = spawnHeart;
        canvas.ontouchstart = (e) => { e.preventDefault(); spawnHeart(e); };
    }
    else if (gameMode === "catch") {
        const movePenguin = (e) => {
            let rect = canvas.getBoundingClientRect();
            let rx = canvas.width / rect.width;
            let clientX = e.touches ? e.touches[0].clientX : e.clientX;
            penguin.targetX = (clientX - rect.left) * rx - 20;
        };
        canvas.onmousemove = movePenguin;
        canvas.ontouchmove = (e) => { e.preventDefault(); movePenguin(e); };
    }
    else if (gameMode === "feed") {
        const feed = (e) => {
            if (e.touches) e.preventDefault();
            score++;
            sfxFeedPop();
            feedBubbleTimer = 120; // 2 saniye göster
            feedBubbleMsg = getFlirtyMessage();
            scoreDisplay.innerText = "FED: " + score;
        };
        canvas.onmousedown = feed;
        canvas.ontouchstart = feed;
    }
}

function resetState() {
    cancelAnimationFrame(loopId);
    clearInterval(spawnInterval);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    score = 0;
    lives = 3;
    scoreDisplay.innerText = "";
    hearts = [];
    fallingItems = [];
    penguin.x = 180;
    penguin.targetX = 180;
    feedBubbleTimer = 0;
    feedBubbleMsg = "";
    gameOver = false;
}

let gameOver = false;

// ========== LOVE MODU ==========
window.startLove = function () {
    gameMode = "love";
    resetState();
    setupInput();
    scoreDisplay.innerText = "MODE: LOVE\nCLICK TO LOVE";

    function loop() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        penguin.x = 180;
        drawPenguin(penguinLove);

        for (let i = hearts.length - 1; i >= 0; i--) {
            let h = hearts[i];
            ctx.globalAlpha = Math.max(0, h.alpha);
            drawArt(heartArt, h.x, h.y, 4);
            ctx.globalAlpha = 1.0;
            h.y -= 1.5;
            h.alpha -= 0.015;
            if (h.alpha <= 0) hearts.splice(i, 1);
        }

        loopId = requestAnimationFrame(loop);
    }
    loop();
};

// ========== CATCH MODU ==========
function spawnItem() {
    let type = "fish";
    let rand = Math.random();

    // Bomba: skor 20+ olduktan sonra %25 şansla
    if (score >= 20 && rand < 0.25) {
        type = "bomb";
    }
    // Kalp: skor 25+ ve can < 3 olduktan sonra %20 şansla
    else if (score >= 25 && lives < 3 && rand < 0.45) {
        type = "heart";
    }

    fallingItems.push({
        x: Math.random() * (canvas.width - 30),
        y: -30,
        type: type
    });
}

function drawLives() {
    for (let i = 0; i < lives; i++) {
        drawArt(heartItemArt, canvas.width - 35 - i * 30, 10, 3);
    }
}

window.startCatch = function () {
    gameMode = "catch";
    resetState();
    setupInput();
    updateCatchHUD();

    spawnInterval = setInterval(spawnItem, 900);

    function loop() {
        if (gameOver) return;

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Pengueni yumuşak hareket ettir
        penguin.x += (penguin.targetX - penguin.x) * 0.15;
        if (penguin.x < 0) penguin.x = 0;
        if (penguin.x > canvas.width - penguin.w) penguin.x = canvas.width - penguin.w;

        drawPenguin(penguinNormal);
        drawLives();

        for (let i = fallingItems.length - 1; i >= 0; i--) {
            let f = fallingItems[i];
            f.y += 3;

            // Sprite seç ve çiz
            if (f.type === "fish") drawArt(fishArt, f.x, f.y, 4);
            else if (f.type === "bomb") drawArt(bombArt, f.x, f.y, 4);
            else if (f.type === "heart") drawArt(heartItemArt, f.x, f.y, 4);

            // Çarpışma kontrolü
            if (f.y + 20 > penguin.y && f.y < penguin.y + penguin.h &&
                f.x + 24 > penguin.x && f.x < penguin.x + penguin.w) {

                if (f.type === "fish") {
                    score++;
                    sfxCollect();
                } else if (f.type === "bomb") {
                    lives--;
                    sfxBomb();
                    if (lives <= 0) {
                        fallingItems.splice(i, 1);
                        endCatchGame();
                        return;
                    }
                } else if (f.type === "heart") {
                    if (lives < 3) lives++;
                    sfxHeart();
                }

                fallingItems.splice(i, 1);
                updateCatchHUD();
                continue;
            }

            // Ekrandan çıkanlar
            if (f.y > canvas.height) {
                fallingItems.splice(i, 1);
            }
        }

        loopId = requestAnimationFrame(loop);
    }
    loop();
};

function updateCatchHUD() {
    scoreDisplay.innerText = "SCORE: " + score + "\nLIVES: " + lives;
}

function endCatchGame() {
    gameOver = true;
    clearInterval(spawnInterval);
    sfxGameOver();
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#01579b";
    ctx.font = "24px 'Press Start 2P'";
    ctx.textAlign = "center";
    ctx.fillText("GAME OVER", canvas.width / 2, canvas.height / 2 - 30);
    ctx.font = "14px 'Press Start 2P'";
    ctx.fillText("SCORE: " + score, canvas.width / 2, canvas.height / 2 + 20);
    ctx.font = "10px 'Press Start 2P'";
    ctx.fillText("Click CATCH to retry", canvas.width / 2, canvas.height / 2 + 60);
    ctx.textAlign = "start";

    scoreDisplay.innerText = "GAME OVER\nSCORE: " + score;
}

// ========== FEED MODU ==========

const flirtyMessages = [
    "Seni seviyorum! 💙",
    "Benim buzul parçam! 🧊",
    "Sen benim balığımsın! 🐟",
    "Kanatlarım seninle çırpınır 💕",
    "Seninle buzda dans! 💃",
    "Gökyüzü kadar seviyorum! ✨",
    "Kalbim senin için atıyor! 💓",
    "Sen olmadan üşürüm! 🥶",
    "Dünyalar güzeli! 🌍",
    "Benim her şeyim! 💎",
    "Seninle her yer kutup! ❄️",
    "Gözlerin okyanus gibi! 🌊",
    "Bir tanecik balığım! 🐠",
    "Sana deli gibi bağlıyım! 🤩",
    "Penguen aşkı sonsuz! ♾️",
    "Sen benim güneşimsin! ☀️",
    "Kanatlarıma gel! 🤗",
    "Birlikte yüzelim! 🏊",
    "Sonsuza kadar seninle! 💍",
    "Aşk buzda bile erimez! 🔥"
];

let feedBubbleTimer = 0;
let feedBubbleMsg = "";

function getFlirtyMessage() {
    return flirtyMessages[Math.floor(Math.random() * flirtyMessages.length)];
}

function getFeedPenguinArt() {
    let stage = Math.floor(score / 10);
    if (stage >= 3) return penguinSuper;
    if (stage >= 2) return penguinLove;
    if (stage >= 1) return penguinHappy;
    return penguinNormal;
}

function getFeedScale() {
    // Her tıklamada çok az büyü, min 5, max 12
    return Math.min(12, 5 + score * 0.15);
}

function drawSpeechBubble(text, bx, by) {
    ctx.save();
    ctx.font = "9px 'Press Start 2P'";
    let tw = ctx.measureText(text).width;
    let pw = tw + 20;
    let ph = 30;
    let px = bx - pw / 2;
    let py = by - ph - 10;

    // Ekrandan taşmasını engelle
    if (px < 5) px = 5;
    if (px + pw > canvas.width - 5) px = canvas.width - pw - 5;
    if (py < 5) py = 5;

    // Balon kutusu
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#01579b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 8);
    ctx.fill();
    ctx.stroke();

    // Üçgen ok
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#01579b";
    ctx.beginPath();
    ctx.moveTo(bx - 6, py + ph);
    ctx.lineTo(bx, py + ph + 10);
    ctx.lineTo(bx + 6, py + ph);
    ctx.fill();
    ctx.stroke();
    // Üçgen içini beyaz kapatmak için tekrar çiz
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(bx - 4, py + ph - 1);
    ctx.lineTo(bx, py + ph + 7);
    ctx.lineTo(bx + 4, py + ph - 1);
    ctx.fill();

    // Metin
    ctx.fillStyle = "#01579b";
    ctx.textAlign = "center";
    ctx.fillText(text, px + pw / 2, py + ph / 2 + 4);
    ctx.textAlign = "start";
    ctx.restore();
}

window.startFeed = function () {
    gameMode = "feed";
    resetState();
    setupInput();
    scoreDisplay.innerText = "FED: " + score;

    function loop() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        let art = getFeedPenguinArt();
        let scale = getFeedScale();
        let artW = art[0].length * scale;
        let artH = art.length * scale;
        let px = (canvas.width - artW) / 2;
        let py = canvas.height - artH - 30;

        drawArt(art, px, py, scale);

        // Konuşma balonu
        if (feedBubbleTimer > 0) {
            feedBubbleTimer--;
            let bubbleAlpha = Math.min(1, feedBubbleTimer / 20);
            ctx.globalAlpha = bubbleAlpha;
            drawSpeechBubble(feedBubbleMsg, px + artW / 2, py);
            ctx.globalAlpha = 1.0;
        }

        loopId = requestAnimationFrame(loop);
    }
    loop();
};

// ========== BAŞLANGIÇ EKRANI ==========
ctx.clearRect(0, 0, canvas.width, canvas.height);
drawPenguin(penguinNormal);

// Splash screen: 2.5 saniye göster, sonra kapat
const splash = document.getElementById("splash");
if (splash) {
    setTimeout(() => {
        splash.classList.add("fade-out");
        setTimeout(() => splash.remove(), 1200);
    }, 2500);
}
