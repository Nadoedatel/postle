<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { Pause, Play } from '@lucide/vue';

type Disposable = { dispose: () => void };
type SceneState = { add: (...objects: object[]) => void };
type CameraState = {
  aspect: number;
  position: { z: number };
  updateProjectionMatrix: () => void;
};
type RendererState = {
  setPixelRatio: (ratio: number) => void;
  setSize: (width: number, height: number, updateStyle?: boolean) => void;
  render: (scene: SceneState, camera: CameraState) => void;
  dispose: () => void;
};
type FigureState = {
  rotation: { x: number; y: number; z: number };
  add: (...objects: object[]) => void;
};

const canvas = ref<HTMLCanvasElement | null>(null);
const paused = ref(false);
const prefersReducedMotion = ref(true);
const ready = ref(false);

let scene: SceneState | undefined;
let camera: CameraState | undefined;
let renderer: RendererState | undefined;
let figure: FigureState | undefined;
let animationFrame: number | undefined;
let lastFrameTime = 0;
let disposed = false;
let motionPreference: MediaQueryList | undefined;
let finePointer: MediaQueryList | undefined;
let targetTiltX = 0;
let targetTiltY = 0;
let currentTiltX = 0;
let currentTiltY = 0;
let rotationX = 0;
let rotationY = 0;
const geometries: Disposable[] = [];
const materials: Disposable[] = [];

function shouldAnimate() {
  return !paused.value && !prefersReducedMotion.value && !document.hidden;
}

function drawFrame(timestamp: number) {
  if (!renderer || !scene || !camera || !figure) return;

  if (!shouldAnimate()) {
    animationFrame = undefined;
    renderer.render(scene, camera);
    return;
  }

  if (timestamp - lastFrameTime >= 1000 / 30) {
    const elapsed = lastFrameTime ? Math.min(timestamp - lastFrameTime, 50) : 16;
    lastFrameTime = timestamp;
    rotationY += elapsed * 0.000055;
    rotationX += elapsed * 0.000014;
    currentTiltX += (targetTiltX - currentTiltX) * 0.035;
    currentTiltY += (targetTiltY - currentTiltY) * 0.035;
    figure.rotation.y = rotationY + currentTiltX;
    figure.rotation.x = rotationX + currentTiltY;
    renderer.render(scene, camera);
  }

  animationFrame = requestAnimationFrame(drawFrame);
}

function syncAnimation() {
  if (!renderer || !scene || !camera) return;

  if (animationFrame !== undefined) cancelAnimationFrame(animationFrame);
  animationFrame = undefined;
  lastFrameTime = 0;

  if (shouldAnimate()) {
    animationFrame = requestAnimationFrame(drawFrame);
  } else {
    renderer.render(scene, camera);
  }
}

function updateMotionPreference() {
  prefersReducedMotion.value = motionPreference?.matches ?? true;
  syncAnimation();
}

function toggleAnimation() {
  paused.value = !paused.value;
  syncAnimation();
}

function resizeScene() {
  if (!renderer || !camera) return;

  const width = window.innerWidth;
  const height = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  syncAnimation();
}

function handleVisibilityChange() {
  syncAnimation();
}

function handlePointerMove(event: PointerEvent) {
  if (!finePointer?.matches || prefersReducedMotion.value || paused.value) return;

  targetTiltX = ((event.clientX / window.innerWidth) * 2 - 1) * 0.07;
  targetTiltY = ((event.clientY / window.innerHeight) * 2 - 1) * 0.045;
}

function resetPointerTilt() {
  targetTiltX = 0;
  targetTiltY = 0;
}

