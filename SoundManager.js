class SoundManager {
    playSound(soundName) {
        const audio = document.getElementById(`${soundName}-sound`);
        if (audio) {
            audio.currentTime = 0;
            audio.play().catch(() => {}); // Ignore autoplay restrictions
        }
    }
}