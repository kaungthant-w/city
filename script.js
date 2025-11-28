// --- CONFIGURATION ---
const CONFIG = {
	gridSize: 8,       // 8x8 blocks
	blockSize: 60,     // Size of one city block
	roadWidth: 14,     // Width of the road
	sidewalkWidth: 3,  // Width of sidewalk
	carSpeed: 0.4,
	pedestrianSpeed: 0.1,
	trafficLightDuration: 300 // Frames
};

// --- SCENE SETUP ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87CEEB);
scene.fog = new THREE.Fog(0x87CEEB, 100, 400);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 15, 25);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.maxPolarAngle = Math.PI / 2 - 0.1;

// --- KEYBOARD CONTROLS ---
const keyState = {};
window.addEventListener('keydown', (e) => { keyState[e.code] = true; });
window.addEventListener('keyup', (e) => { keyState[e.code] = false; });

// --- MOBILE CONTROLS ---
if ('ontouchstart' in window || window.innerWidth < 768) {
    document.getElementById('mobile-controls').style.display = 'block';
    const buttons = {
        'up-btn': 'ArrowUp',
        'left-btn': 'ArrowLeft',
        'right-btn': 'ArrowRight',
        'down-btn': 'ArrowDown',
        'space-btn': 'Space',
        'shift-btn': 'ShiftLeft',
        'f-btn': 'KeyF'
    };
    for (let id in buttons) {
        const btn = document.getElementById(id);
        btn.addEventListener('touchstart', (e) => { e.preventDefault(); keyState[buttons[id]] = true; });
        btn.addEventListener('touchend', (e) => { e.preventDefault(); keyState[buttons[id]] = false; });
        // Also mouse for testing
        btn.addEventListener('mousedown', () => keyState[buttons[id]] = true);
        btn.addEventListener('mouseup', () => keyState[buttons[id]] = false);
        btn.addEventListener('mouseleave', () => keyState[buttons[id]] = false);
    }
}

// --- LIGHTING ---
const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
dirLight.position.set(100, 200, 50);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
dirLight.shadow.camera.left = -300;
dirLight.shadow.camera.right = 300;
dirLight.shadow.camera.top = 300;
dirLight.shadow.camera.bottom = -300;
scene.add(dirLight);

// --- MATERIALS ---
const materials = {
	asphalt: new THREE.MeshLambertMaterial({ color: 0x333333 }),
	concrete: new THREE.MeshLambertMaterial({ color: 0x999999 }),
	grass: new THREE.MeshLambertMaterial({ color: 0x3b8c3b }),
	building: [
		new THREE.MeshLambertMaterial({ color: 0x8c8c8c }), // Grey
		new THREE.MeshLambertMaterial({ color: 0xa89f91 }), // Beige
		new THREE.MeshLambertMaterial({ color: 0x6b7c8c }), // Blue-ish
	],
	window: new THREE.MeshLambertMaterial({ color: 0xadd8e6, emissive: 0x111111 }),
	treeTrunk: new THREE.MeshLambertMaterial({ color: 0x5c4033 }),
	treeLeaves: new THREE.MeshLambertMaterial({ color: 0x228b22 }),
	car: [
		new THREE.MeshLambertMaterial({ color: 0xff0000 }),
		new THREE.MeshLambertMaterial({ color: 0x0000ff }),
		new THREE.MeshLambertMaterial({ color: 0xffffff }),
		new THREE.MeshLambertMaterial({ color: 0x333333 })
	],
	skin: new THREE.MeshLambertMaterial({ color: 0xffccaa }),
	shirt: [
		new THREE.MeshLambertMaterial({ color: 0xff5555 }),
		new THREE.MeshLambertMaterial({ color: 0x55ff55 }),
		new THREE.MeshLambertMaterial({ color: 0x5555ff }),
		new THREE.MeshLambertMaterial({ color: 0xffff55 })
	],
	pants: new THREE.MeshLambertMaterial({ color: 0x333366 })
};

// --- SUPERMAN MATERIALS ---
materials.superman = {
	blue: new THREE.MeshLambertMaterial({ color: 0x0044aa }), // Suit Blue
	red: new THREE.MeshLambertMaterial({ color: 0xcc0000 }),  // Cape/Boots Red
	yellow: new THREE.MeshLambertMaterial({ color: 0xffcc00 }), // Belt/Shield Yellow
	flesh: materials.skin,
	hair: new THREE.MeshLambertMaterial({ color: 0x111111 }),
	white: new THREE.MeshBasicMaterial({ color: 0xffffff }), // Eyes/Teeth
	black: new THREE.MeshBasicMaterial({ color: 0x000000 }), // Pupils
	darkRed: new THREE.MeshLambertMaterial({ color: 0x440000 }), // Mouth interior
	blackSuit: new THREE.MeshLambertMaterial({ color: 0x111111 }), // Black Suit
	silver: new THREE.MeshPhongMaterial({ color: 0xcccccc, shininess: 80 }) // Weapons
};

// --- HELPERS ---
function createBox(w, h, d, colorOrMaterial, x, y, z) {
	const geo = new THREE.BoxGeometry(w, h, d);
	const mat = colorOrMaterial instanceof THREE.Material ? colorOrMaterial : new THREE.MeshLambertMaterial({ color: colorOrMaterial });
	const mesh = new THREE.Mesh(geo, mat);
	mesh.position.set(x, y, z);
	return mesh;
}

// --- GLOBAL ARRAYS ---
const buildingColliders = []; // Store building data for collision
const hearts = []; // Store collectible hearts
const weapons = []; // Store collectible weapons
const attackers = []; // Enemies
let deadEnemiesCount = 0;
let blackSupermanSpawned = false;

