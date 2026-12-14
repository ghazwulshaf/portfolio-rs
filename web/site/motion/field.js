// The speck network behind the Home hero: WebGL2 points and links on a rising curve. Nodes drift,
// scatter from the pointer, puff on a tap and on each feed event, and spring back home.
const BOX = [1200, 600];
const NODES = 110;
const SPECKS = 520;

const VERTEX = `#version 300 es
in vec3 p;
uniform vec4 view;
uniform float ratio;
void main() {
  gl_Position = vec4(p.xy * view.xy + view.zw, 0.0, 1.0);
  gl_PointSize = p.z * ratio;
}`;

const FRAGMENT = `#version 300 es
precision mediump float;
uniform vec4 colour;
uniform bool dot_;
out vec4 frag;
void main() {
  float a = colour.a;
  if (dot_) a *= smoothstep(0.5, 0.35, length(gl_PointCoord - 0.5));
  frag = vec4(colour.rgb * a, a);
}`;

/** The same curve as the SVG fallback (`ui::NetworkField`). */
function curve(t, i, frequency) {
  const spread = 40 + 90 * t;
  return [1200 * t + 34 * Math.sin(i * 2.3), 540 - 460 * t ** 1.7 + spread * Math.sin(i * frequency)];
}

function points() {
  const all = [];
  for (let i = 0; i < NODES; i += 1) {
    const [x, y] = curve(i / (NODES - 1), i, 12.9);
    all.push({ x, y, size: i % 7 === 0 ? 9 : 4 });
  }
  for (let i = 0; i < SPECKS; i += 1) {
    const [x, y] = curve((i * 0.618) % 1, i, 7.7);
    all.push({ x, y: y + 30 * Math.sin(i * 3.1), size: 1.5 + (i % 3) * 0.5 });
  }
  return all.map((p, i) => ({ ...p, hx: p.x, hy: p.y, vx: 0, vy: 0, phase: i * 1.7 }));
}

function links() {
  const index = [];
  for (let i = 0; i < NODES; i += 1) {
    const skip = i % 3 === 0 ? 2 : 1;
    for (let j = i + 1; j <= Math.min(i + skip, NODES - 1); j += 1) index.push(i, j);
  }
  return new Uint16Array(index);
}

function program(gl) {
  const made = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(made, shader);
  }
  gl.linkProgram(made);
  return gl.getProgramParameter(made, gl.LINK_STATUS) ? made : null;
}

export function start(stage, paused) {
  const fallback = stage.querySelector('.field-net');
  if (!fallback) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'field-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2');
  const linked = gl && program(gl);
  if (!linked) return;
  fallback.after(canvas);
  stage.classList.add('has-field');

  const all = points();
  const data = new Float32Array(all.length * 3);
  const edges = links();
  gl.useProgram(linked);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, edges, gl.STATIC_DRAW);
  const at = gl.getAttribLocation(linked, 'p');
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 3, gl.FLOAT, false, 0, 0);
  const uniform = (name) => gl.getUniformLocation(linked, name);
  const [view, ratio, colour, dot] = ['view', 'ratio', 'colour', 'dot_'].map(uniform);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const rgb = getComputedStyle(fallback).color.match(/[\d.]+/g).slice(0, 3).map((c) => c / 255);

  // `preserveAspectRatio="xMidYMid slice"`: cover the canvas, keep the centre.
  let fit = { scale: 1, x: 0, y: 0 };
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const scale = Math.max(w / BOX[0], h / BOX[1]);
    fit = { scale, x: (w - BOX[0] * scale) / 2, y: (h - BOX[1] * scale) / 2 };
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform4f(view, (2 * scale) / w, (-2 * scale) / h, (2 * fit.x) / w - 1, 1 - (2 * fit.y) / h);
    gl.uniform1f(ratio, dpr);
    draw(0);
  };

  const draw = (time) => {
    all.forEach((p, i) => {
      data[i * 3] = p.x;
      data[i * 3 + 1] = p.y;
      data[i * 3 + 2] = p.size * (1 + 0.15 * Math.sin(time / 700 + p.phase));
    });
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    gl.uniform1i(dot, 0);
    gl.uniform4f(colour, ...rgb, 0.45);
    gl.drawElements(gl.LINES, edges.length, gl.UNSIGNED_SHORT, 0);
    gl.uniform1i(dot, 1);
    gl.uniform4f(colour, ...rgb, 1);
    gl.drawArrays(gl.POINTS, 0, all.length);
  };

  let pointer = null;
  const step = (time) => {
    for (const p of all) {
      const hx = p.hx + 5 * Math.sin(time / 1900 + p.phase);
      const hy = p.hy + 5 * Math.cos(time / 2300 + p.phase);
      p.vx += (hx - p.x) * 0.012;
      p.vy += (hy - p.y) * 0.012;
      if (pointer) push(p, pointer, 90, 1.2);
      p.vx *= 0.9;
      p.vy *= 0.9;
      p.x += p.vx;
      p.y += p.vy;
    }
  };
  const push = (p, from, radius, force) => {
    const dx = p.x - from.x;
    const dy = p.y - from.y;
    const distance = Math.hypot(dx, dy);
    if (distance > radius || distance === 0) return;
    const by = (force * (1 - distance / radius)) / distance;
    p.vx += dx * by;
    p.vy += dy * by;
  };
  const puff = (from) => all.forEach((p) => push(p, from, 160, 9));

  // The loop runs only while the hero is on screen, in a visible tab and not paused.
  let frame = 0;
  let onScreen = false;
  let ticks = 0;
  const loop = (time) => {
    step(time);
    // Drawn at half the frame rate: the drift is slow and a weak GPU keeps the page responsive.
    if ((ticks += 1) % 2 === 0) draw(time);
    frame = requestAnimationFrame(loop);
  };
  const sync = () => {
    const run = onScreen && !document.hidden && !paused();
    if (run && !frame) frame = requestAnimationFrame(loop);
    if (!run && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    canvas.dataset.running = String(run);
  };

  const local = (e) => {
    const box = canvas.getBoundingClientRect();
    return { x: (e.clientX - box.left - fit.x) / fit.scale, y: (e.clientY - box.top - fit.y) / fit.scale };
  };
  stage.addEventListener('pointermove', (e) => { pointer = e.pointerType === 'mouse' ? local(e) : null; });
  stage.addEventListener('pointerleave', () => { pointer = null; });
  stage.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('a, button')) puff(local(e));
  });
  document.addEventListener('feed-event', () => {
    const node = all[Math.floor(NODES * (0.55 + Math.random() * 0.4))];
    puff({ x: node.hx + 1, y: node.hy + 1 });
  });
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('motion-change', sync);
  canvas.addEventListener('webglcontextlost', () => {
    onScreen = false;
    sync();
    canvas.remove();
    stage.classList.remove('has-field');
  });
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); }).observe(canvas);
  new ResizeObserver(resize).observe(canvas);
}
