import { describe, it, vi } from 'vitest';
import * as THREE from 'three';
import { disposeObject3D } from '../src/render/dispose';
import { check } from './helpers';

describe('disposeObject3D', () => {
  it('disposes shared geometry, material and textures exactly once', () => {
    const scene = new THREE.Scene();
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const texture = new THREE.Texture();
    const material = new THREE.MeshStandardMaterial({ map: texture });
    const a = new THREE.Mesh(geometry, material);
    const b = new THREE.Mesh(geometry, material);
    const group = new THREE.Group();
    group.add(a, b);
    scene.add(group);

    const geoDispose = vi.spyOn(geometry, 'dispose');
    const matDispose = vi.spyOn(material, 'dispose');
    const texDispose = vi.spyOn(texture, 'dispose');

    disposeObject3D(scene);

    check('geometry disposed once for two meshes', geoDispose.mock.calls.length === 1, String(geoDispose.mock.calls.length));
    check('material disposed once for two meshes', matDispose.mock.calls.length === 1, String(matDispose.mock.calls.length));
    check('material texture disposed once', texDispose.mock.calls.length === 1, String(texDispose.mock.calls.length));

    // 重复调用不应抛错（three 的 dispose 可安全再次触发）
    let threw = false;
    try {
      disposeObject3D(scene);
    } catch {
      threw = true;
    }
    check('repeated disposal does not throw', !threw);
  });

  it('handles material arrays and multiple distinct textures', () => {
    const root = new THREE.Group();
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const mapA = new THREE.Texture();
    const mapB = new THREE.Texture();
    const matA = new THREE.MeshBasicMaterial({ map: mapA });
    const matB = new THREE.MeshBasicMaterial({ map: mapB });
    root.add(new THREE.Mesh(geometry, [matA, matB]));

    const geoDispose = vi.spyOn(geometry, 'dispose');
    const disposeA = vi.spyOn(matA, 'dispose');
    const disposeB = vi.spyOn(matB, 'dispose');
    const texA = vi.spyOn(mapA, 'dispose');
    const texB = vi.spyOn(mapB, 'dispose');

    disposeObject3D(root);

    check('geometry disposed once', geoDispose.mock.calls.length === 1);
    check('both materials disposed', disposeA.mock.calls.length === 1 && disposeB.mock.calls.length === 1);
    check('both textures disposed', texA.mock.calls.length === 1 && texB.mock.calls.length === 1);
  });
});
