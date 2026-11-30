(() => {
  'use strict';

  const { i18n, PuzzleEditor, WorkshopPanel, cloneBoard } = Keeper;

  /** Wait this long after the last edit before checking, so fast clicking stays smooth. */
  const CHECK_DELAY_MS = 250;

  /**
   * The level editor. Owns a PuzzleEditor and the side panel, saves to the
   * CustomLibrary and asks the game to draw the board, play a test or leave.
   *
   * @param {{
   *   ui: UI, library: CustomLibrary,
   *   showBoard: (board) => void,
   *   onTest: (puzzle) => void,
   *   onShare: (code) => void,
   *   onExit: () => void,
   * }} options
   */
  class Workshop {
    #editor = null;
    #panel = new WorkshopPanel();
    #id = null;
    #name = '';
    #check = null;
    #checkTimer = null;
    active = false;

    constructor({ ui, library, showBoard, onTest, onShare, onExit }) {
      this.ui = ui;
      this.library = library;
      this.showBoard = showBoard;
      this.onTest = onTest;
      this.onShare = onShare;
      this.onExit = onExit;
      this.#panel.bind({
        onName: (name) => { this.#name = name; },
        onResize: (columns, rows) => this.#editor?.resize(columns, rows),
      });
      this.#bindActions();
      i18n.addEventListener('change', () => { if (this.active) this.#render(); });
    }

    get board() {
      return this.#editor?.board ?? null;
    }

    /** Opens a saved puzzle by id, or a new empty one. */
    open(id = null) {
      const entry = id ? this.library.get(id) : null;
      this.#id = entry?.id ?? null;
      this.#name = entry?.name ?? '';
      this.#editor = new PuzzleEditor({ grid: entry?.grid ?? null });
      this.#editor.addEventListener('change', () => this.#onEdit());
      this.#editor.addEventListener('select', () => this.#render());
      this.resume();
      this.#scheduleCheck();
    }

    /** Shows the editor again, for example after a test play. */
    resume() {
      this.active = true;
      this.ui.showScreen(null);
      this.ui.showHud(false);
      this.#panel.show(true);
      this.showBoard(this.#editor.board);
      this.#render();
    }

    close() {
      this.active = false;
      clearTimeout(this.#checkTimer);
      this.#panel.show(false);
    }

    /** Uses the current tool on a cell (left click, or Enter on the keyboard cursor). */
    apply(index) {
      this.#editor.apply(index);
    }

    erase(index) {
      this.#editor.erase(index);
    }

    undo() {
      this.#editor.undo();
    }

    #onEdit() {
      this.showBoard(this.#editor.board);
      this.#check = null;
      this.#render();
      this.#scheduleCheck();
    }

    #scheduleCheck() {
      clearTimeout(this.#checkTimer);
      this.#checkTimer = setTimeout(() => {
        this.#check = this.#editor.validate();
        if (this.active) this.#render();
      }, CHECK_DELAY_MS);
    }

    #render() {
      this.#panel.render(this.#editor, { name: this.#name, check: this.#check });
    }

    #save() {
      if (!this.#check?.playable) {
        this.ui.toast(i18n.t('toast.notReady'));
        return;
      }
      this.#id = this.library.save({ id: this.#id, name: this.#name, grid: this.#editor.toText(), par: this.#check.par });
      this.ui.toast(i18n.t('toast.saved'));
    }

    #test() {
      if (!this.#check?.playable) {
        this.ui.toast(i18n.t('toast.notReady'));
        return;
      }
      this.#panel.show(false);
      this.active = false;
      this.onTest({
        board: cloneBoard(this.#editor.board),
        par: this.#check.par,
        mode: 'custom',
        customId: this.#id,
        name: this.#name,
      });
    }

    /** Puts the current puzzle's code in the share screen. */
    #share() {
      this.onShare(this.#editor.toText());
    }

    /** Loads a pasted code into the editor; used by the share screen. */
    load(text) {
      try {
        this.#editor.loadText(text);
        this.ui.toast(i18n.t('toast.loaded'));
        return true;
      } catch (error) {
        this.ui.toast(i18n.t(error.message === 'tooLarge' ? 'toast.importTooLarge' : 'toast.importError'));
        return false;
      }
    }

    #bindActions() {
      const { ui } = this;
      ui.on('workshopTool', (button) => this.#editor.setTool(button.dataset.tool));
      ui.on('workshopColor', (button) => this.#editor.setColor(Number(button.dataset.color)));
      ui.on('workshopLink', (button) => this.#editor.setLink(Number(button.dataset.link)));
      ui.on('workshopUndo', () => this.#editor.undo());
      ui.on('workshopClear', () => this.#editor.clear());
      ui.on('workshopTest', () => this.#test());
      ui.on('workshopSave', () => this.#save());
      ui.on('workshopShare', () => this.#share());
      ui.on('workshopBack', () => {
        this.close();
        this.onExit();
      });
    }
  }

  Object.assign(Keeper, { Workshop });
})();
