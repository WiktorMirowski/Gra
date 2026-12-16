    (() => {
      "use strict";
      const canvas = document.getElementById("space");
      const ctx = canvas.getContext("2d");
      const overlay = document.getElementById("overlay");
      const modal = overlay.querySelector(".modal");
      const toast = document.getElementById("toast");
      const keys = new Set();
      const world = { width: 5600, height: 4200 };
      const boss = { x: world.width / 2, y: world.height / 2 };
      const planets = [
        { name: "Lumen", kind: "Kryształowa planeta", x: 0, y: 0, r: 68, color: "#77d9e8", glow: "#328cc4", game: "ttt", description: "Pokonaj strażnika w kółko i krzyżyk albo zremisuj trzy razy z rzędu." },
        { name: "Koral", kind: "Oceaniczny świat", x: 0, y: 0, r: 82, color: "#ff957b", glow: "#dc4e68", game: "snake", description: "Nakarm kosmicznego węża siedmioma gwiazdami. Steruj strzałkami lub WASD." },
        { name: "Mroźnia", kind: "Lodowy księżyc", x: 0, y: 0, r: 59, color: "#9cb0ff", glow: "#556bd2", game: "memory", description: "Odkryj wszystkie cztery pary symboli ukrytych pod lodem." },
        { name: "Iskra", kind: "Pas asteroid", x: 0, y: 0, r: 72, color: "#f6ca70", glow: "#dd8745", game: "dodge", description: "Leć przez deszcz asteroid i przetrwaj 15 sekund." },
        { name: "Labirynt", kind: "Labiryntowy świat", x: 0, y: 0, r: 72, color: "#ffe36e", glow: "#e89a38", game: "pacman", description: "Zbierz wszystkie gwiezdne punkty i unikaj duchów. Duże kule na chwilę je przepędzają." },
        { name: "Barykada", kind: "Świat odbić", x: 0, y: 0, r: 75, color: "#79efd1", glow: "#328c87", game: "pong", description: "Pokonaj komputer w pojedynku Pong. Pierwszy gracz do pięciu punktów wygrywa." },
        { name: "Rozbłysk", kind: "Gwiazda cegieł", x: 0, y: 0, r: 69, color: "#ff8aa0", glow: "#bd4268", game: "breakout", description: "Rozbij wszystkie kosmiczne cegły, odbijając piłkę paletką." },
        { name: "Skarbiec", kind: "Złota planeta", x: 0, y: 0, r: 78, color: "#ffd875", glow: "#c48038", game: "sokoban", description: "Przesuń trzy skrzynie na świecące pola. Skrzyń nie można ciągnąć." },
        { name: "Echo", kind: "Planeta sygnałów", x: 0, y: 0, r: 63, color: "#c0a3ff", glow: "#7651c4", game: "simon", description: "Powtórz coraz dłuższą sekwencję sygnałów. Uda ci się zapamiętać sześć?" },
        { name: "Orbiton", kind: "Forteca orbitalna", x: 0, y: 0, r: 84, color: "#ff9f70", glow: "#c34f43", game: "invaders", description: "Odeprzyj kosmiczną flotę: poruszaj się i strzelaj, zanim najeźdźcy dotrą na dół." }
      ];
      const ship = { x: boss.x, y: boss.y + 1050, vx: 0, vy: 0, angle: -Math.PI / 2 };
      const camera = { x: 0, y: 0 };
      const stars = Array.from({ length: 1450 }, () => ({
        x: Math.random() * world.width, y: Math.random() * world.height,
        size: Math.random() * 1.8 + .35, alpha: Math.random() * .7 + .2,
        phase: Math.random() * Math.PI * 2
      }));
      const nebulae = [
        { x: 790, y: 820, radius: 1050, color: "77, 82, 205", alpha: .19, phase: .4 },
        { x: 2120, y: 1900, radius: 1200, color: "24, 132, 157", alpha: .17, phase: 1.8 },
        { x: 2860, y: 3060, radius: 920, color: "93, 52, 174", alpha: .2, phase: 2.9 },
        { x: 4200, y: 1190, radius: 1050, color: "156, 57, 123", alpha: .18, phase: 4.1 },
        { x: 4570, y: 3420, radius: 900, color: "26, 122, 151", alpha: .17, phase: 5.2 },
        { x: 1080, y: 3580, radius: 780, color: "105, 68, 176", alpha: .16, phase: 6.1 }
      ];
      const state = { started: false, paused: true, completed: new Set(), activePlanet: null, bossUnlocked: false, bossWon: false, minimapUnlocked: false, lastTime: 0, encounterCooldown: 0, gameKeyHandler: null, gameCleanup: null, gameTimeouts: new Set() };
      let toastTimer;
      let bossTimer;

      function placePlanets() {
        const placed = [];
        for (const [index, planet] of planets.entries()) {
          let candidate = null;
          for (let attempts = 0; attempts < 5000; attempts++) {
            const position = index === 0
              ? { x: ship.x + (Math.random() * 2 - 1) * 700, y: ship.y + (Math.random() * 2 - 1) * 400 }
              : { x: 260 + Math.random() * (world.width - 520), y: 260 + Math.random() * (world.height - 520) };
            const distanceFromShip = Math.hypot(position.x - ship.x, position.y - ship.y);
            const tooClose = Math.hypot(position.x - boss.x, position.y - boss.y) < 720
              || (index === 0 ? distanceFromShip < 500 || distanceFromShip > 850 : distanceFromShip < 500)
              || placed.some(other => Math.hypot(position.x - other.x, position.y - other.y) < 540);
            if (!tooClose) { candidate = position; break; }
          }
          if (!candidate) throw new Error("Nie udało się rozmieścić planet na mapie.");
          planet.x = candidate.x;
          planet.y = candidate.y;
          placed.push(candidate);
        }
      }
      placePlanets();

      function resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(innerWidth * dpr);
        canvas.height = Math.floor(innerHeight * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      addEventListener("resize", resize);
      resize();

      function showToast(message) {
        toast.textContent = message;
        toast.classList.add("show");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
      }
      function scheduleGameTimeout(callback, delay) {
        let timer;
        timer = setTimeout(() => {
          state.gameTimeouts.delete(timer);
          callback();
        }, delay);
        state.gameTimeouts.add(timer);
        return timer;
      }
      function clearGameTimeout(timer) {
        clearTimeout(timer);
        state.gameTimeouts.delete(timer);
      }
      function setModal(content, wide = false) {
        clearInterval(bossTimer);
        if (state.gameCleanup) {
          state.gameCleanup();
          state.gameCleanup = null;
        }
        for (const timer of state.gameTimeouts) clearTimeout(timer);
        state.gameTimeouts.clear();
        if (state.gameKeyHandler) {
          window.removeEventListener("keydown", state.gameKeyHandler);
          state.gameKeyHandler = null;
        }
        modal.className = `modal${wide ? " wide" : ""}`;
        modal.innerHTML = content;
        if (state.activePlanet !== null) {
          const exit = document.createElement("div");
          exit.className = "center modal-quit";
          exit.innerHTML = '<button class="secondary-btn" id="quit-planet">Opuść planetę</button>';
          modal.appendChild(exit);
          document.getElementById("quit-planet").addEventListener("click", quitPlanet);
        }
        overlay.classList.remove("hidden");
        state.paused = true;
      }
      function closeModal() {
        overlay.classList.add("hidden");
        state.paused = false;
        keys.clear();
      }
      function quitPlanet() {
        const index = state.activePlanet;
        if (index === null) return;
        if (state.gameCleanup) {
          state.gameCleanup();
          state.gameCleanup = null;
        }
        if (state.gameKeyHandler) {
          window.removeEventListener("keydown", state.gameKeyHandler);
          state.gameKeyHandler = null;
        }
        for (const timer of state.gameTimeouts) clearTimeout(timer);
        state.gameTimeouts.clear();
        const planet = planets[index];
        const dx = planet.x - boss.x, dy = planet.y - boss.y;
        const distance = Math.hypot(dx, dy) || 1;
        const departureDistance = planet.r + 160;
        ship.x = Math.max(45, Math.min(world.width - 45, planet.x + dx / distance * departureDistance));
        ship.y = Math.max(45, Math.min(world.height - 45, planet.y + dy / distance * departureDistance));
        ship.vx = 0;
        ship.vy = 0;
        state.activePlanet = null;
        state.encounterCooldown = 2;
        closeModal();
        showToast("Opuściłeś planetę — możesz szukać kolejnych światów.");
      }
      function updateProgress() {
        const count = state.completed.size;
        document.getElementById("progress-count").textContent = `${count} / ${planets.length}`;
        document.getElementById("progress-fill").style.width = `${count / planets.length * 100}%`;
        document.querySelectorAll(".planet-dot").forEach((dot, i) => dot.classList.toggle("done", state.completed.has(i)));
        if (count >= 3 && !state.minimapUnlocked) {
          state.minimapUnlocked = true;
          document.getElementById("minimap").hidden = false;
          showToast("Ulepszenie odblokowane: skaner planet — 3 światy zbadane!");
        }
        if (count > 0 && count % 2 === 0) showToast("Ulepszenie statku: wzmocnione osłony i szybsze działko!");
        if (count === planets.length && !state.bossUnlocked) {
          state.bossUnlocked = true;
          document.getElementById("mission-text").textContent = "Mapa odzyskana. Coś obudziło się w centrum galaktyki… leć pożegnać się ze strażnikiem.";
          showToast("Wszystkie fragmenty zebrane — wyznaczono nowy cel!");
        }
      }
      function planetEncounter(index) {
        if (state.completed.has(index)) {
          showToast(`${planets[index].name} — fragment mapy już odzyskany`);
          state.encounterCooldown = 2;
          return;
        }
        state.activePlanet = index;
        const planet = planets[index];
        renderPlanetSurface(index);
      }
      function renderPlanetSurface(index) {
        const planet = planets[index];
        const content = `<div class="modal-kicker">${planet.kind} · sektor ${String(index + 1).padStart(2, "0")}</div><h1 id="modal-title">Lądowanie: ${planet.name}</h1><p class="modal-copy">Znajdź fragment w labiryncie powierzchni. Użyj przycisków kierunkowych.</p><div class="surface-controls" aria-label="Sterowanie ruchem"><button data-surface-dir="up" aria-label="W górę">↑</button><button data-surface-dir="left" aria-label="W lewo">←</button><button data-surface-dir="down" aria-label="W dół">↓</button><button data-surface-dir="right" aria-label="W prawo">→</button></div><div class="surface-grid" id="surface-grid" role="grid" aria-label="Powierzchnia planety"></div><div class="game-info" id="surface-info">Znajdź fragment mapy</div><div class="center"><button class="primary-btn" id="begin-challenge" hidden>Podejmij wyzwanie&nbsp; →</button></div>`;
        setModal(content);
        const grid = document.getElementById("surface-grid");
        const info = document.getElementById("surface-info");
        const challengeButton = document.getElementById("begin-challenge");
        const size = 9;
        const player = { x: 0, y: size - 1 };
        const relic = { x: size - 1, y: 0 };
        let rocks = new Set();
        let relicFound = false;
        const directions = {
          up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
          ArrowUp: [0, -1], w: [0, -1],
          ArrowDown: [0, 1], s: [0, 1],
          ArrowLeft: [-1, 0], a: [-1, 0],
          ArrowRight: [1, 0], d: [1, 0]
        };
        function findSurfacePath() {
          const queue = [{ x: player.x, y: player.y }];
          const visited = new Set([`${player.x},${player.y}`]);
          while (queue.length) {
            const current = queue.shift();
            if (current.x === relic.x && current.y === relic.y) return true;
            for (const [dx, dy] of Object.values(directions)) {
              const x = current.x + dx, y = current.y + dy;
              const key = `${x},${y}`;
              if (x < 0 || x >= size || y < 0 || y >= size || rocks.has(key) || visited.has(key)) continue;
              visited.add(key);
              queue.push({ x, y });
            }
          }
          return false;
        }
        let hasSurfacePath = false;
        for (let attempt = 0; attempt < 100 && !hasSurfacePath; attempt++) {
          rocks = new Set();
          for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
            if ((x === player.x && y === player.y) || (x === relic.x && y === relic.y)) continue;
            if (Math.random() < .24) rocks.add(`${x},${y}`);
          }
          hasSurfacePath = findSurfacePath();
        }
        if (!hasSurfacePath) rocks.clear();
        function drawSurface() {
          grid.innerHTML = "";
          for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
            const cell = document.createElement("span");
            cell.className = "surface-cell";
            if (rocks.has(`${x},${y}`)) { cell.classList.add("rock"); cell.textContent = "◆"; }
            if (x === relic.x && y === relic.y) { cell.classList.add("relic"); cell.textContent = "✦"; }
            if (x === player.x && y === player.y) { cell.classList.add("explorer"); cell.textContent = "▲"; }
            grid.appendChild(cell);
          }
          info.textContent = relicFound ? "Fragment odnaleziony! Możesz rozpocząć grę planety." : "Znajdź fragment mapy";
          challengeButton.hidden = !relicFound;
        }
        function moveSurface(direction) {
          if (!direction) return;
          const x = player.x + direction[0];
          const y = player.y + direction[1];
          if (x < 0 || x >= size || y < 0 || y >= size || rocks.has(`${x},${y}`)) return;
          player.x = x;
          player.y = y;
          if (x === relic.x && y === relic.y) relicFound = true;
          drawSurface();
        }
        const surfaceKeyHandler = e => {
          if (overlay.classList.contains("hidden") || state.activePlanet !== index) return;
          const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
          if (directions[key]) {
            e.preventDefault();
            moveSurface(directions[key]);
          }
        };
        state.gameKeyHandler = surfaceKeyHandler;
        window.addEventListener("keydown", surfaceKeyHandler);
        state.gameCleanup = () => window.removeEventListener("keydown", surfaceKeyHandler);
        grid.parentElement.querySelectorAll("[data-surface-dir]").forEach(button => {
          button.addEventListener("click", e => {
            e.preventDefault();
            moveSurface(directions[button.dataset.surfaceDir]);
          });
        });
        challengeButton.addEventListener("click", () => {
          if (!relicFound) return;
          startMinigame(planet.game);
        });
        drawSurface();
      }
      function completePlanet() {
        const index = state.activePlanet;
        if (index === null || state.completed.has(index)) return;
        if (state.gameKeyHandler) {
          window.removeEventListener("keydown", state.gameKeyHandler);
          state.gameKeyHandler = null;
        }
        state.completed.add(index);
        updateProgress();
        const planet = planets[index];
        const reward = state.completed.size === 3
          ? "Odblokowano skaner planet — minimapa jest teraz widoczna w rogu."
          : state.completed.size % 2 === 0
            ? "Fragment wzmacnia osłony, działko i silniki twojego statku."
            : "Fragment mapy został dodany do dziennika misji.";
        state.activePlanet = null;
        setModal(`<div class="center"><div class="win-icon">✧</div><div class="modal-kicker">Fragment mapy odzyskany</div><h1 id="modal-title">${planet.name} — zaliczona!</h1><p class="modal-copy">Dobra robota, kapitanie. ${reward}</p><button class="primary-btn" id="continue-flight">Wracaj do lotu&nbsp; →</button></div>`);
        document.getElementById("continue-flight").addEventListener("click", closeModal);
        state.encounterCooldown = 1.4;
      }
      function startMinigame(game) {
        if (game === "ttt") renderTicTacToe();
        if (game === "snake") renderSnake();
        if (game === "memory") renderMemory();
        if (game === "dodge") renderDodge();
        if (game === "pacman") renderPacman();
        if (game === "pong") renderPong();
        if (game === "breakout") renderBreakout();
        if (game === "invaders") renderInvaders();
        if (game === "sokoban") renderSokoban();
        if (game === "simon") renderSimon();
      }
      function renderTicTacToe() {
        let board = Array(9).fill("");
        let busy = false;
        let drawStreak = 0;
        let turnTimer;
        const content = `<div class="modal-kicker">Wyzwanie 01 · strategia</div><h1 id="modal-title">Kółko i krzyżyk</h1><p class="modal-copy">Pokonaj komputer albo zremisuj trzy razy z rzędu. Ty zaczynasz jako ✕.</p><div class="ttt-board" id="ttt-board"></div><div class="game-info" id="game-info">Twój ruch · ✕</div><div class="center"><button class="secondary-btn" id="reset-ttt">Zagraj ponownie</button></div>`;
        setModal(content);
        const boardEl = document.getElementById("ttt-board");
        function outcome(b) {
          for (const [a, m, c] of [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]) {
            if (b[a] && b[a] === b[m] && b[m] === b[c]) return b[a];
          }
          return b.every(Boolean) ? "draw" : null;
        }
        function draw() {
          boardEl.innerHTML = "";
          board.forEach((value, i) => {
            const cell = document.createElement("button");
            cell.className = `ttt-cell${value === "✕" ? " x-mark" : value === "○" ? " o-mark" : ""}`;
            cell.textContent = value;
            cell.setAttribute("aria-label", value ? `Pole ${i + 1}: ${value}` : `Puste pole ${i + 1}`);
            cell.disabled = Boolean(value) || busy || Boolean(outcome(board));
            cell.addEventListener("click", () => {
              if (busy || board[i] || outcome(board)) return;
              board[i] = "✕";
              draw();
              const result = outcome(board);
              if (result) return finish(result);
              busy = true;
              document.getElementById("game-info").textContent = "Komputer myśli…";
              turnTimer = scheduleGameTimeout(() => {
                const winningMove = findWinningMove(board, "○");
                const blockingMove = findWinningMove(board, "✕");
                let move = winningMove ?? blockingMove;
                if (move === null || move === undefined) {
                  const preferred = [4,0,2,6,8,1,3,5,7].filter(n => !board[n]);
                  move = preferred[0];
                }
                board[move] = "○";
                busy = false;
                draw();
                const next = outcome(board);
                if (next) finish(next);
                else document.getElementById("game-info").textContent = "Twój ruch · ✕";
              }, 400);
            });
            boardEl.appendChild(cell);
          });
        }
        function findWinningMove(b, symbol) {
          for (let i = 0; i < 9; i++) {
            if (b[i]) continue;
            const copy = [...b]; copy[i] = symbol;
            if (outcome(copy) === symbol) return i;
          }
          return null;
        }
        function finish(result) {
          const info = document.getElementById("game-info");
          const resetButton = document.getElementById("reset-ttt");
          if (result === "✕") {
            info.textContent = "Wygrana! Strażnik uznaje twoje umiejętności.";
            scheduleGameTimeout(completePlanet, 850);
          } else if (result === "draw") {
            drawStreak++;
            if (drawStreak >= 3) {
              info.textContent = "Trzy remisy z rzędu! Strażnik przepuszcza cię dalej.";
              scheduleGameTimeout(completePlanet, 850);
            } else {
              info.textContent = `Remis ${drawStreak} / 3. Zagraj ponownie, by utrzymać serię remisów.`;
              resetButton.textContent = `Remis ${drawStreak}/3 — zagraj ponownie`;
            }
          } else {
            drawStreak = 0;
            info.textContent = "Tym razem wygrał strażnik. Seria remisów przerwana — spróbuj jeszcze raz!";
            resetButton.textContent = "Spróbuj ponownie";
          }
        }
        document.getElementById("reset-ttt").addEventListener("click", () => {
          clearGameTimeout(turnTimer);
          board = Array(9).fill("");
          busy = false;
          draw();
          document.getElementById("game-info").textContent = `Twój ruch · ✕${drawStreak ? ` · remisy ${drawStreak}/3` : ""}`;
          document.getElementById("reset-ttt").textContent = "Zagraj ponownie";
        });
        state.gameCleanup = () => clearGameTimeout(turnTimer);
        draw();
      }
      function renderSnake() {
        const content = `<div class="modal-kicker">Wyzwanie 02 · refleks</div><h1 id="modal-title">Gwiezdny wąż</h1><p class="modal-copy">Zjedz 7 gwiazd i steruj przyciskami kierunkowymi lub klawiaturą.</p><div class="surface-controls" aria-label="Sterowanie wężem"><button data-snake-dir="up" aria-label="W górę">↑</button><button data-snake-dir="left" aria-label="W lewo">←</button><button data-snake-dir="down" aria-label="W dół">↓</button><button data-snake-dir="right" aria-label="W prawo">→</button></div><div class="snake-board" id="snake-board"></div><div class="game-info" id="game-info">Gwiazdki: 0 / 7</div><div class="center"><button class="primary-btn" id="snake-start">Start</button></div>`;
        setModal(content);
        const boardEl = document.getElementById("snake-board");
        const info = document.getElementById("game-info");
        const startBtn = document.getElementById("snake-start");
        let snake, direction, food, score, timer, over, pendingDirection;
        function placeFood() {
          do { food = { x: Math.floor(Math.random() * 16), y: Math.floor(Math.random() * 12) }; }
          while (snake.some(part => part.x === food.x && part.y === food.y));
        }
        function draw() {
          boardEl.innerHTML = "";
          for (let y = 0; y < 12; y++) for (let x = 0; x < 16; x++) {
            const cell = document.createElement("i");
            cell.className = "snake-cell";
            if (snake.some(part => part.x === x && part.y === y)) cell.classList.add("body");
            if (food.x === x && food.y === y) cell.classList.add("food");
            boardEl.appendChild(cell);
          }
          info.textContent = `Gwiazdki: ${score} / 7`;
        }
        function step() {
          direction = pendingDirection || direction;
          const head = { x: snake[0].x + direction.x, y: snake[0].y + direction.y };
          if (head.x < 0 || head.x >= 16 || head.y < 0 || head.y >= 12 || snake.some(part => part.x === head.x && part.y === head.y)) {
            clearInterval(timer); timer = null; over = true; info.textContent = "Ups! Wąż uderzył. Spróbuj jeszcze raz."; startBtn.textContent = "Spróbuj ponownie"; startBtn.disabled = false; return;
          }
          snake.unshift(head);
          if (head.x === food.x && head.y === food.y) {
            score++;
            if (score >= 7) { clearInterval(timer); over = true; draw(); scheduleGameTimeout(completePlanet, 500); return; }
            placeFood();
          } else snake.pop();
          draw();
        }
        function start() {
          clearInterval(timer);
          snake = [{ x: 7, y: 6 }, { x: 6, y: 6 }, { x: 5, y: 6 }];
          direction = { x: 1, y: 0 }; pendingDirection = null; score = 0; over = false; placeFood(); draw();
          startBtn.textContent = "W trakcie…"; startBtn.disabled = true;
          timer = setInterval(step, 135);
        }
        function queueDirection(next) {
          if (timer && (next.x !== -direction.x || next.y !== -direction.y)) pendingDirection = next;
        }
        startBtn.addEventListener("click", start);
        document.querySelectorAll("[data-snake-dir]").forEach(button => {
          const next = { up: {x:0,y:-1}, down: {x:0,y:1}, left: {x:-1,y:0}, right: {x:1,y:0} }[button.dataset.snakeDir];
          button.addEventListener("click", () => queueDirection(next));
        });
        state.gameKeyHandler = function snakeKeys(e) {
          if (overlay.classList.contains("hidden") || state.activePlanet !== 1 || !timer) return;
          const dirs = { ArrowUp: {x:0,y:-1}, w: {x:0,y:-1}, ArrowDown: {x:0,y:1}, s: {x:0,y:1}, ArrowLeft: {x:-1,y:0}, a: {x:-1,y:0}, ArrowRight: {x:1,y:0}, d: {x:1,y:0} };
          const next = dirs[e.key] || dirs[e.key.toLowerCase()];
          if (next) {
            e.preventDefault();
            queueDirection(next);
          }
        };
        window.addEventListener("keydown", state.gameKeyHandler);
        state.gameCleanup = () => clearInterval(timer);
      }
      function renderMemory() {
        const symbols = ["✦","☾","✧","◈","✦","☾","✧","◈"].sort(() => Math.random() - .5);
        const content = `<div class="modal-kicker">Wyzwanie 03 · pamięć</div><h1 id="modal-title">Pamięć lodu</h1><p class="modal-copy">Odkryj wszystkie pary ukrytych symboli.</p><div class="memory-board" id="memory-board"></div><div class="game-info" id="game-info">Pary: 0 / 4</div>`;
        setModal(content);
        const board = document.getElementById("memory-board");
        let revealed = [], matched = new Set(), locked = false;
        symbols.forEach((symbol, i) => {
          const card = document.createElement("button");
          card.className = "memory-card";
          card.textContent = symbol;
          card.setAttribute("aria-label", `Karta ${i + 1}, zakryta`);
          card.addEventListener("click", () => {
            if (locked || matched.has(i) || revealed.includes(i)) return;
            card.classList.add("revealed"); card.setAttribute("aria-label", `Karta ${i + 1}, ${symbol}`);
            revealed.push(i);
            if (revealed.length === 2) {
              locked = true;
              const [a, b] = revealed;
              if (symbols[a] === symbols[b]) {
                matched.add(a); matched.add(b);
                board.children[a].classList.add("matched"); board.children[b].classList.add("matched");
                document.getElementById("game-info").textContent = `Pary: ${matched.size / 2} / 4`;
                revealed = []; locked = false;
                if (matched.size === symbols.length) scheduleGameTimeout(completePlanet, 550);
              } else scheduleGameTimeout(() => {
                [a,b].forEach(n => { board.children[n].classList.remove("revealed"); board.children[n].setAttribute("aria-label", `Karta ${n + 1}, zakryta`); });
                revealed = []; locked = false;
              }, 700);
            }
          });
          board.appendChild(card);
        });
      }
      function renderDodge() {
        const content = `<div class="modal-kicker">Wyzwanie 04 · uniki</div><h1 id="modal-title">Pas asteroid</h1><p class="modal-copy">Przetrwaj 15 sekund. Poruszaj się myszą albo strzałkami i omijaj asteroidy.</p><div class="orbit-arena" id="orbit-arena"><div class="orbit-player" id="orbit-player">▲</div></div><div class="game-info" id="game-info">Gotowy do startu?</div><div class="center"><button class="primary-btn" id="dodge-start">Start</button></div>`;
        setModal(content);
        const arena = document.getElementById("orbit-arena");
        const player = document.getElementById("orbit-player");
        const info = document.getElementById("game-info");
        const button = document.getElementById("dodge-start");
        let px = 50, rocks = [], timer, startedAt, spawnTimer, ended = false;
        function setPlayer(clientX) {
          const rect = arena.getBoundingClientRect();
          px = Math.max(5, Math.min(95, (clientX - rect.left) / rect.width * 100));
          player.style.left = `${px}%`;
          player.style.top = "84%";
        }
        arena.addEventListener("pointermove", e => { if (!ended && timer) setPlayer(e.clientX); });
        function finishDodge(won) {
          clearInterval(timer); clearInterval(spawnTimer); timer = null; ended = true;
          rocks.forEach(r => r.el.remove()); rocks = [];
          if (won) { info.textContent = "Wyczyn! Asteroidy nie miały z tobą szans."; scheduleGameTimeout(completePlanet, 650); }
          else { info.textContent = "Uderzenie! Spróbuj jeszcze raz."; button.textContent = "Spróbuj ponownie"; button.disabled = false; }
        }
        function tick() {
          const elapsed = (Date.now() - startedAt) / 1000;
          info.textContent = `Przetrwaj: ${Math.max(0, 15 - elapsed).toFixed(1)} s`;
          const pr = player.getBoundingClientRect();
          for (const rock of rocks) {
            rock.y += rock.speed;
            rock.el.style.top = `${rock.y}px`;
            const rr = rock.el.getBoundingClientRect();
            if (rr.bottom > pr.top + 6 && rr.top < pr.bottom && rr.right > pr.left + 5 && rr.left < pr.right - 5) { finishDodge(false); return; }
          }
          rocks = rocks.filter(r => { if (r.y > arena.clientHeight + 20) { r.el.remove(); return false; } return true; });
          if (elapsed >= 15) finishDodge(true);
        }
        function start() {
          clearInterval(timer); clearInterval(spawnTimer);
          rocks.forEach(r => r.el.remove()); rocks = []; ended = false; px = 50; setPlayer(arena.getBoundingClientRect().left + arena.clientWidth / 2);
          button.disabled = true; button.textContent = "Unikaj!";
          startedAt = Date.now();
          spawnTimer = setInterval(() => {
            const el = document.createElement("span"); el.className = "orbit-rock"; el.textContent = ["✦","◆","✧"][Math.floor(Math.random() * 3)];
            const x = Math.random() * (arena.clientWidth - 24) + 12;
            el.style.left = `${x}px`; el.style.top = "-20px"; arena.appendChild(el);
            rocks.push({ el, y: -20, speed: 2.2 + Math.random() * 1.8 });
          }, 470);
          timer = setInterval(tick, 35);
        }
        button.addEventListener("click", start);
        state.gameKeyHandler = function dodgeKeys(e) {
          if (overlay.classList.contains("hidden") || state.activePlanet !== 3 || !timer) return;
          if (["ArrowLeft","a","ArrowRight","d"].includes(e.key)) {
            e.preventDefault();
            const delta = e.key === "ArrowLeft" || e.key.toLowerCase() === "a" ? -5 : 5;
            px = Math.max(5, Math.min(95, px + delta));
            player.style.left = `${px}%`;
          }
        };
        window.addEventListener("keydown", state.gameKeyHandler);
        state.gameCleanup = () => {
          clearInterval(timer);
          clearInterval(spawnTimer);
          rocks.forEach(rock => rock.el.remove());
          rocks = [];
        };
      }

      function renderPacman() {
        const initialRows = [
          "#################",
          "#...............#",
          "#.###.###.###.#.#",
          "#o...#.....#...o#",
          "###.#.#.#.#.#.###",
          "#...#.#...#.#...#",
          "#.###.#####.###.#",
          "#...............#",
          "#.###.#####.###.#",
          "#...#.#...#.#...#",
          "###.#.#.#.#.#.###",
          "#o...#.....#...o#",
          "#...............#",
          "#################"
        ];
        const playerStart = { x: 1, y: 1 };
        const ghostStarts = [{ x: 15, y: 1 }, { x: 15, y: 11 }];
        const directions = [
          { x: 0, y: -1 }, { x: 0, y: 1 },
          { x: -1, y: 0 }, { x: 1, y: 0 }
        ];
        const content = `<div class="modal-kicker">Wyzwanie 05 · labirynt</div><h1 id="modal-title">Pacman: gwiezdny labirynt</h1><p class="modal-copy">Zbierz wszystkie punkty i unikaj duchów. Steruj przyciskami lub klawiaturą.</p><div class="surface-controls" aria-label="Sterowanie Pacmanem"><button data-pacman-dir="up" aria-label="W górę">↑</button><button data-pacman-dir="left" aria-label="W lewo">←</button><button data-pacman-dir="down" aria-label="W dół">↓</button><button data-pacman-dir="right" aria-label="W prawo">→</button></div><div class="pacman-board" id="pacman-board" role="grid" aria-label="Labirynt Pacmana"></div><div class="game-info" id="pacman-info"></div><div class="center"><button class="secondary-btn" id="pacman-retry" hidden>Zagraj ponownie</button></div>`;
        setModal(content);
        const board = document.getElementById("pacman-board");
        const info = document.getElementById("pacman-info");
        const retryButton = document.getElementById("pacman-retry");
        let maze, player, ghosts, pelletCount, collected, poweredMoves, moves, finished;

        function reset() {
          maze = initialRows.map(row => row.split(""));
          player = { ...playerStart };
          ghosts = ghostStarts.map(position => ({ ...position, start: { ...position } }));
          maze[player.y][player.x] = " ";
          ghosts.forEach(ghost => { maze[ghost.y][ghost.x] = " "; });
          pelletCount = maze.flat().filter(cell => cell === "." || cell === "o").length;
          collected = 0;
          poweredMoves = 0;
          moves = 0;
          finished = false;
          retryButton.hidden = true;
          draw();
        }

        function draw() {
          board.innerHTML = "";
          maze.forEach((row, y) => row.forEach((cell, x) => {
            const tile = document.createElement("span");
            tile.className = "pacman-cell";
            if (cell === "#") tile.classList.add("wall");
            if (cell === ".") tile.classList.add("pellet");
            if (cell === "o") tile.classList.add("power-pellet");
            if (player.x === x && player.y === y) {
              tile.classList.add("player");
              tile.textContent = "◕";
              tile.setAttribute("aria-label", "Pacman");
            } else {
              const ghost = ghosts.find(item => item.x === x && item.y === y);
              if (ghost) {
                tile.classList.add("ghost");
                if (poweredMoves > 0) tile.classList.add("ghost-scared");
                tile.textContent = "✦";
                tile.setAttribute("aria-label", poweredMoves > 0 ? "Przestraszony duch" : "Duch");
              }
            }
            board.appendChild(tile);
          }));
          info.textContent = `Punkty: ${collected} / ${pelletCount}${poweredMoves > 0 ? " · duchy przestraszone!" : ""}`;
        }

        function nextGhostStep(ghost) {
          const queue = [{ x: ghost.x, y: ghost.y, first: null }];
          const visited = new Set([`${ghost.x},${ghost.y}`]);
          while (queue.length) {
            const current = queue.shift();
            if (current.x === player.x && current.y === player.y) return current.first;
            for (const direction of directions) {
              const x = current.x + direction.x;
              const y = current.y + direction.y;
              const key = `${x},${y}`;
              if (maze[y]?.[x] === undefined || maze[y][x] === "#" || visited.has(key)) continue;
              visited.add(key);
              queue.push({ x, y, first: current.first || { x, y } });
            }
          }
          return null;
        }

        function finishGame(won) {
          finished = true;
          window.removeEventListener("keydown", state.gameKeyHandler);
          state.gameKeyHandler = null;
          if (won) {
            info.textContent = "Labirynt ukończony! Wszystkie punkty zebrane.";
            scheduleGameTimeout(completePlanet, 650);
          } else {
            info.textContent = "Duch cię złapał. Spróbuj jeszcze raz!";
            retryButton.hidden = false;
          }
        }

        function move(direction) {
          if (finished || !direction) return;
          const x = player.x + direction.x;
          const y = player.y + direction.y;
          if (maze[y]?.[x] === undefined || maze[y][x] === "#") return;
          player = { x, y };
          if (maze[y][x] === "." || maze[y][x] === "o") {
            if (maze[y][x] === "o") poweredMoves = 12;
            maze[y][x] = " ";
            collected++;
          }
          moves++;
          if (moves % 3 === 0) {
            ghosts.forEach(ghost => {
              const step = nextGhostStep(ghost);
              if (step) { ghost.x = step.x; ghost.y = step.y; }
            });
          }
          for (const ghost of ghosts) {
            if (ghost.x !== player.x || ghost.y !== player.y) continue;
            if (poweredMoves > 0) {
              ghost.x = ghost.start.x;
              ghost.y = ghost.start.y;
            } else {
              draw();
              finishGame(false);
              return;
            }
          }
          if (collected === pelletCount) {
            draw();
            finishGame(true);
            return;
          }
          if (poweredMoves > 0) poweredMoves--;
          draw();
        }

        const directionByKey = {
            ArrowUp: directions[0], w: directions[0],
            ArrowDown: directions[1], s: directions[1],
            ArrowLeft: directions[2], a: directions[2],
            ArrowRight: directions[3], d: directions[3]
        };
        function handleKey(e) {
          if (overlay.classList.contains("hidden") || state.activePlanet !== 4 || finished) return;
          const direction = directionByKey[e.key] || directionByKey[e.key.toLowerCase()];
          if (!direction) return;
          e.preventDefault();
          move(direction);
        }

        state.gameKeyHandler = handleKey;
        window.addEventListener("keydown", state.gameKeyHandler);
        document.querySelectorAll("[data-pacman-dir]").forEach(button => {
          button.addEventListener("click", () => move({
            up: directions[0], down: directions[1], left: directions[2], right: directions[3]
          }[button.dataset.pacmanDir]));
        });
        retryButton.addEventListener("click", () => {
          reset();
          state.gameKeyHandler = handleKey;
          window.addEventListener("keydown", state.gameKeyHandler);
        });
        reset();
      }

      function renderPong() {
        const content = `<div class="modal-kicker">Wyzwanie 06 · refleks</div><h1 id="modal-title">Pong: starcie o orbitę</h1><p class="modal-copy">Przeciągaj paletkę lub użyj przycisków. Kto pierwszy zdobędzie 5 punktów, wygrywa.</p><div class="arcade-controls"><button data-pong-dir="left" aria-label="Paletka w lewo">←</button><button data-pong-dir="right" aria-label="Paletka w prawo">→</button></div><canvas class="arcade-canvas" id="pong-canvas" width="480" height="300" aria-label="Plansza Pong"></canvas><div class="game-info" id="pong-info"></div><div class="center"><button class="secondary-btn" id="pong-retry" hidden>Zagraj ponownie</button></div>`;
        setModal(content);
        const canvas = document.getElementById("pong-canvas");
        const c = canvas.getContext("2d");
        const info = document.getElementById("pong-info");
        const retry = document.getElementById("pong-retry");
        let playerX = 210, previousPlayerX = 210, cpuX = 210, previousCpuX = 210, playerScore = 0, cpuScore = 0, ball, timer, ended = false;
        function rally(direction) { ball = { x: 240, y: 150, vx: (Math.random() * 2 - 1) * 2.3, vy: direction * 3.2, r: 7 }; }
        function bounceFromPaddle(paddleX, hitX, paddleVelocity = 0, verticalDirection = -1) {
          const hitOffset = Math.max(-1, Math.min(1, (hitX - (paddleX + 30)) / 30));
          const angle = hitOffset * 1.08 + Math.max(-0.18, Math.min(0.18, paddleVelocity * 0.035));
          const speed = 5.2;
          ball.vx = Math.sin(angle) * speed;
          ball.vy = verticalDirection * Math.cos(angle) * speed;
        }
        function draw() {
          c.clearRect(0, 0, 480, 300);
          c.setLineDash([6, 8]); c.strokeStyle = "rgba(255,255,255,.25)"; c.beginPath(); c.moveTo(0, 150); c.lineTo(480, 150); c.stroke(); c.setLineDash([]);
          c.fillStyle = "#ad8aff"; c.fillRect(cpuX, 18, 60, 9);
          c.fillStyle = "#66f2e3"; c.fillRect(playerX, 273, 60, 9);
          c.fillStyle = "#fff"; c.beginPath(); c.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); c.fill();
          c.font = "22px 'DM Mono', monospace"; c.textAlign = "center"; c.fillStyle = "#f5f3ff"; c.fillText(`${cpuScore}   :   ${playerScore}`, 240, 145);
        }
        function finish(won) {
          ended = true; clearInterval(timer); timer = null;
          if (won) { info.textContent = "Wygrana! Przeciwnik opuszcza orbitę."; scheduleGameTimeout(completePlanet, 650); }
          else { info.textContent = "Komputer wygrał. Spróbuj jeszcze raz!"; retry.hidden = false; }
        }
        function tick() {
          ball.x += ball.vx; ball.y += ball.vy;
          if (ball.x < ball.r || ball.x > 480 - ball.r) ball.vx *= -1;
          if (ball.vy < 0 && ball.y - ball.r <= 27 && ball.x >= cpuX - ball.r && ball.x <= cpuX + 60 + ball.r) {
            bounceFromPaddle(cpuX, ball.x, cpuX - previousCpuX, 1);
          }
          if (ball.vy > 0 && ball.y + ball.r >= 273 && ball.x >= playerX - ball.r && ball.x <= playerX + 60 + ball.r) {
            bounceFromPaddle(playerX, ball.x, playerX - previousPlayerX);
          }
          if (ball.vy < 0 && ball.y < 120) cpuX += Math.max(-1.05, Math.min(1.05, ball.x - (cpuX + 30)));
          previousPlayerX = playerX;
          previousCpuX = cpuX;
          if (ball.y < -ball.r) { playerScore++; rally(1); }
          if (ball.y > 300 + ball.r) { cpuScore++; rally(-1); }
          info.textContent = `Ty ${playerScore} : ${cpuScore} Komputer · do 5 punktów`;
          if (playerScore >= 5 || cpuScore >= 5) { draw(); finish(playerScore >= 5); return; }
          draw();
        }
        function movePlayer(e) {
          const rect = canvas.getBoundingClientRect();
          playerX = Math.max(0, Math.min(420, (e.clientX - rect.left) / rect.width * 480 - 30));
        }
        canvas.addEventListener("pointermove", movePlayer);
        state.gameKeyHandler = e => {
          if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") { e.preventDefault(); playerX = Math.max(0, playerX - 24); }
          if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") { e.preventDefault(); playerX = Math.min(420, playerX + 24); }
        };
        window.addEventListener("keydown", state.gameKeyHandler);
        document.querySelectorAll("[data-pong-dir]").forEach(button => button.addEventListener("click", () => {
          playerX = Math.max(0, Math.min(420, playerX + (button.dataset.pongDir === "left" ? -35 : 35)));
        }));
        retry.addEventListener("click", () => {
          playerScore = 0; cpuScore = 0; playerX = 210; previousPlayerX = 210; cpuX = 210; previousCpuX = 210; ended = false; retry.hidden = true; rally(-1); draw();
          timer = setInterval(tick, 20);
        });
        rally(-1); draw(); timer = setInterval(tick, 20);
        state.gameCleanup = () => clearInterval(timer);
      }

      function renderBreakout() {
        const content = `<div class="modal-kicker">Wyzwanie 07 · zręczność</div><h1 id="modal-title">Arkanoid: rozbij kryształy</h1><p class="modal-copy">Odbij piłkę paletką. Przeciągaj ją lub użyj przycisków.</p><div class="arcade-controls"><button data-breakout-dir="left" aria-label="Paletka w lewo">←</button><button data-breakout-dir="right" aria-label="Paletka w prawo">→</button></div><canvas class="arcade-canvas" id="breakout-canvas" width="480" height="320" aria-label="Plansza Arkanoida"></canvas><div class="game-info" id="breakout-info"></div><div class="center"><button class="secondary-btn" id="breakout-retry" hidden>Zagraj ponownie</button></div>`;
        setModal(content);
        const canvas = document.getElementById("breakout-canvas");
        const c = canvas.getContext("2d");
        const info = document.getElementById("breakout-info");
        const retry = document.getElementById("breakout-retry");
        let paddleX, ball, bricks, lives, timer, ended = false;
        function reset() {
          paddleX = 205; ball = { x: 240, y: 260, vx: 3, vy: -3.4, r: 7 }; lives = 3; ended = false; retry.hidden = true;
          bricks = Array.from({ length: 32 }, (_, i) => ({ x: 18 + (i % 8) * 57, y: 35 + Math.floor(i / 8) * 24, width: 48, height: 16, alive: true }));
          draw();
        }
        function draw() {
          c.clearRect(0, 0, 480, 320);
          for (let i = 0; i < bricks.length; i++) if (bricks[i].alive) {
            c.fillStyle = ["#66f2e3", "#ad8aff", "#ff957b", "#f6ca70"][Math.floor(i / 8)];
            c.fillRect(bricks[i].x, bricks[i].y, 48, 16);
          }
          c.fillStyle = "#66f2e3"; c.fillRect(paddleX, 294, 70, 9);
          c.fillStyle = "#fff"; c.beginPath(); c.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); c.fill();
          info.textContent = `Pozostałe kryształy: ${bricks.filter(brick => brick.alive).length} · Życia: ${lives}`;
        }
        function finish(won) {
          ended = true; clearInterval(timer); timer = null;
          if (won) { info.textContent = "Wszystkie kryształy rozbite!"; scheduleGameTimeout(completePlanet, 650); }
          else { info.textContent = "Piłka spadła. Spróbuj ponownie!"; retry.hidden = false; }
        }
        function tick() {
          const previousX = ball.x, previousY = ball.y;
          ball.x += ball.vx; ball.y += ball.vy;
          if (ball.x < ball.r || ball.x > 480 - ball.r) {
            ball.x = Math.max(ball.r, Math.min(480 - ball.r, ball.x));
            ball.vx *= -1;
          }
          if (ball.y < ball.r) { ball.y = ball.r; ball.vy = Math.abs(ball.vy); }
          if (ball.vy > 0 && ball.y + ball.r >= 294 && ball.x >= paddleX - ball.r && ball.x <= paddleX + 70 + ball.r) {
            ball.vy = -Math.abs(ball.vy); ball.vx += ((ball.x - (paddleX + 35)) / 35) * .65;
          }
          for (const brick of bricks) {
            if (!brick.alive) continue;
            const closestX = Math.max(brick.x, Math.min(ball.x, brick.x + brick.width));
            const closestY = Math.max(brick.y, Math.min(ball.y, brick.y + brick.height));
            const dx = ball.x - closestX, dy = ball.y - closestY;
            if (dx * dx + dy * dy > ball.r * ball.r) continue;
            brick.alive = false;
            const hitFromAbove = previousY <= brick.y && ball.vy > 0;
            const hitFromBelow = previousY >= brick.y + brick.height && ball.vy < 0;
            const hitFromLeft = previousX <= brick.x && ball.vx > 0;
            const hitFromRight = previousX >= brick.x + brick.width && ball.vx < 0;
            if ((hitFromAbove || hitFromBelow) && (!hitFromLeft && !hitFromRight || Math.abs(ball.vy) >= Math.abs(ball.vx))) {
              ball.vy *= -1;
            } else if (hitFromLeft || hitFromRight) {
              ball.vx *= -1;
            } else if (ball.r - Math.abs(dx) < ball.r - Math.abs(dy)) {
              ball.vx *= -1;
            } else {
              ball.vy *= -1;
            }
            break;
          }
          if (ball.y > 320) {
            lives--;
            if (lives <= 0) { finish(false); return; }
            ball = { x: 240, y: 260, vx: 2.7, vy: -3.4, r: 7 };
          }
          if (bricks.every(brick => !brick.alive)) { draw(); finish(true); return; }
          draw();
        }
        function move(e) {
          const rect = canvas.getBoundingClientRect();
          paddleX = Math.max(0, Math.min(410, (e.clientX - rect.left) / rect.width * 480 - 35));
        }
        canvas.addEventListener("pointermove", move);
        state.gameKeyHandler = e => {
          if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") { e.preventDefault(); paddleX = Math.max(0, paddleX - 24); }
          if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") { e.preventDefault(); paddleX = Math.min(410, paddleX + 24); }
        };
        window.addEventListener("keydown", state.gameKeyHandler);
        document.querySelectorAll("[data-breakout-dir]").forEach(button => button.addEventListener("click", () => {
          paddleX = Math.max(0, Math.min(410, paddleX + (button.dataset.breakoutDir === "left" ? -35 : 35)));
        }));
        retry.addEventListener("click", () => {
          clearInterval(timer); reset();
          timer = setInterval(tick, 20);
        });
        reset(); timer = setInterval(tick, 20);
        state.gameCleanup = () => clearInterval(timer);
      }

      function renderInvaders() {
        const content = `<div class="modal-kicker">Wyzwanie 10 · obrona</div><h1 id="modal-title">Space Invaders: obrona Orbitonu</h1><p class="modal-copy">Poruszaj się strzałkami lub A/D i strzelaj spacją. Nie pozwól flocie dotrzeć na dół.</p><div class="arcade-controls"><button data-invaders-key="ArrowLeft" aria-label="W lewo">←</button><button data-invaders-key=" " aria-label="Strzelaj">●</button><button data-invaders-key="ArrowRight" aria-label="W prawo">→</button></div><canvas class="arcade-canvas" id="invaders-canvas" width="480" height="320" aria-label="Plansza Space Invaders"></canvas><div class="game-info" id="invaders-info"></div><div class="center"><button class="secondary-btn" id="invaders-retry" hidden>Zagraj ponownie</button></div>`;
        setModal(content);
        const canvas = document.getElementById("invaders-canvas");
        const c = canvas.getContext("2d");
        const info = document.getElementById("invaders-info");
        const retry = document.getElementById("invaders-retry");
        let aliens, shots, playerX, direction, stepTick, cooldown, timer, lives, ended = false;
        function reset() {
          aliens = Array.from({ length: 24 }, (_, i) => ({ x: 55 + i % 8 * 48, y: 42 + Math.floor(i / 8) * 36, alive: true }));
          shots = []; playerX = 240; direction = 1; stepTick = 0; cooldown = 0; lives = 3; ended = false; retry.hidden = true; draw();
        }
        function draw() {
          c.clearRect(0, 0, 480, 320);
          c.fillStyle = "#66f2e3"; c.beginPath(); c.moveTo(playerX, 294); c.lineTo(playerX - 14, 314); c.lineTo(playerX + 14, 314); c.closePath(); c.fill();
          for (const alien of aliens) if (alien.alive) {
            c.fillStyle = "#ad8aff"; c.fillRect(alien.x - 11, alien.y - 7, 22, 14);
            c.fillRect(alien.x - 15, alien.y - 3, 5, 9); c.fillRect(alien.x + 10, alien.y - 3, 5, 9);
          }
          c.fillStyle = "#ffe36e";
          for (const shot of shots) c.fillRect(shot.x - 2, shot.y - 8, 4, 12);
          info.textContent = `Najeźdźcy: ${aliens.filter(alien => alien.alive).length} / ${aliens.length} · Osłony: ${"♥".repeat(lives)}${"♡".repeat(3 - lives)}`;
        }
        function finish(won) {
          ended = true; clearInterval(timer); timer = null;
          if (won) { info.textContent = "Flota odparta! Orbiton jest bezpieczny."; scheduleGameTimeout(completePlanet, 650); }
          else { info.textContent = "Najeźdźcy przedarli się przez obronę. Spróbuj ponownie."; retry.hidden = false; }
        }
        function tick() {
          if (ended) return;
          if (keys.has("ArrowLeft") || keys.has("a")) playerX = Math.max(18, playerX - 4);
          if (keys.has("ArrowRight") || keys.has("d")) playerX = Math.min(462, playerX + 4);
          if (keys.has(" ") && cooldown <= 0) { shots.push({ x: playerX, y: 285 }); cooldown = 9; }
          cooldown--;
          stepTick++;
          if (stepTick % 18 === 0) {
            const alive = aliens.filter(alien => alien.alive);
            if (alive.some(alien => alien.x > 455 || alien.x < 25)) {
              direction *= -1;
              for (const alien of alive) alien.y += 10;
            } else {
              for (const alien of alive) alien.x += direction * 6;
            }
            if (alive.some(alien => alien.y >= 260)) {
              lives--;
              if (lives <= 0) { draw(); finish(false); return; }
              aliens.forEach((alien, i) => {
                if (alien.alive) alien.y = Math.max(42 + Math.floor(i / 8) * 36, alien.y - 100);
              });
              direction *= -1;
              stepTick = 0;
              shots = [];
            }
          }
          for (const shot of shots) {
            shot.y -= 9;
            const hit = aliens.find(alien => alien.alive && Math.abs(alien.x - shot.x) < 14 && Math.abs(alien.y - shot.y) < 13);
            if (hit) { hit.alive = false; shot.y = -20; }
          }
          while (shots.length && shots[0].y < -15) shots.shift();
          draw();
          if (aliens.every(alien => !alien.alive)) finish(true);
        }
        state.gameKeyHandler = e => {
          if (["ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault();
        };
        window.addEventListener("keydown", state.gameKeyHandler);
        document.querySelectorAll("[data-invaders-key]").forEach(button => {
          const key = button.dataset.invadersKey;
          button.addEventListener("pointerdown", e => { e.preventDefault(); keys.add(key); });
          for (const eventName of ["pointerup", "pointerleave", "pointercancel"]) button.addEventListener(eventName, () => keys.delete(key));
        });
        retry.addEventListener("click", () => { reset(); timer = setInterval(tick, 25); });
        reset(); timer = setInterval(tick, 25);
        state.gameCleanup = () => {
          clearInterval(timer);
          keys.delete("ArrowLeft"); keys.delete("ArrowRight"); keys.delete(" ");
        };
      }

      function renderSokoban() {
        const content = `<div class="modal-kicker">Wyzwanie 08 · łamigłówka</div><h1 id="modal-title">Sokoban: skarbiec</h1><p class="modal-copy">Przesuń wszystkie trzy skrzynie na złote pola. Skrzyń nie można ciągnąć. Steruj przyciskami lub klawiaturą.</p><div class="surface-controls"><button data-sokoban-dir="up" aria-label="W górę">↑</button><button data-sokoban-dir="left" aria-label="W lewo">←</button><button data-sokoban-dir="down" aria-label="W dół">↓</button><button data-sokoban-dir="right" aria-label="W prawo">→</button></div><div class="sokoban-board" id="sokoban-board" role="grid" aria-label="Plansza Sokoban"></div><div class="game-info" id="sokoban-info">Skrzynie na celach: 0 / 3</div><div class="center"><button class="secondary-btn" id="sokoban-reset">Zacznij od nowa</button></div>`;
        setModal(content);
        const board = document.getElementById("sokoban-board");
        const info = document.getElementById("sokoban-info");
        const resetButton = document.getElementById("sokoban-reset");
        const goals = new Set(["5,2", "5,3", "5,4"]);
        const directions = { ArrowUp: [0,-1], w: [0,-1], ArrowDown: [0,1], s: [0,1], ArrowLeft: [-1,0], a: [-1,0], ArrowRight: [1,0], d: [1,0] };
        let player, boxes, finished = false;
        function reset() { player = { x: 1, y: 1 }; boxes = [{x:2,y:2},{x:2,y:3},{x:2,y:4}]; finished = false; resetButton.disabled = false; draw(); }
        function draw() {
          board.innerHTML = "";
          for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
            const cell = document.createElement("span");
            cell.className = "sokoban-cell";
            if (x === 0 || y === 0 || x === 7 || y === 7) { cell.classList.add("wall"); cell.textContent = "▪"; }
            if (goals.has(`${x},${y}`)) { cell.classList.add("goal"); cell.textContent = "✦"; }
            if (boxes.some(box => box.x === x && box.y === y)) { cell.classList.add("box"); cell.textContent = goals.has(`${x},${y}`) ? "◈" : "▣"; }
            if (player.x === x && player.y === y) { cell.classList.add("player"); cell.textContent = "▲"; }
            board.appendChild(cell);
          }
          const placed = boxes.filter(box => goals.has(`${box.x},${box.y}`)).length;
          info.textContent = `Skrzynie na celach: ${placed} / ${boxes.length}`;
        }
        function move(direction) {
          if (finished) return;
          const x = player.x + direction[0], y = player.y + direction[1];
          if (x <= 0 || x >= 7 || y <= 0 || y >= 7) return;
          const box = boxes.find(item => item.x === x && item.y === y);
          if (box) {
            const bx = x + direction[0], by = y + direction[1];
            if (bx <= 0 || bx >= 7 || by <= 0 || by >= 7 || boxes.some(item => item.x === bx && item.y === by)) return;
            box.x = bx; box.y = by;
          }
          player = { x, y };
          draw();
          if (boxes.every(item => goals.has(`${item.x},${item.y}`))) {
            finished = true; resetButton.disabled = true; info.textContent = "Wszystkie skrzynie na miejscu!"; scheduleGameTimeout(completePlanet, 650);
          }
        }
        state.gameKeyHandler = e => {
          const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
          if (!directions[key]) return;
          e.preventDefault(); move(directions[key]);
        };
        window.addEventListener("keydown", state.gameKeyHandler);
        document.querySelectorAll("[data-sokoban-dir]").forEach(button => {
          button.addEventListener("click", () => move(directions[{ up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" }[button.dataset.sokobanDir]]));
        });
        resetButton.addEventListener("click", reset);
        reset();
      }

      function renderSimon() {
        const content = `<div class="modal-kicker">Wyzwanie 09 · pamięć</div><h1 id="modal-title">Simon Says: echo gwiazd</h1><p class="modal-copy">Zapamiętaj i powtórz sekwencję sygnałów. Ukończ sześć rund.</p><div class="simon-buttons" id="simon-buttons">${["0","1","2","3"].map(color => `<button class="simon-button" data-color="${color}" aria-label="Sygnał ${Number(color) + 1}"></button>`).join("")}</div><div class="game-info" id="simon-info">Przygotuj się…</div>`;
        setModal(content);
        const buttons = [...document.querySelectorAll(".simon-button")];
        const info = document.getElementById("simon-info");
        let sequence = Array.from({ length: 2 }, () => Math.floor(Math.random() * 4));
        let inputIndex = 0, playing = false, finished = false;
        function flash(index, duration = 340) {
          buttons[index].classList.add("active");
          scheduleGameTimeout(() => buttons[index].classList.remove("active"), duration);
        }
        function showSequence() {
          playing = true; inputIndex = 0;
          info.textContent = `Runda ${sequence.length} / 6 · obserwuj`;
          sequence.forEach((color, i) => scheduleGameTimeout(() => {
            if (!finished) flash(color, 330);
            if (i === sequence.length - 1) scheduleGameTimeout(() => { playing = false; info.textContent = `Runda ${sequence.length} / 6 · twoja kolej`; }, 420);
          }, 550 + i * 650));
        }
        buttons.forEach((button, index) => button.addEventListener("click", () => {
          if (playing || finished) return;
          flash(index);
          if (sequence[inputIndex] !== index) {
            playing = true;
            info.textContent = "Pomyłka! Sekwencja zaczyna się od nowa.";
            sequence = Array.from({ length: 2 }, () => Math.floor(Math.random() * 4));
            scheduleGameTimeout(showSequence, 700);
            return;
          }
          inputIndex++;
          if (inputIndex === sequence.length) {
            if (sequence.length >= 6) {
              finished = true; info.textContent = "Sekwencja opanowana!"; scheduleGameTimeout(completePlanet, 650);
              return;
            }
            sequence.push(Math.floor(Math.random() * 4));
            playing = true;
            scheduleGameTimeout(showSequence, 650);
          }
        }));
        showSequence();
      }

      function startBoss() {
        const content = `<div class="modal-kicker">Ostatnie starcie · nieznany obiekt</div><h1 id="modal-title">Strażnik pustki</h1><p class="modal-copy">Unikaj salw i odpowiedz ogniem. Użyj przycisków albo klawiatury.</p><div class="arcade-controls"><button data-boss-key="ArrowLeft" aria-label="Porusz w lewo">←</button><button data-boss-key=" " aria-label="Strzelaj">●</button><button data-boss-key="ArrowRight" aria-label="Porusz w prawo">→</button></div><div class="boss-arena" id="boss-arena"><div class="boss-health"><div class="boss-health-label"><span>STRAŻNIK PUSTKI</span><span id="boss-percent">100%</span></div><div class="boss-health-track"><div class="boss-health-fill" id="boss-health-fill"></div></div><div class="player-health"><div class="boss-health-label"><span>OSŁONY TWOJEGO STATKU</span><span id="player-percent">100%</span></div><div class="boss-health-track"><div class="boss-health-fill" id="player-health-fill"></div></div></div></div><div class="boss-sprite">✹</div><div class="pilot" id="pilot"><svg viewBox="0 0 52 64" aria-label="Statek kosmiczny"><path d="M26 3 34 22 49 34 39 38 36 52 26 47 16 52 13 38 3 34 18 22Z" fill="#b9fff4" stroke="#66f2e3" stroke-width="2"/><path d="M26 9 30 27 26 33 22 27Z" fill="#7488ff"/><path d="M18 45 13 55 21 51M34 45 39 55 31 51" fill="#7694ff"/><path d="M21 53 26 61 31 53" fill="#ffb366"/></svg></div></div><div class="boss-hint">Przytrzymaj przyciski, aby sterować statkiem.</div><div class="game-info" id="boss-info">Unikaj potrójnych salw i zniszcz statek strażnika.</div>`;
        setModal(content, true);
        const arena = document.getElementById("boss-arena");
        const pilot = document.getElementById("pilot");
        const bossMaxHp = 120, playerMaxHp = 8 + Math.floor(state.completed.size / 2);
        let bossHp = bossMaxHp, playerHp = playerMaxHp, x = 50, bossDirection = 1, shots = [], bolts = [], fireCooldown = 0, tick = 0;
        document.querySelectorAll("[data-boss-key]").forEach(button => {
          const key = button.dataset.bossKey;
          button.addEventListener("pointerdown", e => { e.preventDefault(); keys.add(key); });
          for (const eventName of ["pointerup", "pointerleave", "pointercancel"]) button.addEventListener(eventName, () => keys.delete(key));
        });
        function spawnShot() {
          const el = document.createElement("i"); el.className = "laser"; el.style.left = `${x}%`; arena.appendChild(el); shots.push({el, y: arena.clientHeight - 47});
        }
        function bossTick() {
          tick++;
          if (keys.has("ArrowLeft") || keys.has("a")) x = Math.max(5, x - 1.1);
          if (keys.has("ArrowRight") || keys.has("d")) x = Math.min(95, x + 1.1);
          pilot.style.left = `${x}%`;
          if (keys.has(" ") && fireCooldown <= 0) { spawnShot(); fireCooldown = Math.max(4, 9 - Math.floor(state.completed.size / 2)); }
          fireCooldown--;
          const boss = arena.querySelector(".boss-sprite");
          const bx = Number.parseFloat(boss.style.left) || 50;
          const nextBossX = Math.max(15, Math.min(85, bx + bossDirection * .38));
          boss.style.left = `${nextBossX}%`;
          if (nextBossX >= 85 || nextBossX <= 15) bossDirection *= -1;
          if (tick % 55 === 0) {
            const centerX = Number.parseFloat(boss.style.left);
            for (const spread of [-1, 0, 1]) {
              const startX = Math.max(5, Math.min(95, centerX + spread * 4));
              const el = document.createElement("i"); el.className = "boss-bolt";
              el.style.left = `${startX}%`; el.style.top = "125px"; arena.appendChild(el);
              bolts.push({el, y: 125, x: startX, vx: spread * .32});
            }
          }
          const pilotX = x / 100 * arena.clientWidth;
          shots = shots.filter(shot => {
            shot.y -= 8; shot.el.style.bottom = `${arena.clientHeight - shot.y}px`;
            const bossX = (Number.parseFloat(boss.style.left) || 50) / 100 * arena.clientWidth;
            if (shot.y < 113 && Math.abs(shot.el.offsetLeft - bossX) < 52) {
              bossHp = Math.max(0, bossHp - 10); shot.el.remove();
              const percent = Math.ceil(bossHp / bossMaxHp * 100);
              document.getElementById("boss-health-fill").style.width = `${percent}%`;
              document.getElementById("boss-percent").textContent = `${percent}%`;
              if (bossHp === 0) { winBoss(); return false; }
              return false;
            }
            if (shot.y < 20) { shot.el.remove(); return false; }
            return true;
          });
          bolts = bolts.filter(bolt => {
            if (playerHp === 0) {
              bolt.el.remove();
              return false;
            }
            bolt.y += 3.5;
            bolt.x += bolt.vx;
            bolt.el.style.left = `${bolt.x}%`; bolt.el.style.top = `${bolt.y}px`;
            const pilotTop = arena.clientHeight - pilot.offsetHeight - 7;
            const pilotBottom = arena.clientHeight - 7;
            const boltLeft = bolt.x / 100 * arena.clientWidth - bolt.el.offsetWidth / 2;
            const pilotLeft = pilotX - pilot.offsetWidth / 2;
            const hitPilot = bolt.y + bolt.el.offsetHeight >= pilotTop
              && bolt.y <= pilotBottom
              && boltLeft < pilotLeft + pilot.offsetWidth
              && boltLeft + bolt.el.offsetWidth > pilotLeft;
            if (hitPilot) {
              playerHp = Math.max(0, playerHp - 1);
              const percent = Math.ceil(playerHp / playerMaxHp * 100);
              document.getElementById("player-health-fill").style.width = `${percent}%`;
              document.getElementById("player-percent").textContent = `${percent}%`;
              bolt.el.remove();
              if (playerHp === 0) { loseBoss(); return false; }
              return false;
            }
            if (bolt.y > arena.clientHeight) { bolt.el.remove(); return false; }
            return true;
          });
        }
        function winBoss() {
          clearInterval(bossTimer); bossTimer = null;
          setModal(`<div class="center"><div class="win-icon">✦</div><div class="modal-kicker">Misja zakończona</div><h1 id="modal-title">Galaktyka ocalona!</h1><p class="modal-copy">Strażnik pokonany, mapa odbudowana. Dzięki tobie gwiazdy znów znają drogę do domu.</p><button class="primary-btn" id="restart-game">Zagraj ponownie&nbsp; ↻</button></div>`);
          document.getElementById("restart-game").addEventListener("click", restartGame);
          state.bossWon = true;
        }
        function loseBoss() {
          clearInterval(bossTimer); bossTimer = null;
          setModal(`<div class="center"><div class="modal-kicker">Sygnał alarmowy</div><h1 id="modal-title">Statek uszkodzony</h1><p class="modal-copy">Strażnik przejął kontrolę nad sektorem. Napraw statek i spróbuj ponownie.</p><button class="primary-btn" id="retry-boss">Ponów starcie&nbsp; ↻</button></div>`);
          document.getElementById("retry-boss").addEventListener("click", startBoss);
        }
        bossTimer = setInterval(bossTick, 25);
        state.paused = true;
      }
      function restartGame() {
        state.completed.clear(); state.bossUnlocked = false; state.bossWon = false; state.activePlanet = null;
        state.minimapUnlocked = false;
        document.getElementById("minimap").hidden = true;
        ship.x = boss.x; ship.y = boss.y + 1050; ship.vx = 0; ship.vy = 0; state.encounterCooldown = 0;
        placePlanets();
        updateProgress();
        document.getElementById("mission-text").textContent = "Odwiedź dziesięć planet i zbierz fragmenty mapy. Potem zmierz się z tym, co czai się w centrum.";
        closeModal();
      }
      function drawPlanet(p, time) {
        const pulse = 1 + Math.sin(time / 700 + p.x) * .025;
        const r = p.r * pulse;
        const gradient = ctx.createRadialGradient(p.x - r * .34, p.y - r * .38, r * .06, p.x, p.y, r);
        gradient.addColorStop(0, "#ffffff");
        gradient.addColorStop(.13, p.color);
        gradient.addColorStop(1, p.glow);
        ctx.save();
        ctx.shadowColor = p.glow;
        ctx.shadowBlur = 34;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fillStyle = gradient; ctx.fill();
        ctx.shadowBlur = 0;
        ctx.save();
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.clip();
        const shade = ctx.createRadialGradient(p.x - r * .35, p.y - r * .42, r * .08, p.x + r * .16, p.y + r * .18, r * 1.1);
        shade.addColorStop(0, "rgba(255,255,255,.1)");
        shade.addColorStop(.58, "rgba(10,12,35,.02)");
        shade.addColorStop(1, "rgba(3,5,20,.62)");
        ctx.fillStyle = shade; ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
        const planetIndex = planets.indexOf(p);
        for (let i = 0; i < 7; i++) {
          const angle = i * 2.399 + planetIndex * 1.17;
          const distance = r * (.22 + ((i * 17 + planetIndex * 11) % 40) / 100);
          const crater = r * (.035 + (i % 3) * .012);
          const craterX = p.x + Math.cos(angle) * distance;
          const craterY = p.y + Math.sin(angle) * distance;
          ctx.beginPath(); ctx.ellipse(craterX, craterY, crater * 1.35, crater, angle * .35, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(5,8,24,.2)"; ctx.fill();
          ctx.strokeStyle = "rgba(255,255,255,.13)"; ctx.lineWidth = 1; ctx.stroke();
        }
        ctx.restore();
        ctx.globalAlpha = .5;
        ctx.beginPath(); ctx.ellipse(p.x, p.y + 4, r * 1.45, r * .3, -.18, Math.PI, Math.PI * 2);
        ctx.strokeStyle = p.color; ctx.lineWidth = 3; ctx.stroke();
        ctx.beginPath(); ctx.ellipse(p.x, p.y + 4, r * 1.45, r * .3, -.18, 0, Math.PI);
        ctx.strokeStyle = p.color; ctx.lineWidth = 2; ctx.stroke();
        ctx.globalAlpha = 1;
        if (state.completed.has(planets.indexOf(p))) {
          ctx.beginPath(); ctx.arc(p.x + r * .72, p.y - r * .72, 12, 0, Math.PI * 2);
          ctx.fillStyle = "#66f2e3"; ctx.fill();
          ctx.fillStyle = "#071413"; ctx.font = "bold 12px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("✓", p.x + r * .72, p.y - r * .72);
        }
        ctx.fillStyle = "rgba(255,255,255,.92)"; ctx.font = "600 14px 'Space Grotesk', sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillText(p.name, p.x, p.y + r + 27);
        ctx.fillStyle = "rgba(197,196,219,.58)"; ctx.font = "10px 'DM Mono', monospace";
        ctx.fillText(state.completed.has(planets.indexOf(p)) ? "FRAGMENT ZDOBYTY" : "NIEODKRYTY ŚWIAT", p.x, p.y + r + 46);
        const moonAngle = time / 1800 + planetIndex * 1.7;
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(moonAngle) * r * 1.45, p.y + 4 + Math.sin(moonAngle) * r * .3, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(230,246,255,.88)"; ctx.shadowColor = p.color; ctx.shadowBlur = 8; ctx.fill(); ctx.shadowBlur = 0;
        ctx.restore();
      }
      function draw(time) {
        const w = innerWidth, h = innerHeight;
        ctx.clearRect(0, 0, w, h);
        const bg = ctx.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, "#080b1b"); bg.addColorStop(1, "#100d22");
        ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
        const zoom = Math.min(1, Math.max(.58, Math.min(w / 1120, h / 720)));
        const viewW = w / zoom, viewH = h / zoom;
        camera.x = Math.max(0, Math.min(world.width - viewW, ship.x - viewW / 2));
        camera.y = Math.max(0, Math.min(world.height - viewH, ship.y - viewH / 2));
        ctx.save(); ctx.scale(zoom, zoom); ctx.translate(-camera.x, -camera.y);
        ctx.lineWidth = 1;
        const firstGridX = Math.floor(camera.x / 100) * 100;
        const firstGridY = Math.floor(camera.y / 100) * 100;
        for (let gx = firstGridX; gx <= camera.x + viewW; gx += 100) {
          ctx.strokeStyle = gx % 500 === 0 ? "rgba(156,163,210,.065)" : "rgba(156,163,210,.028)";
          ctx.beginPath(); ctx.moveTo(gx, camera.y); ctx.lineTo(gx, camera.y + viewH); ctx.stroke();
        }
        for (let gy = firstGridY; gy <= camera.y + viewH; gy += 100) {
          ctx.strokeStyle = gy % 500 === 0 ? "rgba(156,163,210,.065)" : "rgba(156,163,210,.028)";
          ctx.beginPath(); ctx.moveTo(camera.x, gy); ctx.lineTo(camera.x + viewW, gy); ctx.stroke();
        }
        for (const cloud of nebulae) {
          const drift = Math.sin(time / 14000 + cloud.phase) * 28;
          const x = cloud.x + drift, y = cloud.y - drift * .55;
          if (x + cloud.radius < camera.x || x - cloud.radius > camera.x + viewW || y + cloud.radius < camera.y || y - cloud.radius > camera.y + viewH) continue;
          const haze = ctx.createRadialGradient(x, y, cloud.radius * .04, x, y, cloud.radius);
          haze.addColorStop(0, `rgba(${cloud.color},${cloud.alpha})`);
          haze.addColorStop(.38, `rgba(${cloud.color},${cloud.alpha * .62})`);
          haze.addColorStop(.76, `rgba(${cloud.color},${cloud.alpha * .16})`);
          haze.addColorStop(1, `rgba(${cloud.color},0)`);
          ctx.fillStyle = haze;
          ctx.fillRect(x - cloud.radius, y - cloud.radius, cloud.radius * 2, cloud.radius * 2);
        }
        for (const star of stars) {
          if (star.x < camera.x - 3 || star.x > camera.x + viewW + 3 || star.y < camera.y - 3 || star.y > camera.y + viewH + 3) continue;
          ctx.globalAlpha = star.alpha * (.7 + Math.sin(time / 750 + star.phase) * .3);
          ctx.fillStyle = "#dce8ff"; ctx.beginPath(); ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const p of planets) drawPlanet(p, time);
        if (state.bossUnlocked && !state.bossWon) {
          const pulse = 1 + Math.sin(time / 250) * .07;
          ctx.save(); ctx.translate(boss.x, boss.y); ctx.scale(pulse, pulse);
          ctx.shadowColor = "#e95296"; ctx.shadowBlur = 50;
          ctx.beginPath(); ctx.arc(0, 0, 86, 0, Math.PI * 2); ctx.fillStyle = "rgba(139,42,110,.78)"; ctx.fill();
          ctx.shadowBlur = 0; ctx.fillStyle = "#ffb5d7"; ctx.font = "bold 56px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("✹", 0, 2);
          ctx.fillStyle = "#fff"; ctx.font = "600 14px 'Space Grotesk'"; ctx.fillText("STRAŻNIK PUSTKI", 0, 126); ctx.restore();
        }
        const flightSpeed = Math.hypot(ship.vx, ship.vy);
        ctx.save(); ctx.translate(ship.x, ship.y); ctx.rotate(ship.angle);
        if (flightSpeed > 16) {
          const trailLength = Math.min(50, flightSpeed * .16);
          const trail = ctx.createLinearGradient(-17, 0, -17 - trailLength, 0);
          trail.addColorStop(0, "rgba(102,242,227,.42)");
          trail.addColorStop(1, "rgba(102,242,227,0)");
          ctx.beginPath(); ctx.moveTo(-17, 0); ctx.lineTo(-17 - trailLength, 0);
          ctx.strokeStyle = trail; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.stroke();
        }
        if (keys.has("Shift")) {
          const flameLength = 12 + Math.random() * 12;
          ctx.beginPath(); ctx.moveTo(-15, -5); ctx.lineTo(-flameLength - 15, 0); ctx.lineTo(-15, 5);
          ctx.fillStyle = "#ffb366"; ctx.shadowColor = "#ff914d"; ctx.shadowBlur = 15; ctx.fill();
        }
        ctx.shadowBlur = 0;
        const wingGradient = ctx.createLinearGradient(4, -18, -12, 0);
        wingGradient.addColorStop(0, "#7293cb"); wingGradient.addColorStop(1, "#273b66");
        ctx.beginPath(); ctx.moveTo(5, -6); ctx.lineTo(0, -17); ctx.lineTo(-11, -16); ctx.lineTo(-15, -5); ctx.closePath();
        ctx.fillStyle = wingGradient; ctx.fill(); ctx.strokeStyle = "#9cece9"; ctx.lineWidth = 1; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(5, 6); ctx.lineTo(0, 17); ctx.lineTo(-11, 16); ctx.lineTo(-15, 5); ctx.closePath();
        ctx.fillStyle = wingGradient; ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(19, 0); ctx.lineTo(11, -4); ctx.lineTo(-9, -5); ctx.lineTo(-17, -3); ctx.lineTo(-18, 0); ctx.lineTo(-17, 3); ctx.lineTo(-9, 5); ctx.lineTo(11, 4); ctx.closePath();
        const hullGradient = ctx.createLinearGradient(0, -6, 0, 6);
        hullGradient.addColorStop(0, "#f3ffff"); hullGradient.addColorStop(.48, "#9ecbd9"); hullGradient.addColorStop(1, "#547695");
        ctx.fillStyle = hullGradient; ctx.shadowColor = "#66f2e3"; ctx.shadowBlur = 14; ctx.fill();
        ctx.strokeStyle = "#d9fff9"; ctx.lineWidth = 1; ctx.stroke(); ctx.shadowBlur = 0;
        ctx.beginPath(); ctx.ellipse(4, 0, 5, 2.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = "#688cff"; ctx.fill(); ctx.strokeStyle = "#e3ffff"; ctx.lineWidth = .7; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-11, -4); ctx.lineTo(-5, -3); ctx.moveTo(-11, 4); ctx.lineTo(-5, 3);
        ctx.strokeStyle = "#ffbe72"; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.restore();
        ctx.restore();
        const nearest = planets.reduce((best, p) => {
          const distance = Math.hypot(ship.x - p.x, ship.y - p.y);
          return distance < best.distance ? { planet: p, distance } : best;
        }, { planet: null, distance: Infinity });
        const bossDistance = Math.hypot(ship.x - boss.x, ship.y - boss.y);
        const location = nearest.distance < bossDistance || !state.bossUnlocked ? nearest.planet.name : "Centrum galaktyki";
        document.getElementById("location-name").textContent = location;
        drawMinimap();
        if (!state.paused && state.started) updateShip(1 / 60);
        requestAnimationFrame(draw);
      }
      function drawMinimap() {
        if (!state.minimapUnlocked) return;
        const map = document.getElementById("minimap-map");
        const mapCtx = map.getContext("2d");
        const pad = 10;
        const xScale = (map.width - pad * 2) / world.width;
        const yScale = (map.height - pad * 2) / world.height;
        mapCtx.clearRect(0, 0, map.width, map.height);
        mapCtx.fillStyle = "#080b18";
        mapCtx.fillRect(0, 0, map.width, map.height);
        mapCtx.strokeStyle = "rgba(181,190,255,.2)";
        mapCtx.strokeRect(pad, pad, map.width - pad * 2, map.height - pad * 2);
        for (let i = 0; i < planets.length; i++) {
          const planet = planets[i];
          mapCtx.beginPath();
          mapCtx.arc(pad + planet.x * xScale, pad + planet.y * yScale, state.completed.has(i) ? 4 : 3, 0, Math.PI * 2);
          mapCtx.fillStyle = state.completed.has(i) ? "#66f2e3" : "#c2b9e8";
          mapCtx.fill();
        }
        if (state.bossUnlocked) {
          mapCtx.beginPath();
          mapCtx.arc(pad + boss.x * xScale, pad + boss.y * yScale, 4, 0, Math.PI * 2);
          mapCtx.fillStyle = "#ff648b";
          mapCtx.fill();
        }
        mapCtx.save();
        mapCtx.translate(pad + ship.x * xScale, pad + ship.y * yScale);
        mapCtx.rotate(ship.angle);
        mapCtx.fillStyle = "#66f2e3";
        mapCtx.beginPath();
        mapCtx.moveTo(5, 0); mapCtx.lineTo(-4, -3); mapCtx.lineTo(-2, 0); mapCtx.lineTo(-4, 3);
        mapCtx.closePath(); mapCtx.fill();
        mapCtx.restore();
      }
      function updateShip(dt) {
        const acceleration = (keys.has("Shift") ? 530 : 330) + state.completed.size * 10;
        if (keys.has("w") || keys.has("ArrowUp")) ship.vy -= acceleration * dt;
        if (keys.has("s") || keys.has("ArrowDown")) ship.vy += acceleration * dt;
        if (keys.has("a") || keys.has("ArrowLeft")) ship.vx -= acceleration * dt;
        if (keys.has("d") || keys.has("ArrowRight")) ship.vx += acceleration * dt;
        ship.vx *= Math.pow(.982, dt * 60); ship.vy *= Math.pow(.982, dt * 60);
        const maxSpeed = (keys.has("Shift") ? 350 : 230) + state.completed.size * 5;
        const speed = Math.hypot(ship.vx, ship.vy);
        if (speed > maxSpeed) { ship.vx = ship.vx / speed * maxSpeed; ship.vy = ship.vy / speed * maxSpeed; }
        ship.x = Math.max(45, Math.min(world.width - 45, ship.x + ship.vx * dt));
        ship.y = Math.max(45, Math.min(world.height - 45, ship.y + ship.vy * dt));
        if (speed > 12) ship.angle = Math.atan2(ship.vy, ship.vx);
        if (state.encounterCooldown > 0) state.encounterCooldown -= dt;
        if (state.encounterCooldown <= 0) {
          const index = planets.findIndex(p => Math.hypot(ship.x - p.x, ship.y - p.y) < p.r + 25);
          if (index !== -1) planetEncounter(index);
          else if (state.bossUnlocked && Math.hypot(ship.x - boss.x, ship.y - boss.y) < 120) {
            state.encounterCooldown = 3;
            startBoss();
          }
        }
      }
      canvas.addEventListener("pointerdown", e => {
        if (!state.started || state.paused) return;
        const zoom = Math.min(1, Math.max(.58, Math.min(innerWidth / 1120, innerHeight / 720)));
        const targetX = camera.x + e.clientX / zoom;
        const targetY = camera.y + e.clientY / zoom;
        const dx = targetX - ship.x, dy = targetY - ship.y;
        const distance = Math.hypot(dx, dy) || 1;
        ship.vx = dx / distance * 190;
        ship.vy = dy / distance * 190;
        ship.angle = Math.atan2(dy, dx);
      });
      addEventListener("keydown", e => {
        const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        if (["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].includes(key)) e.preventDefault();
        keys.add(key);
        if (key === "m" && state.started && state.minimapUnlocked && overlay.classList.contains("hidden")) {
          const minimap = document.getElementById("minimap");
          minimap.hidden = !minimap.hidden;
        }
      });
      addEventListener("keyup", e => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
      const flightButtons = [...document.querySelectorAll("[data-flight-key]")];
      flightButtons.forEach(button => {
        const key = button.dataset.flightKey;
        button.addEventListener("pointerdown", e => {
          e.preventDefault();
          keys.add(key);
          button.classList.add("pressed");
          button.setPointerCapture(e.pointerId);
        });
        const release = () => {
          keys.delete(key);
          button.classList.remove("pressed");
        };
        button.addEventListener("pointerup", release);
        button.addEventListener("pointercancel", release);
        button.addEventListener("lostpointercapture", release);
      });
      addEventListener("blur", () => {
        keys.clear();
        flightButtons.forEach(button => button.classList.remove("pressed"));
      });
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          keys.clear();
          flightButtons.forEach(button => button.classList.remove("pressed"));
        }
      });
      document.getElementById("start-game").addEventListener("click", () => {
        state.started = true;
        closeModal();
        showToast("Misja rozpoczęta — wybierz planetę na mapie");
      });
      requestAnimationFrame(draw);
    })();
