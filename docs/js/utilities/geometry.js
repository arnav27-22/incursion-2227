/**
 * INCURSION 2227 — small geometry batching helpers.
 * Phase 2A reduces draw calls by merging stationary geometry that shares a
 * material into one BufferGeometry. These helpers stay dependency-free (aside
 * from Three.js) and keep normals/UVs intact so PBR materials still work.
 */
import * as THREE from '../../vendor/three/three.module.min.js';

const _matrix = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3();

/** Compose a transform matrix without allocating in callers. */
export function composeMatrix(target, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  _pos.set(x, y, z);
  _euler.set(rx, ry, rz, 'XYZ');
  _quat.setFromEuler(_euler);
  _scale.set(sx, sy, sz);
  return target.compose(_pos, _quat, _scale);
}

/**
 * Merge an array of { geometry, matrix } items into one non-indexed geometry.
 * Input geometries are not modified. Missing UV attributes are padded with 0
 * so mixed primitive types can share one material safely.
 */
export function mergeTransformed(items) {
  if (!items || items.length === 0) return null;
  let totalVertices = 0;
  const prepared = [];
  for (const item of items) {
    const source = item.geometry;
    if (!source || !source.attributes || !source.attributes.position) continue;
    const geometry = source.index ? source.toNonIndexed() : source.clone();
    if (item.matrix) geometry.applyMatrix4(item.matrix);
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    const count = geometry.attributes.position.count;
    totalVertices += count;
    prepared.push(geometry);
  }
  if (prepared.length === 0) return null;

  const positions = new Float32Array(totalVertices * 3);
  const normals = new Float32Array(totalVertices * 3);
  const uvs = new Float32Array(totalVertices * 2);
  let offset = 0;
  for (const geometry of prepared) {
    const count = geometry.attributes.position.count;
    positions.set(geometry.attributes.position.array.subarray(0, count * 3), offset * 3);
    if (geometry.attributes.normal) {
      normals.set(geometry.attributes.normal.array.subarray(0, count * 3), offset * 3);
    }
    if (geometry.attributes.uv) {
      uvs.set(geometry.attributes.uv.array.subarray(0, count * 2), offset * 2);
    }
    offset += count;
    geometry.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/** Convenience for a single transformed clone (useful for exported part meshes). */
export function transformedGeometry(geometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  const matrix = composeMatrix(_matrix, x, y, z, rx, ry, rz, sx, sy, sz);
  return mergeTransformed([{ geometry, matrix }]);
}

/**
 * Collects geometry per material key and emits one merged mesh per key.
 * Used by City for static architecture, street furniture and cover props.
 */
export class GeometryBatch {
  constructor() {
    this._groups = new Map();
    this._matrix = new THREE.Matrix4();
  }

  /** Adds a geometry with an optional transform. Geometry is cloned by merge. */
  add(key, geometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    let list = this._groups.get(key);
    if (!list) {
      list = [];
      this._groups.set(key, list);
    }
    composeMatrix(this._matrix, x, y, z, rx, ry, rz, sx, sy, sz);
    list.push({ geometry, matrix: this._matrix.clone() });
    return this;
  }

  addMatrix(key, geometry, matrix) {
    let list = this._groups.get(key);
    if (!list) {
      list = [];
      this._groups.set(key, list);
    }
    list.push({ geometry, matrix: matrix.clone() });
    return this;
  }

  /** Builds one mesh per material key and attaches them to parent. */
  build(parent, materials, { castShadow = false, receiveShadow = true, name = 'batch' } = {}) {
    const meshes = [];
    for (const [key, list] of this._groups) {
      const material = materials[key];
      if (!material) {
        console.warn(`[INCURSION 2227] GeometryBatch: missing material "${key}"`);
        continue;
      }
      const geometry = mergeTransformed(list);
      if (!geometry) continue;
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = `${name}:${key}`;
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      parent.add(mesh);
      meshes.push(mesh);
    }
    this._groups.clear();
    return meshes;
  }
}

/** Counts triangles in a mesh/geometry for debug telemetry. */
export function countTriangles(geometry) {
  if (!geometry) return 0;
  if (geometry.index) return Math.floor(geometry.index.count / 3);
  const position = geometry.attributes?.position;
  return position ? Math.floor(position.count / 3) : 0;
}
