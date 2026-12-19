import * as THREE from 'three';

export function dropConfetti(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl2', { alpha: true });
  if (!context) return;

  const { clientWidth: width, clientHeight: height } = canvas;
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(width, height, false);
  const camera = new THREE.OrthographicCamera(0, width, height, 0, 1, 100);
  camera.position.z = 50;
  const scene = new THREE.Scene();
  const count = Math.min(52, Math.ceil(width / 22));
  const paper = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(7, 14),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
    count,
  );
  const colors = [0x3156ff, 0xffbe2e, 0xff8544];
  const pieces = Array.from({ length: count }, (_, i) => {
    paper.setColorAt(i, new THREE.Color(colors[i % colors.length]));
    return {
      x: width * (i + Math.random()) / count,
      speed: 0.6 + Math.random() * 0.4,
      delay: Math.random() * 0.65,
      spin: Math.random() * 6,
    };
  });
  scene.add(paper);
  const pose = new THREE.Object3D();
  let frame = 0;
  const start = performance.now();
  function dispose() {
    cancelAnimationFrame(frame);
    frame = 0;
    paper.dispose();
    paper.geometry.dispose();
    paper.material.dispose();
    renderer.dispose();
  }
  function fall(now: number) {
    const elapsed = (now - start) / 1000;
    pieces.forEach(({ x, speed, delay, spin }, i) => {
      const t = Math.max(0, elapsed - delay);
      pose.position.set(
        x + 32 * Math.sin(t * 3 + spin),
        height + 14 - (height + 28) * speed * t * (0.29 + 0.12 * t),
        0,
      );
      pose.rotation.set(t * 4 + spin, t * spin, t * 3 + spin);
      pose.updateMatrix();
      paper.setMatrixAt(i, pose.matrix);
    });
    paper.instanceMatrix.needsUpdate = true;
    renderer.render(scene, camera);
    if (elapsed < 3.6) frame = requestAnimationFrame(fall);
    else dispose();
  }
  frame = requestAnimationFrame(fall);
  return () => { if (frame) dispose(); };
}
