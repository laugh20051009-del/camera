const heroProduct = document.querySelector(".magnet");
const rowRight = document.querySelector(".row-right .marquee-track");
const rowLeft = document.querySelector(".row-left .marquee-track");
const marqueeSection = document.querySelector(".marquee-section");
const cards = [...document.querySelectorAll(".project-card")];

window.addEventListener("pointermove", (event) => {
  if (!heroProduct) return;
  const rect = heroProduct.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const distanceX = event.clientX - centerX;
  const distanceY = event.clientY - centerY;
  const activeX = Math.abs(distanceX) < rect.width / 2 + 150;
  const activeY = Math.abs(distanceY) < rect.height / 2 + 150;
  const mobile = window.matchMedia("(max-width: 800px)").matches;
  const base = mobile ? "translate(-50%, -50%)" : "translateX(-50%)";

  if (activeX && activeY) {
    heroProduct.style.transition = "transform 0.3s ease-out";
    heroProduct.style.transform = `${base} translate3d(${distanceX / 10}px, ${distanceY / 10}px, 0)`;
  } else {
    heroProduct.style.transition = "transform 0.6s ease-in-out";
    heroProduct.style.transform = base;
  }
});

function updateScrollMotion() {
  if (marqueeSection && rowRight && rowLeft) {
    const sectionTop = marqueeSection.offsetTop;
    const offset = (window.scrollY - sectionTop + window.innerHeight) * 0.3;
    rowRight.style.transform = `translateX(${offset - 200}px)`;
    rowLeft.style.transform = `translateX(${-1 * (offset - 200)}px)`;
  }

  cards.forEach((card, index) => {
    const rect = card.getBoundingClientRect();
    const progress = Math.min(Math.max((96 - rect.top) / window.innerHeight, 0), 1);
    const targetScale = 1 - (cards.length - 1 - index) * 0.03;
    const scale = 1 - (1 - targetScale) * progress;
    card.style.setProperty("--scale", scale.toFixed(3));
  });
}

window.addEventListener("scroll", updateScrollMotion, { passive: true });
window.addEventListener("resize", updateScrollMotion);
updateScrollMotion();

const revealItems = document.querySelectorAll(".nav, .hero-title-wrap, .hero-bottom, .hero-product, .center-copy, .feature-item, .project-card, .contact > *");
revealItems.forEach((item) => item.classList.add("fade-ready"));

const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("fade-in");
        observer.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.12, rootMargin: "50px" },
);

revealItems.forEach((item, index) => {
  item.style.transitionDelay = `${Math.min(index * 60, 420)}ms`;
  observer.observe(item);
});

const canvas = document.querySelector("#glbViewer");
const statusEl = document.querySelector("#modelStatus");

const mat4 = {
  identity() {
    return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  },
  multiply(a, b) {
    const out = new Array(16).fill(0);
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < 4; c += 1) {
        out[c * 4 + r] =
          a[0 * 4 + r] * b[c * 4 + 0] +
          a[1 * 4 + r] * b[c * 4 + 1] +
          a[2 * 4 + r] * b[c * 4 + 2] +
          a[3 * 4 + r] * b[c * 4 + 3];
      }
    }
    return out;
  },
  perspective(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov / 2);
    const nf = 1 / (near - far);
    return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0];
  },
  lookAt(eye, target, up) {
    const z = normalize([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]);
    const x = normalize(cross(up, z));
    const y = cross(z, x);
    return [
      x[0], y[0], z[0], 0,
      x[1], y[1], z[1], 0,
      x[2], y[2], z[2], 0,
      -dot(x, eye), -dot(y, eye), -dot(z, eye), 1,
    ];
  },
  fromNode(node) {
    if (node.matrix) return node.matrix.slice();
    const t = node.translation || [0, 0, 0];
    const r = node.rotation || [0, 0, 0, 1];
    const s = node.scale || [1, 1, 1];
    const [x, y, z, w] = r;
    const x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2;
    const yy = y * y2, yz = y * z2, zz = z * z2;
    const wx = w * x2, wy = w * y2, wz = w * z2;
    return [
      (1 - (yy + zz)) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0,
      (xy - wz) * s[1], (1 - (xx + zz)) * s[1], (yz + wx) * s[1], 0,
      (xz + wy) * s[2], (yz - wx) * s[2], (1 - (xx + yy)) * s[2], 0,
      t[0], t[1], t[2], 1,
    ];
  },
};

