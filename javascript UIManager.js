class UIManager {
    showWelcomeScreen() {
        document.getElementById('welcome-screen').classList.remove('hidden');
        document.getElementById('game-over-screen').classList.add('hidden');
        
        // Reset UI elements when showing welcome screen
        document.getElementById('score-value').textContent = '0';
        document.getElementById('combo-value').textContent = '1.0x';
        document.querySelector('.combo-label').textContent = 'Size:';
    }

    hideWelcomeScreen() {
        document.getElementById('welcome-screen').classList.add('hidden');
    }

    showGameOverScreen(finalData) {
        // Remove game over screen - continuous play
        return;
    }

    hideGameOverScreen() {
        // Remove game over screen - continuous play  
        return;
    }

    updatePlayerName(playerName) {
        document.getElementById('player-name').textContent = playerName;
    }

    updateRoundStatus(status) {
        document.getElementById('round-status').textContent = status;
    }

    updatePlayerInfo(score, size, burgerType) {
        document.getElementById('score-value').textContent = score;
        // Update combo display to show size
        document.getElementById('combo-value').textContent = `${size.toFixed(1)}x`;
        document.querySelector('.combo-label').textContent = 'Size:';
    }

    updateTimer(timeRemaining) {
        document.getElementById('time-remaining').textContent = timeRemaining;
    }

    updatePlayerCount(count) {
        document.getElementById('player-count-value').textContent = count;
    }

    updateLeaderboard(players) {
        const leaderboard = document.getElementById('leaderboard-list');
        
        leaderboard.innerHTML = players.map(player => 
            `<div class="leaderboard-item ${player.isMe ? 'me' : ''}">
                <span>${player.username}</span>
                <span>${player.score} 🍔</span>
            </div>`
        ).join('');
    }

    updatePowerupDisplay(activePowerups) {
        const powerupList = document.getElementById('powerup-list');
        
        powerupList.innerHTML = activePowerups.map(([type, data]) => {
            const timeLeft = Math.ceil((data.endTime - Date.now()) / 1000);
            return `<div class="powerup-item">
                <span>${this.getPowerupName(type)}</span>
                <span>${timeLeft}s</span>
            </div>`;
        }).join('');
    }

    getPowerupName(type) {
        const names = {
            speed: '⚡ Speed Boost',
            multiplier: '✨ 2x Points',
            freeze: '❄️ Freeze Others'
        };
        return names[type] || type;
    }

    showMessage(message) {
        const messageDisplay = document.getElementById('message-display');
        messageDisplay.innerHTML = `<div class="game-message">${message}</div>`;
        
        setTimeout(() => {
            messageDisplay.innerHTML = '';
        }, 3000);
    }
}