// --- CITY GENERATION ---
const cityGroup = new THREE.Group();
scene.add(cityGroup);

const intersections = [];
const roads = [];

function generateCity() {
	const offset = (CONFIG.gridSize * CONFIG.blockSize) / 2;

	// Ground Plane
	const ground = new THREE.Mesh(
		new THREE.PlaneGeometry(1000, 1000),
		new THREE.MeshLambertMaterial({ color: 0x2e2e2e })
	);
	ground.rotation.x = -Math.PI / 2;
	ground.position.y = -0.1;
	scene.add(ground);

	for (let x = 0; x < CONFIG.gridSize; x++) {
		for (let z = 0; z < CONFIG.gridSize; z++) {
			const posX = x * CONFIG.blockSize - offset;
			const posZ = z * CONFIG.blockSize - offset;

			createBlock(posX, posZ, x, z);
		}
	}

	// Road Network
	for (let x = 0; x <= CONFIG.gridSize; x++) {
		const roadX = x * CONFIG.blockSize - offset - (CONFIG.blockSize / 2);
		roads.push({ axis: 'z', x: roadX, min: -offset - CONFIG.blockSize / 2, max: offset + CONFIG.blockSize / 2 });
	}
	for (let z = 0; z <= CONFIG.gridSize; z++) {
		const roadZ = z * CONFIG.blockSize - offset - (CONFIG.blockSize / 2);
		roads.push({ axis: 'x', z: roadZ, min: -offset - CONFIG.blockSize / 2, max: offset + CONFIG.blockSize / 2 });
	}

	// Intersections
	for (let x = 0; x <= CONFIG.gridSize; x++) {
		for (let z = 0; z <= CONFIG.gridSize; z++) {
			const ix = x * CONFIG.blockSize - offset - (CONFIG.blockSize / 2);
			const iz = z * CONFIG.blockSize - offset - (CONFIG.blockSize / 2);
			createIntersection(ix, iz);
		}
	}

	// Spawn initial collectibles
	for (let i = 0; i < 10; i++) spawnHeart();
	for (let i = 0; i < 5; i++) spawnWeapon();
}

function createBlock(x, z, gridX, gridZ) {
	const size = CONFIG.blockSize - CONFIG.roadWidth;
	const sidewalk = createBox(size, 0.5, size, materials.concrete, x, 0.25, z);
	sidewalk.receiveShadow = true;
	cityGroup.add(sidewalk);

	const isPark = Math.random() < 0.2 || (gridX === 4 && gridZ === 4);

	if (isPark) {
		createPark(x, z, size);
	} else {
		createBuildingsInBlock(x, z, size);
	}
	createRoadMarkings(x, z, CONFIG.blockSize, CONFIG.roadWidth);
}

function createBuildingsInBlock(x, z, size) {
	const subdivisions = Math.floor(Math.random() * 2) + 1;
	const subSize = (size - 2) / subdivisions;

	for (let i = 0; i < subdivisions; i++) {
		for (let j = 0; j < subdivisions; j++) {
			const bx = x - size / 2 + subSize / 2 + 1 + (i * subSize);
			const bz = z - size / 2 + subSize / 2 + 1 + (j * subSize);

			const height = Math.random() * 40 + 10 + (Math.random() > 0.9 ? 40 : 0);
			const matIndex = Math.floor(Math.random() * materials.building.length);

			const building = createBox(subSize - 1, height, subSize - 1, materials.building[matIndex], bx, height / 2 + 0.5, bz);
			building.castShadow = true;
			building.receiveShadow = true;
			cityGroup.add(building);

			buildingColliders.push({
				minX: bx - (subSize - 1) / 2,
				maxX: bx + (subSize - 1) / 2,
				minZ: bz - (subSize - 1) / 2,
				maxZ: bz + (subSize - 1) / 2,
				height: height
			});

			// Add Windows
			const winCountX = Math.floor(subSize / 4);
			const winCountY = Math.floor(height / 4);
			if (winCountX > 0 && winCountY > 0) {
				const winGeo = new THREE.PlaneGeometry(1.5, 2);
				for (let wx = 0; wx < winCountX; wx++) {
					for (let wy = 0; wy < winCountY; wy++) {
						const winY = (wy * 4) + 2 - height / 2;
						const offset = (wx * 4) - ((subSize - 1) / 2) + 2;
						const w1 = new THREE.Mesh(winGeo, materials.window); w1.position.set(offset, winY, (subSize - 1) / 2 + 0.1); building.add(w1);
						const w2 = new THREE.Mesh(winGeo, materials.window); w2.position.set(offset, winY, -(subSize - 1) / 2 - 0.1); w2.rotation.y = Math.PI; building.add(w2);
						const w3 = new THREE.Mesh(winGeo, materials.window); w3.position.set((subSize - 1) / 2 + 0.1, winY, offset); w3.rotation.y = Math.PI / 2; building.add(w3);
						const w4 = new THREE.Mesh(winGeo, materials.window); w4.position.set(-(subSize - 1) / 2 - 0.1, winY, offset); w4.rotation.y = -Math.PI / 2; building.add(w4);
					}
				}
			}
			const ac = createBox(2, 2, 2, 0x555555, 0, height / 2 + 1, 0);
			building.add(ac);
		}
	}
}

function createPark(x, z, size) {
	const grass = createBox(size - 1, 0.2, size - 1, materials.grass, x, 0.6, z);
	grass.receiveShadow = true;
	cityGroup.add(grass);
	const treeCount = 5;
	for (let i = 0; i < treeCount; i++) {
		const tx = x + (Math.random() * size - size / 2) * 0.8;
		const tz = z + (Math.random() * size - size / 2) * 0.8;
		createTree(tx, 0.7, tz);
	}
	const fountainBase = createBox(6, 1, 6, materials.concrete, x, 1, z); cityGroup.add(fountainBase);
	const water = createBox(4, 0.2, 4, 0x00aaff, x, 1.6, z); cityGroup.add(water);
	createBench(x + 5, 0.7, z + 5, Math.PI / 4);
	createBench(x - 5, 0.7, z - 5, -Math.PI / 4);
}

