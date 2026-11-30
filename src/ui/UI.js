(() => {
  'use strict';

  const {
    i18n, SUPPORTED_LOCALES, Hud, LevelSelect, StatsView, AchievementsView, LibraryView, starsElement,
  } = Keeper;

  const TOAST_DURATION_MS = 2200;
  const MAX_TOASTS = 3;

  /**
   * Settings form fields. `options` builds a select's choices; anything else
   * is a checkbox. Add an entry here (and in index.html) for a new setting.
   */
  const SETTING_FIELDS = {
    language: {
      options: () => SUPPORTED_LOCALES.map((code) => ({ value: code, label: i18n.languageName(code) })),
    },
    animations: {},
    colourLabels: {},
    sound: {},
  };

  /**
   * DOM layer: screens, settings, menus, toasts and the result screen, plus
   * the HUD, level select, statistics, achievements and puzzle library.
   * Buttons declare `data-action`; the game registers handlers with
   * `on(action, handler)`. Holds no game rules.
   *
   * Buttons that only apply in some situations carry `data-context` with a
   * space-separated list: campaign, endless, daily, library or test.
   */
  class UI {
    #screens;
    #form;
    #actions = new Map();
    #current = null;
    #returnTo = 'main';

    constructor({ settings }) {
      this.settings = settings;
      this.hud = new Hud();
      this.levelSelect = new LevelSelect();
      this.statsView = new StatsView();
      this.achievementsView = new AchievementsView();
      this.library = new LibraryView();
      this.shareText = document.querySelector('[data-share-text]');
      this.#screens = new Map([...document.querySelectorAll('[data-screen]')].map((el) => [el.dataset.screen, el]));
      this.#form = document.querySelector('[data-settings]');
      this.hudRoot = document.getElementById('hud');

      document.addEventListener('click', (event) => {
        const trigger = event.target.closest('[data-action]');
        if (trigger && !trigger.disabled) this.#actions.get(trigger.dataset.action)?.(trigger);
      });

      this.on('settings', () => {
        this.#returnTo = this.#current;
        this.showScreen('settings');
      });
      this.on('back', () => this.showScreen(this.#returnTo));

      this.#bindSettings();
      i18n.addEventListener('change', () => this.#renderSelectOptions());
    }

    get currentScreen() {
      return this.#current;
    }

    on(action, handler) {
      this.#actions.set(action, handler);
    }

    showScreen(name) {
      this.#current = name;
      for (const [key, element] of this.#screens) element.hidden = key !== name;
      if (name === null) document.activeElement?.blur();
    }

    showHud(visible) {
      this.hudRoot.hidden = !visible;
    }

    /** Shows only the buttons that apply in this context (see the class comment). */
    setContext(context) {
      for (const button of document.querySelectorAll('[data-context]')) {
        button.hidden = !button.dataset.context.split(' ').includes(context);
      }
    }

    renderMainMenu(progress, todayKey) {
      const menu = (key) => document.querySelector(`[data-menu="${key}"]`);
      const streak = progress.currentStreak(todayKey);
      menu('stars').textContent = i18n.t('menu.stars', { stars: progress.totalStars, max: progress.maxStars });
      menu('endless').textContent = i18n.t('menu.endlessSolved', { count: progress.endless.solved });
      menu('daily').textContent = progress.isDailySolved(todayKey)
        ? i18n.t('menu.dailyDone', { days: streak })
        : i18n.t('menu.dailyStreak', { days: streak });
    }

    /** Opens the share screen with a puzzle code (empty to paste one in). */
    showShare(text) {
      this.shareText.value = text;
      this.showScreen('share');
      this.shareText.focus();
      this.shareText.select();
    }

    /**
     * @param {{ stars, moves, par, hints, newBest, context, allDone, streak }} result
     *   `streak` is shown for the daily puzzle.
     */
    showComplete({ stars, moves, par, hints, newBest, context, allDone, streak = 0 }) {
      const fields = Object.fromEntries([...document.querySelectorAll('[data-complete]')].map((el) => [el.dataset.complete, el]));
      fields.stars.replaceChildren(starsElement(stars));
      fields.moves.textContent = moves;
      fields.par.textContent = par;
      fields.hints.textContent = hints;
      fields.newBest.hidden = !newBest;
      fields.newBest.textContent = i18n.t('toast.newBest', { stars });
      fields.allDone.hidden = !allDone;
      fields.daily.hidden = context !== 'daily';
      fields.daily.textContent = `${i18n.t('complete.streak', { days: streak })} · ${i18n.t('complete.daily')}`;
      this.setContext(context);
      fields.next.textContent = i18n.t(context === 'endless' ? 'complete.nextPuzzle' : 'complete.next');
      if (context === 'campaign' && allDone) fields.next.hidden = true;
      this.showScreen('complete');
    }

    toast(message) {
      const container = this.hud.toasts;
      if (container.children.length >= MAX_TOASTS) container.firstElementChild.remove();
      const element = document.createElement('div');
      element.className = 'toast';
      element.textContent = message;
      container.append(element);
      setTimeout(() => element.remove(), TOAST_DURATION_MS);
    }

    #renderSelectOptions() {
      for (const [name, field] of Object.entries(SETTING_FIELDS)) {
        if (!field.options) continue;
        const current = this.settings.get(name);
        this.#form.elements[name].replaceChildren(
          ...field.options().map(({ value, label }) => new Option(label, value, false, value === current)),
        );
      }
    }

    #bindSettings() {
      this.#renderSelectOptions();
      for (const [name, field] of Object.entries(SETTING_FIELDS)) {
        const input = this.#form.elements[name];
        const isSelect = Boolean(field.options);
        if (!isSelect) input.checked = this.settings.get(name);
        input.addEventListener('change', () => {
          this.settings.set(name, isSelect ? input.value : input.checked);
        });
      }
    }
  }

  Object.assign(Keeper, { UI });
})();
