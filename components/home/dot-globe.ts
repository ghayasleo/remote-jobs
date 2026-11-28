// The home page globe's renderer: the world's land as dots, drawn with WebGL,
// each dot coloured by its country's state. The dots come from
// public/globe/land.bin (scripts/build-globe-dots.mjs, Natural Earth borders).
//
// Orientation: `phi` turns the globe around its axis, `theta` tilts it towards
// or away from the viewer. The projection is orthographic and fills a square
// canvas; the sphere's radius is RADIUS in clip space. project() and unproject()
// share that maths with the cards laid on the surface.

export const RADIUS = 0.8;

/** What a dot shows: plain land, a country with open roles, the hovered country, or the visitor's own. */
export const KIND = { land: 0, jobs: 1, hover: 2, home: 3 } as const;

export type Rgba = [number, number, number, number];
export type GlobeColors = { land: Rgba; jobs: Rgba; hover: Rgba; home: Rgba };

export type LandData = {
  /** Unit vectors, three numbers per dot. */
  points: Float32Array;
  latitudes: Int16Array;
  longitudes: Int16Array;
  /** The country each dot is in (an index into `countries`). */
  owners: Uint8Array;
  countries: { name: string; center: [number, number] }[];
};

/** A latitude and longitude (degrees) as a unit vector, in the globe's own axes. */
export function toVector(latitude: number, longitude: number): [number, number, number] {
  const lat = (latitude * Math.PI) / 180;
  const lng = (longitude * Math.PI) / 180 - Math.PI;
  const ring = Math.cos(lat);
  return [-ring * Math.cos(lng), Math.sin(lat), ring * Math.sin(lng)];
}

/**
 * Where a surface point lands for a given turn and tilt: x and y as fractions
 * of the canvas (0–1, from the top left), and the surface normal in view space
 * (nz is 1 facing the viewer, 0 at the horizon, negative behind).
 */
export function project(point: readonly number[], phi: number, theta: number, lift = 0) {
  const radius = RADIUS * (1 + lift);
  const [x, y, z] = [point[0] * radius, point[1] * radius, point[2] * radius];
  const cp = Math.cos(phi);
  const sp = Math.sin(phi);
  const ct = Math.cos(theta);
  const st = Math.sin(theta);
  const across = cp * x + sp * z;
  const up = sp * st * x + ct * y - cp * st * z;
  const depth = -sp * ct * x + st * y + cp * ct * z;
  return { x: (across + 1) / 2, y: (1 - up) / 2, nx: across / radius, ny: up / radius, nz: depth / radius };
}

/** The latitude and longitude under a canvas position (fractions 0–1), or null off the globe. */
export function unproject(fx: number, fy: number, phi: number, theta: number): [number, number] | null {
  const across = fx * 2 - 1;
  const up = 1 - fy * 2;
  const flat = across * across + up * up;
  if (flat >= RADIUS * RADIUS) return null;
  const depth = Math.sqrt(RADIUS * RADIUS - flat);
  const cp = Math.cos(phi);
  const sp = Math.sin(phi);
  const ct = Math.cos(theta);
  const st = Math.sin(theta);
  // The rotation is orthonormal, so its inverse is its transpose.
  const x = (cp * across + sp * st * up - sp * ct * depth) / RADIUS;
  const y = (ct * up + st * depth) / RADIUS;
  const z = (sp * across - cp * st * up + cp * ct * depth) / RADIUS;
  const latitude = (Math.asin(Math.max(-1, Math.min(1, y))) * 180) / Math.PI;
  let longitude = (Math.atan2(z, -x) * 180) / Math.PI + 180;
  if (longitude > 180) longitude -= 360;
  return [latitude, longitude];
}

/** Reads public/globe/land.bin. */
export async function loadLand(url = "/globe/land.bin?v=1"): Promise<LandData> {
  const buffer = await (await fetch(url)).arrayBuffer();
  const view = new DataView(buffer);
  if (String.fromCharCode(...new Uint8Array(buffer, 0, 4)) !== "RJG1") throw new Error("Not a globe file");
  const headerLength = view.getUint32(4, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, headerLength))) as { count: number; countries: LandData["countries"] };
  const count = header.count;
  const start = 8 + headerLength;
  const latitudes = new Int16Array(buffer, start, count);
  const longitudes = new Int16Array(buffer, start + count * 2, count);
  const owners = new Uint8Array(buffer, start + count * 4, count);
  const points = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) points.set(toVector(latitudes[i] / 100, longitudes[i] / 100), i * 3);
  return { points, latitudes, longitudes, owners, countries: header.countries };
}

