class GameRenderer {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.playerImageCache = new Map();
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

    render(data) {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        this.renderBackground();
        
        Object.values(data.burgers).forEach(burger => {
            if (burger) this.renderBurger(burger, data.images);
        });
        
        Object.values(data.powerups).forEach(powerup => {
            if (powerup) this.renderPowerup(powerup, data.images);
        });
        
        data.players.forEach(player => this.renderPlayer(player));
        data.bots.forEach(bot => this.renderBot(bot));
    }

    renderBackground() {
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

    renderBurger(burger, images) {
        this.ctx.save();
        
        if (burger.type === 'golden') {
            this.ctx.shadowColor = '#FFD700';
            this.ctx.shadowBlur = 20;
        }
        
        if (images.burgers[burger.type] && images.burgers[burger.type].complete) {
            this.ctx.drawImage(images.burgers[burger.type], burger.x - 25, burger.y - 25, 50, 50);
        } else {
            this.ctx.font = '40px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.fillStyle = burger.type === 'golden' ? '#FFD700' : '#8B4513';
            this.ctx.fillText('🍔', burger.x, burger.y + 15);
        }
        
        this.ctx.font = '14px bold Arial';
        this.ctx.textAlign = 'center';
        this.ctx.fillStyle = 'white';
        this.ctx.strokeStyle = 'black';
        this.ctx.lineWidth = 2;
        this.ctx.strokeText(`+${burger.value}`, burger.x, burger.y - 35);
        this.ctx.fillText(`+${burger.value}`, burger.x, burger.y - 35);
        
        this.ctx.restore();
    }

    renderPowerup(powerup, images) {
        this.ctx.save();
        
        const glowIntensity = Math.sin(Date.now() * 0.01) * 0.5 + 0.5;
        this.ctx.shadowColor = '#FFD700';
        this.ctx.shadowBlur = 10 + glowIntensity * 15;
        
        const emojis = {
            speed: '⚡',
            multiplier: '✨',
            freeze: '❄️'
        };
        
        if (images.powerups[powerup.type] && images.powerups[powerup.type].complete) {
            this.ctx.drawImage(images.powerups[powerup.type], powerup.x - 20, powerup.y - 20, 40, 40);
        } else {
            this.ctx.font = '30px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.fillText(emojis[powerup.type] || '?', powerup.x, powerup.y + 10);
        }
        
        this.ctx.restore();
    }

    renderPlayer(player) {
        this.ctx.save();
        
        const radius = player.getRadius();
        
        // Add freeze visual effect
        if (Date.now() < player.frozenUntil) {
            this.ctx.shadowColor = '#87CEEB';
            this.ctx.shadowBlur = 15;
            this.ctx.globalAlpha = 0.8;
        }
        
        // Draw player as burger
        if (player.burgerImageUrl) {
            let img = this.playerImageCache.get(player.burgerImageUrl);
            if (!img) {
                img = new Image();
                img.src = player.burgerImageUrl;
                this.playerImageCache.set(player.burgerImageUrl, img);
            }
            
            if (img.complete && img.naturalHeight !== 0) {
                const size = radius * 2;
                this.ctx.drawImage(
                    img, 
                    player.x - radius, 
                    player.y - radius, 
                    size, 
                    size
                );
            } else {
                // Fallback while image loads
                this.ctx.font = `${radius * 1.5}px Arial`;
                this.ctx.textAlign = 'center';
                this.ctx.fillText('🍔', player.x, player.y + radius * 0.3);
            }
        } else {
            // Fallback burger emoji
            this.ctx.font = `${radius * 1.5}px Arial`;
            this.ctx.textAlign = 'center';
            this.ctx.fillText('🍔', player.x, player.y + radius * 0.3);
        }
        
        // Add freeze indicator
        if (Date.now() < player.frozenUntil) {
            this.ctx.font = '16px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.fillStyle = '#87CEEB';
            this.ctx.strokeStyle = 'white';
            this.ctx.lineWidth = 2;
            this.ctx.strokeText('🧊', player.x + radius, player.y - radius);
            this.ctx.fillText('🧊', player.x + radius, player.y - radius);
        }
        
        // Username
        this.ctx.font = '12px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.fillStyle = 'white';
        this.ctx.strokeStyle = 'black';
        this.ctx.lineWidth = 2;
        this.ctx.strokeText(player.username, player.x, player.y - radius - 10);
        this.ctx.fillText(player.username, player.x, player.y - radius - 10);
        
        // Size indicator
        this.ctx.font = '10px Arial';
        this.ctx.strokeText(`${player.size.toFixed(1)}x`, player.x, player.y - radius + 5);
        this.ctx.fillText(`${player.size.toFixed(1)}x`, player.x, player.y - radius + 5);
        
        this.ctx.restore();
    }

    renderBot(bot) {
        this.ctx.save();
        
        this.ctx.beginPath();
        this.ctx.arc(bot.x, bot.y, 15, 0, Math.PI * 2);
        this.ctx.fillStyle = '#FF6347';
        this.ctx.fill();
        this.ctx.strokeStyle = 'white';
        this.ctx.lineWidth = 2;
        this.ctx.stroke();
        
        this.ctx.font = '12px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.fillStyle = 'white';
        this.ctx.strokeStyle = 'black';
        this.ctx.lineWidth = 1;
        this.ctx.strokeText(bot.username, bot.x, bot.y - 25);
        this.ctx.fillText(bot.username, bot.x, bot.y - 25);
        
        this.ctx.restore();
    }
}