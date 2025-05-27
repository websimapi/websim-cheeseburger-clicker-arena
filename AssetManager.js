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

    async generateBurgerImage(type, size) {
        const prompts = {
            small: "Small cute cheeseburger, simple design, game icon style",
            medium: "Medium-sized delicious cheeseburger with extra toppings, game icon style", 
            large: "Large gourmet cheeseburger with multiple patties and toppings, game icon style",
            mega: "Massive epic cheeseburger tower with multiple layers, golden glow, game icon style"
        };
        
        try {
            const result = await websim.imageGen({
                prompt: prompts[type] + ", transparent background, centered, high quality",
                transparent: true,
                aspect_ratio: "1:1"
            });
            return result.url;
        } catch (error) {
            console.error('Failed to generate burger image:', error);
            return null;
        }
    }

    getImages() {
        return {
            burgers: this.burgerImages,
            powerups: this.powerupImages
        };
    }
}