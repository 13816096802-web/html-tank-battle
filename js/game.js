const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const TILE_SIZE = 40;
const COLS = 20;
const ROWS = 15;
const TANK_SIZE = 32;
const BULLET_SIZE = 8;
const TANK_SPEED = 2.5;
const BULLET_SPEED = 7;

const DIRECTIONS = {
    UP: 0,
    RIGHT: 1,
    DOWN: 2,
    LEFT: 3
};

const TILES = {
    EMPTY: 0,
    BRICK: 1,
    STEEL: 2,
    BASE: 3,
    PLAYER_SPAWN: 4,
    ENEMY_SPAWN: 5
};

const LEVEL_MAP = [
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 5, 0, 0, 5, 0, 0, 0, 0, 0, 0, 0, 0, 5, 0, 0, 5, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0],
    [0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0],
    [0, 1, 1, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 1, 1, 0],
    [0, 0, 0, 0, 0, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 1, 1, 1],
    [1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 1, 1, 1],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 0, 0, 0],
    [0, 0, 0, 0, 1, 1, 0, 1, 1, 3, 3, 1, 1, 0, 1, 1, 0, 0, 0, 0],
    [0, 0, 4, 0, 0, 0, 0, 1, 3, 3, 3, 3, 1, 0, 0, 0, 0, 4, 0, 0]
];

let gameState = 'start';
let score = 0;
let lives = 3;
let enemyCount = 0;
let lastTime = 0;

let map = [];
let player = null;
let enemies = [];
let bullets = [];
let particles = [];
let baseAlive = true;

const keys = {};

const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');
const enemiesEl = document.getElementById('enemies');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlayTitle');
const overlayText = document.getElementById('overlayText');
const startBtn = document.getElementById('startBtn');

class Tank {
    constructor(x, y, direction, type) {
        this.x = x;
        this.y = y;
        this.width = TANK_SIZE;
        this.height = TANK_SIZE;
        this.direction = direction;
        this.type = type;
        this.speed = type === 'player' ? TANK_SPEED : TANK_SPEED * 0.8;
        this.cooldown = 0;
        this.moveCooldown = 0;
        this.color = type === 'player' ? '#f1c40f' : '#e74c3c';
        this.dead = false;
    }

    getCenterX() {
        return this.x + this.width / 2;
    }

    getCenterY() {
        return this.y + this.height / 2;
    }

    getBounds() {
        return { x: this.x, y: this.y, w: this.width, h: this.height };
    }

    move(direction) {
        this.direction = direction;
        let nextX = this.x;
        let nextY = this.y;

        switch (direction) {
            case DIRECTIONS.UP:
                nextY -= this.speed;
                break;
            case DIRECTIONS.RIGHT:
                nextX += this.speed;
                break;
            case DIRECTIONS.DOWN:
                nextY += this.speed;
                break;
            case DIRECTIONS.LEFT:
                nextX -= this.speed;
                break;
        }

        const bounds = { x: nextX, y: nextY, w: this.width, h: this.height };
        if (!isOutOfBounds(bounds) && !collidesWithWall(bounds) && !collidesWithTank(this, bounds)) {
            this.x = nextX;
            this.y = nextY;
        }
    }

    shoot() {
        if (this.cooldown > 0) return;

        const bx = this.getCenterX() - BULLET_SIZE / 2;
        const by = this.getCenterY() - BULLET_SIZE / 2;
        bullets.push(new Bullet(bx, by, this.direction, this.type));
        this.cooldown = this.type === 'player' ? 30 : 50;
    }

    update() {
        if (this.cooldown > 0) this.cooldown--;
        if (this.moveCooldown > 0) this.moveCooldown--;
    }

    draw() {
        ctx.save();
        ctx.translate(this.getCenterX(), this.getCenterY());
        ctx.rotate((this.direction * Math.PI) / 2);
        ctx.translate(-this.getCenterX(), -this.getCenterY());

        ctx.fillStyle = this.color;
        ctx.fillRect(this.x + 6, this.y + 6, this.width - 12, this.height - 12);

        ctx.fillStyle = '#2c3e50';
        ctx.fillRect(this.getCenterX() - 4, this.y + 4, 8, this.height - 8);
        ctx.fillRect(this.x + 8, this.getCenterY() - 4, this.width - 16, 8);

        ctx.fillStyle = '#34495e';
        ctx.fillRect(this.getCenterX() - 3, this.y, 6, this.height / 2 - 4);

        ctx.restore();
    }
}