function createTree(x, y, z) {
	const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.5, 3), materials.treeTrunk);
	trunk.position.set(x, y + 1.5, z); trunk.castShadow = true; cityGroup.add(trunk);
	const leaves = new THREE.Mesh(new THREE.DodecahedronGeometry(2), materials.treeLeaves);
	leaves.position.set(x, y + 4, z); leaves.castShadow = true; cityGroup.add(leaves);
}

function createBench(x, y, z, rot) {
	const bench = new THREE.Group();
	const seat = createBox(3, 0.2, 1, 0x5c4033, 0, 0.5, 0);
	const leg1 = createBox(0.2, 0.5, 1, 0x333333, -1.2, 0.25, 0);
	const leg2 = createBox(0.2, 0.5, 1, 0x333333, 1.2, 0.25, 0);
	bench.add(seat, leg1, leg2);
	bench.position.set(x, y, z); bench.rotation.y = rot; cityGroup.add(bench);
}

function createRoadMarkings(bx, bz, fullSize, roadW) {
	const lampOffset = (fullSize - roadW) / 2;
	createStreetLamp(bx + lampOffset, 0.5, bz + lampOffset); createStreetLamp(bx - lampOffset, 0.5, bz - lampOffset);
	createStreetLamp(bx + lampOffset, 0.5, bz - lampOffset); createStreetLamp(bx - lampOffset, 0.5, bz + lampOffset);
}

function createStreetLamp(x, y, z) {
	const pole = createBox(0.3, 6, 0.3, 0x222222, x, y + 3, z);
	const arm = createBox(2, 0.3, 0.3, 0x222222, x + 0.5, y + 5.8, z);
	const bulb = createBox(0.5, 0.2, 0.5, 0xffffaa, x + 1.2, y + 5.6, z);
	cityGroup.add(pole, arm, bulb);
}

function createIntersection(x, z) {
	const lightGroup = new THREE.Group();
	lightGroup.position.set(x, 0, z);
	scene.add(lightGroup);
	const p1 = createTrafficLightMesh(3, 3, 0); p1.rotation.y = Math.PI; lightGroup.add(p1);
	const p2 = createTrafficLightMesh(-3, -3, Math.PI); lightGroup.add(p2);
	const p3 = createTrafficLightMesh(3, -3, -Math.PI / 2); p3.rotation.y = -Math.PI / 2; lightGroup.add(p3);
	const p4 = createTrafficLightMesh(-3, 3, Math.PI / 2); p4.rotation.y = Math.PI / 2; lightGroup.add(p4);
	intersections.push({ x: x, z: z, lightsNS: [p1, p2], lightsEW: [p3, p4], state: 0, timer: 0 });
}

function createTrafficLightMesh(x, z) {
	const pole = createBox(0.2, 5, 0.2, 0x333333, x, 2.5, z);
	const box = createBox(0.8, 1.5, 0.5, 0x222222, x, 5, z);
	const red = createBox(0.4, 0.4, 0.1, 0x330000, x, 5.4, z + 0.25);
	const yellow = createBox(0.4, 0.4, 0.1, 0x333300, x, 5.0, z + 0.25);
	const green = createBox(0.4, 0.4, 0.1, 0x003300, x, 4.6, z + 0.25);
	const group = new THREE.Group(); group.add(pole, box, red, yellow, green);
	group.userData = { redMat: red.material.clone(), yellowMat: yellow.material.clone(), greenMat: green.material.clone() };
	red.material = group.userData.redMat; yellow.material = group.userData.yellowMat; green.material = group.userData.greenMat;
	return group;
}

// --- COLLECTIBLES: HEART & WEAPONS ---
class Collectible {
	constructor(type) {
		this.type = type; // 'heart', 'knife', 'spear'
		this.mesh = new THREE.Group();

		if (type === 'heart') {
			const geo = new THREE.IcosahedronGeometry(0.5);
			const mat = new THREE.MeshPhongMaterial({ color: 0xff0000, emissive: 0x550000, shininess: 100 });
			this.mesh.add(new THREE.Mesh(geo, mat));
		} else if (type === 'knife') {
			const handle = createBox(0.1, 0.4, 0.1, 0x5c4033, 0, 0, 0);
			const blade = createBox(0.15, 0.6, 0.05, materials.superman.silver, 0, 0.5, 0);
			this.mesh.add(handle, blade);
			this.mesh.rotation.x = Math.PI / 4;
		} else if (type === 'spear') {
			const shaft = createBox(0.05, 2.0, 0.05, 0x5c4033, 0, 0, 0);
			const tip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.4, 8), materials.superman.silver);
			tip.position.y = 1.1;
			this.mesh.add(shaft, tip);
			this.mesh.rotation.z = Math.PI / 4;
		}

		const road = roads[Math.floor(Math.random() * roads.length)];
		if (Math.random() > 0.5) this.mesh.position.set(road.x, 1.5, Math.random() * 800 - 400);
		else this.mesh.position.set(Math.random() * 800 - 400, 1.5, road.z);

		scene.add(this.mesh);
		this.offset = Math.random() * 100;
	}
	update(time) {
		this.mesh.position.y = 1.5 + Math.sin(time * 3 + this.offset) * 0.3;
		this.mesh.rotation.y += 0.02;
	}
}

