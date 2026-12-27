//Global settings
// ==========================================
// PATH: core/game-config.js
// ==========================================

const GAME_CONFIG = {
    // --- System Settings ---
    version: "0.1.0",
    debugMode: true,        // Agar true hai, toh screen par extra info (FPS, positions) dikhegi
    showFPS: true,          // Frame rate counter
    
    // --- Graphics / Performance ---
    targetFPS: 60,
    shadows: false,         // Shadows on/off (Performance ke liye off kar sakte hain)
    antialiasing: true,     // Smooth edges (High performance cost)
    resolutionScale: 1.0,   // 1.0 = Full Res, 0.5 = Half Res (Low end PC ke liye)

    // --- Audio Defaults ---
    masterVolume: 1.0,
    musicVolume: 0.7,
    sfxVolume: 1.0,

    // --- Input Preferences ---
    invertY: false,         // Flight games mein kuch log "Down" daba kar "Up" jana pasand karte hain
    sensitivity: 1.0        // Global mouse/stick sensitivity multiplier
};

// ==========================================================
// ✅ FIX: Apply user settings saved from settings.html.
// Iske bina Settings page ke Save/Reset buttons sirf
// localStorage mein likhte the, par game unhe kabhi padta
// hi nahi tha (settings ka koi effect nahi hota tha).
// Defaults bilkul same rehte hain — sirf tab apply hota hai
// jab user ne settings.html mein kuch badla ho.
// ==========================================================
try {
    const raw = (typeof localStorage !== "undefined")
        ? localStorage.getItem("SKY_PILOT_SETTINGS")
        : null;

    if (raw) {
        const s = JSON.parse(raw);
        if (s && typeof s === "object") {
            if (typeof s.masterVolume === "number") GAME_CONFIG.masterVolume = s.masterVolume;
            if (typeof s.musicVolume === "number") GAME_CONFIG.musicVolume = s.musicVolume;
            if (typeof s.sfxVolume === "number") GAME_CONFIG.sfxVolume = s.sfxVolume;
            if (typeof s.sensitivity === "number") GAME_CONFIG.sensitivity = s.sensitivity;
            if (typeof s.invertY === "boolean") GAME_CONFIG.invertY = s.invertY;
        }
    }
} catch (e) {
    // corrupted storage -> defaults use karo
}

// Agar ES6 use kar rahe ho:
// export default GAME_CONFIG;