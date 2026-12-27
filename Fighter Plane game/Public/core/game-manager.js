// ==========================================
// PATH: core/game-manager.js
// ==========================================

class GameManager {
    constructor() {
        // Core
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.clock = new THREE.Clock();

        // Systems
        this.map = null;
        this.inputManager = null;

        this.playerController = null;
        this.cameraSystem = null;

        this.bulletSystem = null;
        this.weaponSystem = null;

        this.enemyManager = null;
        this.enemyAI = null; // (optional)

        this.collisionSystem = null;

        this.uiManager = null;
        this.minimap = null;

        // Audio
        this.sfx = null;
        this.music = null;
        this.audioStarted = false;

        // State
        this.isRunning = false;
        this.isPaused = false;

        // Debug
        this.debug = !!GAME_CONFIG.debugMode;
    }

    // ==========================================================
    // INIT
    // ==========================================================
    init() {
        console.log(`🚀 Initializing Sky Pilot v${GAME_CONFIG.version}...`);

        // Scene
        this.scene = new THREE.Scene();

        // Camera
        this.camera = new THREE.PerspectiveCamera(
            75,
            window.innerWidth / window.innerHeight,
            0.1,
            WORLD_CONFIG.worldSize ?? 10000
        );

        // Renderer (with fallbacks for browsers that block the default
        // WebGL request - see createRenderer)
        try {
            this.renderer = this.createRenderer();
        } catch (e) {
            console.error("❌ WebGL context could not be created in this browser/context.", e);
            this.showWebGLUnavailable();
            return;
        }

        this.renderer.setSize(window.innerWidth, window.innerHeight);
        const dpr = Math.min(1.0, window.devicePixelRatio || 1);
        this.renderer.setPixelRatio(dpr * (GAME_CONFIG.resolutionScale ?? 1.0));

        if (GAME_CONFIG.shadows) {
            this.renderer.shadowMap.enabled = true;
            this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        }

        document.body.appendChild(this.renderer.domElement);

        // Resize handler
        window.addEventListener("resize", () => this.onWindowResize(), false);

        // ✅ Initialize Systems (order matters)
        this.initSystems();

        // Start
        this.isRunning = true;
        this.animate();

        console.log("✅ GameManager Initialized.");
    }

    // ==========================================================
    // RENDERER (WebGL context creation with fallbacks)
    // ==========================================================
    createRenderer() {
        const antialias = !!GAME_CONFIG.antialiasing;
        const attempts = [
            // Original settings first
            { antialias },
            // Softer requests succeed in more environments (embedded /
            // sandboxed previews, VMs, software rendering): a low-power
            // preference and no stencil buffer are much easier to grant.
            { antialias, powerPreference: "low-power", failIfMajorPerformanceCaveat: false, stencil: false },
            { antialias: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: false, stencil: false }
        ];

        let lastError = null;
        for (const options of attempts) {
            try {
                return new THREE.WebGLRenderer(options);
            } catch (e) {
                lastError = e;
                console.warn("⚠️ WebGLRenderer attempt failed, retrying with softer options...", e.message);
            }
        }
        throw lastError;
    }

    // Shown instead of an uncaught "Error creating WebGL context" crash
    showWebGLUnavailable() {
        if (document.getElementById("webgl-error")) return;

        const overlay = document.createElement("div");
        overlay.id = "webgl-error";
        overlay.innerHTML = `
            <div class="webgl-card">
                <h1>⚠ WebGL unavailable</h1>
                <p>Sky Pilot needs WebGL to render 3D graphics, but this browser
                context has it disabled, so the game cannot start here.</p>
                <p><strong>Try this:</strong></p>
                <ol>
                    <li>Open the game preview in a <strong>new browser tab</strong> (direct link) instead of the embedded preview frame.</li>
                    <li>In Chrome/Edge enable <strong>Settings → System → “Use hardware acceleration when available”</strong>, then relaunch the browser.</li>
                    <li>Use a desktop browser (Chrome/Edge). Some in-app browsers and remote-desktop sessions disable WebGL entirely.</li>
                    <li>Check <strong>webglreport.com</strong> — if it reports WebGL as disabled, the steps above are required.</li>
                </ol>
                <div class="webgl-actions">
                    <button id="webgl-retry" type="button">RETRY</button>
                    <a href="./index.html">BACK TO MENU</a>
                </div>
            </div>
            <style>
                #webgl-error {
                    position: fixed; inset: 0; z-index: 999999;
                    background: #050b14; color: #fff;
                    font-family: Arial, Helvetica, sans-serif;
                    display: flex; align-items: center; justify-content: center;
                    padding: 20px;
                }
                #webgl-error .webgl-card {
                    width: min(560px, 94vw);
                    background: rgba(255,255,255,0.06);
                    border: 1px solid rgba(255,255,255,0.15);
                    border-radius: 16px; padding: 24px 28px;
                    line-height: 1.5; font-size: 15px;
                }
                #webgl-error h1 { margin: 0 0 12px; font-size: 26px; color: #ffb3b3; }
                #webgl-error ol { margin: 8px 0 18px; padding-left: 22px; }
                #webgl-error li { margin: 8px 0; }
                #webgl-error .webgl-actions { display: flex; gap: 12px; flex-wrap: wrap; }
                #webgl-error button, #webgl-error a {
                    padding: 12px 18px; border-radius: 10px; border: none;
                    font-weight: bold; cursor: pointer; text-decoration: none;
                    background: linear-gradient(90deg, #1abc9c, #00d4ff); color: #000;
                }
                #webgl-error a { background: rgba(255,255,255,0.12); color: #fff; }
            </style>
        `;
        document.body.appendChild(overlay);

        const retryBtn = document.getElementById("webgl-retry");
        if (retryBtn) retryBtn.addEventListener("click", () => location.reload());
    }