/** Finds the country under a latitude and longitude, from the nearest land dot. */
export function countryLocator(land: LandData) {
  const cell = (lat: number, lng: number) => `${Math.floor(lat / 2)}:${Math.floor(((lng + 180) % 360) / 2)}`;
  const grid = new Map<string, number[]>();
  for (let i = 0; i < land.owners.length; i++) {
    const key = cell(land.latitudes[i] / 100, land.longitudes[i] / 100);
    const bucket = grid.get(key);
    if (bucket) bucket.push(i);
    else grid.set(key, [i]);
  }
  return (latitude: number, longitude: number): number | null => {
    let best = -1;
    let bestDistance = 1.6 * 1.6; // degrees²: further than this from any dot is sea
    const scale = Math.cos((latitude * Math.PI) / 180);
    for (let dLat = -2; dLat <= 2; dLat += 2) {
      for (let dLng = -2; dLng <= 2; dLng += 2) {
        for (const i of grid.get(cell(latitude + dLat, longitude + dLng)) ?? []) {
          const lat = land.latitudes[i] / 100;
          let lng = Math.abs(land.longitudes[i] / 100 - longitude);
          if (lng > 180) lng = 360 - lng;
          const distance = (lat - latitude) ** 2 + (lng * scale) ** 2;
          if (distance < bestDistance) {
            bestDistance = distance;
            best = i;
          }
        }
      }
    }
    return best === -1 ? null : land.owners[best];
  };
}

const VERTEX = `
attribute vec3 a_point;
attribute float a_kind;
uniform float u_phi;
uniform float u_theta;
uniform float u_size;
varying float v_kind;
varying float v_facing;
void main() {
  float cp = cos(u_phi);
  float sp = sin(u_phi);
  float ct = cos(u_theta);
  float st = sin(u_theta);
  vec3 p = a_point * ${RADIUS.toFixed(2)};
  float across = cp * p.x + sp * p.z;
  float up = sp * st * p.x + ct * p.y - cp * st * p.z;
  float depth = -sp * ct * p.x + st * p.y + cp * ct * p.z;
  v_kind = a_kind;
  v_facing = depth / ${RADIUS.toFixed(2)};
  gl_Position = vec4(across, up, 0.0, 1.0);
  float size = u_size * (0.5 + 0.5 * max(v_facing, 0.0));
  if (a_kind > 1.5) size *= 1.18;
  gl_PointSize = depth < 0.0 ? 0.0 : size;
}`;

const FRAGMENT = `
precision mediump float;
uniform vec4 u_land;
uniform vec4 u_jobs;
uniform vec4 u_hover;
uniform vec4 u_home;
varying float v_kind;
varying float v_facing;
void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  vec4 colour = v_kind < 0.5 ? u_land : v_kind < 1.5 ? u_jobs : v_kind < 2.5 ? u_hover : u_home;
  float edge = smoothstep(0.5, 0.32, d);
  float limb = smoothstep(0.0, 0.3, v_facing);
  gl_FragColor = vec4(colour.rgb, colour.a * edge * (0.25 + 0.75 * limb));
}`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("No shader");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "Shader failed");
  return shader;
}

/** Draws the land dots into a square canvas. Returns null when WebGL isn't available. */
export function createDotGlobe(canvas: HTMLCanvasElement, land: LandData, kinds: Float32Array, colors: GlobeColors) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: false });
  if (!gl) return null;
  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const pointBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, pointBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, land.points, gl.STATIC_DRAW);
  const pointAt = gl.getAttribLocation(program, "a_point");
  gl.enableVertexAttribArray(pointAt);
  gl.vertexAttribPointer(pointAt, 3, gl.FLOAT, false, 0, 0);

  const kindBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, kindBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, kinds, gl.DYNAMIC_DRAW);
  const kindAt = gl.getAttribLocation(program, "a_kind");
  gl.enableVertexAttribArray(kindAt);
  gl.vertexAttribPointer(kindAt, 1, gl.FLOAT, false, 0, 0);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const phiAt = uniform("u_phi");
  const thetaAt = uniform("u_theta");
  const sizeAt = uniform("u_size");
  const colourAt = { land: uniform("u_land"), jobs: uniform("u_jobs"), hover: uniform("u_hover"), home: uniform("u_home") };

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);
  const count = land.owners.length;

  const setColors = (next: GlobeColors) => {
    for (const key of Object.keys(colourAt) as (keyof GlobeColors)[]) gl.uniform4fv(colourAt[key], next[key]);
  };
  setColors(colors);

  return {
    /** Sizes the canvas; `width` is in CSS pixels. */
    resize(width: number, ratio: number) {
      canvas.width = canvas.height = Math.round(width * ratio);
      canvas.style.width = canvas.style.height = `${width}px`;
      gl.viewport(0, 0, canvas.width, canvas.height);
      // About half the gap between neighbouring dots (the lattice is ~0.83° apart).
      gl.uniform1f(sizeAt, Math.max(2, RADIUS * (canvas.width / 2) * 0.0145 * 0.62));
    },
    render(phi: number, theta: number) {
      gl.uniform1f(phiAt, phi);
      gl.uniform1f(thetaAt, theta);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.POINTS, 0, count);
    },
    setKinds(next: Float32Array) {
      gl.bindBuffer(gl.ARRAY_BUFFER, kindBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, next);
    },
    setColors,
    destroy() {
      gl.deleteBuffer(pointBuffer);
      gl.deleteBuffer(kindBuffer);
      gl.deleteProgram(program);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