onMounted(async () => {
  motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  finePointer = window.matchMedia('(pointer: fine)');
  prefersReducedMotion.value = motionPreference.matches;
  motionPreference.addEventListener('change', updateMotionPreference);
  window.addEventListener('resize', resizeScene);
  window.addEventListener('pointermove', handlePointerMove, { passive: true });
  window.addEventListener('blur', resetPointerTilt);
  document.addEventListener('visibilitychange', handleVisibilityChange);

  let THREE;
  try {
    // @ts-expect-error Three.js has no installed type declarations; this client-only decoration uses the small structural types above.
    THREE = await import('three');
  } catch {
    return;
  }
  if (disposed || !canvas.value || !THREE) return;

  try {
    renderer = new THREE.WebGLRenderer({
      canvas: canvas.value,
      alpha: true,
      antialias: true,
      powerPreference: 'low-power',
    });
  } catch {
    return;
  }

  const nextScene = new THREE.Scene() as SceneState;
  const nextCamera = new THREE.PerspectiveCamera(42, 1, 0.1, 100) as CameraState;
  const nextFigure = new THREE.Group() as FigureState;
  nextCamera.position.z = 8.6;
  nextScene.add(nextFigure);

  nextScene.add(new THREE.AmbientLight(0xffffff, 1.25));

  const greenLight = new THREE.DirectionalLight(0xc0cb91, 2.2);
  greenLight.position.set(-4, 5, 6);
  nextScene.add(greenLight);

  const violetLight = new THREE.PointLight(0xbec4ff, 18, 30);
  violetLight.position.set(4, -2, 4);
  nextScene.add(violetLight);

  const coralLight = new THREE.PointLight(0xefa28e, 8, 24);
  coralLight.position.set(-4, -3, 3);
  nextScene.add(coralLight);

  const knotGeometry = new THREE.TorusKnotGeometry(2.1, 0.43, 240, 24, 2, 3);
  const knotMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x84d9cf,
    emissive: 0x343d20,
    emissiveIntensity: 0.35,
    metalness: 0.72,
    roughness: 0.27,
    clearcoat: 0.8,
    transparent: true,
    opacity: 0.78,
  });
  const knot = new THREE.Mesh(knotGeometry, knotMaterial);
  knot.rotation.set(0.55, 0.2, -0.3);
  nextFigure.add(knot);
  geometries.push(knotGeometry);
  materials.push(knotMaterial);

  const firstOrbit = new THREE.Group();
  firstOrbit.rotation.set(1.05, 0.15, -0.3);
  const firstRingGeometry = new THREE.TorusGeometry(3.15, 0.018, 8, 200);
  const firstRingMaterial = new THREE.MeshBasicMaterial({
    color: 0xbec4ff,
    transparent: true,
    opacity: 0.68,
  });
  const firstRing = new THREE.Mesh(firstRingGeometry, firstRingMaterial);
  firstOrbit.add(firstRing);
  nextFigure.add(firstOrbit);
  geometries.push(firstRingGeometry);
  materials.push(firstRingMaterial);

  const secondOrbit = new THREE.Group();
  secondOrbit.rotation.set(0.28, 1.08, 0.42);
  const secondRingGeometry = new THREE.TorusGeometry(2.85, 0.012, 8, 200);
  const secondRingMaterial = new THREE.MeshBasicMaterial({
    color: 0xc0cb91,
    transparent: true,
    opacity: 0.48,
  });
  const secondRing = new THREE.Mesh(secondRingGeometry, secondRingMaterial);
  secondOrbit.add(secondRing);
  nextFigure.add(secondOrbit);
  geometries.push(secondRingGeometry);
  materials.push(secondRingMaterial);

  const nodeGeometry = new THREE.SphereGeometry(0.075, 16, 16);
  const nodeMaterial = new THREE.MeshBasicMaterial({ color: 0xefa28e });
  const orbitNode = new THREE.Mesh(nodeGeometry, nodeMaterial);
  orbitNode.position.set(3.15, 0, 0);
  firstOrbit.add(orbitNode);
  geometries.push(nodeGeometry);
  materials.push(nodeMaterial);

  scene = nextScene;
  camera = nextCamera;
  figure = nextFigure;
  ready.value = true;
  resizeScene();
});

onBeforeUnmount(() => {
  disposed = true;
  if (animationFrame !== undefined) cancelAnimationFrame(animationFrame);
  motionPreference?.removeEventListener('change', updateMotionPreference);
  window.removeEventListener('resize', resizeScene);
  window.removeEventListener('pointermove', handlePointerMove);
  window.removeEventListener('blur', resetPointerTilt);
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((material) => material.dispose());
  renderer?.dispose();
});
</script>

<template>
  <div
    class="figure-stage"
    aria-hidden="true"
  >
    <canvas
      ref="canvas"
      class="figure-canvas"
    />
  </div>
  <button
    v-if="ready && !prefersReducedMotion"
    class="motion-toggle"
    type="button"
    :aria-label="paused ? 'Включить вращение фона' : 'Остановить вращение фона'"
    :title="paused ? 'Включить вращение фона' : 'Остановить вращение фона'"
    @click="toggleAnimation"
  >
    <Play
      v-if="paused"
      :size="16"
      :stroke-width="2.5"
    />
    <Pause
      v-else
      :size="16"
      :stroke-width="2.5"
    />
  </button>
</template>

<style scoped>
.figure-stage {
  position: fixed;
  z-index: 0;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.figure-stage::after {
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at center, transparent 34%, rgb(32 33 36 / 42%) 100%);
  content: '';
}

.figure-canvas {
  display: block;
  width: 100%;
  height: 100%;
  opacity: 0.72;
}

.motion-toggle {
  position: fixed;
  z-index: 2;
  right: calc(1rem + env(safe-area-inset-right));
  top: calc(0.5rem + env(safe-area-inset-top));
  display: grid;
  width: 2.5rem;
  height: 2.5rem;
  place-items: center;
  padding: 0;
  border-color: #666b59;
  background: rgb(39 40 45 / 88%);
  color: var(--accent-cool);
  box-shadow: 0.125rem 0.125rem 0 #111216;
  pointer-events: auto;
}

.motion-toggle:hover {
  background: #45464d;
  border-color: #c0cb91;
}
</style>
