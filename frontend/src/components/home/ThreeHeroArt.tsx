import { useEffect, useRef } from 'react';
import * as THREE from 'three';

export function ThreeHeroArt() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    camera.position.z = 2;

    const group = new THREE.Group();
    scene.add(group);
    const loader = new THREE.TextureLoader();
    const meshes = ['/pudding-run.webp', '/pudding-flight.webp'].map((source, index) => {
      const texture = loader.load(source);
      texture.colorSpace = THREE.SRGBColorSpace;
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
      );
      group.add(mesh);
      return { mesh, baseX: 0, baseY: 0, phase: index * Math.PI };
    });

    const pointer = { x: 0, y: 0 };
    const handlePointerMove = (event: PointerEvent) => {
      pointer.x = (event.clientX / window.innerWidth - 0.5) * 2;
      pointer.y = (event.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect();
      renderer.setSize(width, height, false);
      const aspect = width / Math.max(height, 1);
      camera.left = -aspect;
      camera.right = aspect;
      camera.top = 1;
      camera.bottom = -1;
      camera.updateProjectionMatrix();
      const mobile = window.matchMedia('(max-width: 780px)').matches;
      meshes.forEach((art, index) => {
        // The mobile canvas sits above the heading and splits its width between the illustrations.
        const size = mobile ? aspect * (index ? 0.91 : 1) : Math.min(index ? 0.74 : 0.82, aspect * 0.46);
        art.mesh.scale.setScalar(size);
        art.baseX = (index ? 1 : -1) * aspect * (mobile ? 0.48 : 0.66);
        art.baseY = mobile ? (index ? 0.07 : -0.02) : (index ? 0.2 : -0.04);
      });
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const clock = new THREE.Clock();
    let frame = 0;
    const animate = () => {
      const elapsed = clock.getElapsedTime();
      meshes.forEach(({ mesh, baseX, baseY, phase }, index) => {
        mesh.position.x = baseX + pointer.x * 0.018 * (index ? -1 : 1);
        mesh.position.y = baseY + Math.sin(elapsed * 1.25 + phase) * 0.025 - pointer.y * 0.012;
        mesh.rotation.z = Math.sin(elapsed * 0.8 + phase) * 0.018 + pointer.x * 0.012;
      });
      renderer.render(scene, camera);
      frame = requestAnimationFrame(animate);
    };
    resize();
    animate();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('pointermove', handlePointerMove);
      meshes.forEach(({ mesh }) => {
        mesh.geometry.dispose();
        mesh.material.map?.dispose();
        mesh.material.dispose();
      });
      renderer.dispose();
    };
  }, []);

  return <canvas ref={canvasRef} className="paper-three-canvas" aria-hidden="true" />;
}
