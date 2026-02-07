/**
 * Simon Game - Classic Memory Challenge
 * Built with Vanilla JavaScript ES6+, Web Audio API
 */

class SimonGame {
    constructor() {
        // Game state
        this.sequence = [];
        this.playerSequence = [];
        this.score = 0;
        this.isPlaying = false;
        this.isStrict = false;
        this.isPowerOn = false;
        this.isShowingSequence = false;
        this.audioContext = null;
        
        // Game settings
        this.settings = {
            winScore: 20,
            baseDelay: 1000,      // Base delay between sequence items (ms)
            minDelay: 400,        // Minimum delay at higher levels
            clickDuration: 300,   // Duration of button press
            errorRepeatDelay: 1000, // Delay before repeating after error
            tones: [
                329.63, // E4 - Green
                261.63, // C4 - Red
                220.00, // A3 - Yellow
                164.81  // E3 - Blue
            ]
        };
        
        // DOM elements
        this.elements = {
            powerSwitch: document.getElementById('powerSwitch'),
            startBtn: document.getElementById('startBtn'),
            strictBtn: document.getElementById('strictBtn'),
            strictLed: document.getElementById('strictLed'),
            scoreDisplay: document.getElementById('score'),
            colorPads: document.querySelectorAll('.color-pad')
        };
        
        this.init();
    }
    
    /**
     * Initialize game and set up event listeners
     */
    init() {
        // Power switch
        this.elements.powerSwitch.addEventListener('change', (e) => {
            this.togglePower(e.target.checked);
        });
        
        // Start button
        this.elements.startBtn.addEventListener('click', () => {
            if (this.isPowerOn && !this.isShowingSequence) {
                this.startGame();
            }
        });
        
        // Strict mode button
        this.elements.strictBtn.addEventListener('click', () => {
            if (this.isPowerOn && !this.isPlaying) {
                this.toggleStrict();
            }
        });
        
        // Color pads - Click/Touch events
        this.elements.colorPads.forEach(pad => {
            const colorIndex = parseInt(pad.dataset.color);
            
            // Mouse events
            pad.addEventListener('click', (e) => {
                e.preventDefault();
                if (this.canPlayerInput()) {
                    this.handlePlayerInput(colorIndex);
                }
            });
            
            // Touch events for mobile
            pad.addEventListener('touchstart', (e) => {
                e.preventDefault();
                if (this.canPlayerInput()) {
                    this.handlePlayerInput(colorIndex);
                }
            }, { passive: false });
            
            // Keyboard events (for accessibility)
            pad.addEventListener('keydown', (e) => {
                if ((e.key === 'Enter' || e.key === ' ') && this.canPlayerInput()) {
                    e.preventDefault();
                    this.handlePlayerInput(colorIndex);
                }
            });
        });
        
        // Initialize display
        this.updateDisplay('--');
        this.disableColorPads();
    }
    
    /**
     * Toggle power on/off
     */
    togglePower(isOn) {
        this.isPowerOn = isOn;
        
        if (isOn) {
            this.updateDisplay('--');
            this.elements.startBtn.disabled = false;
            this.elements.strictBtn.disabled = false;
            this.initAudioContext();
        } else {
            this.resetGame();
            this.updateDisplay('');
            this.elements.startBtn.disabled = true;
            this.elements.strictBtn.disabled = true;
            this.elements.strictLed.classList.remove('active');
            this.isStrict = false;
            
            if (this.audioContext) {
                this.audioContext.close();
                this.audioContext = null;
            }
        }
    }
    
    /**
     * Initialize Web Audio API
     */
    initAudioContext() {
        if (!this.audioContext) {
            try {
                this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            } catch (error) {
                console.warn('Web Audio API not supported:', error);
            }
        }
    }
    
    /**
     * Toggle strict mode
     */
    toggleStrict() {
        this.isStrict = !this.isStrict;
        
        if (this.isStrict) {
            this.elements.strictLed.classList.add('active');
        } else {
            this.elements.strictLed.classList.remove('active');
        }
    }
    
