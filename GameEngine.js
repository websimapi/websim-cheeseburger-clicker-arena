class GameEngine {
    constructor() {
        this.gameState = 'menu'; // menu, playing, gameOver
        this.myScore = 0;
        this.combo = 0;
        this.lastClickTime = 0;
        this.comboTimeout = null;
        this.powerups = {};
        this.gameTimer = 60;
        this.gameInterval = null;
        this.timerInterval = null;
        this.practiceMode = false;
        this.cpuBots = [];
        this.practiceItems = {};
        
        this.renderer = new GameRenderer();
        this.multiplayerManager = new MultiplayerManager();
        this.uiManager = new UIManager();
        this.assetManager = new AssetManager();
        this.soundManager = new SoundManager();
        
        this.init();
    }

    async init() {
        await this.assetManager.loadAssets();
        this.renderer.setupCanvas();
        this.setupEventListeners();
        this.uiManager.showWelcomeScreen();
        
        await this.multiplayerManager.initialize();
        this.setupMultiplayerCallbacks();
        
        this.uiManager.updatePlayerName(this.multiplayerManager.getPlayerName());
    }

    setupEventListeners() {
        this.renderer.canvas.addEventListener('click', (e) => this.handleCanvasClick(e));
        
        document.getElementById('join-game-btn').addEventListener('click', () => this.joinMultiplayerGame());
        document.getElementById('practice-btn').addEventListener('click', () => this.startPracticeGame());
        document.getElementById('play-again-btn').addEventListener('click', () => this.playAgain());
        document.getElementById('main-menu-btn').addEventListener('click', () => this.uiManager.showWelcomeScreen());
    }

    setupMultiplayerCallbacks() {
        this.multiplayerManager.onPresenceUpdate(() => {
            this.uiManager.updateLeaderboard(this.getLeaderboardData());
            this.uiManager.updatePlayerCount(this.getPlayerCount());
        });

        this.multiplayerManager.onRoomStateUpdate((roomState) => {
            this.updateGameFromRoomState(roomState);
        });

        this.multiplayerManager.onGameEvent((eventType, data) => {
            switch (eventType) {
                case 'connected':
                    this.uiManager.showMessage(`${data.username} joined the game!`);
                    break;
                case 'disconnected':
                    this.uiManager.showMessage(`${data.username} left the game`);
                    break;
                case 'gameStart':
                    // Only start if not already playing
                    if (this.gameState !== 'playing') {
                        this.startGame();
                    }
                    break;
                case 'gameEnd':
                    this.endGame();
                    break;
                case 'burgerCollected':
                    this.soundManager.playSound('collect');
                    break;
                case 'powerupCollected':
                    this.soundManager.playSound('powerup');
                    break;
            }
        });
    }

    async joinMultiplayerGame() {
        this.practiceMode = false;
        this.uiManager.hideWelcomeScreen();
        
        this.multiplayerManager.joinGame({
            score: 0,
            x: Math.random() * this.renderer.canvas.width,
            y: Math.random() * this.renderer.canvas.height,
            powerups: {},
            ready: true
        });

        // Check if game is already active, if not start it immediately
        const roomState = this.multiplayerManager.getRoomState();
        if (roomState.gameActive) {
            // Join ongoing game
            this.gameState = 'playing';
            this.myScore = 0;
            this.combo = 0;
            this.powerups = {};
            this.gameTimer = roomState.timer || 60;
            
            this.uiManager.updateRoundStatus('Game in Progress!');
            this.uiManager.updateScore(0, 0);
            this.uiManager.updateTimer(this.gameTimer);
            
            this.gameInterval = setInterval(() => this.gameLoop(), 1000/60);
            this.timerInterval = setInterval(() => this.updateTimer(), 1000);
        } else {
            // Start new game immediately
            this.startGame();
        }
    }

    startPracticeGame() {
        this.practiceMode = true;
        this.uiManager.hideWelcomeScreen();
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
                x: Math.random() * this.renderer.canvas.width,
                y: Math.random() * this.renderer.canvas.height,
                speed: 0.5 + Math.random() * 1,
                clickAccuracy: 0.7 + Math.random() * 0.3
            });
        }
    }

    startGame() {
        this.gameState = 'playing';
        this.myScore = 0;
        this.combo = 0;
        this.powerups = {};
        this.gameTimer = 60;
        this.practiceItems = {};
        
        this.uiManager.updateRoundStatus('Game in Progress!');
        this.uiManager.updateScore(0, 0);
        
        this.gameInterval = setInterval(() => this.gameLoop(), 1000/60);
        this.timerInterval = setInterval(() => this.updateTimer(), 1000);
        
        if (!this.practiceMode) {
            this.multiplayerManager.updateRoomState({
                gameActive: true,
                burgers: {},
                powerups: {},
                timer: this.gameTimer
            });
            this.multiplayerManager.sendGameEvent('gameStart');
        }
        
        this.spawnBurger();
        this.spawnPowerup();
    }

    gameLoop() {
        this.updateGame();
        this.renderer.render(this.getRenderData());
    }

    updateGame() {
        if (this.practiceMode) {
            this.updateCPUBots();
        }
        
        if (Math.random() < 0.02) {
            this.spawnBurger();
        }
        
        if (Math.random() < 0.005) {
            this.spawnPowerup();
        }
    }

    updateCPUBots() {
        this.cpuBots.forEach(bot => {
            bot.x += (Math.random() - 0.5) * bot.speed * 10;
            bot.y += (Math.random() - 0.5) * bot.speed * 10;
            
            bot.x = Math.max(50, Math.min(this.renderer.canvas.width - 50, bot.x));
            bot.y = Math.max(50, Math.min(this.renderer.canvas.height - 50, bot.y));
            
            if (Math.random() < bot.clickAccuracy * 0.01) {
                bot.score += Math.floor(Math.random() * 3) + 1;
            }
        });
    }

    spawnBurger() {
        const id = 'burger-' + Date.now() + '-' + Math.random();
        const burger = new Burger(
            id,
            Math.random() * (this.renderer.canvas.width - 100) + 50,
            Math.random() * (this.renderer.canvas.height - 100) + 50,
            Math.random() < 0.9 ? 'normal' : 'golden',
            Math.random() < 0.9 ? 1 : 5,
            8000 + Math.random() * 4000
        );
        
        if (this.practiceMode) {
            this.practiceItems[id] = burger;
            setTimeout(() => {
                delete this.practiceItems[id];
            }, burger.lifetime);
        } else {
            this.multiplayerManager.spawnBurger(id, burger);
            setTimeout(() => {
                this.multiplayerManager.removeBurger(id);
            }, burger.lifetime);
        }
    }

    spawnPowerup() {
        const id = 'powerup-' + Date.now() + '-' + Math.random();
        const types = ['speed', 'multiplier', 'freeze'];
        const powerup = new Powerup(
            id,
            Math.random() * (this.renderer.canvas.width - 100) + 50,
            Math.random() * (this.renderer.canvas.height - 100) + 50,
            types[Math.floor(Math.random() * types.length)],
            10000 + Math.random() * 5000
        );
        
        if (this.practiceMode) {
            this.practiceItems[id] = powerup;
            setTimeout(() => {
                delete this.practiceItems[id];
            }, powerup.lifetime);
        } else {
            this.multiplayerManager.spawnPowerup(id, powerup);
            setTimeout(() => {
                this.multiplayerManager.removePowerup(id);
            }, powerup.lifetime);
        }
    }

    handleCanvasClick(e) {
        if (this.gameState !== 'playing') return;
        
        const rect = this.renderer.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        this.soundManager.playSound('click');
        
        const items = this.practiceMode ? this.practiceItems : this.multiplayerManager.getRoomState();
        const burgers = this.practiceMode ? items : (items.burgers || {});
        
        for (const [id, burger] of Object.entries(burgers)) {
            if (burger && this.isPointInBurger(x, y, burger)) {
                this.collectBurger(id, burger);
                break;
            }
        }
        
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
        
        if (now - this.lastClickTime < 2000) {
            this.combo++;
        } else {
            this.combo = 1;
        }
        this.lastClickTime = now;
        
        if (this.powerups.multiplier) {
            points *= 2;
        }
        
        if (this.combo > 1) {
            points *= Math.min(this.combo, 5);
        }
        
        this.myScore += points;
        this.uiManager.updateScore(this.myScore, this.combo);
        
        if (this.practiceMode) {
            delete this.practiceItems[id];
        } else {
            this.multiplayerManager.collectBurger(id, this.myScore, points);
        }
        
        this.soundManager.playSound('collect');
        this.resetComboTimeout();
    }

    collectPowerup(id, powerup) {
        switch (powerup.type) {
            case 'speed':
                this.powerups.speed = { endTime: Date.now() + 10000 };
                break;
            case 'multiplier':
                this.powerups.multiplier = { endTime: Date.now() + 15000 };
                break;
            case 'freeze':
                this.powerups.freeze = { endTime: Date.now() + 5000 };
                if (!this.practiceMode) {
                    this.multiplayerManager.sendGameEvent('freezeEffect', { duration: 5000 });
                }
                break;
        }
        
        if (this.practiceMode) {
            delete this.practiceItems[id];
        } else {
            this.multiplayerManager.collectPowerup(id, powerup.type);
        }
        
        this.soundManager.playSound('powerup');
        this.uiManager.updatePowerupDisplay(this.getActivePowerups());
    }

    resetComboTimeout() {
        clearTimeout(this.comboTimeout);
        this.comboTimeout = setTimeout(() => {
            this.combo = 0;
            this.uiManager.updateScore(this.myScore, 0);
        }, 2000);
    }

    updateTimer() {
        this.gameTimer--;
        this.uiManager.updateTimer(this.gameTimer);
        
        if (this.gameTimer <= 0) {
            this.endGame();
        }
        
        if (!this.practiceMode) {
            this.multiplayerManager.updateTimer(this.gameTimer);
        }
    }

    endGame() {
        this.gameState = 'gameOver';
        this.clearIntervals();
        
        if (!this.practiceMode) {
            this.multiplayerManager.updateRoomState({
                gameActive: false,
                timer: 0
            });
            this.multiplayerManager.sendGameEvent('gameEnd');
        }
        
        this.uiManager.showGameOverScreen(this.getFinalScores());
        
        // Auto-restart the game after 5 seconds for continuous play
        setTimeout(() => {
            if (!this.practiceMode && this.gameState === 'gameOver') {
                this.startGame();
            }
        }, 5000);
    }

    playAgain() {
        this.uiManager.hideGameOverScreen();
        if (this.practiceMode) {
            this.startPracticeGame();
        } else {
            this.joinMultiplayerGame();
        }
    }

    updateGameFromRoomState(roomState) {
        if (roomState.timer !== undefined) {
            this.gameTimer = roomState.timer;
            this.uiManager.updateTimer(this.gameTimer);
        }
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

    // Helper methods for providing data to other modules
    getRenderData() {
        const items = this.practiceMode ? this.practiceItems : this.multiplayerManager.getRoomState();
        return {
            burgers: this.practiceMode ? items : (items.burgers || {}),
            powerups: this.practiceMode ? items : (items.powerups || {}),
            players: this.practiceMode ? [] : this.multiplayerManager.getOtherPlayers(),
            bots: this.practiceMode ? this.cpuBots : [],
            images: this.assetManager.getImages()
        };
    }

    getLeaderboardData() {
        const players = [];
        
        if (this.practiceMode) {
            players.push({ username: this.multiplayerManager.getPlayerName(), score: this.myScore, isMe: true });
            this.cpuBots.forEach(bot => {
                players.push({ username: bot.username, score: bot.score, isMe: false });
            });
        } else {
            players.push(...this.multiplayerManager.getAllPlayers());
        }
        
        return players.sort((a, b) => b.score - a.score);
    }

    getPlayerCount() {
        return this.practiceMode ? this.cpuBots.length + 1 : this.multiplayerManager.getPlayerCount();
    }

    getActivePowerups() {
        return Object.entries(this.powerups).filter(([type, data]) => 
            data.endTime > Date.now()
        );
    }

    getFinalScores() {
        const finalScores = this.getLeaderboardData();
        const winner = finalScores[0];
        const isWinner = this.practiceMode ? winner.score === this.myScore : winner.isMe;
        
        return {
            winner,
            isWinner,
            scores: finalScores
        };
    }
}

// Initialize game when page loads
window.addEventListener('load', () => {
    new GameEngine();
});