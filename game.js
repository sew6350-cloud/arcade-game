/** @type {HTMLCanvasElement} */
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreDisplay = document.getElementById('scoreDisplay');
const livesDisplay = document.getElementById('livesDisplay');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlayTitle');
const finalScoreTxt = document.getElementById('finalScore');
const startBtn = document.getElementById('startBtn');

// Constants
const FPS = 60;
const FRICTION = 0.7; 
const SHIP_SIZE = 30; 
const SHIP_THRUST = 5; 
const SHIP_TURN_SPEED = 360; 
const LASER_MAX = 10; 
const LASER_SPD = 600; // Increased speed for snappier feel
const LASER_DIST = 0.6; 
const LASER_COOLDOWN = 0.15; // Added cooldown in seconds between shots
const ASTEROID_NUM = 3; 
const ASTEROID_SIZE = 100; 
const ASTEROID_SPD = 50; 
const ASTEROID_VERT = 10; 
const ASTEROID_JAG = 0.4; 
const SHIP_INV_DUR = 3; 
const SHIP_BLINK_DUR = 0.1; 

// Game State
let score, lives, ship, asteroids, lasers, particles, level;
let playing = false;

// Resize canvas
function resize() {
    canvas.width = window.innerWidth * 0.8;
    canvas.height = window.innerHeight * 0.8;
}
window.addEventListener('resize', resize);
resize();

// Input handling
const keys = {};
window.addEventListener('keydown', e => keys[e.code] = true);
window.addEventListener('keyup', e => keys[e.code] = false);

function initGame() {
    score = 0;
    lives = 3;
    level = 0;
    asteroids = [];
    particles = [];
    lasers = [];
    newShip();
    newLevel();
    playing = true;
    overlay.style.display = 'none';
    requestAnimationFrame(gameLoop);
}

function gameOver() {
    playing = false;
    overlay.style.display = 'block';
    overlayTitle.innerText = "GAME OVER";
    finalScoreTxt.innerText = `Final Score: ${score}`;
    finalScoreTxt.style.display = 'block';
    startBtn.innerText = "Try Again";
}

function newShip() {
    ship = {
        x: canvas.width / 2,
        y: canvas.height / 2,
        r: SHIP_SIZE / 2,
        a: 90 / 180 * Math.PI, 
        blinkTime: Math.ceil(SHIP_INV_DUR * FPS),
        blinkNum: Math.ceil(SHIP_INV_DUR / SHIP_BLINK_DUR),
        canShoot: true,
        shootCooldown: 0, // Current cooldown remaining
        thrusting: false,
        thrust: { x: 0, y: 0 }
    };
}

function newLevel() {
    level++;
    createAsteroidBelt();
}

function createAsteroidBelt() {
    asteroids = [];
    let x, y;
    for (let i = 0; i < ASTEROID_NUM + level; i++) {
        do {
            x = Math.floor(Math.random() * canvas.width);
            y = Math.floor(Math.random() * canvas.height);
        } while (distBetweenPoints(ship.x, ship.y, x, y) < ASTEROID_SIZE * 2 + ship.r);
        asteroids.push(newAsteroid(x, y, Math.ceil(ASTEROID_SIZE / 2)));
    }
}

function newAsteroid(x, y, r) {
    let lvlMult = 1 + level * 0.1;
    let roid = {
        x: x,
        y: y,
        xv: Math.random() * ASTEROID_SPD * lvlMult / FPS * (Math.random() < 0.5 ? 1 : -1),
        yv: Math.random() * ASTEROID_SPD * lvlMult / FPS * (Math.random() < 0.5 ? 1 : -1),
        r: r,
        a: Math.random() * Math.PI * 2,
        vert: Math.floor(Math.random() * (ASTEROID_VERT + 1) + ASTEROID_VERT / 2),
        offs: []
    };
    for (let i = 0; i < roid.vert; i++) {
        roid.offs.push(Math.random() * ASTEROID_JAG * 2 + 1 - ASTEROID_JAG);
    }
    return roid;
}

function distBetweenPoints(x1, y1, x2, y2) {
    return Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
}

