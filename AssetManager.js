class AssetManager {
    constructor() {
        this.burgerImages = {};
        this.powerupImages = {};
    }

    async loadAssets() {
        this.burgerImages.normal = new Image();
        this.burgerImages.normal.src = 'cheeseburger.png';
        
        this.burgerImages.golden = new Image();
        this.burgerImages.golden.src = 'golden-burger.png';
        
        this.powerupImages.speed = new Image();
        this.powerupImages.speed.src = 'speed-powerup.png';
        
        this.powerupImages.multiplier = new Image();
        this.powerupImages.multiplier.src = 'multiplier-powerup.png';
        
        this.powerupImages.freeze = new Image();
        this.powerupImages.freeze.src = 'freeze-powerup.png';
    }

    getImages() {
        return {
            burgers: this.burgerImages,
            powerups: this.powerupImages
        };
    }
}