    /**
     * Start a new game
     */
    startGame() {
        this.resetGame();
        this.isPlaying = true;
        this.score = 0;
        this.updateDisplay(this.score);
        
        // Add first move to sequence
        this.addToSequence();
        
        // Small delay before showing first sequence
        setTimeout(() => {
            this.showSequence();
        }, 500);
    }
    
    /**
     * Reset game state
     */
    resetGame() {
        this.sequence = [];
        this.playerSequence = [];
        this.score = 0;
        this.isPlaying = false;
        this.isShowingSequence = false;
        this.disableColorPads();
    }
    
    /**
     * Add a random color to the sequence
     */
    addToSequence() {
        const randomColor = Math.floor(Math.random() * 4);
        this.sequence.push(randomColor);
    }
    
    /**
     * Show the current sequence to the player
     */
    async showSequence() {
        this.isShowingSequence = true;
        this.disableColorPads();
        this.playerSequence = [];
        
        // Calculate delay based on current level (progressive difficulty)
        const delay = this.calculateDelay();
        
        // Show each color in sequence
        for (let i = 0; i < this.sequence.length; i++) {
            await this.wait(delay);
            await this.lightUpPad(this.sequence[i]);
        }
        
        // Enable player input after sequence
        this.isShowingSequence = false;
        this.enableColorPads();
    }
    
    /**
     * Calculate delay based on current level for progressive difficulty
     */
    calculateDelay() {
        const level = this.sequence.length;
        const delayReduction = Math.min(level * 30, this.settings.baseDelay - this.settings.minDelay);
        return Math.max(this.settings.baseDelay - delayReduction, this.settings.minDelay);
    }
    
    /**
     * Light up a specific pad
     */
    async lightUpPad(colorIndex) {
        const pad = this.elements.colorPads[colorIndex];
        
        // Add active class
        pad.classList.add('active');
        
        // Play sound
        this.playTone(colorIndex);
        
        // Wait for click duration
        await this.wait(this.settings.clickDuration);
        
        // Remove active class
        pad.classList.remove('active');
    }
    
    /**
     * Play tone using Web Audio API
     */
    playTone(colorIndex) {
        if (!this.audioContext) return;
        
        try {
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(this.audioContext.destination);
            
            // Set frequency based on color
            oscillator.frequency.value = this.settings.tones[colorIndex];
            oscillator.type = 'sine';
            
            // Set volume envelope
            const now = this.audioContext.currentTime;
            gainNode.gain.setValueAtTime(0, now);
            gainNode.gain.linearRampToValueAtTime(0.3, now + 0.01);
            gainNode.gain.exponentialRampToValueAtTime(0.01, now + this.settings.clickDuration / 1000);
            
            oscillator.start(now);
            oscillator.stop(now + this.settings.clickDuration / 1000);
        } catch (error) {
            console.warn('Error playing tone:', error);
        }
    }
    
    /**
     * Play error sound
     */
    playErrorSound() {
        if (!this.audioContext) return;
        
        try {
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(this.audioContext.destination);
            
            oscillator.frequency.value = 110; // Low A note for error
            oscillator.type = 'sawtooth';
            
            const now = this.audioContext.currentTime;
            gainNode.gain.setValueAtTime(0, now);
            gainNode.gain.linearRampToValueAtTime(0.3, now + 0.01);
            gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
            
            oscillator.start(now);
            oscillator.stop(now + 0.5);
        } catch (error) {
            console.warn('Error playing error sound:', error);
        }
    }
    
    /**
     * Play victory sound
     */
    playVictorySound() {
        if (!this.audioContext) return;
        
        try {
            const notes = [523.25, 659.25, 783.99, 1046.50]; // C, E, G, C (Major chord)
            let delay = 0;
            
            notes.forEach((freq, index) => {
                setTimeout(() => {
                    const oscillator = this.audioContext.createOscillator();
                    const gainNode = this.audioContext.createGain();
                    
                    oscillator.connect(gainNode);
                    gainNode.connect(this.audioContext.destination);
                    
                    oscillator.frequency.value = freq;
                    oscillator.type = 'sine';
                    
                    const now = this.audioContext.currentTime;
                    gainNode.gain.setValueAtTime(0, now);
                    gainNode.gain.linearRampToValueAtTime(0.2, now + 0.01);
                    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
                    
                    oscillator.start(now);
                    oscillator.stop(now + 0.4);
                }, delay);
                
                delay += 150;
            });
        } catch (error) {
            console.warn('Error playing victory sound:', error);
        }
    }
    
