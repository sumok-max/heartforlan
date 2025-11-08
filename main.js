import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x73b6ff, 40, 160);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 300);
const cameraOffset = new THREE.Vector3(0, 12, -14);

const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
scene.add(ambientLight);

const sun = new THREE.DirectionalLight(0xffffff, 0.8);
sun.position.set(-10, 20, -10);
sun.castShadow = true;
scene.add(sun);

const hemi = new THREE.HemisphereLight(0x87ceeb, 0x1f4d2b, 0.4);
scene.add(hemi);

const STAGE_LANES = 12;
const LANE_DEPTH = 4;
const HALF_ROAD_WIDTH = 10;
const LANE_TYPES = ['safe', 'road'];
const playerSize = new THREE.Vector3(1.2, 1.2, 1.2);

const lanePool = [];
const objectPool = [];
const lanes = [];

let player;
let playerTargetZ = 0;
let isMoving = false;
let maxLaneReached = 0;
let currentStage = 1;
let gameOver = false;

const stageLabel = document.getElementById('stageLabel');
const message = document.getElementById('message');

const loader = new THREE.TextureLoader();
loader.crossOrigin = 'anonymous';
const grassTexture = loader.load('https://images.unsplash.com/photo-1523419409543-0c1df022bdd4?auto=format&fit=crop&w=600&q=60');
grassTexture.wrapS = grassTexture.wrapT = THREE.RepeatWrapping;
grassTexture.encoding = THREE.sRGBEncoding;
const asphaltTexture = loader.load('https://images.unsplash.com/photo-1563225405-aa3e71716952?auto=format&fit=crop&w=800&q=60');
asphaltTexture.wrapS = asphaltTexture.wrapT = THREE.RepeatWrapping;
asphaltTexture.encoding = THREE.sRGBEncoding;

const baseMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff });

function borrowLane() {
  return lanePool.pop() || new THREE.Group();
}

function recycleLane(lane) {
  lane.children.forEach(child => {
    if (child.userData?.isVehicle) {
      child.visible = false;
      objectPool.push(child);
    }
  });
  lane.clear();
  lanePool.push(lane);
}

function borrowVehicle() {
  const box = objectPool.pop();
  if (box) {
    box.visible = true;
    return box;
  }
  const geometry = new THREE.BoxGeometry(2, 1, 3);
  const material = new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(Math.random(), 0.6, 0.5) });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.isVehicle = true;
  return mesh;
}

function createPlayer() {
  const geometry = new THREE.BoxGeometry(playerSize.x, playerSize.y, playerSize.z);
  const material = new THREE.MeshStandardMaterial({ color: 0xffc857 });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.position.set(0, playerSize.y / 2, 0);
  return mesh;
}

function createLane(index) {
  const lane = borrowLane();
  lane.userData.index = index;
  const z = index * LANE_DEPTH;
  lane.position.set(0, 0, z);

  const stage = Math.floor(index / STAGE_LANES) + 1;
  const type = index <= 1 ? 'safe' : LANE_TYPES[(index + stage) % LANE_TYPES.length];

  const planeGeo = new THREE.BoxGeometry(HALF_ROAD_WIDTH * 2, 0.4, LANE_DEPTH);
  const texture = type === 'road' ? asphaltTexture : grassTexture;
  texture.repeat.set(HALF_ROAD_WIDTH / 4, 1);
  const material = baseMaterial.clone();
  material.map = texture;
  material.color.set(type === 'road' ? 0x5b5b5b : 0x3fb673);
  material.map.needsUpdate = true;
  const ground = new THREE.Mesh(planeGeo, material);
  ground.receiveShadow = true;
  lane.add(ground);

  if (type === 'road') {
    const vehicleCount = 2 + Math.floor(Math.random() * 2);
    const direction = Math.random() > 0.5 ? 1 : -1;
    const speed = 1.2 + (stage - 1) * 0.12 + Math.random() * 0.18;
    for (let i = 0; i < vehicleCount; i++) {
      const car = borrowVehicle();
      car.position.set((Math.random() * HALF_ROAD_WIDTH * direction), 0.5, 0);
      car.userData = {
        ...car.userData,
        direction,
        speed,
        laneIndex: index
      };
      lane.add(car);
    }
  }
  scene.add(lane);
  lanes.push(lane);
}