function spawnHeart() { hearts.push(new Collectible('heart')); }
function spawnWeapon() {
	const type = Math.random() > 0.5 ? 'knife' : 'spear';
	weapons.push(new Collectible(type));
}

// --- TRAFFIC SYSTEM ---
const cars = [];
class Car {
	constructor() {
		this.mesh = new THREE.Group();
		const color = materials.car[Math.floor(Math.random() * materials.car.length)];
		// Chassis
		this.mesh.add(createBox(2, 0.8, 4, color, 0, 0.6, 0));
		// Cabin
		this.mesh.add(createBox(1.8, 0.6, 2, 0x111111, 0, 1.3, -0.2));
		// Wheels
		this.mesh.add(createBox(0.4, 0.4, 0.8, 0x111111, 1, 0.2, 1.2), createBox(0.4, 0.4, 0.8, 0x111111, -1, 0.2, 1.2), createBox(0.4, 0.4, 0.8, 0x111111, 1, 0.2, -1.2), createBox(0.4, 0.4, 0.8, 0x111111, -1, 0.2, -1.2));
		// Lights
		this.mesh.add(createBox(0.4, 0.2, 0.1, 0xffffaa, 0.6, 0.6, -2.05), createBox(0.4, 0.2, 0.1, 0xffffaa, -0.6, 0.6, -2.05), createBox(0.4, 0.2, 0.1, 0xff0000, 0.6, 0.6, 2.05), createBox(0.4, 0.2, 0.1, 0xff0000, -0.6, 0.6, 2.05));

		this.mesh.castShadow = true;
		scene.add(this.mesh);
		this.reset();
	}
	reset() {
		const road = roads[Math.floor(Math.random() * roads.length)];
		const laneOffset = 3.5;
		if (road.axis === 'z') {
			this.dir = Math.random() > 0.5 ? 1 : -1;
			this.mesh.position.set(road.x + (this.dir * laneOffset), 0, Math.random() * 800 - 400);
			this.mesh.rotation.y = this.dir === 1 ? 0 : Math.PI;
			this.axis = 'z';
		} else {
			this.dir = Math.random() > 0.5 ? 1 : -1;
			this.mesh.position.set(Math.random() * 800 - 400, 0, road.z - (this.dir * laneOffset));
			this.mesh.rotation.y = this.dir === 1 ? -Math.PI / 2 : Math.PI / 2;
			this.axis = 'x';
		}
		this.speed = 0;
	}
	update() {
		let stop = false;
		for (let inter of intersections) {
			let dist = 0;
			let approaching = false;
			if (this.axis === 'z') {
				dist = (inter.z - this.mesh.position.z) * this.dir;
				if (Math.abs(this.mesh.position.x - inter.x) < 5 && dist > 0 && dist < 30) approaching = true;
				if (approaching && (inter.state !== 0 && inter.state !== 1)) stop = true;
			} else {
				dist = (inter.x - this.mesh.position.x) * this.dir;
				if (Math.abs(this.mesh.position.z - inter.z) < 5 && dist > 0 && dist < 30) approaching = true;
				if (approaching && (inter.state !== 2 && inter.state !== 3)) stop = true;
			}
		}
		const targetSpeed = stop ? 0 : CONFIG.carSpeed;
		this.speed = THREE.MathUtils.lerp(this.speed, targetSpeed, 0.05);
		if (this.axis === 'z') this.mesh.position.z += this.speed * this.dir; else this.mesh.position.x += this.speed * this.dir;
		if (Math.abs(this.mesh.position.x) > 450 || Math.abs(this.mesh.position.z) > 450) this.reset();
	}
}

// --- ATTACKER SYSTEM ---
class Attacker {
	constructor(x, z, isBlackSuperman = false) {
		this.mesh = new THREE.Group();
		this.isFlyingType = isBlackSuperman;
		this.alive = true;

		// Material selection
		const m = isBlackSuperman ? {
			skin: materials.skin,
			shirt: materials.superman.blackSuit, // All Black
			pants: materials.superman.blackSuit
		} : {
			skin: materials.skin,
			shirt: new THREE.MeshLambertMaterial({ color: 0x222222 }), // Dark Grey
			pants: new THREE.MeshLambertMaterial({ color: 0x550000 })  // Dark Red
		};

		// Head
		this.mesh.add(createBox(0.3, 0.3, 0.3, m.skin, 0, 1.65, 0));
		// Body
		this.mesh.add(createBox(0.45, 0.6, 0.25, m.shirt, 0, 1.2, 0));
		// Legs
		this.legL = createBox(0.16, 0.7, 0.16, m.pants, -0.11, 0.5, 0);
		this.legR = createBox(0.16, 0.7, 0.16, m.pants, 0.11, 0.5, 0);
		// Arms
		this.armL = createBox(0.12, 0.6, 0.12, m.shirt, -0.32, 1.2, 0);
		this.armR = createBox(0.12, 0.6, 0.12, m.shirt, 0.32, 1.2, 0);

		this.mesh.add(this.legL, this.legR, this.armL, this.armR);

		if (isBlackSuperman) {
			// Add Cape for Black Superman
			const capeGeo = new THREE.PlaneGeometry(0.6, 1.2); capeGeo.translate(0, -0.6, 0);
			const cape = new THREE.Mesh(capeGeo, new THREE.MeshLambertMaterial({ color: 0x111111, side: THREE.DoubleSide }));
			cape.position.set(0, 1.7, -0.15); cape.rotation.x = 0.5;
			this.mesh.add(cape);
		}

		this.mesh.castShadow = true;
		this.mesh.position.set(x, isBlackSuperman ? 10 : 0, z);
		scene.add(this.mesh);

		this.walkOffset = Math.random() * 100;
		this.speed = 0.15 + Math.random() * 0.05;
	}

