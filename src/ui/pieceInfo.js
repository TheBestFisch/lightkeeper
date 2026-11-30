(() => {
  'use strict';

  const { i18n, COLOR_LETTERS } = Keeper;

  const colourName = (mask) => (mask ? i18n.t(`colors.${COLOR_LETTERS[mask]}`) : i18n.t('pieces.nothing'));

  /**
   * One line describing a cell for the hover panel, using the traced light
   * for live state (what a crystal receives, whether a door is open).
   * Returns null for empty floor unless `showEmpty` is set (the Workshop does).
   */
  function describePiece(piece, index, light, { showEmpty = false } = {}) {
    if (!piece) return showEmpty ? i18n.t('pieces.empty') : null;
    const find = (list) => list?.find((entry) => entry.index === index);
    switch (piece.kind) {
      case 'lantern': return i18n.t('pieces.lantern', { color: colourName(piece.color) });
      case 'mirror': return i18n.t(piece.locked ? 'pieces.fixedMirror' : 'pieces.mirror');
      case 'splitter': return i18n.t('pieces.splitter');
      case 'filter': return i18n.t('pieces.filter', { color: colourName(piece.color) });
      case 'wall': return i18n.t('pieces.wall');
      case 'prism': return i18n.t('pieces.prism');
      case 'portal': return i18n.t('pieces.portal', { link: piece.link });
      case 'switch': return i18n.t(find(light.switches)?.on ? 'pieces.switchOn' : 'pieces.switch', { link: piece.link });
      case 'door': return i18n.t(find(light.doors)?.open ? 'pieces.doorOpen' : 'pieces.door', { link: piece.link });
      case 'crystal': {
        const state = find(light.crystals);
        return state?.lit
          ? i18n.t('pieces.crystalLit')
          : i18n.t('pieces.crystal', { color: colourName(piece.color), receives: colourName(state?.receives ?? 0) });
      }
      default: return null;
    }
  }

  Object.assign(Keeper, { describePiece });
})();
