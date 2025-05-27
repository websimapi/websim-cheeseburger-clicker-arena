class UIManager {
    showWelcomeScreen() {
        document.getElementById('welcome-screen').classList.remove('hidden');
        document.getElementById('game-over-screen').classList.add('hidden');
    }

    hideWelcomeScreen() {
        document.getElementById('welcome-screen').classList.add('hidden');
    }

    showGameOverScreen(finalData) {
        document.getElementById('game-over-screen').classList.remove('hidden');
        
        document.getElementById('game-result').textContent = 
            finalData.isWinner ? '🏆 You Won! 🏆' : `${finalData.winner.username} Wins!`;
            
        const finalScoresHtml = finalData.scores.map((player, index) => 
            `<div class="final-score-item ${player.isMe ? 'me' : ''}">
                <span class="rank">#${index + 1}</span>
                <span class="name">${player.username}</span>
                <span class="score">${player.score} 🍔</span>
            </div>`
        ).join('');
        
        document.getElementById('final-scores').innerHTML = finalScoresHtml;
        
        // Auto-hide after 4 seconds for continuous play
        setTimeout(() => {
            this.hideGameOverScreen();
        }, 4000);
    }

    hideGameOverScreen() {
        document.getElementById('game-over-screen').classList.add('hidden');
    }

    updatePlayerName(playerName) {
        document.getElementById('player-name').textContent = playerName;
    }

    updateRoundStatus(status) {
        document.getElementById('round-status').textContent = status;
    }

    updateScore(score, combo) {
        document.getElementById('score-value').textContent = score;
        document.getElementById('combo-value').textContent = combo;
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