(() => {
  'use strict';

  const { Settings, Progress, i18n, Game } = Keeper;

  const settings = new Settings();
  i18n.setLocale(settings.get('language'));
  settings.addEventListener('change', ({ detail }) => {
    if (detail.key === 'language') i18n.setLocale(detail.value);
  });

  new Game({ canvas: document.getElementById('scene'), settings, progress: new Progress() });
})();
