class MultiplayerManager {
    constructor() {
        this.room = null;
    }

    async initialize() {
        this.room = new WebsimSocket();
        await this.room.initialize();
        
        // Handle reconnection when browser regains focus
        this.setupReconnectionHandling();
    }

    setupReconnectionHandling() {
        // Handle page visibility changes
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && this.room) {
                // Page became visible again, ensure connection is active
                this.handleReconnection();
            }
        });
        
        // Handle window focus
        window.addEventListener('focus', () => {
            if (this.room) {
                this.handleReconnection();
            }
        });
    }

    handleReconnection() {
        // Attempt to restore connection state if needed
        setTimeout(() => {
            if (this.room && this.room.presence) {
                // Re-send current presence to ensure we're still in sync
                const currentPresence = this.room.presence[this.room.clientId];
                if (currentPresence && currentPresence.ready) {
                    this.room.updatePresence(currentPresence);
                }
            }
        }, 100);
    }

    onPresenceUpdate(callback) {
        this.room.subscribePresence(callback);
    }

    onRoomStateUpdate(callback) {
        this.room.subscribeRoomState(callback);
    }

    onGameEvent(callback) {
        this.room.onmessage = (event) => {
            const data = event.data;
            callback(data.type, data);
        };
    }

    joinGame(initialPresence) {
        this.room.updatePresence(initialPresence);
    }

    updateRoomState(state) {
        this.room.updateRoomState(state);
    }

    spawnBurger(id, burger) {
        this.room.updateRoomState({
            burgers: {
                [id]: burger
            }
        });
    }

    removeBurger(id) {
        this.room.updateRoomState({
            burgers: {
                [id]: null
            }
        });
    }

    spawnPowerup(id, powerup) {
        this.room.updateRoomState({
            powerups: {
                [id]: powerup
            }
        });
    }

    removePowerup(id) {
        this.room.updateRoomState({
            powerups: {
                [id]: null
            }
        });
    }

    collectBurger(id, newScore, points) {
        this.room.updateRoomState({
            burgers: {
                [id]: null
            }
        });
        
        this.room.updatePresence({
            score: newScore
        });
        
        this.room.send({
            type: 'burgerCollected',
            burgerId: id,
            points: points,
            echo: false
        });
    }

    collectPowerup(id, powerupType) {
        this.room.updateRoomState({
            powerups: {
                [id]: null
            }
        });
        
        this.room.send({
            type: 'powerupCollected',
            powerupId: id,
            powerupType: powerupType,
            echo: false
        });
    }

    sendGameEvent(type, data = {}) {
        this.room.send({
            type: type,
            echo: true,
            ...data
        });
    }

    updateTimer(timer) {
        this.room.updateRoomState({
            timer: timer
        });
    }

    getRoomState() {
        return this.room.roomState;
    }

    getPlayerName() {
        return this.room.peers[this.room.clientId]?.username || 'Player';
    }

    getPlayerCount() {
        return Object.keys(this.room.presence).length;
    }

    getOtherPlayers() {
        return Object.entries(this.room.presence)
            .filter(([clientId]) => clientId !== this.room.clientId)
            .map(([clientId, presence]) => ({
                ...presence,
                username: this.room.peers[clientId]?.username
            }))
            .filter(player => player.x && player.y);
    }

    getAllPlayers() {
        return Object.entries(this.room.presence).map(([clientId, presence]) => ({
            username: this.room.peers[clientId]?.username,
            score: presence.score || 0,
            isMe: clientId === this.room.clientId
        }));
    }

    updatePlayerPosition(x, y) {
        this.room.updatePresence({
            x: x,
            y: y
        });
    }

    updatePlayerStats(score, size, burgerType, burgerImageUrl) {
        this.room.updatePresence({
            score: score,
            size: size,
            burgerType: burgerType,
            burgerImageUrl: burgerImageUrl
        });
    }

    eatPlayer(eatenPlayerId) {
        this.room.send({
            type: 'playerEaten',
            eatenPlayerId: eatenPlayerId,
            echo: false
        });
    }
}