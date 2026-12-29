export class Scene {
  constructor(name) {
    this.name = name;
    this.game = null;
  }

  onEnter(_params = {}) {}

  onExit() {}

  onResize(_width, _height) {}

  update(_dt) {}

  render(_ctx) {}
}