	update(time, targetPos) {
		if (!this.alive) return;

		// Chase Logic
		const dir = new THREE.Vector3().subVectors(targetPos, this.mesh.position);

		if (this.isFlyingType) {
			// Fly towards player in 3D
			dir.normalize();
		} else {
			// Walk on ground
			dir.y = 0;
			dir.normalize();
		}

		this.mesh.position.addScaledVector(dir, this.speed);
		this.mesh.lookAt(targetPos);

		// Animation
		const speed = 15;
		if (this.isFlyingType) {
			// Flying pose (Horizontal)
			this.mesh.rotation.x = Math.PI / 2; // Prone
			this.armL.rotation.x = Math.PI;
			this.armR.rotation.x = Math.PI;
			this.legL.rotation.x = 0; this.legR.rotation.x = 0;
		} else {
			// Walking pose
			this.mesh.rotation.x = 0;
			this.legL.rotation.x = Math.sin(time * speed + this.walkOffset) * 0.8;
			this.legR.rotation.x = Math.sin(time * speed + this.walkOffset + Math.PI) * 0.8;
			this.armL.rotation.x = Math.sin(time * speed + this.walkOffset + Math.PI) * 0.8;
			this.armR.rotation.x = Math.sin(time * speed + this.walkOffset) * 0.8;
		}
	}

	die() {
		this.alive = false;
		scene.remove(this.mesh);
	}
}

function spawnAttackerGroup(count, isBlack = false) {
	const rx = (Math.random() - 0.5) * CONFIG.gridSize * CONFIG.blockSize;
	const rz = (Math.random() - 0.5) * CONFIG.gridSize * CONFIG.blockSize;
	for (let i = 0; i < count; i++) {
		const ox = (Math.random() - 0.5) * 10;
		const oz = (Math.random() - 0.5) * 10;
		attackers.push(new Attacker(rx + ox, rz + oz, isBlack));
	}
}

// --- SUPERMAN ---
class Superman {
	constructor() {
		this.mesh = new THREE.Group();
		this.model = new THREE.Group();
		this.mesh.add(this.model);

		this.health = 5;
		this.maxHealth = 5;
		this.invincibleUntil = 0;
		this.weapon = null; // 'knife', 'spear', null
		this.attackCooldown = 0;

		this.isFlying = false; // New state
		this.yVelocity = 0; // Gravity

		this.buildModel();
		this.mesh.castShadow = true;
		scene.add(this.mesh);
		this.mesh.position.set(0, 0.1, 0);
	}