class Bullet {
    constructor(x, y, direction, owner) {
        this.x = x;
        this.y = y;
        this.width = BULLET_SIZE;
        this.height = BULLET_SIZE;
        this.direction = direction;
        this.owner = owner;
        this.speed = BULLET_SPEED;
        this.active = true;
    }

    update() {
        switch (this.direction) {
            case DIRECTIONS.UP:
                this.y -= this.speed;
                break;
            case DIRECTIONS.RIGHT:
                this.x += this.speed;
                break;
            case DIRECTIONS.DOWN:
                this.y += this.speed;
                break;
            case DIRECTIONS.LEFT:
                this.x -= this.speed;
                break;
        }

        const bounds = { x: this.x, y: this.y, w: this.width, h: this.height };
        if (isOutOfBounds(bounds)) {
            this.active = false;
            return;
        }

        const wallHit = checkWallCollision(bounds);
        if (wallHit) {
            this.active = false;
            if (wallHit.type === TILES.BRICK) {
                map[wallHit.row][wallHit.col] = TILES.EMPTY;
                addParticles(wallHit.col * TILE_SIZE + TILE_SIZE / 2, wallHit.row * TILE_SIZE + TILE_SIZE / 2, '#d35400');
            } else if (wallHit.type === TILES.STEEL) {
                addParticles(wallHit.col * TILE_SIZE + TILE_SIZE / 2, wallHit.row * TILE_SIZE + TILE_SIZE / 2, '#95a5a6');
            } else if (wallHit.type === TILES.BASE) {
                map[wallHit.row][wallHit.col] = TILES.EMPTY;
                baseAlive = false;
                addParticles(wallHit.col * TILE_SIZE + TILE_SIZE / 2, wallHit.row * TILE_SIZE + TILE_SIZE / 2, '#e74c3c', 30);
                gameOver(false);
            }
            return;
        }

        if (this.owner === 'player') {
            for (const enemy of enemies) {
                if (!enemy.dead && rectsIntersect(bounds, enemy.getBounds())) {
                    this.active = false;
                    enemy.dead = true;
                    score += 100;
                    enemyCount--;
                    addParticles(enemy.getCenterX(), enemy.getCenterY(), '#e74c3c', 20);
                    checkWin();
                    return;
                }
            }
        } else {
            if (player && !player.dead && rectsIntersect(bounds, player.getBounds())) {
                this.active = false;
                playerHit();
                return;
            }
        }
    }

    draw() {
        ctx.fillStyle = this.owner === 'player' ? '#f1c40f' : '#e74c3c';
        ctx.fillRect(this.x, this.y, this.width, this.height);
    }
}

class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.vx = (Math.random() - 0.5) * 4;
        this.vy = (Math.random() - 0.5) * 4;
        this.life = 30 + Math.random() * 20;
        this.size = 2 + Math.random() * 3;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life--;
        this.size *= 0.95;
    }

    draw() {
        ctx.globalAlpha = Math.max(0, this.life / 50);
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.size, this.size);
        ctx.globalAlpha = 1;
    }
}

function rectsIntersect(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function isOutOfBounds(rect) {
    return rect.x < 0 || rect.y < 0 || rect.x + rect.w > canvas.width || rect.y + rect.h > canvas.height;
}

function collidesWithWall(rect) {
    const cols = Math.ceil(rect.w / TILE_SIZE) + 1;
    const rows = Math.ceil(rect.h / TILE_SIZE) + 1;
    const startCol = Math.floor(rect.x / TILE_SIZE);
    const startRow = Math.floor(rect.y / TILE_SIZE);

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const row = startRow + r;
            const col = startCol + c;
            if (row < 0 || row >= ROWS || col < 0 || col >= COLS) continue;
            const tile = map[row][col];
            if (tile !== TILES.EMPTY) {
                const tileRect = { x: col * TILE_SIZE, y: row * TILE_SIZE, w: TILE_SIZE, h: TILE_SIZE };
                if (rectsIntersect(rect, tileRect)) {
                    return true;
                }
            }
        }
    }
    return false;
}

