(() => {
  'use strict';

  const { i18n } = Keeper;

  /** In-game overlay: puzzle title, turns against par, tip, hover info and actions. */
  class Hud {
    #fields;

    constructor() {
      this.#fields = Object.fromEntries([...document.querySelectorAll('[data-hud]')].map((el) => [el.dataset.hud, el]));
    }

    get toasts() {
      return this.#fields.toasts;
    }

    /** @param {PuzzleSession} session  @param {string} chapter  campaign chapter id, if any */
    update(session, chapter) {
      const f = this.#fields;
      const titles = {
        campaign: () => [i18n.t('hud.level', { number: session.number }), i18n.t(`chapters.${chapter}`)],
        endless: () => [i18n.t('hud.endless', { number: session.number }), ''],
        daily: () => [i18n.t('hud.daily', { day: session.day }), ''],
        custom: () => [i18n.t('hud.custom', { name: session.name || i18n.t('hud.untitled') }), ''],
      };
      const [title, subtitle] = titles[session.mode]();
      f.title.textContent = title;
      f.subtitle.textContent = subtitle;
      f.moves.textContent = i18n.t('hud.moves', { moves: session.moves });
      f.par.textContent = i18n.t('hud.par', { par: session.par });
      f.undo.disabled = !session.canUndo;
    }

    showTip(text) {
      this.#fields.tip.hidden = !text;
      if (text) this.#fields.tip.textContent = text;
    }

    showInfo(text) {
      this.#fields.info.hidden = !text;
      if (text) this.#fields.info.textContent = text;
    }
  }

  Object.assign(Keeper, { Hud });
})();