	buildModel() {
		const m = materials.superman;
		const torso = createBox(0.5, 0.6, 0.3, m.blue, 0, 1.4, 0); this.model.add(torso);
		const trunks = createBox(0.51, 0.25, 0.31, m.red, 0, 1.0, 0); this.model.add(trunks);
		const belt = createBox(0.52, 0.08, 0.32, m.yellow, 0, 1.15, 0); this.model.add(belt);

		this.headGroup = new THREE.Group(); this.headGroup.position.set(0, 1.9, 0); this.model.add(this.headGroup);
		this.headGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.35, 0.3), m.flesh));
		this.headGroup.add(createBox(0.32, 0.1, 0.32, m.hair, 0, 0.2, 0)); // Hair Top

		// Arms & Legs
		this.legLGroup = new THREE.Group(); this.legLGroup.position.set(-0.15, 1.0, 0);
		this.legLGroup.add(createBox(0.18, 0.45, 0.18, m.blue, 0, -0.22, 0), createBox(0.18, 0.35, 0.18, m.red, 0, -0.6, 0));
		this.model.add(this.legLGroup);

		this.legRGroup = new THREE.Group(); this.legRGroup.position.set(0.15, 1.0, 0);
		this.legRGroup.add(createBox(0.18, 0.45, 0.18, m.blue, 0, -0.22, 0), createBox(0.18, 0.35, 0.18, m.red, 0, -0.6, 0));
		this.model.add(this.legRGroup);

		this.armLGroup = new THREE.Group(); this.armLGroup.position.set(-0.35, 1.6, 0);
		this.armLGroup.add(createBox(0.15, 0.55, 0.15, m.blue, 0, -0.25, 0), createBox(0.12, 0.15, 0.12, m.flesh, 0, -0.58, 0));
		this.model.add(this.armLGroup);

		this.armRGroup = new THREE.Group(); this.armRGroup.position.set(0.35, 1.6, 0);
		this.armRGroup.add(createBox(0.15, 0.55, 0.15, m.blue, 0, -0.25, 0), createBox(0.12, 0.15, 0.12, m.flesh, 0, -0.58, 0));
		this.model.add(this.armRGroup);

		// Weapon Holder (Right Hand)
		this.weaponGroup = new THREE.Group();
		this.weaponGroup.position.set(0, -0.6, 0);
		this.armRGroup.add(this.weaponGroup);

		// Cape
		this.capeGroup = new THREE.Group(); this.capeGroup.position.set(0, 1.7, -0.15);
		const capeGeo = new THREE.PlaneGeometry(0.6, 1.2, 5, 10); capeGeo.translate(0, -0.6, 0);
		this.capeMesh = new THREE.Mesh(capeGeo, new THREE.MeshLambertMaterial({ color: 0xcc0000, side: THREE.DoubleSide }));
		this.capeGroup.add(this.capeMesh);
		this.model.add(this.capeGroup);
	}

	equip(type) {
		this.weapon = type;
		// Clear old weapon mesh
		while (this.weaponGroup.children.length > 0) this.weaponGroup.remove(this.weaponGroup.children[0]);

		if (type === 'knife') {
			const blade = createBox(0.1, 0.5, 0.05, materials.superman.silver, 0, 0.25, 0);
			blade.rotation.x = -Math.PI / 2; // Point forward
			this.weaponGroup.add(blade);
		} else if (type === 'spear') {
			const shaft = createBox(0.05, 2.5, 0.05, 0x5c4033, 0, 0, 0);
			shaft.rotation.x = -Math.PI / 2;
			this.weaponGroup.add(shaft);
		}
		document.getElementById('weapon-container').innerText = "လက်နက်: " + (type === 'knife' ? "ဓား" : "လှံ");
	}

	attack() {
		if (this.weapon && Date.now() > this.attackCooldown) {
			this.attackCooldown = Date.now() + 500; // 0.5s cooldown
			// Attack Animation Trigger (Handled in update)
			this.isAttacking = true;
			setTimeout(() => { this.isAttacking = false; }, 300);

			// Hit Detection
			for (let i = attackers.length - 1; i >= 0; i--) {
				const enemy = attackers[i];
				if (enemy.alive && this.mesh.position.distanceTo(enemy.mesh.position) < 3.0) {
					enemy.die();
					attackers.splice(i, 1);
					deadEnemiesCount++;
					document.getElementById('info').innerText = `ရန်သူသေဆုံး: ${deadEnemiesCount} | 'F' နှိပ်၍ တိုက်ခိုက်ပါ`;

					// Spawn Black Supermen Logic
					if (deadEnemiesCount >= 3 && !blackSupermanSpawned) {
						blackSupermanSpawned = true;
						alert("သတိထားပါ! ကောင်းကင်ပျံ ရန်သူများ (Black Superman) ရောက်ရှိလာပါပြီ!");
						spawnAttackerGroup(3, true); // Spawn 3 flying enemies
					}
				}
			}
		}
	}

	takeDamage(time) {
		if (time < this.invincibleUntil) return;
		this.health--;
		this.invincibleUntil = time + 2.0;
		this.updateHealthUI();
	}

	heal() {
		if (this.health < this.maxHealth) {
			this.health++;
			this.updateHealthUI();
		}
	}

	updateHealthUI() {
		let text = "";
		for (let i = 0; i < this.health; i++) text += "❤️";
		if (this.health <= 0) text = "ဂိမ်းပြီးပါပြီ";
		document.getElementById('health-container').innerText = text;
	}

	update(time, keys, cars) {
		const dt = 0.016; // Approx delta time

		// --- INVINCIBILITY & DEATH ---
		if (time < this.invincibleUntil) this.model.visible = Math.floor(time * 10) % 2 === 0;
		else this.model.visible = true;

		if (this.health <= 0) {
			this.model.rotation.x = -Math.PI / 2;
			this.model.position.y = 0.5;
			return;
		}

		// --- INPUTS ---
		if (keys['KeyF']) this.attack();

		// --- CAR COLLISION ---
		for (let car of cars) {
			if (this.mesh.position.distanceTo(car.mesh.position) < 3.0) this.takeDamage(time);
		}

		// --- MOVEMENT VECTORS ---
		let moveX = 0, moveZ = 0;
		const speed = 0.6;
		const flyAscendSpeed = 0.4;
		const flyDescendSpeed = 0.4;

		if (keys['ArrowUp']) moveZ = -speed;
		if (keys['ArrowDown']) moveZ = speed;
		if (keys['ArrowLeft']) moveX = -speed;
		if (keys['ArrowRight']) moveX = speed;

		// --- FLIGHT STATE MANAGEMENT ---
		// If Space is pressed:
		// 1. If on ground, Jump/Takeoff -> Fly
		// 2. If falling, Engage Flight
		// 3. If flying, Ascend
		if (keys['Space']) {
			if (!this.isFlying) {
				this.isFlying = true;
				this.yVelocity = 0.5; // Initial boost
				this.mesh.position.y += 0.5;
			} else {
				this.mesh.position.y += flyAscendSpeed;
			}
		}

		if (keys['ShiftLeft'] || keys['ShiftRight']) {
			if (this.isFlying) {
				this.mesh.position.y -= flyDescendSpeed;
			}
		}

		// --- COLLISION & POSITION UPDATE ---
		// Calculate potential new position
		let nextX = this.mesh.position.x + moveX;
		let nextZ = this.mesh.position.z + moveZ;

		// Check Terrain Height at Next Position
		const groundHeightAtNext = this.getSurfaceHeight(nextX, nextZ);
		const currentY = this.mesh.position.y;

		// Wall Collision Logic:
		// We can move if:
		// 1. We are flying (ignore walls, usually fly over, but simple logic: fly = no clip or strict height check?)
		//    Let's keep simple: If flying and y < groundHeightAtNext, stop (hit wall). If y > height, pass.
		// 2. We are walking and the step up is small (e.g. < 1.0)
		// 3. We are dropping down (currentY > groundHeightAtNext)

		let canMove = true;
		if (currentY < groundHeightAtNext - 0.5) {
			// Trying to walk INTO a building wall or Fly INTO a building
			canMove = false;
		}

		if (canMove) {
			this.mesh.position.x = nextX;
			this.mesh.position.z = nextZ;
		}

		// --- GRAVITY & VERTICAL PHYSICS ---
		const groundHeightAtCurrent = this.getSurfaceHeight(this.mesh.position.x, this.mesh.position.z);

		if (this.isFlying) {
			// Flying Physics (No Gravity)
			this.yVelocity = 0;
			// Landing Logic: If we fly into the ground/roof
			if (this.mesh.position.y <= groundHeightAtCurrent) {
				this.mesh.position.y = groundHeightAtCurrent;
				this.isFlying = false; // Landed
			}
		} else {
			// Walking/Falling Physics (Gravity ON)
			this.yVelocity -= 0.02; // Gravity
			this.mesh.position.y += this.yVelocity;

			// Ground Collision
			if (this.mesh.position.y <= groundHeightAtCurrent) {
				this.mesh.position.y = groundHeightAtCurrent;
				this.yVelocity = 0;
			}
		}

		// Check valid states
		const isMoving = (moveX !== 0 || moveZ !== 0) && canMove;
		const isGrounded = (this.mesh.position.y <= groundHeightAtCurrent + 0.1) && !this.isFlying;

		// --- ROTATION ---
		if (isMoving) {
			const target = this.mesh.position.clone().add(new THREE.Vector3(moveX, 0, moveZ));
			target.y = this.mesh.position.y;
			this.mesh.lookAt(target);
		}

		// --- ANIMATIONS ---
		// Reset parts first
		this.headGroup.rotation.x = 0;

		if (this.isFlying) {
			// FLYING POSE (Prone)
			this.model.rotation.x = Math.PI / 2;
			this.model.position.y = 1.2;
			this.headGroup.rotation.x = -Math.PI / 2.5; // Look up

			this.armLGroup.rotation.x = Math.PI;
			this.armRGroup.rotation.x = Math.PI;
			this.legLGroup.rotation.x = 0; this.legRGroup.rotation.x = 0;

			// Cape
			this.capeGroup.rotation.x = 0.2;

		} else if (!isGrounded) {
			// FALLING POSE (Upright but arms out?)
			this.model.rotation.x = 0;
			this.model.position.y = 0;

			// Flail arms slightly
			this.armLGroup.rotation.x = Math.sin(time * 20) * 0.5 - 0.5;
			this.armRGroup.rotation.x = Math.sin(time * 20 + Math.PI) * 0.5 - 0.5;
			this.legLGroup.rotation.x = 0.2;
			this.legRGroup.rotation.x = 0.2;

		} else {
			// WALKING / IDLE
			this.model.rotation.x = 0;
			this.model.position.y = 0;

			if (isMoving) {
				const runSpeed = 25;
				this.legLGroup.rotation.x = Math.sin(time * runSpeed) * 1.0;
				this.legRGroup.rotation.x = Math.sin(time * runSpeed + Math.PI) * 1.0;
				this.armLGroup.rotation.x = Math.sin(time * runSpeed + Math.PI) * 1.0;
				this.armRGroup.rotation.x = Math.sin(time * runSpeed) * 1.0;
				this.model.position.y = Math.sin(time * runSpeed * 2) * 0.1;
			} else {
				this.legLGroup.rotation.x = 0; this.legRGroup.rotation.x = 0;
				this.armLGroup.rotation.x = 0; this.armRGroup.rotation.x = 0;
				this.model.position.y = 0;
			}
		}

		// Attack Animation Override
		if (this.isAttacking) {
			this.armRGroup.rotation.x = -Math.PI / 2;
			this.armRGroup.rotation.y = Math.sin(time * 30) * 1.0;
		}

		// Cape Vertex Animation
		const positions = this.capeMesh.geometry.attributes.position;
		const capeBaseLift = this.isFlying ? 0.2 : (isMoving ? 0.2 : 0.1);
		this.capeGroup.rotation.x = THREE.MathUtils.lerp(this.capeGroup.rotation.x, capeBaseLift, 0.1);

		const waveSpeed = (isMoving || this.isFlying) ? 20 : 5;
		for (let i = 0; i < positions.count; i++) {
			const y = positions.getY(i);
			const flutter = Math.sin(time * waveSpeed + y * 5) * 0.1;
			positions.setZ(i, flutter);
		}
		positions.needsUpdate = true;

		// Camera Follow
		const offset = camera.position.clone().sub(controls.target);
		controls.target.copy(this.mesh.position);
		camera.position.copy(this.mesh.position).add(offset);
	}

	// Helper for Terrain Height
	getSurfaceHeight(x, z) {
		// Check Building Colliders
		for (let b of buildingColliders) {
			// Padding to ensure we stand ON the roof, not slip off edge immediately pixels away
			// Strict bounds
			if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
				return b.height;
			}
		}
		return 0.1; // Street Level
	}
}

