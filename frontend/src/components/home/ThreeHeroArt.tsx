import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import runnerDetails from '../../assets/runner-dark-details.svg';
import letterDetails from '../../assets/letter-dark-details.svg';

export function ThreeHeroArt() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !window.matchMedia || !window.WebGL2RenderingContext) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
    if (!context) return;
    const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true });
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    camera.position.z = 10;
    const loader = new THREE.TextureLoader();
    const geometry = new THREE.PlaneGeometry(1, 1);
    let loaded = 0;
    const sprites = [
      '/runner.webp', runnerDetails, '/letter.webp', letterDetails, '/sheet.webp', '/glider.webp',
    ].map((src, index) => {
      const map = loader.load(src, () => { loaded++; });
      map.colorSpace = THREE.SRGBColorSpace;
      const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
      mesh.renderOrder = index + 1;
      return mesh;
    });
    const [body, limbs, letter, raisedArm, sheet, plane] = sprites;
    // Each overlay shares its sprite's coordinates, including the rotating arm.
    body.add(limbs);
    letter.add(raisedArm);
    const runner = new THREE.Group();
    const shoulder = new THREE.Group();
    // Anchor the raised arm to the shoulder in the original 400-unit drawing.
    shoulder.position.set(52, 4, 0);
    letter.position.set(-52, -4, 0);
    shoulder.add(letter);
    body.scale.setScalar(400);
    letter.scale.setScalar(400);
    runner.add(body, shoulder);
    scene.add(runner, sheet, plane);
    const oval = new THREE.CircleGeometry(1, 24);
    const ink = new THREE.MeshBasicMaterial({ color: 0x171b27, transparent: true });
    const eyes = [-9, 38].map(x => {
      const eye = new THREE.Mesh(oval, ink);
      eye.rotation.z = 0.19;
      eye.renderOrder = sprites.length + 1;
      runner.add(eye);
      return { eye, x };
    });
    const trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({
      color: 0x7789ad, dashSize: 7, gapSize: 7, transparent: true, opacity: 0.85,
    }));
    scene.add(trail);
    let route: THREE.CatmullRomCurve3;
    let width = 0, height = 0, size = 0, compact = false;
    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      if (!width || !height) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height, false);
      Object.assign(camera, { left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2 });
      camera.updateProjectionMatrix();
      compact = window.matchMedia('(max-width: 780px)').matches;
      size = compact ? width * 0.5 : Math.min(width * 0.263, height * 0.59);
      runner.scale.setScalar(size / 400);
      sheet.scale.setScalar(size * 0.92);
      trail.visible = !compact && height > 630;
      const y = height * 0.34;
      route = new THREE.CatmullRomCurve3([
        [-0.25, 0.49], [-0.19, 0.95], [-0.105, 1.06], [-0.065, 0.92],
        [-0.098, 0.88], [-0.08, 1.06], [0.025, 1.1], [0.16, 0.94], [0.29, 1.1],
      ].map(([u, v]) => new THREE.Vector3(u * width, v * y, 0)));
      trail.geometry.setFromPoints(route.getPoints(160));
      trail.computeLineDistances();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    const pointer = new THREE.Vector2();
    const gaze = new THREE.Vector2();
    const move = (event: PointerEvent) => {
      pointer.set(event.clientX / window.innerWidth * 2 - 1, 1 - event.clientY / window.innerHeight * 2);
    };
    window.addEventListener('pointermove', move);
    const start = canvas.closest('.paper-stage')?.querySelector('.paper-actions button');
    let visible = true;
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    visibility.observe(canvas);
    const animate = (ms: number) => {
      if (loaded !== sprites.length || !width || !height) return;
      limbs.visible = raisedArm.visible = document.documentElement.classList.contains('dark');
      const t = ms / 1000;
      gaze.lerp(pointer, 0.1);
      const lift = start?.matches(':hover, :focus-visible') ? 1 : 0;
      shoulder.rotation.z += (lift * 0.29 - shoulder.rotation.z) * 0.1;
      const bounce = Math.sin(t * 2.6);
      const x = width * (compact ? 0.24 : 0.34);
      runner.position.set(-x + gaze.x * 4, size * (0.014 * bounce - (compact ? 0.01 : 0.06)), 0);
      eyes.forEach(({eye, x}) => {
        eye.position.set(x + gaze.x * 4, (x < 0 ? 19 : 31) + gaze.y * 4, 0);
        eye.scale.set(6, 13 * Math.min(1, 0.1 + Math.abs(t % 4 - 2) * 10), 1);
      });
      sheet.position.set(x - gaze.x * 4, size * ((compact ? 0.03 : 0.09) + Math.sin(t * 1.55) * 0.023), 0);
      sheet.rotation.z = Math.sin(t) * 0.037;
      if (trail.visible) {
        const u = Math.min(1, (t % 13) / 6);
        plane.position.copy(route.getPointAt(u));
        plane.scale.setScalar(Math.min(119, width * 0.09) * Math.min(1, u * 12, (13 - t % 13) * 3));
        const direction = route.getTangentAt(u);
        plane.rotation.z = Math.atan2(direction.y, direction.x) - 0.53 + Math.sin(t * 2) * 0.06;
      } else {
        plane.position.copy(sheet.position);
        plane.position.x += size * 0.17;
        plane.position.y -= size * 0.16;
        plane.scale.setScalar(size * 0.54);
        plane.rotation.z = Math.sin(t * 2) * 0.075;
      }
      renderer.render(scene, camera);
      if (!canvas.dataset.ready) canvas.dataset.ready = 'true';
    };
    function sync() {
      if (reduced.matches) delete canvasRef.current?.dataset.ready;
      renderer.setAnimationLoop(visible && !reduced.matches ? animate : null);
    }
    reduced.addEventListener('change', sync);
    sync();
    return () => {
      renderer.setAnimationLoop(null);
      reduced.removeEventListener('change', sync);
      window.removeEventListener('pointermove', move);
      visibility.disconnect();
      observer.disconnect();
      sprites.forEach(({material}) => {
        material.map?.dispose();
        material.dispose();
      });
      geometry.dispose();
      oval.dispose();
      ink.dispose();
      trail.geometry.dispose();
      trail.material.dispose();
      renderer.dispose();
    };
  }, []);

  return <canvas ref={canvasRef} className="paper-three-canvas" aria-hidden="true" />;
}
