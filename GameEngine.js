class GameEngine {
    constructor() {
        this.gameState = 'menu';
        this.myPlayer = null;
        this.otherPlayers = new Map();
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
        this.renderer.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        
        document.getElementById('join-game-btn').addEventListener('click', () => this.joinMultiplayerGame());
        document.getElementById('practice-btn').addEventListener('click', () => this.startPracticeGame());
        document.getElementById('play-again-btn').addEventListener('click', () => this.playAgain());
        document.getElementById('main-menu-btn').addEventListener('click', () => this.uiManager.showWelcomeScreen());
    }

    setupMultiplayerCallbacks() {
        this.multiplayerManager.onPresenceUpdate((presence) => {
            this.otherPlayers.clear();
            Object.entries(presence).forEach(([clientId, playerData]) => {
                if (clientId !== this.multiplayerManager.room.clientId && playerData.x && playerData.y) {
                    const player = new Player(clientId, playerData.x, playerData.y, 
                        this.multiplayerManager.room.peers[clientId]?.username);
                    player.score = playerData.score || 0;
                    player.size = playerData.size || 1.0;
                    player.burgerType = playerData.burgerType || 'small';
                    player.burgerImageUrl = playerData.burgerImageUrl;
                    player.targetX = playerData.targetX || playerData.x;
                    player.targetY = playerData.targetY || playerData.y;
                    
                    // Apply freeze status from presence
                    if (playerData.frozenUntil && Date.now() < playerData.frozenUntil) {
                        player.frozenUntil = playerData.frozenUntil;
                    }
                    
                    this.otherPlayers.set(clientId, player);
                }
            });
            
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
                case 'freezeEffect':
                    this.applyFreezeEffect(data.timestamp, data.duration);
                    break;
                case 'gameStart':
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
                case 'playerEaten':
                    if (data.eatenPlayerId === this.multiplayerManager.room.clientId) {
                        this.respawnPlayer();
                    }
                    break;
            }
        });
    }

    async joinMultiplayerGame() {
        this.practiceMode = false;
        this.uiManager.hideWelcomeScreen();
        
        this.myPlayer = new Player(
            'me',
            Math.random() * this.renderer.canvas.width,
            Math.random() * this.renderer.canvas.height,
            this.multiplayerManager.getPlayerName()
        );
        
        this.myPlayer.burgerImageUrl = await this.assetManager.generateBurgerImage('small', 1);
        
        this.multiplayerManager.joinGame({
            x: this.myPlayer.x,
            y: this.myPlayer.y,
            targetX: this.myPlayer.x,
            targetY: this.myPlayer.y,
            score: 0,
            size: 1.0,
            burgerType: 'small',
            burgerImageUrl: this.myPlayer.burgerImageUrl,
            ready: true
        });

        this.gameState = 'playing';
        this.gameInterval = setInterval(() => this.gameLoop(), 1000/60);
        
        this.uiManager.updateRoundStatus('Live Arena - Eat or Be Eaten!');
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
        if (this.myPlayer) {
            this.myPlayer.moveTowardsTarget();
            this.updatePlayerMovement();
            this.checkPlayerCollisions();
        }
        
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

    handleMouseMove(e) {
        if (this.gameState !== 'playing' || !this.myPlayer) return;
        
        const rect = this.renderer.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        this.myPlayer.updateTarget(x, y);
        this.multiplayerManager.updatePlayerPosition(x, y);
    }

    handleCanvasClick(e) {
        if (this.gameState !== 'playing') return;
        
        const rect = this.renderer.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        if (this.myPlayer) {
            this.myPlayer.updateTarget(x, y);
            this.multiplayerManager.updatePlayerPosition(x, y);
        }
        
        this.checkBurgerCollection(x, y);
        this.checkPowerupCollection(x, y);
    }

    checkBurgerCollection(x, y) {
        if (!this.myPlayer) return;
        
        const playerRadius = this.myPlayer.getRadius();
        const items = this.multiplayerManager.getRoomState();
        const burgers = items.burgers || {};
        
        for (const [id, burger] of Object.entries(burgers)) {
            if (burger) {
                const distance = Math.sqrt(
                    (this.myPlayer.x - burger.x) ** 2 + 
                    (this.myPlayer.y - burger.y) ** 2
                );
                
                if (distance < playerRadius + 25) {
                    this.collectBurger(id, burger);
                    break;
                }
            }
        }
    }

    async collectBurger(id, burger) {
        this.myPlayer.score += burger.value;
        const sizeChanged = this.myPlayer.updateSize();
        
        if (sizeChanged) {
            this.myPlayer.burgerImageUrl = await this.assetManager.generateBurgerImage(
                this.myPlayer.burgerType,
                this.myPlayer.size
            );
        }
        
        this.multiplayerManager.updatePlayerStats(
            this.myPlayer.score,
            this.myPlayer.size,
            this.myPlayer.burgerType, 
            this.myPlayer.burgerImageUrl
        );
        
        this.multiplayerManager.collectBurger(id, this.myPlayer.score, burger.value);
        this.uiManager.updatePlayerInfo(this.myPlayer.score, this.myPlayer.size, this.myPlayer.burgerType);
    }

    updatePlayerMovement() {
        this.multiplayerManager.room.updatePresence({
            x: this.myPlayer.x,
            y: this.myPlayer.y
        });
    }

    checkPlayerCollisions() {
        if (!this.myPlayer) return;
        
        this.otherPlayers.forEach(otherPlayer => {
            const distance = Math.sqrt(
                (this.myPlayer.x - otherPlayer.x) ** 2 + 
                (this.myPlayer.y - otherPlayer.y) ** 2
            );
            
            const combinedRadius = this.myPlayer.getRadius() + otherPlayer.getRadius();
            
            if (distance < combinedRadius) {
                if (this.myPlayer.canEat(otherPlayer)) {
                    this.eatPlayer(otherPlayer);
                } else if (otherPlayer.canEat(this.myPlayer)) {
                    this.respawnPlayer();
                }
            }
        });
    }

    async eatPlayer(otherPlayer) {
        this.myPlayer.score += Math.floor(otherPlayer.size * 50);
        const sizeChanged = this.myPlayer.updateSize();
        
        if (sizeChanged) {
            this.myPlayer.burgerImageUrl = await this.assetManager.generateBurgerImage(
                this.myPlayer.burgerType, 
                this.myPlayer.size
            );
        }
        
        this.multiplayerManager.updatePlayerStats(
            this.myPlayer.score,
            this.myPlayer.size, 
            this.myPlayer.burgerType,
            this.myPlayer.burgerImageUrl
        );
        
        this.multiplayerManager.eatPlayer(otherPlayer.id);
        this.uiManager.updatePlayerInfo(this.myPlayer.score, this.myPlayer.size, this.myPlayer.burgerType);
    }

    respawnPlayer() {
        this.myPlayer.x = Math.random() * this.renderer.canvas.width;
        this.myPlayer.y = Math.random() * this.renderer.canvas.height;
        this.myPlayer.score = 0;
        this.myPlayer.size = 1.0;
        this.myPlayer.burgerType = 'small';
        
        this.multiplayerManager.updatePlayerStats(0, 1.0, 'small', this.myPlayer.burgerImageUrl);
        this.uiManager.updatePlayerInfo(0, 1.0, 'small');
    }

    updateTimer() {
        // Remove timer - continuous play  
        return;
    }

    endGame() {
        // Remove game ending - continuous play
        return;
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

    getRenderData() {
        const items = this.multiplayerManager.getRoomState();
        const players = Array.from(this.otherPlayers.values());
        if (this.myPlayer) {
            players.push(this.myPlayer);
        }
        
        return {
            burgers: items.burgers || {},
            powerups: items.powerups || {},
            players: players,
            bots: [],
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

    checkPowerupCollection(x, y) {
        if (!this.myPlayer) return;
        
        const playerRadius = this.myPlayer.getRadius();
        const items = this.multiplayerManager.getRoomState();
        const powerups = items.powerups || {};
        
        for (const [id, powerup] of Object.entries(powerups)) {
            if (powerup) {
                const distance = Math.sqrt(
                    (this.myPlayer.x - powerup.x) ** 2 + 
                    (this.myPlayer.y - powerup.y) ** 2
                );
                
                if (distance < playerRadius + 25) {
                    this.collectPowerup(id, powerup);
                    break;
                }
            }
        }
    }

    collectPowerup(id, powerup) {
        const timestamp = Date.now();
        
        // Apply powerup effect with timestamp
        this.powerups[powerup.type] = {
            endTime: timestamp + 15000, // 15 seconds
            startTime: timestamp,
            type: powerup.type
        };
        
        // Special handling for freeze powerup
        if (powerup.type === 'freeze') {
            // Send freeze effect to all other players
            this.multiplayerManager.sendFreezeEffect(timestamp, 15000);
        }
        
        this.multiplayerManager.collectPowerup(id, powerup.type);
        this.uiManager.updatePowerupDisplay(this.getActivePowerups());
        this.soundManager.playSound('powerup');
    }

    applyFreezeEffect(timestamp, duration) {
        if (this.myPlayer) {
            const frozenUntil = timestamp + duration;
            this.myPlayer.frozenUntil = frozenUntil;
            
            // Update presence to broadcast frozen status
            this.multiplayerManager.room.updatePresence({
                frozenUntil: frozenUntil
            });
            
            this.uiManager.showMessage('You have been frozen! ');
        }
    }

    getActivePowerups() {
        return Object.entries(this.powerups).filter(([type, data]) => 
            data.endTime > Date.now()
        );
    }
}

// Initialize game when page loads
window.addEventListener('load', () => {
    new GameEngine();
});