// --- PEDESTRIAN SYSTEM ---
const pedestrians = [];

class Pedestrian {
	constructor() {
		this.mesh = new THREE.Group();
		const head = createBox(0.3, 0.3, 0.3, materials.skin, 0, 1.65, 0);
		const body = createBox(0.4, 0.6, 0.2, materials.shirt[Math.floor(Math.random() * 4)], 0, 1.2, 0);
		this.legL = createBox(0.15, 0.7, 0.15, materials.pants, -0.1, 0.5, 0);
		this.legR = createBox(0.15, 0.7, 0.15, materials.pants, 0.1, 0.5, 0);
		this.armL = createBox(0.1, 0.6, 0.1, materials.skin, -0.28, 1.2, 0);
		this.armR = createBox(0.1, 0.6, 0.1, materials.skin, 0.28, 1.2, 0);
		this.mesh.add(head, body, this.legL, this.legR, this.armL, this.armR);
		this.mesh.castShadow = true;
		scene.add(this.mesh);
		this.reset();
		this.walkOffset = Math.random() * 100;
	}
	reset() {
		const bx = Math.floor(Math.random() * CONFIG.gridSize);
		const bz = Math.floor(Math.random() * CONFIG.gridSize);
		const offset = (CONFIG.gridSize * CONFIG.blockSize) / 2;
		const wx = bx * CONFIG.blockSize - offset;
		const wz = bz * CONFIG.blockSize - offset;
		const side = Math.floor(Math.random() * 4);
		const halfBlock = (CONFIG.blockSize - CONFIG.roadWidth) / 2;
		this.mesh.position.set(wx, 0.35, wz);
		if (side === 0) { this.mesh.position.z += halfBlock; this.dir = new THREE.Vector3(1, 0, 0); }
		else if (side === 1) { this.mesh.position.z -= halfBlock; this.dir = new THREE.Vector3(-1, 0, 0); }
		else if (side === 2) { this.mesh.position.x += halfBlock; this.dir = new THREE.Vector3(0, 0, 1); }
		else { this.mesh.position.x -= halfBlock; this.dir = new THREE.Vector3(0, 0, -1); }
		this.mesh.position.addScaledVector(this.dir, (Math.random() - 0.5) * halfBlock * 2);
		if (side < 2) this.dir.set(1, 0, 0); else this.dir.set(0, 0, 1);
		if (Math.random() > 0.5) this.dir.negate();
		this.mesh.lookAt(this.mesh.position.clone().add(this.dir));
	}
	update(time) {
		this.mesh.position.addScaledVector(this.dir, CONFIG.pedestrianSpeed);
		const speed = 10;
		this.legL.rotation.x = Math.sin(time * speed + this.walkOffset) * 0.5;
		this.legR.rotation.x = Math.sin(time * speed + this.walkOffset + Math.PI) * 0.5;
		this.armL.rotation.x = Math.sin(time * speed + this.walkOffset + Math.PI) * 0.5;
		this.armR.rotation.x = Math.sin(time * speed + this.walkOffset) * 0.5;
		if (Math.abs(this.mesh.position.x) > 400 || Math.abs(this.mesh.position.z) > 400) this.reset();
	}
}