    /**
     * Handle player input
     */
    async handlePlayerInput(colorIndex) {
        if (!this.canPlayerInput()) return;
        
        // Light up the pad
        await this.lightUpPad(colorIndex);
        
        // Add to player sequence
        this.playerSequence.push(colorIndex);
        
        // Check if the move is correct
        const currentIndex = this.playerSequence.length - 1;
        
        if (this.playerSequence[currentIndex] !== this.sequence[currentIndex]) {
            // Wrong move
            this.handleError();
        } else if (this.playerSequence.length === this.sequence.length) {
            // Player completed the sequence correctly
            this.handleCorrectSequence();
        }
        // Otherwise, continue waiting for more input
    }
    
    /**
     * Handle correct sequence completion
     */
    async handleCorrectSequence() {
        this.score++;
        this.updateDisplay(this.score);
        
        // Check for victory
        if (this.score >= this.settings.winScore) {
            this.handleVictory();
            return;
        }
        
        // Add next color to sequence
        this.addToSequence();
        
        // Small delay before showing next sequence
        await this.wait(800);
        this.showSequence();
    }
    
    /**
     * Handle player error
     */
    async handleError() {
        this.disableColorPads();
        this.playErrorSound();
        
        // Flash the display to indicate error
        this.elements.scoreDisplay.parentElement.classList.add('error');
        this.updateDisplay('!!');
        
        await this.wait(500);
        
        this.elements.scoreDisplay.parentElement.classList.remove('error');
        this.updateDisplay(this.score);
        
        if (this.isStrict) {
            // In strict mode, restart from beginning
            await this.wait(this.settings.errorRepeatDelay);
            this.startGame();
        } else {
            // In normal mode, repeat the current sequence
            await this.wait(this.settings.errorRepeatDelay);
            this.showSequence();
        }
    }
    
    /**
     * Handle victory
     */
    async handleVictory() {
        this.disableColorPads();
        this.playVictorySound();
        
        // Celebrate!
        this.elements.scoreDisplay.parentElement.classList.add('win');
        
        // Animate the pads
        for (let i = 0; i < 3; i++) {
            for (let j = 0; j < 4; j++) {
                this.elements.colorPads[j].classList.add('active');
            }
            await this.wait(200);
            for (let j = 0; j < 4; j++) {
                this.elements.colorPads[j].classList.remove('active');
            }
            await this.wait(200);
        }
        
        this.elements.scoreDisplay.parentElement.classList.remove('win');
        
        // Reset game
        this.resetGame();
        this.updateDisplay('--');
    }
    
    /**
     * Check if player can provide input
     */
    canPlayerInput() {
        return this.isPowerOn && 
               this.isPlaying && 
               !this.isShowingSequence && 
               this.playerSequence.length < this.sequence.length;
    }
    
    /**
     * Enable color pads for player input
     */
    enableColorPads() {
        this.elements.colorPads.forEach(pad => {
            pad.disabled = false;
        });
    }
    
    /**
     * Disable color pads
     */
    disableColorPads() {
        this.elements.colorPads.forEach(pad => {
            pad.disabled = true;
        });
    }
    
    /**
     * Update score display
     */
    updateDisplay(value) {
        if (value === '') {
            this.elements.scoreDisplay.textContent = '';
        } else if (typeof value === 'number') {
            this.elements.scoreDisplay.textContent = value.toString().padStart(2, '0');
        } else {
            this.elements.scoreDisplay.textContent = value;
        }
    }
    
    /**
     * Utility function to wait/delay
     */
    wait(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Initialize game when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    const game = new SimonGame();
    
    // Expose game instance for debugging (optional)
    if (typeof window !== 'undefined') {
        window.simonGame = game;
    }
});
