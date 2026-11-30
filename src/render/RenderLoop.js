(() => {
  'use strict';

  /**
   * Render-on-demand loop. Nothing is drawn unless something changed: call
   * `request()` after a change, or `animate()` for a short tween. The loop
   * runs only while a tween is active, so an idle farm costs no frames and
   * the game stays playable on very slow machines.
   */
  class RenderLoop {
    #pending = false;
    #animations = new Set();

    constructor({ renderer, scene, camera, animationsEnabled = () => true }) {
      this.renderer = renderer;
      this.scene = scene;
      this.camera = camera;
      this.animationsEnabled = animationsEnabled;
      this.framesDrawn = 0;
    }

    request() {
      if (this.#pending) return;
      this.#pending = true;
      requestAnimationFrame(this.#frame);
    }

    /** Draws immediately; used by preview pages that need exactly one frame. */
    renderNow() {
      this.renderer.render(this.scene, this.camera);
      this.framesDrawn++;
    }

    /**
     * Runs `update(t)` with `t` from 0 to 1 over `duration` seconds, then `done()`.
     * With animations turned off, it jumps straight to the end.
     */
    animate(duration, update, done) {
      if (!this.animationsEnabled() || duration <= 0) {
        update(1);
        done?.();
        this.request();
        return;
      }
      this.#animations.add({ duration: duration * 1000, update, done, start: null });
      this.request();
    }

    #frame = (now) => {
      this.#pending = false;
      for (const animation of this.#animations) {
        animation.start ??= now;
        const t = Math.min(1, (now - animation.start) / animation.duration);
        animation.update(t);
        if (t === 1) {
          this.#animations.delete(animation);
          animation.done?.();
        }
      }
      this.renderNow();
      if (this.#animations.size > 0) this.request();
    };
  }

  Object.assign(Keeper, { RenderLoop });
})();