// --- MAIN LOGIC ---
generateCity();
document.getElementById('loading').style.display = 'none';

for (let i = 0; i < 60; i++) cars.push(new Car());
for (let i = 0; i < 50; i++) pedestrians.push(new Pedestrian());
const superman = new Superman();

// Spawn Attackers
for (let i = 0; i < 3; i++) spawnAttackerGroup(2); // 3 groups of 2
for (let i = 0; i < 2; i++) spawnAttackerGroup(5); // 2 groups of 5

// Collectibles Logic Helper
function checkCollectibles(time) {
	// Hearts
	for (let i = hearts.length - 1; i >= 0; i--) {
		hearts[i].update(time);
		if (hearts[i].mesh.position.distanceTo(superman.mesh.position) < 2) {
			superman.heal();
			scene.remove(hearts[i].mesh);
			hearts.splice(i, 1);
			spawnHeart();
		}
	}
	// Weapons
	for (let i = weapons.length - 1; i >= 0; i--) {
		weapons[i].update(time);
		if (weapons[i].mesh.position.distanceTo(superman.mesh.position) < 2) {
			superman.equip(weapons[i].type);
			scene.remove(weapons[i].mesh);
			weapons.splice(i, 1);
			// Respawn weapon after some time?
			setTimeout(spawnWeapon, 10000);
		}
	}
}

function updateTrafficLights() {
	for (let inter of intersections) {
		inter.timer++;
		if (inter.state === 0 && inter.timer > CONFIG.trafficLightDuration) { inter.state = 1; inter.timer = 0; setLights(inter, 0x330000, 0xffff00, 0x003300, 'NS'); }
		else if (inter.state === 1 && inter.timer > 60) { inter.state = 2; inter.timer = 0; setLights(inter, 0xff0000, 0x333300, 0x003300, 'NS'); setLights(inter, 0x330000, 0x333300, 0x00ff00, 'EW'); }
		else if (inter.state === 2 && inter.timer > CONFIG.trafficLightDuration) { inter.state = 3; inter.timer = 0; setLights(inter, 0x330000, 0xffff00, 0x003300, 'EW'); }
		else if (inter.state === 3 && inter.timer > 60) { inter.state = 0; inter.timer = 0; setLights(inter, 0xff0000, 0x333300, 0x003300, 'EW'); setLights(inter, 0x330000, 0x333300, 0x00ff00, 'NS'); }
	}
}

function setLights(inter, r, y, g, axis) {
	const lights = axis === 'NS' ? inter.lightsNS : inter.lightsEW;
	for (let l of lights) {
		l.userData.redMat.color.setHex(r); l.userData.redMat.emissive.setHex(r === 0xff0000 ? 0xff0000 : 0x000000);
		l.userData.yellowMat.color.setHex(y); l.userData.yellowMat.emissive.setHex(y === 0xffff00 ? 0xffff00 : 0x000000);
		l.userData.greenMat.color.setHex(g); l.userData.greenMat.emissive.setHex(g === 0x00ff00 ? 0x00ff00 : 0x000000);
	}
}

for (let inter of intersections) { setLights(inter, 0x330000, 0x333300, 0x00ff00, 'NS'); setLights(inter, 0xff0000, 0x333300, 0x003300, 'EW'); }

// --- ANIMATION LOOP ---
const clock = new THREE.Clock();

function animate() {
	requestAnimationFrame(animate);
	const time = clock.getElapsedTime();

	updateTrafficLights();
	checkCollectibles(time);

	for (let car of cars) car.update();
	for (let ped of pedestrians) ped.update(time);

	// Update Attackers
	for (let attacker of attackers) {
		attacker.update(time, superman.mesh.position);
		if (attacker.alive && attacker.mesh.position.distanceTo(superman.mesh.position) < 1.2) {
			superman.takeDamage(time);
		}
	}

	superman.update(time, keyState, cars);
	controls.update();
	renderer.render(scene, camera);
}

animate();

window.addEventListener('resize', () => {
	camera.aspect = window.innerWidth / window.innerHeight;
	camera.updateProjectionMatrix();
	renderer.setSize(window.innerWidth, window.innerHeight);
});
