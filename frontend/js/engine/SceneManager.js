export class SceneManager {
  constructor(game) {
    this.game = game;
    this.scenes = new Map();
    this.activeScene = null;
  }

  register(name, scene) {
    scene.game = this.game;
    this.scenes.set(name, scene);
    return this;
  }

  switchTo(name, params = {}) {
    const next = this.scenes.get(name);
    if (!next) {
      throw new Error(`Scene "${name}" is not registered.`);
    }

    if (this.activeScene) {
      this.activeScene.onExit();
    }

    this.activeScene = next;
    this.activeScene.onEnter(params);
    this.activeScene.onResize(this.game.width, this.game.height);
    this.game.events.emit('scene:changed', { name });
    return this.activeScene;
  }

  onResize(width, height) {
    if (this.activeScene) {
      this.activeScene.onResize(width, height);
    }
  }

  update(dt) {
    if (this.activeScene) {
      this.activeScene.update(dt);
    }
  }

  render(ctx) {
    if (this.activeScene) {
      this.activeScene.render(ctx);
    }
  }
}
