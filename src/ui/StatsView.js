(() => {
  'use strict';

  const { i18n, dom, LEVELS, ACHIEVEMENTS } = Keeper;

  const SECONDS_PER_HOUR = 3600;

  function formatDuration(seconds) {
    const hours = Math.floor(seconds / SECONDS_PER_HOUR);
    const minutes = Math.floor((seconds % SECONDS_PER_HOUR) / 60);
    return hours > 0 ? i18n.t('stats.hours', { hours, minutes }) : i18n.t('stats.minutes', { minutes });
  }

  /** The statistics screen: lifetime numbers from Progress. */
  class StatsView {
    #list = document.querySelector('[data-stats]');

    render(progress, todayKey) {
      const stats = progress.stats;
      const number = (value) => value.toLocaleString(i18n.locale);
      this.#list.replaceChildren(...dom.definitionRows([
        [i18n.t('stats.solved'), number(stats.solved)],
        [i18n.t('stats.perfect'), number(stats.perfect)],
        [i18n.t('stats.turns'), number(stats.turns)],
        [i18n.t('stats.hints'), number(stats.hints)],
        [i18n.t('stats.time'), formatDuration(stats.playSeconds)],
        [i18n.t('stats.campaign'), i18n.t('stats.campaignValue', {
          solved: progress.campaignSolved, total: LEVELS.length, stars: progress.totalStars,
        })],
        [i18n.t('stats.endless'), number(progress.endless.solved)],
        [i18n.t('stats.streak'), progress.currentStreak(todayKey)],
        [i18n.t('stats.bestStreak'), progress.daily.best],
        [i18n.t('stats.achievements'), i18n.t('stats.achievementsValue', {
          count: progress.achievementCount, total: ACHIEVEMENTS.length,
        })],
      ]));
    }
  }

  Object.assign(Keeper, { StatsView, formatDuration });
})();