function generateInitialLanes() {
  for (let i = 0; i < 30; i++) {
    createLane(i);
  }
}

function removePassedLanes() {
  const minIndex = Math.floor(player.position.z / LANE_DEPTH) - 5;
  while (lanes.length && lanes[0].userData.index < minIndex) {
    const lane = lanes.shift();
    scene.remove(lane);
    recycleLane(lane);
  }
}

function ensureFutureLanes() {
  const maxIndex = lanes.length ? lanes[lanes.length - 1].userData.index : 0;
  const targetIndex = Math.floor(player.position.z / LANE_DEPTH) + 40;
  for (let i = maxIndex + 1; i <= targetIndex; i++) {
    createLane(i);
  }
}

function showMessage(text) {
  if (!message) return;
  message.textContent = text;
  message.classList.add('show');
  setTimeout(() => {
    message.classList.remove('show');
  }, 1600);
}

function updateStageUI() {
  if (!stageLabel) return;
  stageLabel.textContent = `스테이지 ${currentStage}`;
}

function resetGame() {
  lanes.splice(0).forEach(lane => {
    scene.remove(lane);
    recycleLane(lane);
  });
  maxLaneReached = 0;
  currentStage = 1;
  updateStageUI();
  player.position.set(0, playerSize.y / 2, 0);
  playerTargetZ = 0;
  gameOver = false;
  generateInitialLanes();
}

function init() {
  player = createPlayer();
  scene.add(player);
  generateInitialLanes();
  updateStageUI();
  render();
}

function handleAdvance() {
  if (gameOver || isMoving) return;
  isMoving = true;
  playerTargetZ += LANE_DEPTH;
}

function checkForStageMilestone(laneIndex) {
  if (laneIndex > maxLaneReached) {
    maxLaneReached = laneIndex;
    const newStage = Math.floor(maxLaneReached / STAGE_LANES) + 1;
    if (newStage > currentStage) {
      const clearedStage = currentStage;
      currentStage = newStage;
      updateStageUI();
      showMessage(`스테이지 ${clearedStage} 클리어! 축하해요!`);
    }
  }
}

function triggerGameOver() {
  if (gameOver) return;
  gameOver = true;
  showMessage('앗! 차에 부딪혔어요. 다시 시작!');
  setTimeout(() => {
    resetGame();
  }, 1500);
}

const clock = new THREE.Clock();

function update(delta) {
  const damping = 10;
  const diff = playerTargetZ - player.position.z;
  if (Math.abs(diff) > 0.01) {
    player.position.z += Math.sign(diff) * Math.min(Math.abs(diff), delta * damping * LANE_DEPTH);
    if (Math.abs(playerTargetZ - player.position.z) < 0.02) {
      player.position.z = playerTargetZ;
    }
  } else if (isMoving) {
    player.position.z = playerTargetZ;
    isMoving = false;
    const laneIndex = Math.round(player.position.z / LANE_DEPTH);
    checkForStageMilestone(laneIndex);
  }

  const cameraTarget = player.position.clone().add(cameraOffset);
  camera.position.lerp(cameraTarget, 0.1);
  camera.lookAt(player.position.x, player.position.y + 2, player.position.z + 6);

  const playerLane = Math.round(player.position.z / LANE_DEPTH);
  const playerX = player.position.x;

  lanes.forEach(lane => {
    lane.children.forEach(child => {
      if (!child.userData?.isVehicle) return;
      child.position.x += child.userData.direction * child.userData.speed * delta * 4;
      if (Math.abs(child.position.x) > HALF_ROAD_WIDTH + 4) {
        child.position.x = -Math.sign(child.userData.direction) * (HALF_ROAD_WIDTH + 2);
      }
      if (!gameOver && lane.userData.index === playerLane) {
        const dx = Math.abs(child.position.x - playerX);
        if (dx < 1.4) {
          triggerGameOver();
        }
      }
    });
  });

  removePassedLanes();
  ensureFutureLanes();
}

function render() {
  requestAnimationFrame(render);
  const delta = clock.getDelta();
  update(delta);
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
});

window.addEventListener('pointerdown', handleAdvance, { passive: true });

init();
