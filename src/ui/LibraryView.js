(() => {
  'use strict';

  const { i18n, dom, parseBoard } = Keeper;
  const { element, actionButton } = dom;

  /**
   * "My Puzzles": saved Workshop puzzles with play, edit and delete. Delete
   * asks for a second click on the same button before it acts.
   */
  class LibraryView {
    #list = document.querySelector('[data-library-list]');
    #armedDelete = null;

    render(entries) {
      this.#armedDelete = null;
      if (entries.length === 0) {
        this.#list.replaceChildren(element('li', 'library-empty', i18n.t('library.empty')));
        return;
      }
      this.#list.replaceChildren(...entries.map((entry) => {
        const board = parseBoard(entry.grid);
        const item = element('li', 'library-item');
        const text = element('div');
        text.append(
          element('strong', null, entry.name || i18n.t('hud.untitled')),
          element('span', null, i18n.t('library.details', { columns: board.columns, rows: board.rows, par: entry.par ?? '?' })),
        );
        const actions = element('div', 'library-actions');
        actions.append(
          actionButton(i18n.t('library.play'), 'playCustom', { id: entry.id }, 'btn primary'),
          actionButton(i18n.t('library.edit'), 'editCustom', { id: entry.id }),
          actionButton(i18n.t('library.delete'), 'deleteCustom', { id: entry.id }),
        );
        item.append(text, actions);
        return item;
      }));
    }

    /** Returns true when the delete should go ahead; the first click only arms it. */
    confirmDelete(button) {
      if (this.#armedDelete === button) return true;
      if (this.#armedDelete) this.#armedDelete.textContent = i18n.t('library.delete');
      this.#armedDelete = button;
      button.textContent = i18n.t('library.confirmDelete');
      button.classList.add('danger');
      return false;
    }
  }

  Object.assign(Keeper, { LibraryView });
})();
