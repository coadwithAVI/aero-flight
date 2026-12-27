// ==========================================
// PATH: core/settings.js
// ==========================================

/**
 * Settings - single source of truth for user preferences.
 *
 * Used by settings.html, the in-game pause-menu settings panel,
 * GAME_CONFIG (applied at boot) and the live game (applyLive).
 * Stored in localStorage under SKY_PILOT_SETTINGS.
 *
 * Include this file BEFORE core/game-config.js.
 */
(function () {
    const STORAGE_KEY = "SKY_PILOT_SETTINGS";

    const DEFAULTS = Object.freeze({
        masterVolume: 1.0,
        musicVolume: 0.7,
        sfxVolume: 1.0,
        sensitivity: 1.0,
        invertY: false
    });

    const RANGES = {
        masterVolume: [0, 1],
        musicVolume: [0, 1],
        sfxVolume: [0, 1],
        sensitivity: [0.2, 2.0]
    };

    function clampNumber(value, min, max, fallback) {
        const n = parseFloat(value);
        if (!isFinite(n)) return fallback;
        return Math.min(max, Math.max(min, n));
    }

    // Merge input over defaults and clamp every value to its valid range
    function normalize(input) {
        const settings = { ...DEFAULTS, ...(input && typeof input === "object" ? input : {}) };
        for (const key of Object.keys(RANGES)) {
            settings[key] = clampNumber(settings[key], RANGES[key][0], RANGES[key][1], DEFAULTS[key]);
        }
        settings.invertY = !!settings.invertY;
        return settings;
    }

    function load() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return { ...DEFAULTS };
            return normalize(JSON.parse(raw));
        } catch (e) {
            return { ...DEFAULTS };
        }
    }

    function save(settings) {
        const normalized = normalize(settings);
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
        } catch (e) { /* storage unavailable: settings just won't persist */ }
        return normalized;
    }

    function reset() {
        return save({ ...DEFAULTS });
    }

    /**
     * Push settings into the running game immediately:
     * GAME_CONFIG (read by PlayerController) + the audio systems.
     * @param {Object} [settings] - defaults to the stored settings
     * @param {Object} [game] - defaults to window.game
     */
    function applyLive(settings, game) {
        const s = normalize(settings || load());

        if (typeof GAME_CONFIG !== "undefined") {
            GAME_CONFIG.masterVolume = s.masterVolume;
            GAME_CONFIG.musicVolume = s.musicVolume;
            GAME_CONFIG.sfxVolume = s.sfxVolume;
            GAME_CONFIG.sensitivity = s.sensitivity;
            GAME_CONFIG.invertY = s.invertY;
        }

        const g = game || (typeof window !== "undefined" ? window.game : null);
        if (g) {
            if (g.sfx && g.sfx.setSfxVolume) g.sfx.setSfxVolume(s.masterVolume, s.sfxVolume);
            if (g.procAudio && g.procAudio.setVolumes) g.procAudio.setVolumes(s);
            if (g.music && g.music.setMusicVolume) g.music.setMusicVolume(s.masterVolume, s.musicVolume);
        }

        return s;
    }

    // Keep open game tabs in sync when settings change in another tab
    if (typeof window !== "undefined" && window.addEventListener) {
        window.addEventListener("storage", (e) => {
            if (e.key === STORAGE_KEY) applyLive(load(), window.game);
        });
    }

    window.Settings = {
        KEY: STORAGE_KEY,
        DEFAULTS,
        load,
        save,
        reset,
        applyLive,
        normalize
    };
})();
