(() => {
  'use strict';

  const {
    i18n, LEVELS, parseBoard, solveBoard, generatePuzzle, traceBoard, cloneBoard, dayKey, dailyPuzzle,
    PuzzleSession, CustomLibrary, Sound, RenderLoop, BoardView, BeamView, BoardCursor, sceneryModels, modelKit,
    UI, Workshop, describePiece,
  } = Keeper;

  const NIGHT = 0x0b1428;
  const SOLVED_DELAY_MS = 900;
  const LAMP_ON = modelKit.mat(0xfff2b0, { emissive: 0xffd27a });
  const LAMP_OFF = modelKit.mat(0x3a4a5e, { opacity: 0.8, shine: 0.8 });

  /**
   * The camera looks at the board from `direction` and backs off until the
   * board plus `padding` tiles fits the window, whatever its shape.
   */
  const CAMERA = {
    fov: 40,
    direction: new THREE.Vector3(0, 10, 7.5).normalize(),
    target: new THREE.Vector3(0, 0, 0.3),
    padding: 2.2,
    margin: 1.12,
  };

  /**
   * Wires the puzzle rules (PuzzleSession, Progress, CustomLibrary), the 3D
   * view, the Workshop and the UI.
   *
   * Modes: `menu` (screens over a backdrop board), `playing` (a puzzle) and
   * `workshop` (the editor). Turn-based, so rendering is on demand: a frame
   * is drawn only after a change or while a short animation runs.
   */
  class Game {
    #mode = 'menu';
    #session = null;
    #puzzle = null;
    #context = null;
    #chapter = null;
    #scenery = null;
    #sceneryKey = '';
    #hovered = null;
    #solvedTimer = null;
    #previousLight = null;
    #shareReturn = 'library';
    #cursor = new BoardCursor();
    #raycaster = new THREE.Raycaster();
    #pointer = new THREE.Vector2();

    constructor({ canvas, settings, progress }) {
      this.canvas = canvas;
      this.settings = settings;
      this.progress = progress;
      this.library = new CustomLibrary();
      this.sound = new Sound({ enabled: settings.get('sound') });

      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.renderer.setSize(window.innerWidth, window.innerHeight, false);
      this.camera = new THREE.PerspectiveCamera(CAMERA.fov, window.innerWidth / window.innerHeight, 0.1, 300);

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(NIGHT);
      this.scene.fog = new THREE.Fog(NIGHT, 25, 90);
      const moon = new THREE.DirectionalLight(0xc8d6ff, 1.6);
      moon.position.set(6, 12, 4);
      this.scene.add(new THREE.HemisphereLight(0x8fa6d8, 0x1a2238, 1.1), moon);

      this.loop = new RenderLoop({
        renderer: this.renderer,
        scene: this.scene,
        camera: this.camera,
        animationsEnabled: () => settings.get('animations'),
      });
      this.boardView = new BoardView({ loop: this.loop });
      this.beamView = new BeamView({ boardView: this.boardView });
      this.scene.add(this.boardView.group, this.beamView.group);

      this.ui = new UI({ settings });
      this.workshop = new Workshop({
        ui: this.ui,
        library: this.library,
        showBoard: (board) => this.#showEditorBoard(board),
        onTest: (puzzle) => this.#play(puzzle, 'test'),
        onShare: (code) => this.#openShare(code, 'workshop'),
        onExit: () => this.#showLibrary(),
      });

      this.#bindUi();
      this.#bindInput();
      this.#bindSettings();
      this.library.addEventListener('change', () => this.#checkAchievements());
      this.#showMenu();
    }

    // Screens

    #showMenu() {
      this.#leavePuzzle();
      this.#mode = 'menu';
      this.#showBackdrop();
      this.ui.renderMainMenu(this.progress, dayKey());
      this.ui.showScreen('main');
    }

    #showLevelSelect() {
      this.#leavePuzzle();
      this.ui.levelSelect.render(this.progress);
      this.ui.showScreen('levels');
    }

    #showLibrary() {
      this.#leavePuzzle();
      this.#mode = 'menu';
      this.#showBackdrop();
      this.ui.library.render(this.library.list());
      this.ui.showScreen('library');
    }

    #showStats() {
      this.ui.statsView.render(this.progress, dayKey());
      this.ui.showScreen('stats');
    }

    #showAchievements() {
      this.ui.achievementsView.render(this.progress);
      this.ui.showScreen('achievements');
    }

    /** Leaves whatever puzzle or editor was open, keeping the scene as a backdrop. */
    #leavePuzzle() {
      this.#cancelSolvedTimer();
      if (this.workshop.active) this.workshop.close();
      this.#clearPointer();
      this.ui.showHud(false);
    }

    /** Forgets the hovered cell and the keyboard cursor, and their highlight and info text. */
    #clearPointer() {
      this.#cursor.hide();
      this.#hovered = null;
      this.boardView.setCursor(null);
      this.boardView.setHover(null);
      this.ui.hud.showInfo(null);
    }

    /** The next campaign level, drawn behind the menus. */
    #showBackdrop() {
      const level = LEVELS[this.progress.nextLevel - 1];
      const board = parseBoard(level.grid);
      this.#session = null;
      this.#displayBoard(board, traceBoard(board));
    }

    // Starting puzzles

    #playCampaign(number) {
      const level = LEVELS[number - 1];
      const board = parseBoard(level.grid);
      this.#chapter = level.chapter;
      this.#play({ board, par: solveBoard(board).par, mode: 'campaign', number }, 'campaign');
      const firstOfChapter = LEVELS.find((entry) => entry.chapter === level.chapter) === level;
      this.ui.hud.showTip(firstOfChapter ? i18n.t(`tips.${level.chapter}`) : null);
    }

    #playEndless() {
      const { seed, current } = this.progress.endless;
      this.#play({ ...generatePuzzle(seed, current), mode: 'endless', number: current }, 'endless');
    }

    #playDaily() {
      const day = dayKey();
      this.#play({ ...dailyPuzzle(day), mode: 'daily', day }, 'daily');
    }

    #playCustom(id) {
      const entry = this.library.get(id);
      if (!entry) return;
      const board = parseBoard(entry.grid);
      const par = entry.par ?? solveBoard(board)?.par ?? 0;
      this.#play({ board, par, mode: 'custom', customId: id, name: entry.name }, 'library');
    }

    /**
     * Starts a puzzle. `context` decides which buttons the pause and result
     * screens offer: campaign, endless, daily, library or test (a Workshop test).
     */
    #play(puzzle, context) {
      this.#cancelSolvedTimer();
      if (context !== 'campaign') this.#chapter = null;
      this.#puzzle = { ...puzzle, board: cloneBoard(puzzle.board) };
      this.#context = context;
      this.#mode = 'playing';
      this.#clearPointer();

      const session = new PuzzleSession(puzzle);
      this.#session = session;
      session.addEventListener('change', () => this.#onChange(session));
      this.#previousLight = session.light;
      this.#displayBoard(session.board, session.light);

      this.ui.setContext(context);
      this.ui.showScreen(null);
      this.ui.showHud(true);
      this.ui.hud.showTip(null);
      this.#refreshHud();
    }

    #restart() {
      const puzzle = this.#puzzle;
      if (puzzle.mode === 'campaign') this.#playCampaign(puzzle.number);
      else this.#play({ ...puzzle, board: cloneBoard(puzzle.board) }, this.#context);
    }

    #next() {
      if (this.#context === 'endless') this.#playEndless();
      else if (this.#session.number < LEVELS.length) this.#playCampaign(this.#session.number + 1);
      else this.#showLevelSelect();
    }

    #backToWorkshop() {
      this.#cancelSolvedTimer();
      this.#mode = 'workshop';
      this.#session = null;
      this.workshop.resume();
    }

    #openWorkshop(id = null) {
      this.#leavePuzzle();
      this.#mode = 'workshop';
      this.#session = null;
      this.workshop.open(id);
    }

    // Puzzle events

    #onChange(session) {
      this.#playLightSounds(this.#previousLight, session.light);
      this.#previousLight = session.light;
      this.#showLight(session.light);
      this.#refreshHud();
      this.#describeHovered();
      if (session.solved) this.#onSolved(session);
    }

    #onSolved(session) {
      this.#setLamp(true);
      this.#clearPointer();
      this.sound.solve();
      this.progress.recordSolve({ stars: session.stars, moves: session.moves, hintsUsed: session.hintsUsed, seconds: session.seconds });

      let newBest = false;
      let allDone = false;
      if (session.mode === 'campaign') {
        const hadStars = this.progress.starsFor(session.number) > 0;
        newBest = this.progress.recordLevel(session.number, session.stars) && hadStars;
        allDone = session.number === LEVELS.length && LEVELS.every((level) => this.progress.starsFor(level.number) > 0);
      } else if (session.mode === 'endless' && session.number === this.progress.endless.current) {
        // Replaying an earlier endless puzzle does not move the run on again.
        this.progress.advanceEndless({ solved: true });
      } else if (session.mode === 'daily') {
        this.progress.recordDaily(session.day);
      }
      this.#checkAchievements();

      const result = {
        stars: session.stars,
        moves: session.moves,
        par: session.par,
        hints: session.hintsUsed,
        newBest,
        allDone,
        context: this.#context,
        streak: this.progress.currentStreak(dayKey()),
      };
      this.#solvedTimer = setTimeout(() => {
        this.#solvedTimer = null;
        this.ui.showComplete(result);
      }, this.settings.get('animations') ? SOLVED_DELAY_MS : 0);
    }

    #checkAchievements() {
      for (const id of this.progress.checkAchievements({ customCount: this.library.count })) {
        this.ui.toast(i18n.t('toast.achievement', { name: i18n.t(`achievements.${id}.name`) }));
        this.sound.fanfare();
      }
    }

    /** Chimes for newly lit crystals and a slide for newly opened doors. */
    #playLightSounds(before, after) {
      const litBefore = new Set(before.crystals.filter((entry) => entry.lit).map((entry) => entry.index));
      for (const crystal of after.crystals) {
        if (crystal.lit && !litBefore.has(crystal.index)) this.sound.chime(crystal.needs);
      }
      const openBefore = new Set(before.doors.filter((entry) => entry.open).map((entry) => entry.index));
      if (after.doors.some((door) => door.open && !openBefore.has(door.index))) this.sound.door();
    }

    #turn(index) {
      const session = this.#session;
      if (!session || !session.turn(index)) return;
      this.sound.turn();
      this.ui.hud.showTip(null);
      this.boardView.turn(index, session.board.cells[index].orientation);
    }

    #undo() {
      const index = this.#session?.undo();
      if (index === null || index === undefined) return;
      this.sound.turn();
      this.boardView.turn(index, this.#session.board.cells[index].orientation);
    }

    #reset() {
      const session = this.#session;
      if (!session || session.solved) return;
      const before = session.board.cells.map((piece) => piece?.orientation);
      session.reset();
      session.board.cells.forEach((piece, index) => {
        if (piece && piece.orientation !== before[index]) this.boardView.turn(index, piece.orientation);
      });
    }

    #hint() {
      const index = this.#session?.hint();
      if (index === null || index === undefined) return;
      this.sound.hint();
      this.boardView.showHint(index);
      this.ui.toast(i18n.t('toast.hint'));
      this.#refreshHud();
    }

    // Sharing (Workshop)

    #openShare(code, returnTo) {
      this.#shareReturn = returnTo;
      this.ui.showShare(code);
    }

    #shareLoad() {
      const text = this.ui.shareText.value;
      if (this.#shareReturn === 'library') this.#openWorkshop(null);
      if (this.workshop.load(text)) {
        this.#shareReturn = 'workshop';
        this.ui.showScreen(null);
      }
    }

    #shareBack() {
      if (this.#shareReturn === 'workshop') this.ui.showScreen(null);
      else this.#showLibrary();
    }

    async #shareCopy() {
      try {
        await navigator.clipboard.writeText(this.ui.shareText.value);
        this.ui.toast(i18n.t('toast.copied'));
      } catch {
        this.ui.shareText.select();
        this.ui.toast(i18n.t('toast.copyFailed'));
      }
    }

    // Drawing

    /** Shows a board and its light, rebuilding the island when the size changes. */
    #displayBoard(board, light) {
      this.boardView.show(board, { labels: this.settings.get('colourLabels') });
      const key = `${board.columns}x${board.rows}`;
      if (key !== this.#sceneryKey) {
        this.#sceneryKey = key;
        this.#rebuildScenery();
        this.#placeCamera();
      }
      this.#showLight(light);
      this.#setLamp(light.solved);
    }

    #showEditorBoard(board) {
      this.#displayBoard(board, traceBoard(board));
      if (this.#cursor.index !== null) this.boardView.setCursor(this.#cursor.index);
      this.#describeHovered();
    }

    #showLight(light) {
      this.beamView.show(light.segments);
      this.boardView.updateLight(light);
    }

    #refreshHud() {
      if (this.#mode === 'playing' && this.#session) this.ui.hud.update(this.#session, this.#chapter);
    }

    #rebuildScenery() {
      this.#scenery?.removeFromParent();
      this.#scenery = sceneryModels.buildScenery(this.boardView.size);
      this.scene.add(this.#scenery);
    }

    #setLamp(on) {
      if (this.#scenery) this.#scenery.userData.lamp.material = on ? LAMP_ON : LAMP_OFF;
      this.loop.request();
    }

    #placeCamera() {
      const { width, depth } = this.boardView.size;
      const halfV = THREE.MathUtils.degToRad(CAMERA.fov / 2);
      const halfH = Math.atan(Math.tan(halfV) * this.camera.aspect);
      const distance = CAMERA.margin * Math.max(
        (width + CAMERA.padding) / 2 / Math.tan(halfH),
        (depth + CAMERA.padding) / 2 / Math.tan(halfV),
      );
      this.camera.position.copy(CAMERA.target).addScaledVector(CAMERA.direction, distance);
      this.camera.lookAt(CAMERA.target);
    }

    #cancelSolvedTimer() {
      clearTimeout(this.#solvedTimer);
      this.#solvedTimer = null;
    }

    /** Hover (or keyboard cursor) text for the cell under the pointer. */
    #describeHovered() {
      const index = this.#cursor.index ?? this.#hovered;
      const board = this.#session?.board ?? (this.#mode === 'workshop' ? this.workshop.board : null);
      if (index === null || !board || index >= board.cells.length) {
        this.ui.hud.showInfo(null);
        return;
      }
      const light = this.#session?.light ?? traceBoard(board);
      this.ui.hud.showInfo(describePiece(board.cells[index], index, light, { showEmpty: this.#mode === 'workshop' }));
    }

    // Wiring

    #bindUi() {
      const { ui } = this;
      ui.on('campaign', () => this.#showLevelSelect());
      ui.on('endless', () => this.#playEndless());
      ui.on('daily', () => this.#playDaily());
      ui.on('library', () => this.#showLibrary());
      ui.on('stats', () => this.#showStats());
      ui.on('achievements', () => this.#showAchievements());
      ui.on('playLevel', (button) => this.#playCampaign(Number(button.dataset.level)));
      ui.on('mainMenu', () => this.#showMenu());
      ui.on('levelSelect', () => this.#showLevelSelect());
      ui.on('pause', () => ui.showScreen('pause'));
      ui.on('resume', () => ui.showScreen(null));
      ui.on('restart', () => this.#restart());
      ui.on('next', () => this.#next());
      ui.on('skip', () => {
        this.progress.advanceEndless({ solved: false });
        this.#playEndless();
      });
      ui.on('undo', () => this.#undo());
      ui.on('reset', () => this.#reset());
      ui.on('hint', () => this.#hint());

      ui.on('newCustom', () => this.#openWorkshop(null));
      ui.on('playCustom', (button) => this.#playCustom(button.dataset.id));
      ui.on('editCustom', (button) => this.#openWorkshop(button.dataset.id));
      ui.on('deleteCustom', (button) => {
        if (!ui.library.confirmDelete(button)) return;
        this.library.remove(button.dataset.id);
        ui.toast(i18n.t('toast.deleted'));
        ui.library.render(this.library.list());
      });
      ui.on('importCustom', () => this.#openShare('', 'library'));
      ui.on('backToWorkshop', () => this.#backToWorkshop());
      ui.on('shareCopy', () => this.#shareCopy());
      ui.on('shareLoad', () => this.#shareLoad());
      ui.on('shareBack', () => this.#shareBack());
    }

    #bindSettings() {
      this.settings.addEventListener('change', ({ detail }) => {
        if (detail.key === 'colourLabels') this.boardView.setLabelsVisible(detail.value);
        if (detail.key === 'sound') this.sound.enabled = detail.value;
      });
      i18n.addEventListener('change', () => {
        this.#refreshHud();
        this.#describeHovered();
        this.ui.renderMainMenu(this.progress, dayKey());
        const screen = this.ui.currentScreen;
        if (screen === 'levels') this.ui.levelSelect.render(this.progress);
        if (screen === 'library') this.ui.library.render(this.library.list());
        if (screen === 'stats') this.ui.statsView.render(this.progress, dayKey());
        if (screen === 'achievements') this.ui.achievementsView.render(this.progress);
      });
    }

    #bindInput() {
      const boardActive = () => this.ui.currentScreen === null
        && ((this.#mode === 'playing' && this.#session && !this.#session.solved) || this.#mode === 'workshop');

      this.canvas.addEventListener('pointermove', (event) => {
        this.#cursor.hide();
        this.boardView.setCursor(null);
        const index = boardActive() ? this.#pick(event) : null;
        if (index === this.#hovered) return;
        this.#hovered = index;
        this.#highlight(index);
        this.#describeHovered();
      });
      this.canvas.addEventListener('pointerdown', (event) => {
        if (!boardActive()) return;
        const index = this.#pick(event);
        if (index === null) return;
        if (event.button === 0) this.#activate(index);
        else if (event.button === 2 && this.#mode === 'workshop') this.workshop.erase(index);
      });
      this.canvas.addEventListener('contextmenu', (event) => event.preventDefault());

      window.addEventListener('keydown', (event) => {
        if (event.target.closest?.('input, select, textarea')) return;
        // A focused button already handles its own Space and Enter.
        if ((event.code === 'Space' || event.code === 'Enter') && event.target.closest?.('button')) return;
        if (event.code === 'Escape') {
          this.#onEscape();
          return;
        }
        if (!boardActive()) return;
        if (BoardCursor.isMoveKey(event.code)) {
          event.preventDefault();
          const board = this.#session?.board ?? this.workshop.board;
          const index = this.#cursor.move(event.code, board);
          this.boardView.setCursor(index);
          this.#describeHovered();
        } else if ((event.code === 'Space' || event.code === 'Enter') && this.#cursor.index !== null) {
          event.preventDefault();
          this.#activate(this.#cursor.index);
        } else if ((event.code === 'Delete' || event.code === 'Backspace') && this.#mode === 'workshop' && this.#cursor.index !== null) {
          this.workshop.erase(this.#cursor.index);
        } else if (event.code === 'KeyZ') {
          if (this.#mode === 'workshop') this.workshop.undo();
          else this.#undo();
        } else if (this.#mode === 'playing' && event.code === 'KeyR') {
          this.#reset();
        } else if (this.#mode === 'playing' && event.code === 'KeyH') {
          this.#hint();
        }
      });
      window.addEventListener('resize', () => {
        this.renderer.setSize(window.innerWidth, window.innerHeight, false);
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.#placeCamera();
        this.loop.request();
      });
    }

    /** Click or Space/Enter on a cell: turn it while playing, place a piece in the Workshop. */
    #activate(index) {
      if (this.#mode === 'workshop') this.workshop.apply(index);
      else this.#turn(index);
    }

    #highlight(index) {
      if (index === null) this.boardView.setHover(null);
      else if (this.#mode === 'workshop') this.boardView.setHover(index);
      else this.boardView.setHover(this.#session?.canTurn(index) ? index : null);
    }

    #onEscape() {
      const screen = this.ui.currentScreen;
      if (screen === 'share') this.#shareBack();
      else if (this.#mode !== 'playing') return;
      else if (screen === null) this.ui.showScreen('pause');
      else if (screen === 'pause') this.ui.showScreen(null);
    }

    #pick(event) {
      const rect = this.canvas.getBoundingClientRect();
      this.#pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      this.#raycaster.setFromCamera(this.#pointer, this.camera);
      const hit = this.#raycaster.intersectObjects(this.boardView.pickables, false)[0];
      return hit ? hit.object.userData.index : null;
    }
  }

  Object.assign(Keeper, { Game });
})();
