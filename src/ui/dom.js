(() => {
  'use strict';

  /** Creates an element with an optional class and text. Shared by the UI modules. */
  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  /** A button that triggers `data-action` (handled by UI.on) with extra data attributes. */
  function actionButton(label, action, data = {}, className = 'btn') {
    const button = element('button', className, label);
    button.type = 'button';
    button.dataset.action = action;
    Object.assign(button.dataset, data);
    return button;
  }

  /** Term/value rows for a `<dl>`. */
  function definitionRows(rows) {
    return rows.flatMap(([term, value]) => [element('dt', null, term), element('dd', null, String(value))]);
  }

  Object.assign(Keeper, { dom: { element, actionButton, definitionRows } });
})();