    initSystems() {
        // UI
        this.uiManager = new UIManager();

        // Minimap
        this.minimap = new MinimapSystem();

        // Audio
        this.sfx = new SFXManager();
        this.music = new MusicManager();

        // Apply saved user settings (volumes) to the audio systems
        if (typeof Settings !== "undefined") Settings.applyLive(null, this);

        // Input (pass GameManager so input can unlock audio if needed)
        this.inputManager = new InputManager(this);

        // Backup interaction for audio unlock
        window.addEventListener("mousedown", () => this.startAudioContext(), { once: true });
        window.addEventListener("touchstart", () => this.startAudioContext(), { once: true });

        // Map
        this.map = new GameMap(this.scene);

        // Player
        this.playerController = new PlayerController(this.scene, this.inputManager);

        // Camera follow
        this.cameraSystem = new CameraSystem(this.camera);
        this.cameraSystem.setTarget(this.playerController);

        // Bullets + weapon
        this.bulletSystem = new BulletSystem(this.scene);
        this.weaponSystem = new WeaponSystem(this.playerController, this.bulletSystem, this.inputManager);

        // Enemies
//        this.enemyManager = new EnemyManager(this.scene, this.playerController);

        // Collision
        this.collisionSystem = new CollisionSystem(this.playerController, this.bulletSystem, this.enemyManager, this.sfx);

        // Set initial camera
        if (this.playerController && this.playerController.mesh) {
            this.camera.position.set(0, 260, 80);
            this.camera.lookAt(this.playerController.mesh.position);
        }
    }

    // ==========================================================
    // AUDIO UNLOCK
    // ==========================================================
    startAudioContext() {
        if (this.audioStarted) return;

        this.audioStarted = true;

        if (this.sfx) this.sfx.init();
        if (this.music) this.music.playBGM();

        console.log("🔊 Audio Context Started");
    }

    // ==========================================================
    // RESIZE
    // ==========================================================
    onWindowResize() {
        if (!this.camera || !this.renderer) return;

        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();

        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    // ==========================================================
    // MAIN LOOP
    // ==========================================================
    animate() {
        if (!this.isRunning) return;

        requestAnimationFrame(() => this.animate());

        if (this.isPaused) {
            this.renderer.render(this.scene, this.camera);
            return;
        }

        const dt = this.clock.getDelta();

        // ---- INPUT (no update needed if your InputManager doesn't have update())
        if (this.inputManager && typeof this.inputManager.update === "function") {
            this.inputManager.update(dt);
        }

        // ---- PLAYER
        if (this.playerController) {
            this.playerController.update(dt);
        }

        // ---- WEAPON + BULLETS
        if (this.weaponSystem) this.weaponSystem.update(dt);
        if (this.bulletSystem) this.bulletSystem.update(dt);

        // ---- ENEMIES
        if (this.enemyManager) this.enemyManager.update(dt);

        // ---- COLLISIONS
        if (this.collisionSystem) this.collisionSystem.update(dt);

        // ---- CAMERA
        if (this.cameraSystem) this.cameraSystem.update(dt);

        // ---- MINIMAP
        if (this.minimap && this.playerController && this.playerController.mesh) {
            this.minimap.update(
                this.playerController.mesh,
                this.enemyManager ? this.enemyManager.enemies : []
            );
        }

        // ---- UI UPDATE
        if (this.uiManager) {
            const baseSpeed = PHYSICS_CONFIG.baseSpeed ?? 2.2;
            const boosting = this.inputManager && this.inputManager.getAction("boost");
            const speedNow = boosting ? baseSpeed * (PHYSICS_CONFIG.boostMultiplier ?? 2.0) : baseSpeed;

            this.uiManager.update(
                speedNow,
                this.playerController ? (this.playerController.health ?? 100) : 100,
                this.enemyManager ? (this.enemyManager.score ?? 0) : 0,
                this.playerController ? (this.playerController.boostEnergy ?? (PHYSICS_CONFIG.boostMax ?? 100)) : (PHYSICS_CONFIG.boostMax ?? 100)
            );
        }

        // ---- SFX ENGINE PITCH
        if (this.sfx && this.audioStarted && this.inputManager) {
            const boosting = this.inputManager.getAction("boost");
            // 0.4 idle/normal, 1.0 boost
            this.sfx.updateEnginePitch(boosting ? 1.0 : 0.4);
        }

        // ---- RENDER
        this.renderer.render(this.scene, this.camera);
    }

    // ==========================================================
    // STATE HELPERS
    // ==========================================================
    pause() {
        this.isPaused = true;
    }

    resume() {
        this.isPaused = false;
    }

    stop() {
        this.isRunning = false;
    }
}

window.GameManager = GameManager;