function shootLaser() {
    if (lasers.length < LASER_MAX && ship.shootCooldown <= 0) {
        lasers.push({
            x: ship.x + 4 / 3 * ship.r * Math.cos(ship.a),
            y: ship.y - 4 / 3 * ship.r * Math.sin(ship.a),
            xv: LASER_SPD * Math.cos(ship.a) / FPS,
            yv: -LASER_SPD * Math.sin(ship.a) / FPS,
            dist: 0
        });
        
        // Add recoil to ship movement
        ship.thrust.x -= 0.5 * Math.cos(ship.a);
        ship.thrust.y += 0.5 * Math.sin(ship.a);
        
        // Start cooldown
        ship.shootCooldown = Math.ceil(LASER_COOLDOWN * FPS);

        // Add muzzle flash particles
        for(let i=0; i<3; i++) {
            particles.push({
                x: ship.x + 4/3 * ship.r * Math.cos(ship.a),
                y: ship.y - 4/3 * ship.r * Math.sin(ship.a),
                xv: (Math.random() - 0.5) * 2 + (ship.thrust.x),
                yv: (Math.random() - 0.5) * 2 + (ship.thrust.y),
                life: 10,
                color: '#fff'
            });
        }
    }
}

function destroyAsteroid(index) {
    let x = asteroids[index].x;
    let y = asteroids[index].y;
    let r = asteroids[index].r;

    if (r === Math.ceil(ASTEROID_SIZE / 2)) {
        asteroids.push(newAsteroid(x, y, Math.ceil(ASTEROID_SIZE / 4)));
        asteroids.push(newAsteroid(x, y, Math.ceil(ASTEROID_SIZE / 4)));
        score += 20;
    } else if (r === Math.ceil(ASTEROID_SIZE / 4)) {
        asteroids.push(newAsteroid(x, y, Math.ceil(ASTEROID_SIZE / 8)));
        asteroids.push(newAsteroid(x, y, Math.ceil(ASTEROID_SIZE / 8)));
        score += 50;
    } else {
        score += 100;
    }

    for(let i=0; i<15; i++) {
        particles.push({
            x: x, y: y,
            xv: (Math.random() - 0.5) * 5,
            yv: (Math.random() - 0.5) * 5,
            life: 30,
            color: '#ff00ff'
        });
    }

    asteroids.splice(index, 1);
    if (asteroids.length === 0) newLevel();
}

function update() {
    // Ship logic
    if (keys['ArrowUp']) {
        ship.thrust.x += SHIP_THRUST * Math.cos(ship.a) / FPS;
        ship.thrust.y -= SHIP_THRUST * Math.sin(ship.a) / FPS;
        ship.thrusting = true;
    } else {
        ship.thrust.x -= FRICTION * ship.thrust.x / FPS;
        ship.thrust.y -= FRICTION * ship.thrust.y / FPS;
        ship.thrusting = false;
    }

    if (keys['ArrowLeft']) ship.a += SHIP_TURN_SPEED / 180 * Math.PI / FPS;
    if (keys['ArrowRight']) ship.a -= SHIP_TURN_SPEED / 180 * Math.PI / FPS;
    
    // Updated shoot logic for rapid fire/cooldown
    if (keys['Space']) {
        shootLaser();
    }
    if (ship.shootCooldown > 0) {
        ship.shootCooldown--;
    }

    ship.x += ship.thrust.x;
    ship.y += ship.thrust.y;

    if (ship.x < 0 - ship.r) ship.x = canvas.width + ship.r;
    else if (ship.x > canvas.width + ship.r) ship.x = 0 - ship.r;
    if (ship.y < 0 - ship.r) ship.y = canvas.height + ship.r;
    else if (ship.y > canvas.height + ship.r) ship.y = 0 - ship.r;

    // Laser logic
    for (let i = lasers.length - 1; i >= 0; i--) {
        lasers[i].x += lasers[i].xv;
        lasers[i].y += lasers[i].yv;
        lasers[i].dist += Math.sqrt(Math.pow(lasers[i].xv, 2) + Math.pow(lasers[i].yv, 2));

        if (lasers[i].x < 0) lasers[i].x = canvas.width;
        else if (lasers[i].x > canvas.width) lasers[i].x = 0;
        if (lasers[i].y < 0) lasers[i].y = canvas.height;
        else if (lasers[i].y > canvas.height) lasers[i].y = 0;

        if (lasers[i].dist > LASER_DIST * canvas.width) {
            lasers.splice(i, 1);
            continue;
        }

        for (let j = asteroids.length - 1; j >= 0; j--) {
            if (distBetweenPoints(lasers[i].x, lasers[i].y, asteroids[j].x, asteroids[j].y) < asteroids[j].r) {
                destroyAsteroid(j);
                lasers.splice(i, 1);
                break;
            }
        }
    }

    // Asteroid logic
    for (let i = 0; i < asteroids.length; i++) {
        asteroids[i].x += asteroids[i].xv;
        asteroids[i].y += asteroids[i].yv;

        if (asteroids[i].x < 0 - asteroids[i].r) asteroids[i].x = canvas.width + asteroids[i].r;
        else if (asteroids[i].x > canvas.width + asteroids[i].r) asteroids[i].x = 0 - asteroids[i].r;
        if (asteroids[i].y < 0 - asteroids[i].r) asteroids[i].y = canvas.height + asteroids[i].r;
        else if (asteroids[i].y > canvas.height + asteroids[i].r) asteroids[i].y = 0 - asteroids[i].r;

        if (ship.blinkTime === 0) {
            if (distBetweenPoints(ship.x, ship.y, asteroids[i].x, asteroids[i].y) < ship.r + asteroids[i].r) {
                lives--;
                if (lives === 0) gameOver();
                else newShip();
            }
        }
    }

    if (ship.blinkTime > 0) {
        ship.blinkTime--;
        if (ship.blinkTime % Math.ceil(SHIP_BLINK_DUR * FPS) === 0) {
            ship.blinkNum--;
        }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
        particles[i].x += particles[i].xv;
        particles[i].y += particles[i].yv;
        particles[i].life--;
        if (particles[i].life <= 0) particles.splice(i, 1);
    }

    scoreDisplay.innerText = `SCORE: ${score.toString().padStart(5, '0')}`;
    livesDisplay.innerText = `LIVES: ${lives}`;
}