function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function normalize(v) {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

function transformPoint(m, p) {
  return [
    m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
    m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
    m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
  ];
}

function transformNormal(m, n) {
  return normalize([
    m[0] * n[0] + m[4] * n[1] + m[8] * n[2],
    m[1] * n[0] + m[5] * n[1] + m[9] * n[2],
    m[2] * n[0] + m[6] * n[1] + m[10] * n[2],
  ]);
}

function componentReader(view, componentType) {
  const readers = {
    5120: [1, (offset) => view.getInt8(offset)],
    5121: [1, (offset) => view.getUint8(offset)],
    5122: [2, (offset) => view.getInt16(offset, true)],
    5123: [2, (offset) => view.getUint16(offset, true)],
    5125: [4, (offset) => view.getUint32(offset, true)],
    5126: [4, (offset) => view.getFloat32(offset, true)],
  };
  return readers[componentType];
}

function accessorSize(type) {
  return { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
}

function readAccessor(gltf, bin, index) {
  const accessor = gltf.accessors[index];
  const bufferView = gltf.bufferViews[accessor.bufferView];
  const count = accessor.count;
  const itemSize = accessorSize(accessor.type);
  const [componentSize, read] = componentReader(new DataView(bin), accessor.componentType);
  const baseOffset = (bufferView.byteOffset || 0) + (accessor.byteOffset || 0);
  const stride = bufferView.byteStride || componentSize * itemSize;
  const out = new Float32Array(count * itemSize);

  for (let i = 0; i < count; i += 1) {
    for (let k = 0; k < itemSize; k += 1) {
      out[i * itemSize + k] = read(baseOffset + i * stride + k * componentSize);
    }
  }
  return { data: out, count, itemSize, componentType: accessor.componentType };
}

async function loadGlb(url) {
  const buffer = window.CAMERA_GLB_BASE64
    ? base64ToArrayBuffer(window.CAMERA_GLB_BASE64)
    : await fetchGlb(url);
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error("camera.glb is not a valid GLB file");

  let offset = 12;
  let gltf = null;
  let bin = null;
  while (offset < buffer.byteLength) {
    const length = view.getUint32(offset, true);
    const type = view.getUint32(offset + 4, true);
    const chunk = buffer.slice(offset + 8, offset + 8 + length);
    if (type === 0x4e4f534a) gltf = JSON.parse(new TextDecoder().decode(chunk));
    if (type === 0x004e4942) bin = chunk;
    offset += 8 + length;
  }
  if (!gltf || !bin) throw new Error("GLB is missing JSON or binary chunk");
  return { gltf, bin };
}

async function fetchGlb(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to load ${url}`);
  return response.arrayBuffer();
}

function base64ToArrayBuffer(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function collectPrimitives(gltf, bin) {
  const scene = gltf.scenes[gltf.scene || 0];
  const primitives = [];
  const bounds = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };

  function walk(nodeIndex, parentMatrix) {
    const node = gltf.nodes[nodeIndex];
    const world = mat4.multiply(parentMatrix, mat4.fromNode(node));
    if (node.mesh !== undefined) {
      const mesh = gltf.meshes[node.mesh];
      mesh.primitives.forEach((primitive) => {
        if (primitive.mode !== undefined && primitive.mode !== 4) return;
        const position = readAccessor(gltf, bin, primitive.attributes.POSITION);
        const normal = primitive.attributes.NORMAL !== undefined ? readAccessor(gltf, bin, primitive.attributes.NORMAL) : null;
        const indices = primitive.indices !== undefined ? readAccessor(gltf, bin, primitive.indices) : null;
        const material = gltf.materials?.[primitive.material];
        const color = material?.pbrMetallicRoughness?.baseColorFactor || [0.72, 0.8, 0.86, 1];
        const positions = new Float32Array(position.data.length);
        const normals = new Float32Array(position.count * 3);

        for (let i = 0; i < position.count; i += 1) {
          const p = transformPoint(world, [position.data[i * 3], position.data[i * 3 + 1], position.data[i * 3 + 2]]);
          positions.set(p, i * 3);
          const n = normal ? transformNormal(world, [normal.data[i * 3], normal.data[i * 3 + 1], normal.data[i * 3 + 2]]) : [0, 1, 0];
          normals.set(n, i * 3);
          for (let axis = 0; axis < 3; axis += 1) {
            bounds.min[axis] = Math.min(bounds.min[axis], p[axis]);
            bounds.max[axis] = Math.max(bounds.max[axis], p[axis]);
          }
        }

        primitives.push({ positions, normals, indices: indices?.data, color });
      });
    }
    node.children?.forEach((child) => walk(child, world));
  }

  scene.nodes.forEach((nodeIndex) => walk(nodeIndex, mat4.identity()));
  const center = bounds.min.map((min, i) => (min + bounds.max[i]) / 2);
  const size = Math.max(...bounds.max.map((max, i) => max - bounds.min[i])) || 1;
  const scale = 2.2 / size;

  primitives.forEach((primitive) => {
    for (let i = 0; i < primitive.positions.length; i += 3) {
      primitive.positions[i] = (primitive.positions[i] - center[0]) * scale;
      primitive.positions[i + 1] = (primitive.positions[i + 1] - center[1]) * scale;
      primitive.positions[i + 2] = (primitive.positions[i + 2] - center[2]) * scale;
    }
  });
  return primitives;
}

function createShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
  return shader;
}

function createProgram(gl) {
  const vertex = createShader(gl, gl.VERTEX_SHADER, `
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    uniform mat4 uMvp;
    varying vec3 vNormal;
    varying vec3 vPosition;
    void main() {
      vNormal = normalize(aNormal);
      vPosition = aPosition;
      gl_Position = uMvp * vec4(aPosition, 1.0);
    }
  `);
  const fragment = createShader(gl, gl.FRAGMENT_SHADER, `
    precision mediump float;
    varying vec3 vNormal;
    varying vec3 vPosition;
    uniform vec4 uColor;
    void main() {
      vec3 n = normalize(vNormal);
      vec3 lightA = normalize(vec3(0.45, 0.85, 0.35));
      vec3 lightB = normalize(vec3(-0.7, 0.25, 0.55));
      float key = max(dot(n, lightA), 0.0);
      float rim = pow(1.0 - max(dot(n, normalize(vec3(0.0, 0.0, 1.0))), 0.0), 2.0);
      float fill = max(dot(n, lightB), 0.0) * 0.28;
      vec3 color = uColor.rgb * (0.28 + key * 0.78 + fill) + vec3(0.72, 0.82, 0.9) * rim * 0.35;
      gl_FragColor = vec4(color, uColor.a);
    }
  `);
  const program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  return program;
}

function initViewer(primitives) {
  const gl = canvas.getContext("webgl", { antialias: true, alpha: true });
  if (!gl) throw new Error("WebGL is not available in this browser");
  const program = createProgram(gl);
  const locations = {
    position: gl.getAttribLocation(program, "aPosition"),
    normal: gl.getAttribLocation(program, "aNormal"),
    mvp: gl.getUniformLocation(program, "uMvp"),
    color: gl.getUniformLocation(program, "uColor"),
  };

  const drawables = primitives.map((primitive) => {
    const positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, primitive.positions, gl.STATIC_DRAW);

    const normalBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, primitive.normals, gl.STATIC_DRAW);

    let indexBuffer = null;
    if (primitive.indices) {
      indexBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
      const useUint32 = primitive.indices.some((value) => value > 65535);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, useUint32 ? new Uint32Array(primitive.indices) : new Uint16Array(primitive.indices), gl.STATIC_DRAW);
      primitive.indexType = useUint32 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
      if (useUint32) gl.getExtension("OES_element_index_uint");
    }
    return { ...primitive, positionBuffer, normalBuffer, indexBuffer, count: primitive.indices?.length || primitive.positions.length / 3 };
  });

  const state = { yaw: -0.35, pitch: -0.12, distance: 4.2, dragging: false, lastX: 0, lastY: 0 };
  canvas.addEventListener("pointerdown", (event) => {
    state.dragging = true;
    state.lastX = event.clientX;
    state.lastY = event.clientY;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!state.dragging) return;
    state.yaw += (event.clientX - state.lastX) * 0.008;
    state.pitch = Math.max(-1.2, Math.min(1.2, state.pitch + (event.clientY - state.lastY) * 0.008));
    state.lastX = event.clientX;
    state.lastY = event.clientY;
  });
  canvas.addEventListener("pointerup", () => {
    state.dragging = false;
  });
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    state.distance = Math.max(2.6, Math.min(6.4, state.distance + event.deltaY * 0.004));
  }, { passive: false });

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  function render() {
    resize();
    if (!state.dragging) state.yaw += 0.004;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(program);

    const eye = [
      Math.sin(state.yaw) * Math.cos(state.pitch) * state.distance,
      Math.sin(state.pitch) * state.distance,
      Math.cos(state.yaw) * Math.cos(state.pitch) * state.distance,
    ];
    const aspect = canvas.width / Math.max(canvas.height, 1);
    const projection = mat4.perspective(Math.PI / 5, aspect, 0.01, 100);
    const view = mat4.lookAt(eye, [0, 0, 0], [0, 1, 0]);
    const mvp = mat4.multiply(projection, view);
    gl.uniformMatrix4fv(locations.mvp, false, new Float32Array(mvp));

    drawables.forEach((drawable) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, drawable.positionBuffer);
      gl.enableVertexAttribArray(locations.position);
      gl.vertexAttribPointer(locations.position, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, drawable.normalBuffer);
      gl.enableVertexAttribArray(locations.normal);
      gl.vertexAttribPointer(locations.normal, 3, gl.FLOAT, false, 0, 0);
      gl.uniform4fv(locations.color, drawable.color);
      if (drawable.indexBuffer) {
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, drawable.indexBuffer);
        gl.drawElements(gl.TRIANGLES, drawable.count, drawable.indexType, 0);
      } else {
        gl.drawArrays(gl.TRIANGLES, 0, drawable.count);
      }
    });
    requestAnimationFrame(render);
  }
  render();
}

async function startGlbViewer() {
  if (!canvas) return;
  try {
    const { gltf, bin } = await loadGlb("./camera.glb");
    const primitives = collectPrimitives(gltf, bin);
    if (!primitives.length) throw new Error("No renderable mesh found in camera.glb");
    initViewer(primitives);
    statusEl.textContent = "camera.glb loaded";
    heroProduct?.classList.add("model-ready");
  } catch (error) {
    statusEl.textContent = error.message;
  }
}

startGlbViewer();
