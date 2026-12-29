export class InputManager {
  constructor(targetElement, events) {
    this.target = targetElement;
    this.events = events;
    this.keys = new Set();
    this.mouse = {
      x: 0,
      y: 0,
      down: false,
      rightDown: false,
      inside: false,
    };

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onMouseMove = this._onMouseMove.bind(this);
    this._onMouseDown = this._onMouseDown.bind(this);
    this._onMouseUp = this._onMouseUp.bind(this);
    this._onMouseLeave = this._onMouseLeave.bind(this);
    this._onWheel = this._onWheel.bind(this);
    this._onContextMenu = (e) => e.preventDefault();
    this._onBlur = () => {
      this.keys.clear();
      this.mouse.down = false;
      this.mouse.rightDown = false;
    };

    this.attach();
  }

  attach() {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    this.target.addEventListener('mousemove', this._onMouseMove);
    this.target.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    this.target.addEventListener('mouseleave', this._onMouseLeave);
    this.target.addEventListener('wheel', this._onWheel, { passive: false });
    this.target.addEventListener('contextmenu', this._onContextMenu);
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    this.target.removeEventListener('mousemove', this._onMouseMove);
    this.target.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mouseup', this._onMouseUp);
    this.target.removeEventListener('mouseleave', this._onMouseLeave);
    this.target.removeEventListener('wheel', this._onWheel);
    this.target.removeEventListener('contextmenu', this._onContextMenu);
  }

  isDown(code) {
    return this.keys.has(code);
  }

  _updateMousePosition(event) {
    const rect = this.target.getBoundingClientRect();
    this.mouse.x = event.clientX - rect.left;
    this.mouse.y = event.clientY - rect.top;
    this.mouse.inside = true;
  }

  _onKeyDown(event) {
    const isRepeat = this.keys.has(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    this.keys.add(event.code);
    if (!isRepeat) {
      this.events.emit('input:keydown', { code: event.code, key: event.key });
    }
  }

  _onKeyUp(event) {
    this.keys.delete(event.code);
    this.events.emit('input:keyup', { code: event.code, key: event.key });
  }

  _onMouseMove(event) {
    this._updateMousePosition(event);
    this.events.emit('input:mousemove', { ...this.mouse });
  }

  _onMouseDown(event) {
    this._updateMousePosition(event);
    if (event.button === 0) this.mouse.down = true;
    if (event.button === 2) this.mouse.rightDown = true;
    this.events.emit('input:mousedown', { button: event.button, ...this.mouse });
  }

  _onMouseUp(event) {
    if (event.button === 0) this.mouse.down = false;
    if (event.button === 2) this.mouse.rightDown = false;
    this.events.emit('input:mouseup', { button: event.button, ...this.mouse });
  }

  _onMouseLeave() {
    this.mouse.inside = false;
  }

  _onWheel(event) {
    event.preventDefault();
    this.events.emit('input:wheel', { deltaY: event.deltaY, ...this.mouse });
  }
}