function checkWallCollision(rect) {
    const startCol = Math.floor(rect.x / TILE_SIZE);
    const startRow = Math.floor(rect.y / TILE_SIZE);

    for (let r = -1; r <= 1; r++) {
        for (let c = -1; c <= 1; c++) {
            const row = startRow + r;
            const col = startCol + c;
            if (row < 0 || row >= ROWS || col < 0 || col >= COLS) continue;
            const tile = map[row][col];
            if (tile !== TILES.EMPTY) {
                const tileRect = { x: col * TILE_SIZE, y: row * TILE_SIZE, w: TILE_SIZE, h: TILE_SIZE };
                if (rectsIntersect(rect, tileRect)) {
                    return { row, col, type: tile };
                }
            }
        }
    }
    return null;
}

function collidesWithTank(self, rect) {
    for (const enemy of enemies) {
        if (enemy !== self && !enemy.dead && rectsIntersect(rect, enemy.getBounds())) {
            return true;
        }
    }
    if (self !== player && player && !player.dead && rectsIntersect(rect, player.getBounds())) {
        return true;
    }
    return false;
}

function addParticles(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
        particles.push(new Particle(x, y, color));
    }
}

function spawnPlayer() {
    for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
            if (LEVEL_MAP[row][col] === TILES.PLAYER_SPAWN) {
                player = new Tank(col * TILE_SIZE + 4, row * TILE_SIZE + 4, DIRECTIONS.UP, 'player');
                return;
            }
        }
    }
}

function spawnEnemies() {
    enemies = [];
    let count = 0;
    for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
            if (LEVEL_MAP[row][col] === TILES.ENEMY_SPAWN && count < 6) {
                enemies.push(new Tank(col * TILE_SIZE + 4, row * TILE_SIZE + 4, DIRECTIONS.DOWN, 'enemy'));
                count++;
            }
        }
    }
    enemyCount = count;
}

function resetGame() {
    map = LEVEL_MAP.map(row => [...row]);
    bullets = [];
    particles = [];
    baseAlive = true;
    score = 0;
    lives = 3;
    spawnPlayer();
    spawnEnemies();
    updateUI();
}

function playerHit() {
    if (!player) return;
    player.dead = true;
    addParticles(player.getCenterX(), player.getCenterY(), '#f1c40f', 25);
    lives--;
    updateUI();

    if (lives <= 0) {
        gameOver(false);
    } else {
        setTimeout(() => {
            spawnPlayer();
        }, 1000);
    }
}

function checkWin() {
    if (enemyCount <= 0) {
        gameOver(true);
    }
}

function gameOver(win) {
    gameState = 'over';
    overlayTitle.textContent = win ? '胜利！' : '游戏结束';
    overlayText.textContent = win
        ? `恭喜！你消灭了所有敌人，最终得分：${score}`
        : `很遗憾，${baseAlive ? '你的坦克被摧毁了' : '基地被摧毁了'}，最终得分：${score}`;
    startBtn.textContent = '重新开始';
    overlay.classList.remove('hidden');
}

function startGame() {
    resetGame();
    gameState = 'playing';
    overlay.classList.add('hidden');
    requestAnimationFrame(gameLoop);
}

function updateUI() {
    scoreEl.textContent = `得分：${score}`;
    livesEl.textContent = `生命：${lives}`;
    enemiesEl.textContent = `剩余敌人：${enemyCount}`;
}

