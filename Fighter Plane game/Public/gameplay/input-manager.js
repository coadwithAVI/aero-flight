// ==========================================
// PATH: gameplay/input-manager.js
// ==========================================

class InputManager {
    constructor(canvas) {
        this.canvas = canvas;
        this.keys = {};
        this.mouse = { isDown: false, x: 0, y: 0, dx: 0, dy: 0 };
        this._lastMouseX = null;
        this._lastMouseY = null;
        this.enabled = true;

        // Edge-triggered pause: getAction("pause") is true for one frame only
        this._pausePrev = false;
        this._pauseJustPressed = false;

        // --- KEYBOARD EVENTS ---
        window.addEventListener("keydown", (e) => {
            this.keys[e.code] = true;
            this.keys[e.key] = true; 
            this.keys[e.key.toLowerCase()] = true; 
        });

        window.addEventListener("keyup", (e) => {
            this.keys[e.code] = false;
            this.keys[e.key] = false;
            this.keys[e.key.toLowerCase()] = false;
        });

        // --- MOUSE EVENTS ---
        window.addEventListener("mousedown", () => { this.mouse.isDown = true; });
        window.addEventListener("mouseup", () => { this.mouse.isDown = false; });
        
        window.addEventListener("mousemove", (e) => {
            this.mouse.x = e.clientX;
            this.mouse.y = e.clientY;
            if (this._lastMouseX === null) {
                this._lastMouseX = e.clientX;
                this._lastMouseY = e.clientY;
                return;
            }
            this.mouse.dx += e.clientX - this._lastMouseX;
            this.mouse.dy += e.clientY - this._lastMouseY;
            this._lastMouseX = e.clientX;
            this._lastMouseY = e.clientY;
        });

        window.addEventListener("blur", () => this.reset());
        document.addEventListener("visibilitychange", () => { if(document.hidden) this.reset(); });
    }

    reset() {
        this.keys = {};
        this.mouse.isDown = false;
        this.mouse.dx = 0;
        this.mouse.dy = 0;
    }

    update(dt) {
        // Refresh the ESC edge state once per frame (called by the game loop)
        const pauseNow = !!(this.keys.Escape || this.keys["escape"]);
        this._pauseJustPressed = pauseNow && !this._pausePrev;
        this._pausePrev = pauseNow;

        if (!this.enabled) return;
        this.mouse.dx *= 0.7;
        this.mouse.dy *= 0.7;
    }

    getAction(action) {
        if (!this.enabled) return false;
        
        const isPressed = (...codes) => codes.some(c => this.keys[c]);

        switch (action) {
            // --- MOVEMENT ---
            case "moveForward":  return isPressed("KeyW", "ArrowUp", "w", "MobileUp");
            case "moveBackward": return isPressed("KeyS", "ArrowDown", "s", "MobileDown");
            case "moveLeft":     return isPressed("KeyA", "ArrowLeft", "a", "MobileLeft");
            case "moveRight":    return isPressed("KeyD", "ArrowRight", "d", "MobileRight");

            // --- ROLL (For Bank-to-Turn) ---
            case "rollLeft":     return isPressed("KeyA", "ArrowLeft", "a", "MobileLeft");
            case "rollRight":    return isPressed("KeyD", "ArrowRight", "d", "MobileRight");

            // --- BOOST (Updated: Space Bar) ---
            // ✅ FIX: Ab Space bar se boost hoga.
            case "boost":        return isPressed("Space", "MobileBoost");

            // --- FIRE (Updated: Shift Key) ---
            // ✅ FIX: Ab kisi bhi Shift key se fire hoga (ya Mouse click).
            case "fire":         return !!(this.mouse.isDown || isPressed("ShiftLeft", "ShiftRight", "Shift", "MobileFire"));

            // --- PITCH ---
            case "pitchUp":      return isPressed("KeyS", "ArrowDown", "s", "MobileDown");
            case "pitchDown":    return isPressed("KeyW", "ArrowUp", "w", "MobileUp");

            // --- PAUSE (edge-triggered ESC, see update()) ---
            case "pause":        return this._pauseJustPressed;

            default: return false;
        }
    }
}
window.InputManager = InputManager;
