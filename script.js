    (() => {
      "use strict";
      const canvas = document.getElementById("space");
      const ctx = canvas.getContext("2d");
      const overlay = document.getElementById("overlay");
      const modal = overlay.querySelector(".modal");
      const toast = document.getElementById("toast");
      const keys = new Set();
      const world = { width: 2600, height: 1900 };
      const planets = [
        { name: "Lumen", kind: "Kryształowa planeta", x: 510, y: 430, r: 68, color: "#77d9e8", glow: "#328cc4", game: "ttt", description: "Strażnik Lumen akceptuje tylko godnego przeciwnika. Pokonaj go w kółko i krzyżyk." },
        { name: "Koral", kind: "Oceaniczny świat", x: 2070, y: 470, r: 82, color: "#ff957b", glow: "#dc4e68", game: "snake", description: "W głębinach Koralowej planety znajdziesz fragment mapy. Nakarm kosmicznego węża siedmioma gwiazdami." },
        { name: "Mroźnia", kind: "Lodowy księżyc", x: 570, y: 1470, r: 59, color: "#9cb0ff", glow: "#556bd2", game: "memory", description: "Lodowa pamięć nie wybacza błędów. Odkryj wszystkie cztery pary symboli." },
        { name: "Iskra", kind: "Pas asteroid", x: 2080, y: 1470, r: 72, color: "#f6ca70", glow: "#dd8745", game: "dodge", description: "Leć przez deszcz asteroid i przetrwaj 15 sekund. Unikaj wszystkiego, co spada." },
        { name: "Labirynt", kind: "Labiryntowy świat", x: 1300, y: 300, r: 72, color: "#ffe36e", glow: "#e89a38", game: "pacman", description: "Zbierz wszystkie gwiezdne punkty w labiryncie i unikaj duchów. Duże kule na chwilę je przepędzają." }
      ];
      const ship = { x: 1300, y: 950, vx: 0, vy: 0, angle: -Math.PI / 2 };
      const camera = { x: 0, y: 0 };
      const stars = Array.from({ length: 330 }, () => ({
        x: Math.random() * world.width, y: Math.random() * world.height,
        size: Math.random() * 1.8 + .35, alpha: Math.random() * .7 + .2,
        phase: Math.random() * Math.PI * 2
      }));
      const state = { started: false, paused: true, completed: new Set(), activePlanet: null, bossUnlocked: false, bossWon: false, lastTime: 0, encounterCooldown: 0, gameKeyHandler: null };
      let toastTimer;
      let bossTimer;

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
      function setModal(content, wide = false) {
        clearInterval(bossTimer);
        modal.className = `modal${wide ? " wide" : ""}`;
        modal.innerHTML = content;
        overlay.classList.remove("hidden");
        state.paused = true;
      }
      function closeModal() {
        overlay.classList.add("hidden");
        state.paused = false;
        keys.clear();
      }
      function updateProgress() {
        const count = state.completed.size;
        document.getElementById("progress-count").textContent = `${count} / ${planets.length}`;
        document.getElementById("progress-fill").style.width = `${count / planets.length * 100}%`;
        document.querySelectorAll(".planet-dot").forEach((dot, i) => dot.classList.toggle("done", state.completed.has(i)));
        if (count === planets.length && !state.bossUnlocked) {
          state.bossUnlocked = true;
          document.getElementById("mission-text").textContent = "Mapa odzyskana. Coś obudziło się w centrum galaktyki… leć pożegnać się ze strażnikiem.";
          showToast("Wszystkie pięć fragmentów zebrane — wyznaczono nowy cel!");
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
        const intro = `<div class="modal-kicker">${planet.kind} · sektor ${String(index + 1).padStart(2, "0")}</div><h1 id="modal-title">Witaj na ${planet.name}</h1><p class="modal-copy">${planet.description}</p><div class="center"><button class="primary-btn" id="begin-challenge">Podejmij wyzwanie&nbsp; →</button></div><div class="game-info">Ukończ grę, aby zdobyć fragment mapy</div>`;
        setModal(intro);
        document.getElementById("begin-challenge").addEventListener("click", () => startMinigame(planet.game));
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
        setModal(`<div class="center"><div class="win-icon">✧</div><div class="modal-kicker">Fragment mapy odzyskany</div><h1 id="modal-title">${planet.name} — zaliczona!</h1><p class="modal-copy">Dobra robota, kapitanie. Twoja mapa galaktyki znów jest trochę pełniejsza.</p><button class="primary-btn" id="continue-flight">Wracaj do lotu&nbsp; →</button></div>`);
        document.getElementById("continue-flight").addEventListener("click", closeModal);
        state.activePlanet = null;
        state.encounterCooldown = 1.4;
      }
      function startMinigame(game) {
        if (game === "ttt") renderTicTacToe();
        if (game === "snake") renderSnake();
        if (game === "memory") renderMemory();
        if (game === "dodge") renderDodge();
        if (game === "pacman") renderPacman();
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
              turnTimer = setTimeout(() => {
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
            setTimeout(completePlanet, 850);
          } else if (result === "draw") {
            drawStreak++;
            if (drawStreak >= 3) {
              info.textContent = "Trzy remisy z rzędu! Strażnik przepuszcza cię dalej.";
              setTimeout(completePlanet, 850);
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
          clearTimeout(turnTimer);
          board = Array(9).fill("");
          busy = false;
          draw();
          document.getElementById("game-info").textContent = `Twój ruch · ✕${drawStreak ? ` · remisy ${drawStreak}/3` : ""}`;
          document.getElementById("reset-ttt").textContent = "Zagraj ponownie";
        });
        draw();
      }
      function renderSnake() {
        const content = `<div class="modal-kicker">Wyzwanie 02 · refleks</div><h1 id="modal-title">Gwiezdny wąż</h1><p class="modal-copy">Zjedz 7 gwiazd, by otworzyć skarbiec. Steruj strzałkami lub WASD.</p><div class="snake-board" id="snake-board"></div><div class="game-info" id="game-info">Gwiazdki: 0 / 7</div><div class="center"><button class="primary-btn" id="snake-start">Start</button></div>`;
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
            if (score >= 7) { clearInterval(timer); over = true; draw(); setTimeout(completePlanet, 500); return; }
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
        startBtn.addEventListener("click", start);
        state.gameKeyHandler = function snakeKeys(e) {
          if (overlay.classList.contains("hidden") || state.activePlanet !== 1 || !timer) return;
          const dirs = { ArrowUp: {x:0,y:-1}, w: {x:0,y:-1}, ArrowDown: {x:0,y:1}, s: {x:0,y:1}, ArrowLeft: {x:-1,y:0}, a: {x:-1,y:0}, ArrowRight: {x:1,y:0}, d: {x:1,y:0} };
          const next = dirs[e.key] || dirs[e.key.toLowerCase()];
          if (next) {
            e.preventDefault();
            if (next.x !== -direction.x || next.y !== -direction.y) pendingDirection = next;
          }
        };
        window.addEventListener("keydown", state.gameKeyHandler);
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
                if (matched.size === symbols.length) setTimeout(completePlanet, 550);
              } else setTimeout(() => {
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
          if (won) { info.textContent = "Wyczyn! Asteroidy nie miały z tobą szans."; setTimeout(completePlanet, 650); }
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
        const content = `<div class="modal-kicker">Wyzwanie 05 · labirynt</div><h1 id="modal-title">Pacman: gwiezdny labirynt</h1><p class="modal-copy">Zbierz wszystkie punkty. Duchy ruszają za tobą co kilka kroków, a duże kule dają chwilę ochrony. Sterowanie: strzałki lub WASD.</p><div class="pacman-board" id="pacman-board" role="grid" aria-label="Labirynt Pacmana"></div><div class="game-info" id="pacman-info"></div><div class="center"><button class="secondary-btn" id="pacman-retry" hidden>Zagraj ponownie</button></div>`;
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
            setTimeout(completePlanet, 650);
          } else {
            info.textContent = "Duch cię złapał. Spróbuj jeszcze raz!";
            retryButton.hidden = false;
          }
        }

        function handleKey(e) {
          if (overlay.classList.contains("hidden") || state.activePlanet !== 4 || finished) return;
          const direction = {
            ArrowUp: directions[0], w: directions[0],
            ArrowDown: directions[1], s: directions[1],
            ArrowLeft: directions[2], a: directions[2],
            ArrowRight: directions[3], d: directions[3]
          }[e.key] || {
            w: directions[0], s: directions[1], a: directions[2], d: directions[3]
          }[e.key.toLowerCase()];
          if (!direction) return;
          e.preventDefault();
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

        state.gameKeyHandler = handleKey;
        window.addEventListener("keydown", state.gameKeyHandler);
        retryButton.addEventListener("click", () => {
          reset();
          state.gameKeyHandler = handleKey;
          window.addEventListener("keydown", state.gameKeyHandler);
        });
        reset();
      }

      function startBoss() {
        const content = `<div class="modal-kicker">Ostatnie starcie · nieznany obiekt</div><h1 id="modal-title">Strażnik pustki</h1><p class="modal-copy">To on rozbił mapę. Unikaj jego salw, śledź jego ruchy i odpowiedz ogniem!</p><div class="boss-arena" id="boss-arena"><div class="boss-health"><div class="boss-health-label"><span>STRAŻNIK PUSTKI</span><span id="boss-percent">100%</span></div><div class="boss-health-track"><div class="boss-health-fill" id="boss-health-fill"></div></div><div class="player-health"><div class="boss-health-label"><span>OSŁONY TWOJEGO STATKU</span><span id="player-percent">100%</span></div><div class="boss-health-track"><div class="boss-health-fill" id="player-health-fill"></div></div></div></div><div class="boss-sprite">✹</div><div class="pilot" id="pilot"><svg viewBox="0 0 52 64" aria-label="Statek kosmiczny"><path d="M26 3 34 22 49 34 39 38 36 52 26 47 16 52 13 38 3 34 18 22Z" fill="#b9fff4" stroke="#66f2e3" stroke-width="2"/><path d="M26 9 30 27 26 33 22 27Z" fill="#7488ff"/><path d="M18 45 13 55 21 51M34 45 39 55 31 51" fill="#7694ff"/><path d="M21 53 26 61 31 53" fill="#ffb366"/></svg></div></div><div class="boss-hint">← → / A D poruszaj się &nbsp;·&nbsp; SPACJA strzelaj</div><div class="game-info" id="boss-info">Unikaj potrójnych salw i zniszcz statek strażnika.</div>`;
        setModal(content, true);
        const arena = document.getElementById("boss-arena");
        const pilot = document.getElementById("pilot");
        const bossMaxHp = 120, playerMaxHp = 8;
        let bossHp = bossMaxHp, playerHp = playerMaxHp, x = 50, bossDirection = 1, shots = [], bolts = [], fireCooldown = 0, tick = 0;
        function spawnShot() {
          const el = document.createElement("i"); el.className = "laser"; el.style.left = `${x}%`; arena.appendChild(el); shots.push({el, y: arena.clientHeight - 47});
        }
        function bossTick() {
          tick++;
          if (keys.has("ArrowLeft") || keys.has("a")) x = Math.max(5, x - 1.1);
          if (keys.has("ArrowRight") || keys.has("d")) x = Math.min(95, x + 1.1);
          pilot.style.left = `${x}%`;
          if (keys.has(" ") && fireCooldown <= 0) { spawnShot(); fireCooldown = 9; }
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
        ship.x = 1300; ship.y = 950; ship.vx = 0; ship.vy = 0; state.encounterCooldown = 0;
        updateProgress();
        document.getElementById("mission-text").textContent = "Odwiedź pięć planet i zbierz fragmenty mapy. Potem zmierz się z tym, co czai się w centrum.";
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
        ctx.strokeStyle = "rgba(156,163,210,.035)"; ctx.lineWidth = 1;
        for (let gx = 0; gx <= world.width; gx += 100) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, world.height); ctx.stroke(); }
        for (let gy = 0; gy <= world.height; gy += 100) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(world.width, gy); ctx.stroke(); }
        for (const star of stars) {
          ctx.globalAlpha = star.alpha * (.7 + Math.sin(time / 750 + star.phase) * .3);
          ctx.fillStyle = "#dce8ff"; ctx.beginPath(); ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const p of planets) drawPlanet(p, time);
        if (state.bossUnlocked && !state.bossWon) {
          const pulse = 1 + Math.sin(time / 250) * .07;
          ctx.save(); ctx.translate(1300, 950); ctx.scale(pulse, pulse);
          ctx.shadowColor = "#e95296"; ctx.shadowBlur = 50;
          ctx.beginPath(); ctx.arc(0, 0, 86, 0, Math.PI * 2); ctx.fillStyle = "rgba(139,42,110,.78)"; ctx.fill();
          ctx.shadowBlur = 0; ctx.fillStyle = "#ffb5d7"; ctx.font = "bold 56px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("✹", 0, 2);
          ctx.fillStyle = "#fff"; ctx.font = "600 14px 'Space Grotesk'"; ctx.fillText("STRAŻNIK PUSTKI", 0, 126); ctx.restore();
        }
        ctx.save(); ctx.translate(ship.x, ship.y); ctx.rotate(ship.angle);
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
        const bossDistance = Math.hypot(ship.x - 1300, ship.y - 950);
        const location = nearest.distance < bossDistance || !state.bossUnlocked ? nearest.planet.name : "Centrum galaktyki";
        document.getElementById("location-name").textContent = location;
        if (!state.paused && state.started) updateShip(1 / 60);
        requestAnimationFrame(draw);
      }
      function updateShip(dt) {
        const acceleration = keys.has("Shift") ? 530 : 330;
        if (keys.has("w") || keys.has("ArrowUp")) ship.vy -= acceleration * dt;
        if (keys.has("s") || keys.has("ArrowDown")) ship.vy += acceleration * dt;
        if (keys.has("a") || keys.has("ArrowLeft")) ship.vx -= acceleration * dt;
        if (keys.has("d") || keys.has("ArrowRight")) ship.vx += acceleration * dt;
        ship.vx *= Math.pow(.982, dt * 60); ship.vy *= Math.pow(.982, dt * 60);
        const maxSpeed = keys.has("Shift") ? 350 : 230;
        const speed = Math.hypot(ship.vx, ship.vy);
        if (speed > maxSpeed) { ship.vx = ship.vx / speed * maxSpeed; ship.vy = ship.vy / speed * maxSpeed; }
        ship.x = Math.max(45, Math.min(world.width - 45, ship.x + ship.vx * dt));
        ship.y = Math.max(45, Math.min(world.height - 45, ship.y + ship.vy * dt));
        if (speed > 12) ship.angle = Math.atan2(ship.vy, ship.vx);
        if (state.encounterCooldown > 0) state.encounterCooldown -= dt;
        if (state.encounterCooldown <= 0) {
          const index = planets.findIndex(p => Math.hypot(ship.x - p.x, ship.y - p.y) < p.r + 25);
          if (index !== -1) planetEncounter(index);
          else if (state.bossUnlocked && Math.hypot(ship.x - 1300, ship.y - 950) < 120) {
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
        if (key === "m" && state.started && overlay.classList.contains("hidden")) {
          ship.x = 1300; ship.y = 950; ship.vx = 0; ship.vy = 0; showToast("Mapa: centrum galaktyki");
        }
      });
      addEventListener("keyup", e => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
      document.getElementById("start-game").addEventListener("click", () => {
        state.started = true;
        closeModal();
        showToast("Misja rozpoczęta — wybierz planetę na mapie");
      });
      requestAnimationFrame(draw);
    })();
