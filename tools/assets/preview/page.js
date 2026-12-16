// Runs in the browser. `job` is put on the window by index.ts.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const { groups, angles, morphs, hex, zoom, width, height } = window.job;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(width * groups.length * angles.length, height);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.setScissorTest(true);
renderer.shadowMap.enabled = true;
document.body.append(renderer.domElement);
const environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

function material(name) {
  if (name === 'body') return new THREE.MeshStandardMaterial({ color: '#cdbbac', roughness: 0.5, side: THREE.DoubleSide });
  const light = /button|metal|zip|stitch|cord|sole/.test(name);
  const color = new THREE.Color(light ? '#e9e4ea' : hex);
  if (/rib|trim|lining|rubber/.test(name)) color.multiplyScalar(0.75);
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.82, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 color;\nvarying float vLight;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLight = color.r;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vLight;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= vLight * (gl_FrontFacing ? 1.0 : 0.55);');
  };
  return m;
}

let column = 0;
for (const files of groups) {
  const scene = new THREE.Scene();
  scene.environment = environment;
  scene.environmentIntensity = 0.6;
  scene.background = new THREE.Color('#d9d6dc');
  const key = new THREE.DirectionalLight('#fff', 2.2);
  key.position.set(-1.8, 2.6, 2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.006;
  Object.assign(key.shadow.camera, { left: -1.2, right: 1.2, top: 1.9, bottom: -1.2 });
  scene.add(key);
  const turn = new THREE.Group();
  scene.add(turn);
  for (const file of files) {
    const model = (await loader.loadAsync(file)).scene;
    model.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true;
      o.material = material(o.material.name);
      for (const [name, value] of Object.entries(morphs)) {
        const i = o.morphTargetDictionary?.[name];
        if (i !== undefined) o.morphTargetInfluences[i] = value;
      }
    });
    turn.add(model);
  }
  const box = new THREE.Box3().setFromObject(turn);
  const centre = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  let half = Math.max(size.y / 2, (Math.max(size.x, size.z) / 2) * (height / width)) * 1.06;
  if (zoom) [centre.y, half] = zoom;
  const camera = new THREE.PerspectiveCamera(24, width / height, 0.05, 30);
  camera.position.set(0, centre.y, half / Math.tan((Math.PI * 12) / 180) + Math.max(size.x, size.z) / 2);
  camera.lookAt(0, centre.y, 0);
  for (const a of angles) {
    turn.rotation.y = (a * Math.PI) / 180;
    renderer.setViewport(column * width, 0, width, height);
    renderer.setScissor(column * width, 0, width, height);
    renderer.render(scene, camera);
    column++;
  }
}
document.title = 'done';