function draw() {
    ctx.fillStyle = "#050505";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Asteroids
    ctx.lineWidth = 2;
    for (let i = 0; i < asteroids.length; i++) {
        const a = asteroids[i];
        ctx.strokeStyle = '#00f2ff';
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#00f2ff';
        ctx.beginPath();
        ctx.moveTo(a.x + a.r * a.offs[0] * Math.cos(a.a), a.y + a.r * a.offs[0] * Math.sin(a.a));
        for (let j = 1; j < a.vert; j++) {
            ctx.lineTo(a.x + a.r * a.offs[j] * Math.cos(a.a + j * Math.PI * 2 / a.vert), a.y + a.r * a.offs[j] * Math.sin(a.a + j * Math.PI * 2 / a.vert));
        }
        ctx.closePath();
        ctx.stroke();
    }

    // Ship
    const blinkOn = ship.blinkTime % 20 > 10 || ship.blinkTime === 0;
    if (blinkOn) {
        ctx.strokeStyle = '#ff00ff';
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#ff00ff';
        ctx.beginPath();
        ctx.moveTo(ship.x + 4 / 3 * ship.r * Math.cos(ship.a), ship.y - 4 / 3 * ship.r * Math.sin(ship.a));
        ctx.lineTo(ship.x - ship.r * (2 / 3 * Math.cos(ship.a) + Math.sin(ship.a)), ship.y + ship.r * (2 / 3 * Math.sin(ship.a) - Math.cos(ship.a)));
        ctx.lineTo(ship.x - ship.r * (2 / 3 * Math.cos(ship.a) - Math.sin(ship.a)), ship.y + ship.r * (2 / 3 * Math.sin(ship.a) + Math.cos(ship.a)));
        ctx.closePath();
        ctx.stroke();

        if (ship.thrusting) {
            ctx.strokeStyle = '#bc13fe';
            ctx.shadowColor = '#bc13fe';
            ctx.beginPath();
            ctx.moveTo(ship.x - ship.r * (2 / 3 * Math.cos(ship.a) + 0.5 * Math.sin(ship.a)), ship.y + ship.r * (2 / 3 * Math.sin(ship.a) - 0.5 * Math.cos(ship.a)));
            ctx.lineTo(ship.x - ship.r * 5 / 3 * Math.cos(ship.a), ship.y + ship.r * 5 / 3 * Math.sin(ship.a));
            ctx.lineTo(ship.x - ship.r * (2 / 3 * Math.cos(ship.a) - 0.5 * Math.sin(ship.a)), ship.y + ship.r * (2 / 3 * Math.sin(ship.a) + 0.5 * Math.cos(ship.a)));
            ctx.stroke();
        }
    }

    // Lasers
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#fff';
    ctx.fillStyle = 'white';
    for (let i = 0; i < lasers.length; i++) {
        ctx.beginPath();
        ctx.arc(lasers[i].x, lasers[i].y, 2, 0, Math.PI * 2);
        ctx.fill();
    }

    // Particles
    for (let p of particles) {
        ctx.globalAlpha = p.life / 30;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.fillRect(p.x, p.y, 2, 2);
    }
    ctx.globalAlpha = 1.0;
    ctx.shadowBlur = 0;
}

function gameLoop() {
    if (!playing) return;
    update();
    draw();
    requestAnimationFrame(gameLoop);
}

overlay.style.display = 'block';
startBtn.addEventListener('click', initGame);