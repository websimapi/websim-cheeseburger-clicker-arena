class Burger {
    constructor(id, x, y, type, value, lifetime) {
        this.id = id;
        this.x = x;
        this.y = y;
        this.type = type;
        this.value = value;
        this.lifetime = lifetime;
    }
}

class Powerup {
    constructor(id, x, y, type, lifetime) {
        this.id = id;
        this.x = x;
        this.y = y;
        this.type = type;
        this.lifetime = lifetime;
    }
}

class Player {
    constructor(id, x, y, username) {
        this.id = id;
        this.x = x;
        this.y = y;
        this.targetX = x;
        this.targetY = y;
        this.username = username;
        this.score = 0;
        this.size = 1.0;
        this.burgerType = 'small';
        this.burgerImageUrl = null;
        this.speed = 2;
        this.frozenUntil = 0; // Timestamp when freeze effect ends
    }

    updateTarget(x, y) {
        this.targetX = x;
        this.targetY = y;
    }

    moveTowardsTarget() {
        const dx = this.targetX - this.x;
        const dy = this.targetY - this.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance > 5) {
            let moveSpeed = this.speed / Math.sqrt(this.size); // Bigger = slower
            
            // Apply freeze effect - reduce speed to 1/4
            if (Date.now() < this.frozenUntil) {
                moveSpeed *= 0.25;
            }
            
            this.x += (dx / distance) * moveSpeed;
            this.y += (dy / distance) * moveSpeed;
        }
    }

    updateSize() {
        const newSize = 1 + (this.score / 100);
        const oldBurgerType = this.burgerType;
        
        this.size = newSize;
        
        // Determine burger type based on size
        if (newSize >= 8) this.burgerType = 'mega';
        else if (newSize >= 4) this.burgerType = 'large';
        else if (newSize >= 2) this.burgerType = 'medium';
        else this.burgerType = 'small';
        
        return oldBurgerType !== this.burgerType;
    }

    canEat(otherPlayer) {
        return this.size >= otherPlayer.size * 1.4;
    }

    getRadius() {
        return Math.max(15, 15 * Math.sqrt(this.size));
    }
}