(() => {
  'use strict';

  const { readJson, writeJson, parseBoard } = Keeper;

  const STORAGE_KEY = 'lightkeeper.custom';
  const MAX_NAME_LENGTH = 40;

  /**
   * Puzzles made in the Workshop, saved in this browser. Each entry is
   * `{ id, name, grid, par, updated }`, where `grid` uses the level token
   * format. Dispatches `change` after any update.
   */
  class CustomLibrary extends EventTarget {
    #entries;
    #persist;

    constructor({ persist = true } = {}) {
      super();
      this.#persist = persist;
      const saved = persist ? readJson(STORAGE_KEY, []) : [];
      this.#entries = Array.isArray(saved) ? saved.filter(CustomLibrary.#isValid) : [];
    }

    static #isValid(entry) {
      if (!entry || typeof entry.id !== 'string' || typeof entry.grid !== 'string') return false;
      try {
        parseBoard(entry.grid);
        return true;
      } catch {
        return false;
      }
    }

    /** Newest first. */
    list() {
      return [...this.#entries].sort((a, b) => b.updated - a.updated);
    }

    get count() {
      return this.#entries.length;
    }

    get(id) {
      return this.#entries.find((entry) => entry.id === id) ?? null;
    }

    /** Creates or updates an entry and returns its id. */
    save({ id = null, name, grid, par }) {
      const cleanName = String(name ?? '').trim().slice(0, MAX_NAME_LENGTH);
      const existing = id ? this.get(id) : null;
      const entry = existing ?? { id: CustomLibrary.#newId() };
      Object.assign(entry, { name: cleanName, grid, par, updated: Date.now() });
      if (!existing) this.#entries.push(entry);
      this.#save();
      return entry.id;
    }

    remove(id) {
      const before = this.#entries.length;
      this.#entries = this.#entries.filter((entry) => entry.id !== id);
      if (this.#entries.length !== before) this.#save();
    }

    static #newId() {
      return `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
    }

    #save() {
      if (this.#persist) writeJson(STORAGE_KEY, this.#entries);
      this.dispatchEvent(new Event('change'));
    }
  }

  Object.assign(Keeper, { CustomLibrary, MAX_NAME_LENGTH });
})();
