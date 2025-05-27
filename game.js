class CheeseburgerClickerGame {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.room = null;
        this.gameState = 'menu'; // menu, playing, gameOver
        this.myScore = 0;
        this.combo = 0;
        this.lastClickTime = 0;
        this.comboTimeout = null;
        this.powerups = {};
        this.gameTimer = 60;
        this.gameInterval = null;
        this.timerInterval = null;
        this.burgerImages = {};
        this.powerupImages = {};
        this.practiceMode = false;
        this.cpuBots = [];
        
        this.init();
    }

    async init() {
        await this.loadAssets();
        this.setupCanvas();
        this.setupEventListeners();
        this.showWelcomeScreen();
        
        // Initialize multiplayer room
        this.room = new WebsimSocket();
        await this.room.initialize();
        this.setupMultiplayer();
        
        this.updatePlayerName();
    }

    async loadAssets() {
        // Load burger image
        this.burgerImages.normal = new Image();
        this.burgerImages.normal.src = 'cheeseburger.png';
        
        this.burgerImages.golden = new Image();
        this.burgerImages.golden.src = 'golden-burger.png';
        
        // Load power-up images
        this.powerupImages.speed = new Image();
        this.powerupImages.speed.src = 'speed-powerup.png';
        
        this.powerupImages.multiplier = new Image();
        this.powerupImages.multiplier.src = 'multiplier-powerup.png';
        
        this.powerupImages.freeze = new Image();
        this.powerupImages.freeze.src = 'freeze-powerup.png';
    }

    setupCanvas() {
        const resizeCanvas = () => {
            const container = this.canvas.parentElement;
            this.canvas.width = container.clientWidth;
            this.canvas.height = container.clientHeight;
        };
        
        window.addEventListener('resize', resizeCanvas);
        resizeCanvas();
    }

    setupEventListeners() {
        // Canvas click events
        this.canvas.addEventListener('click', (e) => this.handleCanvasClick(e));
        
        // Menu buttons
        document.getElementById('join-game-btn').addEventListener('click', () => this.joinMultiplayerGame());
        document.getElementById('practice-btn').addEventListener('click', () => this.startPracticeGame());
        document.getElementById('play-again-btn').addEventListener('click', () => this.playAgain());
        document.getElementById('main-menu-btn').addEventListener('click', () => this.showWelcomeScreen());
    }

    setupMultiplayer() {
        this.room.subscribePresence((presence) => {
            this.updateLeaderboard();
            this.updatePlayerCount();
        });

        this.room.subscribeRoomState((roomState) => {
            this.updateGameFromRoomState(roomState);
        });

        this.room.onmessage = (event) => {
            const data = event.data;
            switch (data.type) {
                case 'connected':
                    this.showMessage(`${data.username} joined the game!`);
                    break;
                case 'disconnected':
                    this.showMessage(`${data.username} left the game`);
                    break;
                case 'gameStart':
                    this.startGame();
                    break;
                case 'gameEnd':
                    this.endGame();
                    break;
                case 'burgerCollected':
                    this.playSound('collect');
                    break;
                case 'powerupCollected':
                    this.playSound('powerup');
                    break;
            }
        };
    }

    updatePlayerName() {
        const playerName = this.room.peers[this.room.clientId]?.username || 'Player';
        document.getElementById('player-name').textContent = playerName;
    }

    showWelcomeScreen() {
        this.gameState = 'menu';
        document.getElementById('welcome-screen').classList.remove('hidden');
        document.getElementById('game-over-screen').classList.add('hidden');
        this.clearIntervals();
    }

    async joinMultiplayerGame() {
        this.practiceMode = false;
        document.getElementById('welcome-screen').classList.add('hidden');
        this.gameState = 'waiting';
        document.getElementById('round-status').textContent = 'Waiting for players...';
        
        // Initialize presence
        this.room.updatePresence({
            score: 0,
            x: Math.random() * this.canvas.width,
            y: Math.random() * this.canvas.height,
            powerups: {},
            ready: true
        });

        // Check if we should start the game
        this.checkGameStart();
    }

    startPracticeGame() {
        this.practiceMode = true;
        document.getElementById('welcome-screen').classList.add('hidden');
        this.createCPUBots();
        this.startGame();
    }

    createCPUBots() {
        this.cpuBots = [];
        const botNames = ['BurgerBot', 'ClickMaster3000', 'CheeseChaser', 'FastFingers', 'BunBuster'];
        
        for (let i = 0; i < 4; i++) {
            this.cpuBots.push({
                id: `bot-${i}`,
                username: botNames[i],
                score: 0,
                x: Math.random() * this.canvas.width,
                y: Math.random() * this.canvas.height,
                speed: 0.5 + Math.random() * 1,
                clickAccuracy: 0.7 + Math.random() * 0.3
            });
        }
    }

    checkGameStart() {
        const playerCount = Object.keys(this.room.presence).length;
        if (playerCount >= 2) {
            // Start game countdown
            this.room.send({
                type: 'gameStart',
                echo: true
            });
        }
    }

    startGame() {
        this.gameState = 'playing';
        this.myScore = 0;
        this.combo = 0;
        this.powerups = {};
        this.gameTimer = 60;
        
        document.getElementById('round-status').textContent = 'Game in Progress!';
        document.getElementById('score-value').textContent = '0';
        document.getElementById('combo-value').textContent = '0';
        
        // Start game loop
        this.gameInterval = setInterval(() => this.gameLoop(), 1000/60);
        this.timerInterval = setInterval(() => this.updateTimer(), 1000);
        
        // Initial room state for multiplayer
        if (!this.practiceMode) {
            this.room.updateRoomState({
                gameActive: true,
                burgers: {},
                powerups: {},
                timer: this.gameTimer
            });
        }
        
        this.spawnBurger();
        this.spawnPowerup();
    }

    gameLoop() {
        this.updateGame();
        this.render();
    }

    updateGame() {
        if (this.practiceMode) {
            this.updateCPUBots();
        }
        
        // Spawn new items occasionally
        if (Math.random() < 0.02) {
            this.spawnBurger();
        }
        
        if (Math.random() < 0.005) {
            this.spawnPowerup();
        }
    }

    updateCPUBots() {
        this.cpuBots.forEach(bot => {
            // Move bot randomly
            bot.x += (Math.random() - 0.5) * bot.speed * 10;
            bot.y += (Math.random() - 0.5) * bot.speed * 10;
            
            // Keep bot on screen
            bot.x = Math.max(50, Math.min(this.canvas.width - 50, bot.x));
            bot.y = Math.max(50, Math.min(this.canvas.height - 50, bot.y));
            
            // Bot clicks on burgers occasionally
            if (Math.random() < bot.clickAccuracy * 0.01) {
                bot.score += Math.floor(Math.random() * 3) + 1;
            }
        });
    }

    spawnBurger() {
        const id = 'burger-' + Date.now() + '-' + Math.random();
        const burger = {
            id: id,
            x: Math.random() * (this.canvas.width - 100) + 50,
            y: Math.random() * (this.canvas.height - 100) + 50,
            type: Math.random() < 0.9 ? 'normal' : 'golden',
            value: Math.random() < 0.9 ? 1 : 5,
            lifetime: 8000 + Math.random() * 4000
        };
        
        if (this.practiceMode) {
            this.practiceItems = this.practiceItems || {};
            this.practiceItems[id] = burger;
            
            // Remove after lifetime
            setTimeout(() => {
                delete this.practiceItems[id];
            }, burger.lifetime);
        } else {
            this.room.updateRoomState({
                burgers: {
                    [id]: burger
                }
            });
            
            // Remove after lifetime
            setTimeout(() => {
                this.room.updateRoomState({
                    burgers: {
                        [id]: null
                    }
                });
            }, burger.lifetime);
        }
    }

    spawnPowerup() {
        const id = 'powerup-' + Date.now() + '-' + Math.random();
        const types = ['speed', 'multiplier', 'freeze'];
        const powerup = {
            id: id,
            x: Math.random() * (this.canvas.width - 100) + 50,
            y: Math.random() * (this.canvas.height - 100) + 50,
            type: types[Math.floor(Math.random() * types.length)],
            lifetime: 10000 + Math.random() * 5000
        };
        
        if (this.practiceMode) {
            this.practiceItems = this.practiceItems || {};
            this.practiceItems[id] = powerup;
            
            setTimeout(() => {
                delete this.practiceItems[id];
            }, powerup.lifetime);
        } else {
            this.room.updateRoomState({
                powerups: {
                    [id]: powerup
                }
            });
            
            setTimeout(() => {
                this.room.updateRoomState({
                    powerups: {
                        [id]: null
                    }
                });
            }, powerup.lifetime);
        }
    }

    handleCanvasClick(e) {
        if (this.gameState !== 'playing') return;
        
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        this.playSound('click');
        
        // Check for burger clicks
        const items = this.practiceMode ? (this.practiceItems || {}) : this.room.roomState;
        const burgers = this.practiceMode ? items : (items.burgers || {});
        
        for (const [id, burger] of Object.entries(burgers)) {
            if (burger && this.isPointInBurger(x, y, burger)) {
                this.collectBurger(id, burger);
                break;
            }
        }
        
        // Check for powerup clicks
        const powerups = this.practiceMode ? items : (items.powerups || {});
        
        for (const [id, powerup] of Object.entries(powerups)) {
            if (powerup && this.isPointInPowerup(x, y, powerup)) {
                this.collectPowerup(id, powerup);
                break;
            }
        }
    }

    isPointInBurger(x, y, burger) {
        const distance = Math.sqrt((x - burger.x) ** 2 + (y - burger.y) ** 2);
        return distance < 30;
    }

    isPointInPowerup(x, y, powerup) {
        const distance = Math.sqrt((x - powerup.x) ** 2 + (y - powerup.y) ** 2);
        return distance < 25;
    }

    collectBurger(id, burger) {
        const now = Date.now();
        let points = burger.value;
        
        // Combo system
        if (now - this.lastClickTime < 2000) {
            this.combo++;
        } else {
            this.combo = 1;
        }
        this.lastClickTime = now;
        
        // Apply multiplier powerup
        if (this.powerups.multiplier) {
            points *= 2;
        }
        
        // Apply combo multiplier
        if (this.combo > 1) {
            points *= Math.min(this.combo, 5);
        }
        
        this.myScore += points;
        this.updateScore();
        
        // Remove burger
        if (this.practiceMode) {
            delete this.practiceItems[id];
        } else {
            this.room.updateRoomState({
                burgers: {
                    [id]: null
                }
            });
            
            // Update my presence
            this.room.updatePresence({
                score: this.myScore
            });
            
            // Broadcast collection event
            this.room.send({
                type: 'burgerCollected',
                burgerId: id,
                points: points,
                echo: false
            });
        }
        
        this.playSound('collect');
        this.resetComboTimeout();
    }

    collectPowerup(id, powerup) {
        // Apply powerup effect
        switch (powerup.type) {
            case 'speed':
                this.powerups.speed = { endTime: Date.now() + 10000 };
                break;
            case 'multiplier':
                this.powerups.multiplier = { endTime: Date.now() + 15000 };
                break;
            case 'freeze':
                this.powerups.freeze = { endTime: Date.now() + 5000 };
                // Freeze other players (in multiplayer)
                if (!this.practiceMode) {
                    this.room.send({
                        type: 'freezeEffect',
                        duration: 5000,
                        echo: false
                    });
                }
                break;
        }
        
        // Remove powerup
        if (this.practiceMode) {
            delete this.practiceItems[id];
        } else {
            this.room.updateRoomState({
                powerups: {
                    [id]: null
                }
            });
            
            this.room.send({
                type: 'powerupCollected',
                powerupId: id,
                powerupType: powerup.type,
                echo: false
            });
        }
        
        this.playSound('powerup');
        this.updatePowerupDisplay();
    }

    resetComboTimeout() {
        clearTimeout(this.comboTimeout);
        this.comboTimeout = setTimeout(() => {
            this.combo = 0;
            document.getElementById('combo-value').textContent = '0';
        }, 2000);
    }

    updateScore() {
        document.getElementById('score-value').textContent = this.myScore;
        document.getElementById('combo-value').textContent = this.combo;
    }

    updateTimer() {
        this.gameTimer--;
        document.getElementById('time-remaining').textContent = this.gameTimer;
        
        if (this.gameTimer <= 0) {
            this.endGame();
        }
        
        // Update room state timer for multiplayer
        if (!this.practiceMode) {
            this.room.updateRoomState({
                timer: this.gameTimer
            });
        }
    }

    endGame() {
        this.gameState = 'gameOver';
        this.clearIntervals();
        
        if (!this.practiceMode) {
            this.room.send({
                type: 'gameEnd',
                echo: true
            });
        }
        
        this.showGameOverScreen();
    }

    showGameOverScreen() {
        document.getElementById('game-over-screen').classList.remove('hidden');
        
        // Determine winner and show results
        let finalScores = [];
        
        if (this.practiceMode) {
            finalScores.push({ username: this.room.peers[this.room.clientId]?.username || 'You', score: this.myScore });
            this.cpuBots.forEach(bot => {
                finalScores.push({ username: bot.username, score: bot.score });
            });
        } else {
            Object.entries(this.room.presence).forEach(([clientId, presence]) => {
                const peer = this.room.peers[clientId];
                if (peer) {
                    finalScores.push({
                        username: peer.username,
                        score: presence.score || 0,
                        isMe: clientId === this.room.clientId
                    });
                }
            });
        }
        
        finalScores.sort((a, b) => b.score - a.score);
        
        const winner = finalScores[0];
        const isWinner = this.practiceMode ? winner.score === this.myScore : winner.isMe;
        
        document.getElementById('game-result').textContent = 
            isWinner ? '🏆 You Won! 🏆' : `${winner.username} Wins!`;
            
        const finalScoresHtml = finalScores.map((player, index) => 
            `<div class="final-score-item ${player.isMe ? 'me' : ''}">
                <span class="rank">#${index + 1}</span>
                <span class="name">${player.username}</span>
                <span class="score">${player.score} 🍔</span>
            </div>`
        ).join('');
        
        document.getElementById('final-scores').innerHTML = finalScoresHtml;
    }

    playAgain() {
        document.getElementById('game-over-screen').classList.add('hidden');
        if (this.practiceMode) {
            this.startPracticeGame();
        } else {
            this.joinMultiplayerGame();
        }
    }

    updateLeaderboard() {
        const leaderboard = document.getElementById('leaderboard-list');
        const players = [];
        
        if (this.practiceMode) {
            players.push({ username: this.room.peers[this.room.clientId]?.username || 'You', score: this.myScore, isMe: true });
            this.cpuBots.forEach(bot => {
                players.push({ username: bot.username, score: bot.score, isMe: false });
            });
        } else {
            Object.entries(this.room.presence).forEach(([clientId, presence]) => {
                const peer = this.room.peers[clientId];
                if (peer) {
                    players.push({
                        username: peer.username,
                        score: presence.score || 0,
                        isMe: clientId === this.room.clientId
                    });
                }
            });
        }
        
        players.sort((a, b) => b.score - a.score);
        
        leaderboard.innerHTML = players.map(player => 
            `<div class="leaderboard-item ${player.isMe ? 'me' : ''}">
                <span>${player.username}</span>
                <span>${player.score} 🍔</span>
            </div>`
        ).join('');
    }

    updatePlayerCount() {
        const count = this.practiceMode ? this.cpuBots.length + 1 : Object.keys(this.room.presence).length;
        document.getElementById('player-count-value').textContent = count;
    }

    updatePowerupDisplay() {
        const powerupList = document.getElementById('powerup-list');
        const activePowerups = Object.entries(this.powerups).filter(([type, data]) => 
            data.endTime > Date.now()
        );
        
        powerupList.innerHTML = activePowerups.map(([type, data]) => {
            const timeLeft = Math.ceil((data.endTime - Date.now()) / 1000);
            return `<div class="powerup-item">
                <span>${this.getPowerupName(type)}</span>
                <span>${timeLeft}s</span>
            </div>`;
        }).join('');
        
        // Clean up expired powerups
        Object.keys(this.powerups).forEach(type => {
            if (this.powerups[type].endTime <= Date.now()) {
                delete this.powerups[type];
            }
        });
    }

    getPowerupName(type) {
        const names = {
            speed: '⚡ Speed Boost',
            multiplier: '✨ 2x Points',
            freeze: '❄️ Freeze Others'
        };
        return names[type] || type;
    }

    render() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Render background pattern
        this.renderBackground();
        
        // Render burgers
        const items = this.practiceMode ? (this.practiceItems || {}) : this.room.roomState;
        const burgers = this.practiceMode ? items : (items.burgers || {});
        
        Object.values(burgers).forEach(burger => {
            if (burger) this.renderBurger(burger);
        });
        
        // Render powerups
        const powerups = this.practiceMode ? items : (items.powerups || {});
        
        Object.values(powerups).forEach(powerup => {
            if (powerup) this.renderPowerup(powerup);
        });
        
        // Render other players (multiplayer only)
        if (!this.practiceMode) {
            Object.entries(this.room.presence).forEach(([clientId, presence]) => {
                if (clientId !== this.room.clientId && presence.x && presence.y) {
                    this.renderPlayer(presence, this.room.peers[clientId]);
                }
            });
        } else {
            // Render CPU bots
            this.cpuBots.forEach(bot => this.renderBot(bot));
        }
        
        this.updatePowerupDisplay();
    }

    renderBackground() {
        // Create a checkered pattern
        const gridSize = 50;
        this.ctx.fillStyle = '#90EE90';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        this.ctx.fillStyle = '#98FB98';
        for (let x = 0; x < this.canvas.width; x += gridSize * 2) {
            for (let y = 0; y < this.canvas.height; y += gridSize * 2) {
                this.ctx.fillRect(x, y, gridSize, gridSize);
                this.ctx.fillRect(x + gridSize, y + gridSize, gridSize, gridSize);
            }
        }
    }

    renderBurger(burger) {
        this.ctx.save();
        
        // Add glow effect for golden burgers
        if (burger.type === 'golden') {
            this.ctx.shadowColor = '#FFD700';
            this.ctx.shadowBlur = 20;
        }
        
        // Use emoji if image not loaded
        if (this.burgerImages[burger.type] && this.burgerImages[burger.type].complete) {
            this.ctx.drawImage(this.burgerImages[burger.type], burger.x - 25, burger.y - 25, 50, 50);
        } else {
            this.ctx.font = '40px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.fillStyle = burger.type === 'golden' ? '#FFD700' : '#8B4513';
            this.ctx.fillText('🍔', burger.x, burger.y + 15);
        }
        
        // Show value
        this.ctx.font = '14px bold Arial';
        this.ctx.textAlign = 'center';
        this.ctx.fillStyle = 'white';
        this.ctx.strokeStyle = 'black';
        this.ctx.lineWidth = 2;
        this.ctx.strokeText(`+${burger.value}`, burger.x, burger.y - 35);
        this.ctx.fillText(`+${burger.value}`, burger.x, burger.y - 35);
        
        this.ctx.restore();
    }

    renderPowerup(powerup) {
        this.ctx.save();
        
        // Add pulsing glow effect
        const glowIntensity = Math.sin(Date.now() * 0.01) * 0.5 + 0.5;
        this.ctx.shadowColor = '#FFD700';
        this.ctx.shadowBlur = 10 + glowIntensity * 15;
        
        // Use emoji if image not loaded
        const emojis = {
            speed: '⚡',
            multiplier: '✨',
            freeze: '❄️'
        };
        
        if (this.powerupImages[powerup.type] && this.powerupImages[powerup.type].complete) {
            this.ctx.drawImage(this.powerupImages[powerup.type], powerup.x - 20, powerup.y - 20, 40, 40);
        } else {
            this.ctx.font = '30px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.fillText(emojis[powerup.type] || '?', powerup.x, powerup.y + 10);
        }
        
        this.ctx.restore();
    }

    renderPlayer(presence, peer) {
        this.ctx.save();
        
        // Draw player avatar/circle
        this.ctx.beginPath();
        this.ctx.arc(presence.x, presence.y, 15, 0, Math.PI * 2);
        this.ctx.fillStyle = '#4169E1';
        this.ctx.fill();
        this.ctx.strokeStyle = 'white';
        this.ctx.lineWidth = 2;
        this.ctx.stroke();
        
        // Draw username
        this.ctx.font = '12px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.fillStyle = 'white';
        this.ctx.strokeStyle = 'black';
        this.ctx.lineWidth = 1;
        this.ctx.strokeText(peer.username, presence.x, presence.y - 25);
        this.ctx.fillText(peer.username, presence.x, presence.y - 25);
        
        this.ctx.restore();
    }

    renderBot(bot) {
        this.ctx.save();
        
        // Draw bot avatar/circle
        this.ctx.beginPath();
        this.ctx.arc(bot.x, bot.y, 15, 0, Math.PI * 2);
        this.ctx.fillStyle = '#FF6347';
        this.ctx.fill();
        this.ctx.strokeStyle = 'white';
        this.ctx.lineWidth = 2;
        this.ctx.stroke();
        
        // Draw username
        this.ctx.font = '12px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.fillStyle = 'white';
        this.ctx.strokeStyle = 'black';
        this.ctx.lineWidth = 1;
        this.ctx.strokeText(bot.username, bot.x, bot.y - 25);
        this.ctx.fillText(bot.username, bot.x, bot.y - 25);
        
        this.ctx.restore();
    }

    updateGameFromRoomState(roomState) {
        if (roomState.timer !== undefined) {
            this.gameTimer = roomState.timer;
            document.getElementById('time-remaining').textContent = this.gameTimer;
        }
    }

    playSound(soundName) {
        const audio = document.getElementById(`${soundName}-sound`);
        if (audio) {
            audio.currentTime = 0;
            audio.play().catch(() => {}); // Ignore autoplay restrictions
        }
    }

    showMessage(message) {
        const messageDisplay = document.getElementById('message-display');
        messageDisplay.innerHTML = `<div class="game-message">${message}</div>`;
        
        setTimeout(() => {
            messageDisplay.innerHTML = '';
        }, 3000);
    }

    clearIntervals() {
        if (this.gameInterval) {
            clearInterval(this.gameInterval);
            this.gameInterval = null;
        }
        
        if (this.timerInterval) {
            clearInterval(this.timerInterval);
            this.timerInterval = null;
        }
    }
}

// Initialize game when page loads
window.addEventListener('load', () => {
    new CheeseburgerClickerGame();
});

