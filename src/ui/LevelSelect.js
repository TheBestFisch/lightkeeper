(() => {
  'use strict';

  const { i18n, dom, CHAPTERS, LEVELS } = Keeper;
  const { element } = dom;

  /** Star row as text: filled stars, then empty ones. */
  function starsElement(count, max = 3) {
    const stars = element('span', 'stars');
    stars.append('★'.repeat(count), element('span', 'empty', '★'.repeat(max - count)));
    stars.setAttribute('aria-label', `${count}/${max}`);
    return stars;
  }

  /** Campaign level grid, grouped by chapter, with stars and locks from progress. */
  class LevelSelect {
    #container = document.querySelector('[data-chapters]');

    render(progress) {
      this.#container.replaceChildren(...CHAPTERS.map((chapter) => {
        const section = element('section');
        const grid = element('div', 'level-grid');
        for (const level of LEVELS.filter((entry) => entry.chapter === chapter.id)) {
          const unlocked = progress.isUnlocked(level.number);
          const button = element('button', 'level');
          button.dataset.action = 'playLevel';
          button.dataset.level = String(level.number);
          button.disabled = !unlocked;
          button.title = unlocked ? i18n.t('levels.level', { number: level.number }) : i18n.t('levels.locked');
          button.append(element('strong', null, String(level.number)), starsElement(progress.starsFor(level.number)));
          grid.append(button);
        }
        section.append(element('h3', null, i18n.t(`chapters.${chapter.id}`)), grid);
        return section;
      }));
    }
  }

  Object.assign(Keeper, { LevelSelect, starsElement });
})();
