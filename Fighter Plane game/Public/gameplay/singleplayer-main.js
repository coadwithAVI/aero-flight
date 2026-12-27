// ==========================================
// PATH: gameplay/singleplayer-main.js
// ==========================================

/**
 * Singleplayer Main (FINAL - STABLE + Enemy Shooting)
 *
 * Fixes:
 * ✅ NEVER recreates PlayerController inside loop (BIG BUG FIX)
 * ✅ Injects terrainMesh into playerController one time
 * ✅ Rings spawn above terrain
 * ✅ Enemies update works
 * ✅ Minimap shows rings + active ring
 * ✅ Leaderboard
 *
 * NEW:
 * ✅ Enemy bullets system
 * ✅ Enemy weapon system (personalities)
 */

window.addEventListener("load", () => {
    console.log("🛩️ Singleplayer Mode Booting...");

    // ----------------------------------------------------------
    // 1) Game Core
    // ----------------------------------------------------------
    const game = new GameManager();
    game.init();
    game.procAudio = new ProceduralAudio();
    window.game = game;

    const leaderboard = new LeaderboardUI();

    window.addEventListener("click", async () => {
        if (game.procAudio) await game.procAudio.unlock();
    }, { once: true });

    // ✅ FIX: keyboard se bhi audio unlock ho jaye (pehle sirf click tha)
    window.addEventListener("keydown", async () => {
        if (game.procAudio) await game.procAudio.unlock();
    }, { once: true });

    // ✅ FIX: MobileControls desktop par bhi render ho jata tha
    // (joystick + buttons hamesha visible). Ab sirf touch devices par.
    const isTouchDevice =
        /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
        (navigator.maxTouchPoints > 0);

    if (isTouchDevice) {
        new MobileControls(game.inputManager);
    }

    // ----------------------------------------------------------
    // 2) Terrain mesh connect to player (IMPORTANT)
    // ----------------------------------------------------------
    if (game.playerController && game.map?.terrainMesh) {
        game.playerController.setTerrainMesh(game.map.terrainMesh);
    }

    // ----------------------------------------------------------
    // 3) Rings (Terrain-safe spawn)
    // ----------------------------------------------------------
    const ringSystem = new RingSystem(game.scene, game.map?.terrainMesh, {
        ringCount: 8,
        terrainClearance: 30
    });

    ringSystem.onLapComplete = () => {
        console.log("🏆 Victory! Race Completed");

        game.isPaused = true;

        if (game.procAudio) game.procAudio.stopBoost();
        if (game.uiManager?.showVictory) game.uiManager.showVictory();
        if (game.procAudio) game.procAudio.victory();

        if (game.music) game.music.stopBGM();
        setTimeout(() => {
            if (game.music) game.music.playBGM();
        }, 2200);
    };

    // medkit system
    const medkitSystem = new MedkitSystem(game.scene, game.map?.terrainMesh, {
        count: 4,
        healAmount: 50,
        respawnDelay: 7
    });

    // ----------------------------------------------------------
    // 4) Weapons + Bullets
    // ----------------------------------------------------------
    const bulletSystem = new BulletSystem(game.scene);

    const weaponSystem = new WeaponSystem(
        game.playerController,
        bulletSystem,
        game.inputManager,
        game.sfx,
        {
            fireRate: 12,
            spread: 0.02,

            camera: game.camera,
            screenAimAssist: true,
            screenAimRadius: 0.65,
            screenAimStrength: 0.85,

            getTargets: () => game.enemyManager ? game.enemyManager.enemies.map(e => e.mesh) : []
        }
    );

    // ----------------------------------------------------------
    // 5) Enemies
    // ----------------------------------------------------------
    game.enemyManager = new EnemyManager(game.scene, game.playerController, ringSystem, game.map?.terrainMesh);

    // ✅ spawn enemies now
    game.enemyManager.init();

    // ----------------------------------------------------------
    // ✅ FIX: EnemyWeaponSystem + EnemyBulletSystem ka poora block
    // hata diya. Woh system kabhi fire nahi karta tha kyunki:
    //   1) enemy-weapon-system.js mein `!e.alive` check hai, par
    //      EnemyManager enemies par `alive` set hi nahi karta.
    //   2) Uske bullets CollisionSystem mein kabhi check hi nahi
    //      hote (sirf EnemyManager ke internal bullets check hote hain).
    //   3) Woh EnemyManager ke fireCooldown ko dobara decrement karta
    //      tha (double speed cooldown bug).
    // EnemyManager ka apna firing system already kaam karta hai
    // aur CollisionSystem usi ke bullets ko handle karta hai.
    // ----------------------------------------------------------

    // ----------------------------------------------------------
    // 6) Collisions
    // ----------------------------------------------------------
    const collisionSystem = new CollisionSystem(
        game.playerController,
        bulletSystem,
        game.enemyManager,
        game.sfx
    );

    // ----------------------------------------------------------
    // 7) Camera follow
    // ----------------------------------------------------------
    if (!game.cameraSystem) {
        game.cameraSystem = new CameraSystem(game.camera);
    }
    game.cameraSystem.setTarget(game.playerController);

    // ======================================================
    // ⏸ Pause Menu Buttons
    // ======================================================
    if (game.uiManager) {
        // ✅ FIX: Pehle raw .onclick assign hota tha — iski wajah se
        // UIManager ke internal listeners KE SAATH handlers double-fire
        // hote the (SETTINGS dabane par pehle ek faaltu "not implemented"
        // alert aata tha, phir navigation hota tha; PLAY AGAIN par
        // conflict ho jata tha). Ab official callback setters use ho rahe
        // hain, isliye har button ka sirf ek hi handler chalega.
        game.uiManager.setOnPause(() => {
            game.isPaused = true;
            game.uiManager.showPause();
            if (game.procAudio) game.procAudio.medkit();
        });

        game.uiManager.setOnResume(() => {
            game.isPaused = false;
            game.uiManager.hidePause();
            if (game.procAudio) game.procAudio.medkit();
        });

        game.uiManager.setOnSettings(() => {
            window.location.href = "./settings.html";
        });

        game.uiManager.setOnAbort(() => {
            window.location.href = "./index.html";
        });

        // ✅ FIX: Victory/GameOver ka "PLAY AGAIN"/"RESTART" button
        // ab poora match reset karta hai. Pehle yeh button sirf page
        // reload kar deta tha aur main menu par wapas phenk deta tha.
        game.uiManager.setOnPlayAgain(() => {
            restartMatch();
        });
    }

    // ----------------------------------------------------------
    // 8) Patch Game Loop
    // ----------------------------------------------------------
    game.animate = function () {
        if (!game.isRunning) return;

        requestAnimationFrame(game.animate.bind(game));

        if (game.isPaused) {
            game.renderer.render(game.scene, game.camera);
            return;
        }

        const dt = game.clock.getDelta();

        if (game.procAudio && game.procAudio.musicPlaying !== "game") {
            game.procAudio.playGameMusic();
        }

        // ---- INPUT
        if (game.inputManager && typeof game.inputManager.update === "function") {
            game.inputManager.update(dt);
        }

        // ✅ FIX: Yahan pehle ESC pause ka dead code tha —
        // game.inputManager.getAction("pause") kabhi true nahi hota tha
        // kyunki InputManager mein "pause" case exist hi nahi karta.
        // ESC toggle ab file ke end mein edge-triggered keydown
        // listener se handle hota hai.

        // ---- PLAYER
        if (game.playerController) {
            game.playerController.update(dt);
        }

        // ---- RINGS
        if (ringSystem && game.playerController?.mesh) {
            ringSystem.update(dt, game.playerController.mesh);
        }

        // ---- MEDKITS
        if (medkitSystem) {
            medkitSystem.update(dt, game.playerController);
        }

        // ---- WEAPON + BULLETS
        weaponSystem.update(dt);
        bulletSystem.update(dt);

        // ✅ FIX: enemyWeaponSystem/enemyBulletSystem ke updates hata diye
        // (dead system — kabhi fire nahi karta tha, sirf fireCooldown
        // ko double-speed se khaata tha).

        // ---- ENEMIES
        if (game.enemyManager) {
            game.enemyManager.update(dt);
        }

        // ✅ LEADERBOARD UPDATE
        if (leaderboard && ringSystem && game.enemyManager && game.playerController?.mesh) {
            const rows = [];

            const activeRingObj = ringSystem.rings[ringSystem.currentIndex];
            const activeRingMesh = activeRingObj?.mesh || activeRingObj;

            let playerDist = 999999;
            if (activeRingMesh?.position) {
                playerDist = game.playerController.mesh.position.distanceTo(activeRingMesh.position);
            }

            rows.push({
                name: "Player",
                score: ringSystem.ringsClaimed,
                dist: playerDist
            });

            for (let i = 0; i < game.enemyManager.enemies.length; i++) {
                const e = game.enemyManager.enemies[i];
                if (!e?.mesh) continue;

                const eRingObj = ringSystem.rings[e.targetRingIndex];
                const eRingMesh = eRingObj?.mesh || eRingObj;

                let d = 999999;
                if (eRingMesh?.position) d = e.mesh.position.distanceTo(eRingMesh.position);

                // show personality
                const tag = e.personality === "racer" ? "🏁" : e.personality === "attacker" ? "💥" : "⚖";

                rows.push({
                    name: `${tag} Enemy ${i + 1}`,
                    score: e.ringsPassed ?? 0,
                    dist: d
                });
            }

            rows.sort((a, b) => (b.score - a.score) || (a.dist - b.dist));
            leaderboard.update(rows);
        }

        // ---- COLLISIONS
        collisionSystem.update(dt);

        // ======================================================
        // 🏆 VICTORY CONDITION (all enemies destroyed)
        // ======================================================
        if (!game.isPaused && game.enemyManager) {
            if (game.enemyManager.enemies.length === 0) {
                console.log("🏆 Victory! All enemies destroyed.");

                game.isPaused = true;

                if (game.procAudio) game.procAudio.stopBoost();
                if (game.music) game.music.stopBGM();
                if (game.procAudio) game.procAudio.victory();

                if (game.uiManager?.showVictory) game.uiManager.showVictory();
                else if (game.uiManager?.showGameOver) game.uiManager.showGameOver();

                setTimeout(() => {
                    if (game.music) game.music.playBGM();
                }, 2200);
            }
        }

        // ---- CAMERA
        if (game.cameraSystem) {
            game.cameraSystem.update(dt);
        }

        // ---- MINIMAP (rings + enemies)
        if (game.minimap && game.playerController?.mesh) {
            game.minimap.update(
                game.playerController.mesh,
                game.enemyManager ? game.enemyManager.enemies : [],
                ringSystem ? ringSystem.rings : [],
                ringSystem ? ringSystem.currentIndex : -1
            );
        }

        // ---- UI
        if (game.uiManager) {
            const baseSpeed = PHYSICS_CONFIG.baseSpeed ?? 2.2;
            const boosting = game.inputManager && game.inputManager.getAction("boost");
            const speedNow = boosting
                ? baseSpeed * (PHYSICS_CONFIG.boostMultiplier ?? 2.0)
                : baseSpeed;

            const hp = game.playerController ? (game.playerController.health ?? 100) : 100;
            const boost = game.playerController ? game.playerController.boostEnergy : (PHYSICS_CONFIG.boostMax ?? 100);

            game.uiManager.updateHealth(hp, 100);
            game.uiManager.updateBoost(boost, (PHYSICS_CONFIG.boostMax ?? 100));
            game.uiManager.updateScore(ringSystem ? ringSystem.ringsClaimed : 0);
        }

        // ---- BOOST SFX
        if (game.procAudio && game.inputManager) {
            const boosting = game.inputManager.getAction("boost");
            if (boosting) game.procAudio.startBoost();
            else game.procAudio.stopBoost();
        }

        // ---- GAME OVER
        if (game.playerController && game.playerController.health <= 0 && !game.isPaused) {
            game.isPaused = true;

            if (game.procAudio) game.procAudio.stopBoost();
            if (game.music) game.music.stopBGM();
            if (game.procAudio) game.procAudio.defeat();

            if (game.uiManager?.showGameOver) game.uiManager.showGameOver();

            setTimeout(() => {
                if (game.music) game.music.playBGM();
            }, 2200);
        }

        // ======================================================
        // 🏁 RACE LOSE CONDITION (Enemy wins)
        // ======================================================
        if (!game.isPaused && ringSystem && game.enemyManager) {
            const ringCount = ringSystem.rings?.length ?? 0;

            if (ringCount > 0) {
                const enemyWon = game.enemyManager.enemies.some(e => (e.ringsPassed ?? 0) >= ringCount);

                if (enemyWon) {
                    console.log("❌ Enemy finished race first. Player defeated!");

                    if (game.uiManager) game.uiManager.showGameOver();
                    game.isPaused = true;

                    if (game.procAudio) game.procAudio.stopBoost();
                }
            }
        }

        // ---- MUSIC auto start
        if (game.music && game.audioStarted && !game.music.isPlaying) {
            game.music.playBGM();
        }

        // ---- RENDER
        game.renderer.render(game.scene, game.camera);
    };

    // ----------------------------------------------------------
    // 9) Restart (R key) + ESC Pause Toggle
    // ----------------------------------------------------------
    window.addEventListener("keydown", (e) => {
        // ⏸ ESC: pause toggle (edge-triggered — ek press = ek toggle)
        // ✅ FIX: pehle ESC ke liye game loop mein getAction("pause")
        // poll hota tha jo kabhi true nahi hota tha (InputManager mein
        // "pause" mapping hi nahi hai) => ESC se pause kabhi nahi hota tha.
        if (e.code === "Escape") {
            if (!game.playerController) return;
            if (game.playerController.health <= 0) return; // death screen chal rahi hai
            // Sirf normal pause mode mein toggle karo — victory/gameover
            // overlay ko ESC se dismiss mat karo.
            if (game.uiManager && game.uiManager._mode && game.uiManager._mode !== "pause") return;

            game.isPaused = !game.isPaused;

            if (game.isPaused) {
                game.uiManager?.showPause();
                if (game.procAudio) game.procAudio.medkit();
            } else {
                game.uiManager?.hidePause();
            }
            return;
        }

        if (e.key.toLowerCase() !== "r") return;
        if (!game.playerController) return;
        if (game.playerController.health > 0) return;

        console.log("🔁 Restarting...");
        restartMatch();
    });

    // ✅ Shared restart routine (R key + PLAY AGAIN/RESTART button)
    function restartMatch() {
        game.isPaused = false;

        // ✅ FIX: pehle yahan uiManager.hideGameOver() call hota tha
        // jo exist hi nahi karta tha => TypeError, restart crash.
        if (game.uiManager) game.uiManager.hidePause();

        game.playerController.respawnInstant();

        bulletSystem.clearAll();

        // ✅ FIX: pehle enemyManager.clearAll() exist hi nahi karta
        // tha => TypeError. Method ab EnemyManager mein add ho chuka hai.
        if (game.enemyManager) {
            game.enemyManager.clearAll();
            game.enemyManager.init();
        }

        // rings reset
        if (ringSystem) {
            ringSystem.rings.forEach(r => {
                if (!r) return;
                r.claimed = false;
                if (r.mesh) r.mesh.visible = true;
            });
            ringSystem.ringsClaimed = 0;
            ringSystem.currentIndex = 0;

            if (typeof ringSystem._setActiveRing === "function") {
                ringSystem._setActiveRing(0);
            }
        }

        if (game.procAudio) game.procAudio.stopBoost();

        console.log("✅ Restart done.");
    }

    console.log("✅ Singleplayer ready.");
});