function updateAI() {
    for (const enemy of enemies) {
        if (enemy.dead) continue;

        enemy.moveCooldown--;

        if (enemy.moveCooldown <= 0) {
            enemy.moveCooldown = 30 + Math.random() * 60;
            const choices = [DIRECTIONS.UP, DIRECTIONS.RIGHT, DIRECTIONS.DOWN, DIRECTIONS.LEFT];
            enemy.direction = choices[Math.floor(Math.random() * choices.length)];
        }

        const oldX = enemy.x;
        const oldY = enemy.y;
        enemy.move(enemy.direction);

        if (enemy.x === oldX && enemy.y === oldY) {
            const choices = [DIRECTIONS.UP, DIRECTIONS.RIGHT, DIRECTIONS.DOWN, DIRECTIONS.LEFT];
            enemy.direction = choices[Math.floor(Math.random() * choices.length)];
            enemy.moveCooldown = 10;
        }

        if (Math.random() < 0.03) {
            enemy.shoot();
        }

        if (player && !player.dead) {
            const dx = player.getCenterX() - enemy.getCenterX();
            const dy = player.getCenterY() - enemy.getCenterY();
            if (Math.abs(dx) < 20 && Math.random() < 0.1) {
                enemy.direction = dy > 0 ? DIRECTIONS.DOWN : DIRECTIONS.UP;
                enemy.shoot();
            } else if (Math.abs(dy) < 20 && Math.random() < 0.1) {
                enemy.direction = dx > 0 ? DIRECTIONS.RIGHT : DIRECTIONS.LEFT;
                enemy.shoot();
            }
        }
    }
}

function update() {
    if (gameState !== 'playing') return;

    if (player && !player.dead) {
        if (keys['ArrowUp'] || keys['w'] || keys['W']) player.move(DIRECTIONS.UP);
        if (keys['ArrowRight'] || keys['d'] || keys['D']) player.move(DIRECTIONS.RIGHT);
        if (keys['ArrowDown'] || keys['s'] || keys['S']) player.move(DIRECTIONS.DOWN);
        if (keys['ArrowLeft'] || keys['a'] || keys['A']) player.move(DIRECTIONS.LEFT);
        if (keys[' ']) player.shoot();
    }

    if (player) player.update();

    updateAI();

    for (const enemy of enemies) enemy.update();

    for (const bullet of bullets) bullet.update();
    bullets = bullets.filter(b => b.active);

    for (const particle of particles) particle.update();
    particles = particles.filter(p => p.life > 0);

    updateUI();
}

function drawMap() {
    for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
            const tile = map[row][col];
            const x = col * TILE_SIZE;
            const y = row * TILE_SIZE;

            if (tile === TILES.BRICK) {
                ctx.fillStyle = '#a0522d';
                ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
                ctx.fillStyle = '#cd853f';
                ctx.fillRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
                ctx.strokeStyle = '#8b4513';
                ctx.strokeRect(x + 4, y + 4, TILE_SIZE - 8, TILE_SIZE - 8);
            } else if (tile === TILES.STEEL) {
                ctx.fillStyle = '#7f8c8d';
                ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
                ctx.fillStyle = '#95a5a6';
                ctx.fillRect(x + 4, y + 4, TILE_SIZE - 8, TILE_SIZE - 8);
                ctx.strokeStyle = '#555';
                ctx.strokeRect(x + 8, y + 8, TILE_SIZE - 16, TILE_SIZE - 16);
            } else if (tile === TILES.BASE) {
                ctx.fillStyle = '#8b4513';
                ctx.fillRect(x + 4, y + 4, TILE_SIZE - 8, TILE_SIZE - 8);
                ctx.fillStyle = '#e74c3c';
                ctx.beginPath();
                ctx.moveTo(x + TILE_SIZE / 2, y + 6);
                ctx.lineTo(x + TILE_SIZE - 6, y + TILE_SIZE - 6);
                ctx.lineTo(x + 6, y + TILE_SIZE - 6);
                ctx.closePath();
                ctx.fill();
            }
        }
    }
}

function draw() {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawMap();

    if (player && !player.dead) player.draw();

    for (const enemy of enemies) {
        if (!enemy.dead) enemy.draw();
    }

    for (const bullet of bullets) bullet.draw();

    for (const particle of particles) particle.draw();
}

function gameLoop(timestamp) {
    if (gameState !== 'playing') return;

    update();
    draw();

    requestAnimationFrame(gameLoop);
}

window.addEventListener('keydown', e => {
    keys[e.key] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
    }
});

window.addEventListener('keyup', e => {
    keys[e.key] = false;
});

startBtn.addEventListener('click', startGame);

window.addEventListener('keydown', e => {
    if (gameState !== 'playing' && e.key === ' ') {
        startGame();
    }
});

overlayTitle.textContent = '坦克大战';
overlayText.textContent = '点击开始按钮或按空格键开始游戏';
overlay.classList.remove('hidden');
