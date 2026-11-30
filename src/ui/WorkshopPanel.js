(() => {
  'use strict';

  const {
    i18n, dom, COLORS, COLOR_LETTERS, SIZE_LIMITS, EDITOR_TOOLS, TOOL_USES_COLOR, TOOL_USES_LINK, pieceModels,
  } = Keeper;
  const { element, actionButton } = dom;

  const LINKS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const hexCss = (hex) => `#${hex.toString(16).padStart(6, '0')}`;

  /**
   * The Workshop side panel: name, size, piece palette, colour and pair
   * pickers, the check result and the editing actions. Buttons use
   * `data-action` (handled by the Workshop through UI.on); the name and size
   * fields report through the callbacks given to `bind`.
   */
  class WorkshopPanel {
    #root = document.querySelector('[data-workshop]');
    #fields;

    constructor() {
      this.#fields = Object.fromEntries([...this.#root.querySelectorAll('[data-workshop-field]')]
        .map((el) => [el.dataset.workshopField, el]));
      for (const input of [this.#fields.columns, this.#fields.rows]) {
        input.min = String(SIZE_LIMITS.min);
        input.max = String(SIZE_LIMITS.max);
      }
    }

    /** @param {{ onName: (name) => void, onResize: (columns, rows) => void }} callbacks */
    bind({ onName, onResize }) {
      const { name, columns, rows } = this.#fields;
      name.addEventListener('input', () => onName(name.value));
      const resize = () => onResize(Number(columns.value), Number(rows.value));
      columns.addEventListener('change', resize);
      rows.addEventListener('change', resize);
    }

    show(visible) {
      this.#root.hidden = !visible;
    }

    /**
     * @param {PuzzleEditor} editor
     * @param {{ name: string, check: { playable, par, problems } | null }} state
     *   `check` is null while a check is pending.
     */
    render(editor, { name, check }) {
      const f = this.#fields;
      if (document.activeElement !== f.name) f.name.value = name;
      f.columns.value = String(editor.board.columns);
      f.rows.value = String(editor.board.rows);

      f.tools.replaceChildren(...EDITOR_TOOLS.map((tool) => {
        const button = actionButton(i18n.t(`tools.${tool.id}`), 'workshopTool', { tool: tool.id }, 'chip');
        button.setAttribute('aria-pressed', String(editor.tool === tool.id));
        return button;
      }));

      f.colorRow.hidden = !TOOL_USES_COLOR.has(editor.tool);
      f.colors.replaceChildren(...Object.values(COLORS).map((mask) => {
        const chip = actionButton('', 'workshopColor', { color: String(mask) }, 'swatch');
        chip.style.background = hexCss(pieceModels.LIGHT_HEX[mask]);
        chip.title = i18n.t(`colors.${COLOR_LETTERS[mask]}`);
        chip.setAttribute('aria-label', chip.title);
        chip.setAttribute('aria-pressed', String(editor.color === mask));
        return chip;
      }));

      f.linkRow.hidden = !TOOL_USES_LINK.has(editor.tool);
      f.links.replaceChildren(...LINKS.map((link) => {
        const chip = actionButton(String(link), 'workshopLink', { link: String(link) }, 'chip link');
        chip.style.borderColor = hexCss(pieceModels.linkHex(link));
        chip.setAttribute('aria-pressed', String(editor.link === link));
        return chip;
      }));

      f.undo.disabled = !editor.canUndo;
      this.#renderCheck(check);
    }

    #renderCheck(check) {
      const { status, problems, test, save } = this.#fields;
      status.classList.toggle('ok', Boolean(check?.playable));
      if (!check) {
        status.textContent = i18n.t('workshop.checking');
        problems.replaceChildren();
      } else if (check.playable) {
        status.textContent = i18n.t('workshop.ready', { par: check.par });
        problems.replaceChildren();
      } else {
        status.textContent = i18n.t('workshop.notReady');
        problems.replaceChildren(...check.problems.map(({ key, params }) => element('li', null, i18n.t(`problems.${key}`, params))));
      }
      test.disabled = !check?.playable;
      save.disabled = !check?.playable;
    }
  }

  Object.assign(Keeper, { WorkshopPanel });
})();
