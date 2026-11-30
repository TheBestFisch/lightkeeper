(() => {
  'use strict';

  const { i18n, dom, ACHIEVEMENTS } = Keeper;
  const { element } = dom;

  /** The achievements screen: every achievement, unlocked ones first in list order. */
  class AchievementsView {
    #list = document.querySelector('[data-achievement-list]');
    #summary = document.querySelector('[data-achievement-summary]');

    render(progress) {
      this.#summary.textContent = i18n.t('achievements.progress', {
        count: progress.achievementCount, total: ACHIEVEMENTS.length,
      });
      this.#list.replaceChildren(...ACHIEVEMENTS.map(({ id }) => {
        const unlocked = progress.hasAchievement(id);
        const item = element('li', `achievement${unlocked ? ' unlocked' : ''}`);
        const badge = element('span', 'achievement-badge', unlocked ? '★' : '☆');
        badge.setAttribute('aria-hidden', 'true');
        const text = element('div');
        text.append(
          element('strong', null, i18n.t(`achievements.${id}.name`)),
          element('span', null, i18n.t(`achievements.${id}.description`)),
        );
        if (!unlocked) item.setAttribute('aria-label', `${i18n.t('achievements.locked')}: ${i18n.t(`achievements.${id}.name`)}`);
        item.append(badge, text);
        return item;
      }));
    }
  }

  Object.assign(Keeper, { AchievementsView });
})();
