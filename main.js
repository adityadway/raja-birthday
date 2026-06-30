// Main JavaScript for Dot Ganga 3D Room

// --- ASSET CONFIGURATION ---
const assets = {
  logo: 'Clients Logos.png',
  nirmaLogo: 'Nirma_University_Logo.png',
  cameraModel: 'camera_model/scene.gltf',
  ringLight: 'ring_light/scene.gltf',
  studioLight: 'studio_light/scene.gltf',
  clapperboard: 'clapperboard/scene.gltf',
  drone: 'drone/scene.gltf',
  images: [
    'WhatsApp Image 2026-06-30 at 12.22.11 AM.jpeg',
    'WhatsApp Image 2026-06-30 at 12.22.13 AM.jpeg',
    'WhatsApp Image 2026-06-30 at 12.22.13 AM (1).jpeg',
    'WhatsApp Image 2026-06-30 at 12.22.13 AM (2).jpeg'
  ]
};

// State Variables
let loadedCount = 0;
const totalAssets = 11; // 1 logo + 1 nirma logo + 1 camera model + 1 ring light + 1 studio light + 1 clapperboard + 1 drone + 4 images
const loadedTextures = {};
let appStarted = false;
let cameraModelMesh = null; // Global reference for rotation animation
let nirmaLogoMesh = null; // 3D floating target logo
let clapperboardMesh = null;
let droneMesh = null;
let scrollingTextTexture = null;
let ringLightMesh = null;
let studioLightMesh = null;
let ringLightSource = null;
let studioLightSource = null;
let ringLightGlowMesh = null;
let studioLightGlowMesh = null;
let ringLightOn = true;
let studioLightOn = true;
let viewfinderMode = false;
const savedCamPosition = new THREE.Vector3();
const savedCamTarget = new THREE.Vector3();

// Three.js instances
let loadingScene, loadingCamera, loadingRenderer, loadingObjects = [];
let roomScene, roomCamera, roomRenderer, roomControls;
let interactiveObjects = []; // For raycasting click-to-zoom
let lights = {};

// --- INITIALIZATION ---
window.addEventListener('DOMContentLoaded', () => {
  initLoadingScene();
  preloadAssets();
  setupUIEventListeners();
});

// Resize handler
window.addEventListener('resize', onWindowResize);

function onWindowResize() {
  // Update loading scene
  if (loadingCamera && loadingRenderer) {
    loadingCamera.aspect = window.innerWidth / window.innerHeight;
    loadingCamera.updateProjectionMatrix();
    loadingRenderer.setSize(window.innerWidth, window.innerHeight);
  }
  
  // Update main room scene
  if (roomCamera && roomRenderer) {
    roomCamera.aspect = window.innerWidth / window.innerHeight;
    roomCamera.updateProjectionMatrix();
    roomRenderer.setSize(window.innerWidth, window.innerHeight);
  }
}

// --- 1. LOADING SCREEN BACKGROUND ---
function initLoadingScene() {
  const canvas = document.getElementById('loading-canvas');
  if (!canvas) return;
  loadingScene = new THREE.Scene();

  loadingCamera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 100);
  loadingCamera.position.z = 8;

  loadingRenderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  loadingRenderer.setSize(window.innerWidth, window.innerHeight);
  loadingRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  // Add ambient & colored lights to loading scene for depth
  const ambient = new THREE.AmbientLight(0xffffff, 0.1);
  loadingScene.add(ambient);

  const redLight = new THREE.PointLight(0xff0055, 2, 20);
  redLight.position.set(-5, 3, 2);
  loadingScene.add(redLight);

  const blueLight = new THREE.PointLight(0x00e5ff, 2, 20);
  blueLight.position.set(5, -3, 2);
  loadingScene.add(blueLight);

  // Simple rendering loop (no floating objects)
  function animateLoading() {
    if (appStarted) return;
    requestAnimationFrame(animateLoading);
    loadingRenderer.render(loadingScene, loadingCamera);
  }

  animateLoading();
}

// --- 2. PRELOAD ASSETS ---
function preloadAssets() {
  const manager = new THREE.LoadingManager();
  const textureLoader = new THREE.TextureLoader(manager);

  manager.onProgress = (url, itemsLoaded, itemsTotal) => {
    const progress = (itemsLoaded / itemsTotal) * 100;
    const progressBar = document.getElementById('progress-bar');
    if (progressBar) progressBar.style.width = `${progress}%`;
  };

  manager.onLoad = () => {
    // Assets Loaded! Mark logo container as ready and auto-start transition after a short delay
    setTimeout(() => {
      const logo = document.getElementById('logo-img');
      if (logo) {
        logo.classList.add('ready');
        // Automatically start the room entrance transition after 1 second
        setTimeout(() => {
          enterRoomFlow();
        }, 1000);
      }
    }, 500);
  };

  // Load logo
  textureLoader.load(assets.logo, (texture) => {
    loadedTextures.logo = texture;
  });

  // Load Nirma University logo
  textureLoader.load(assets.nirmaLogo, (texture) => {
    loadedTextures.nirmaLogo = texture;
  });

  // Load GLTF models
  const gltfLoader = new THREE.GLTFLoader(manager);
  
  // Camera model
  gltfLoader.load(assets.cameraModel, (gltf) => {
    loadedTextures.cameraModel = gltf;
  });

  // Ring light model
  gltfLoader.load(assets.ringLight, (gltf) => {
    loadedTextures.ringLight = gltf;
  });

  // Studio light model
  gltfLoader.load(assets.studioLight, (gltf) => {
    loadedTextures.studioLight = gltf;
  });

  // Clapperboard model
  gltfLoader.load(assets.clapperboard, (gltf) => {
    loadedTextures.clapperboard = gltf;
  });

  // Drone model
  gltfLoader.load(assets.drone, (gltf) => {
    loadedTextures.drone = gltf;
  });

  // Load wall gallery images
  loadedTextures.images = [];
  assets.images.forEach((imgSrc, idx) => {
    textureLoader.load(imgSrc, (texture) => {
      loadedTextures.images[idx] = texture;
    });
  });
}

// --- 3. UI EVENT LISTENERS ---
function setupUIEventListeners() {
  // Setup viewfinder controls
  setupViewfinderControls();

  // Lightbox Close
  document.querySelector('.close-lightbox').addEventListener('click', () => {
    document.getElementById('lightbox').classList.add('hidden');
    // Return controls/camera to default orientation
    gsap.to(roomControls.target, { x: 0, y: 0, z: 0, duration: 1.5, ease: "power2.out" });
  });

  document.querySelector('.lightbox-overlay').addEventListener('click', () => {
    document.getElementById('lightbox').classList.add('hidden');
    gsap.to(roomControls.target, { x: 0, y: 0, z: 0, duration: 1.5, ease: "power2.out" });
  });
}

// --- 4. ENTER ROOM TRANSITION (INTRO ANIMATION) ---
function enterRoomFlow() {
  if (appStarted) return;
  appStarted = true;
  
  // Initialize the main Room Box Environment (initially hidden)
  initRoomScene();
  roomControls.enabled = false;

  const tl = gsap.timeline();

  // Set transform origin of the logo to the right side where the arrow/O is
  gsap.set('#logo-img', { transformOrigin: "80% 48%" });

  // 1. Logo Zoom: Scale the logo up dramatically, zooming directly into the arrow on the right
  tl.to('#logo-img', {
    scale: 55,
    rotation: 6,
    duration: 1.6,
    ease: "power2.inOut"
  });

  // 2. Concurrently fade in the white transition curtain to fully cover the screen in white
  tl.to('#white-transition-curtain', {
    opacity: 1,
    duration: 0.8,
    ease: "power2.in"
  }, "-=0.8");

  // Under the white curtain, switch the elements
  tl.set('#loading-screen', { display: 'none' });
  tl.set('#logo-img', { clearProps: 'all' });
  tl.set('#room-container', { opacity: 1, visibility: 'visible' });

  // Start the room camera zoomed all the way in to look at the blank white center space
  tl.fromTo(roomCamera.position, 
    { x: 0, y: 0, z: 0.5 },
    { z: 8, duration: 2.5, ease: "power2.out" }
  );

  // 3. Reveal Room: Fade out the white curtain to reveal the fully loaded 3D room environment
  tl.to('#white-transition-curtain', {
    opacity: 0,
    duration: 1.8,
    ease: "power2.out",
    onComplete: () => {
      roomControls.enabled = true;
      if (loadingRenderer) loadingRenderer.dispose();
    }
  }, "-=2.2");
}

// --- 5. MAIN 3D ROOM BOX ENVIRONMENT ---
function initRoomScene() {
  const canvas = document.getElementById('room-canvas');
  roomScene = new THREE.Scene();
  roomScene.background = new THREE.Color(0xf1f5f9); // Clean white-slate background

  roomCamera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 100);
  // Default camera placement inside the room, looking towards back wall
  roomCamera.position.set(0, 0, 11); 

  roomRenderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  roomRenderer.setSize(window.innerWidth, window.innerHeight);
  roomRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  roomRenderer.shadowMap.enabled = true;
  roomRenderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // Set up OrbitControls
  roomControls = new THREE.OrbitControls(roomCamera, roomRenderer.domElement);
  roomControls.enableDamping = true;
  roomControls.dampingFactor = 0.05;
  roomControls.maxDistance = 22; // Prevent going outside the larger room box
  roomControls.minDistance = 2;
  roomControls.enablePan = false; // Keep them inside the room center
  roomControls.enabled = false; // Keep disabled during entrance animation

  // CREATE THE MIX ROOM (White walls, blue/red lighting accents)
  const roomSize = 24;
  createRoomShell(roomSize);

  // PLACE THE 4 GALLERY IMAGES
  placeGalleryImages(roomSize);

  // ADD RED & BLUE NEON LIGHTS AND EFFECTS
  addThemeLighting(roomSize);

  // PLACE PEDESTAL AND CAMERA MODEL
  addPedestalAndCameraModel(roomSize);

  // PLACE STUDIO LIGHT PROPS (Ring light & Softbox)
  addStudioProps(roomSize);

  // PLACE FILM CLAPPERBOARD
  addClapperboard(roomSize);

  // PLACE FLYING DRONE
  addDrone(roomSize);

  // PLACE NEON SCROLLING BIRTHDAY TEXT
  addScrollingBirthdayText(roomSize);

  // Setup Raycasting for interactive clicks on images
  setupRaycaster();

  // Animation Loop for Room
  function animateRoom() {
    requestAnimationFrame(animateRoom);
    
    // Update controls if not in viewfinder mode OR if viewfinder eyepiece controls are actively enabled
    if (!viewfinderMode || roomControls.enabled) {
      roomControls.update();
    }

    // Rotate camera model if loaded and not in viewfinder mode
    if (cameraModelMesh && !viewfinderMode) {
      cameraModelMesh.rotation.y += 0.006;
    }

    // Gently animate floating of Nirma logo mesh
    if (nirmaLogoMesh && nirmaLogoMesh.visible) {
      const t = Date.now() * 0.0025;
      nirmaLogoMesh.position.y = -3.55 + Math.sin(t) * 0.08;
      nirmaLogoMesh.rotation.y = Math.sin(t * 0.5) * 0.05;
    }

    // Gently fly drone in every coordinate (3D smooth path)
    if (droneMesh) {
      const time = Date.now() * 0.001;
      
      // Floating coordinates within room bounds (roomSize is 24, boundaries are X: [-10, 10], Y: [-10, 10], Z: [-10, 10])
      const targetX = Math.sin(time * 0.4) * 9.5 + Math.cos(time * 0.15) * 2.0;
      const targetY = Math.sin(time * 0.6) * 4.5 + Math.cos(time * 0.3) * 2.0 + 1.0; // flies higher
      const targetZ = Math.cos(time * 0.35) * 9.5 + Math.sin(time * 0.2) * 1.5;

      // Calculate next time coordinate to find travel direction vector
      const nextTime = time + 0.02;
      const nextX = Math.sin(nextTime * 0.4) * 9.5 + Math.cos(nextTime * 0.15) * 2.0;
      const nextY = Math.sin(nextTime * 0.6) * 4.5 + Math.cos(nextTime * 0.3) * 2.0 + 1.0;
      const nextZ = Math.cos(nextTime * 0.35) * 9.5 + Math.sin(nextTime * 0.2) * 1.5;

      // Update positions
      droneMesh.position.set(targetX, targetY, targetZ);

      // Make the drone look in the direction of flight
      const travelDir = new THREE.Vector3(nextX - targetX, nextY - targetY, nextZ - targetZ).normalize();
      const lookTarget = new THREE.Vector3().copy(droneMesh.position).add(travelDir);
      droneMesh.lookAt(lookTarget);

      // Add a slight banking tilt when turning
      const bankSpeed = Math.sin(time * 0.5);
      droneMesh.rotateZ(bankSpeed * 0.15); // roll tilt

      // Spin propellers/rotors fast!
      droneMesh.traverse((child) => {
        if (child.isMesh && (
          child.name.toLowerCase().includes("rotor") ||
          child.name.toLowerCase().includes("propeller") ||
          child.name.toLowerCase().includes("blade") ||
          child.name.toLowerCase().includes("wing") ||
          child.name.toLowerCase().includes("fan")
        )) {
          child.rotation.y += 0.8; // fast spin
        }
      });
    }

    // Loop text scrolling tape offset (adjusted for mirrored texture coordinates)
    if (scrollingTextTexture) {
      scrollingTextTexture.offset.x += 0.0012;
    }

    roomRenderer.render(roomScene, roomCamera);
  }

  animateRoom();
}

// --- 6. ROOM SHELL DESIGN ---
function createRoomShell(size) {
  // The room consists of 6 custom walls (planes) to allow individual textures and placement
  const half = size / 2;

  // Materials
  // Sleek white matte walls with shadow receiving
  const wallMat = new THREE.MeshStandardMaterial({ 
    color: 0xffffff, 
    roughness: 0.8, 
    metalness: 0.1,
    side: THREE.BackSide 
  });

  // Ceiling and Floor with Logo centered
  // Let's load the logo texture
  const logoTexture = loadedTextures.logo;
  logoTexture.wrapS = THREE.ClampToEdgeWrapping;
  logoTexture.wrapT = THREE.ClampToEdgeWrapping;
  
  // Floor Material - Slightly reflective white with logo in center
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xf3f4f6,
    roughness: 0.2,
    metalness: 0.1,
    side: THREE.BackSide
  });

  // Ceiling Material
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    side: THREE.BackSide
  });

  // Create Room Box
  const roomGeo = new THREE.BoxGeometry(size, size, size);
  // Apply multi-materials: 0: Right, 1: Left, 2: Top (Ceiling), 3: Bottom (Floor), 4: Front, 5: Back
  // We want white walls on sides, and specific ceiling/floor with logo
  const materials = [
    wallMat, // Right
    wallMat, // Left
    ceilingMat, // Ceiling (we will overlay a logo plane instead to keep high resolution and no stretch)
    floorMat, // Floor (we will overlay a logo plane here too)
    wallMat, // Front
    wallMat  // Back
  ];
  
  const roomMesh = new THREE.Mesh(roomGeo, materials);
  roomMesh.position.set(0, 0, 0);
  roomMesh.receiveShadow = true;
  roomScene.add(roomMesh);

  // Overlay Logo on Floor & Ceiling Center (to prevent stretching)
  const aspect = (logoTexture.image && logoTexture.image.height) ? (logoTexture.image.width / logoTexture.image.height) : 2.2;
  const logoHeight = 3.5;
  const logoWidth = logoHeight * aspect;
  const logoGeo = new THREE.PlaneGeometry(logoWidth, logoHeight);
  const logoMat = new THREE.MeshBasicMaterial({
    map: logoTexture,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide
  });

  // Floor Logo Plane
  const floorLogo = new THREE.Mesh(logoGeo, logoMat);
  floorLogo.rotation.x = -Math.PI / 2;
  floorLogo.position.set(0, -half + 0.01, 0); // slightly above floor
  roomScene.add(floorLogo);

  // Ceiling Logo Plane
  const ceilingLogo = new THREE.Mesh(logoGeo, logoMat);
  ceilingLogo.rotation.x = Math.PI / 2;
  ceilingLogo.position.set(0, half - 0.01, 0); // slightly below ceiling
  roomScene.add(ceilingLogo);

  // Add room wall frames (blue and red neon outlines)
  // Corner columns/trims
  const trimMatBlue = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
  const trimMatRed = new THREE.MeshBasicMaterial({ color: 0xff0055 });

  const columnGeo = new THREE.BoxGeometry(0.15, size, 0.15);
  
  // Left Front Corner (Red)
  const col1 = new THREE.Mesh(columnGeo, trimMatRed);
  col1.position.set(-half, 0, half);
  roomScene.add(col1);

  // Right Front Corner (Blue)
  const col2 = new THREE.Mesh(columnGeo, trimMatBlue);
  col2.position.set(half, 0, half);
  roomScene.add(col2);

  // Left Back Corner (Blue)
  const col3 = new THREE.Mesh(columnGeo, trimMatBlue);
  col3.position.set(-half, 0, -half);
  roomScene.add(col3);

  // Right Back Corner (Red)
  const col4 = new THREE.Mesh(columnGeo, trimMatRed);
  col4.position.set(half, 0, -half);
  roomScene.add(col4);

  // Floor & Ceiling outline tubes (horizontal borders)
  const borderGeoH = new THREE.BoxGeometry(size, 0.1, 0.1);
  const borderGeoV = new THREE.BoxGeometry(0.1, 0.1, size);

  // Floor borders (glowing red and blue)
  const floorBorderF = new THREE.Mesh(borderGeoH, trimMatRed);
  floorBorderF.position.set(0, -half, half);
  roomScene.add(floorBorderF);

  const floorBorderB = new THREE.Mesh(borderGeoH, trimMatBlue);
  floorBorderB.position.set(0, -half, -half);
  roomScene.add(floorBorderB);

  const floorBorderL = new THREE.Mesh(borderGeoV, trimMatBlue);
  floorBorderL.position.set(-half, -half, 0);
  roomScene.add(floorBorderL);

  const floorBorderR = new THREE.Mesh(borderGeoV, trimMatRed);
  floorBorderR.position.set(half, -half, 0);
  roomScene.add(floorBorderR);
}

// --- 7. PLACE THE 4 GALLERY IMAGES ---
function placeGalleryImages(roomSize) {
  const half = roomSize / 2;
  
  // Position specifications for 4 walls: Back, Left, Right, Front (rotated facing inwards)
  const wallPlacements = [
    { // Back Wall
      pos: new THREE.Vector3(0, 0.5, -half + 0.1),
      rot: new THREE.Euler(0, 0, 0),
      themeColor: 0x00e5ff // Blue backlit
    },
    { // Left Wall
      pos: new THREE.Vector3(-half + 0.1, 0.5, 0),
      rot: new THREE.Euler(0, Math.PI / 2, 0),
      themeColor: 0xff0055 // Red backlit
    },
    { // Right Wall
      pos: new THREE.Vector3(half - 0.1, 0.5, 0),
      rot: new THREE.Euler(0, -Math.PI / 2, 0),
      themeColor: 0x00e5ff // Blue backlit
    },
    { // Front Wall (behind camera default look position, e.g. looking back)
      pos: new THREE.Vector3(0, 0.5, half - 0.1),
      rot: new THREE.Euler(0, Math.PI, 0),
      themeColor: 0xff0055 // Red backlit
    }
  ];

  loadedTextures.images.forEach((texture, idx) => {
    if (!texture) return;

    const placement = wallPlacements[idx];
    
    // Create image aspect ratio fit
    const aspect = texture.image.width / texture.image.height;
    const height = 4.2;
    const width = height * aspect;

    const frameGroup = new THREE.Group();
    frameGroup.position.copy(placement.pos);
    frameGroup.rotation.copy(placement.rot);

    // 1. Neon Backlight plane (creates glow on the white wall behind it)
    const glowGeo = new THREE.PlaneGeometry(width + 0.8, height + 0.8);
    const glowMat = new THREE.MeshBasicMaterial({
      color: placement.themeColor,
      transparent: true,
      opacity: 0.15,
      side: THREE.DoubleSide
    });
    const glowPlane = new THREE.Mesh(glowGeo, glowMat);
    glowPlane.position.z = -0.05;
    frameGroup.add(glowPlane);

    // 2. Thick elegant frame
    const frameGeo = new THREE.BoxGeometry(width + 0.3, height + 0.3, 0.15);
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a, // dark grey/black slate
      roughness: 0.4,
      metalness: 0.8
    });
    const frame = new THREE.Mesh(frameGeo, frameMat);
    frameGroup.add(frame);

    // 3. Image Plane itself
    const imgGeo = new THREE.PlaneGeometry(width, height);
    const imgMat = new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.3,
      metalness: 0.1
    });
    const imgMesh = new THREE.Mesh(imgGeo, imgMat);
    imgMesh.position.z = 0.09; // Sit slightly forward from frame
    imgMesh.castShadow = true;
    frameGroup.add(imgMesh);

    // Store reference to image file path on the mesh for Lightbox
    imgMesh.userData = { imgSrc: assets.images[idx] };

    // Register mesh for Raycaster
    interactiveObjects.push(imgMesh);

    roomScene.add(frameGroup);
  });
}

// --- 8. THEME LIGHTING (BLUE AND RED ACCENTS) ---
function addThemeLighting(roomSize) {
  // Ambient fill light (high color quality, warm white) - brightened
  const ambient = new THREE.AmbientLight(0xffffff, 0.55);
  roomScene.add(ambient);

  const half = roomSize / 2;

  // Blue accent light - Left Upper side - adjusted intensity & range for room size 24
  const blueSpot = new THREE.SpotLight(0x00e5ff, 6.5, 30, Math.PI / 4, 0.5, 1);
  blueSpot.position.set(-half + 1.5, half - 1.5, 0);
  blueSpot.target.position.set(0, -3, 0);
  blueSpot.castShadow = true;
  roomScene.add(blueSpot);
  roomScene.add(blueSpot.target);

  // Red accent light - Right Upper side - adjusted intensity & range for room size 24
  const redSpot = new THREE.SpotLight(0xff0055, 6.5, 30, Math.PI / 4, 0.5, 1);
  redSpot.position.set(half - 1.5, half - 1.5, 0);
  redSpot.target.position.set(0, -3, 0);
  redSpot.castShadow = true;
  roomScene.add(redSpot);
  roomScene.add(redSpot.target);
}

// --- 9. INTERACTIVE RAYCASTING (CLICK-TO-ZOOM/LIGHTBOX) ---
function setupRaycaster() {
  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();

  window.addEventListener('click', (e) => {
    // Only raycast if the room container is active and loading screen is hidden
    if (!appStarted) return;
    
    // Ignore clicks on UI elements (like buttons or header)
    if (e.target.tagName !== 'CANVAS') return;

    // Calculate mouse position in normalized device coordinates
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, roomCamera);
    const intersects = raycaster.intersectObjects(interactiveObjects);

    if (intersects.length > 0) {
      const clickedMesh = intersects[0].object;
      
      if (clickedMesh.userData.isCamera) {
        enterViewfinderMode();
      } else if (clickedMesh.userData.isClapperboard) {
        playClapAnimation();
      } else if (clickedMesh.userData.isRingLight) {
        toggleRingLight();
      } else if (clickedMesh.userData.isStudioLight) {
        toggleStudioLight();
      } else if (clickedMesh.userData.imgSrc) {
        const imgSrc = clickedMesh.userData.imgSrc;

        // Animate OrbitControls target to look directly at the image
        const worldPosition = new THREE.Vector3();
        clickedMesh.getWorldPosition(worldPosition);

        // Pan target toward the clicked frame
        gsap.to(roomControls.target, {
          x: worldPosition.x,
          y: worldPosition.y,
          z: worldPosition.z,
          duration: 1,
          ease: "power2.out"
        });

        // Show Lightbox Modal with the clicked image
        setTimeout(() => {
          const lightbox = document.getElementById('lightbox');
          const lightboxImg = document.getElementById('lightbox-img');
          lightboxImg.src = imgSrc;
          lightbox.classList.remove('hidden');
        }, 350);
      }
    }
  });

  // Change cursor to pointer on hover
  window.addEventListener('mousemove', (e) => {
    if (!appStarted || e.target.tagName !== 'CANVAS') return;

    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, roomCamera);
    const intersects = raycaster.intersectObjects(interactiveObjects);

    if (intersects.length > 0) {
      document.body.style.cursor = 'pointer';
    } else {
      document.body.style.cursor = 'default';
    }
  });
}

// --- 10. ADD PEDESTAL AND CAMERA GLTF MODEL ---
function addPedestalAndCameraModel(roomSize) {
  const half = roomSize / 2;

  // 1. Create Pedestal base in the center (taller for eye level)
  const pedestalGeo = new THREE.CylinderGeometry(0.6, 0.8, 3.8, 32);
  const pedestalMat = new THREE.MeshStandardMaterial({
    color: 0x0b0f19, // Very dark blue/slate
    roughness: 0.15,
    metalness: 0.9,
    bumpScale: 0.05
  });
  
  const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
  pedestal.position.set(0, -half + 1.9, 0); // rest on the floor, top is at -half + 3.8
  pedestal.receiveShadow = true;
  pedestal.castShadow = true;
  pedestal.userData = { isCamera: true };
  interactiveObjects.push(pedestal); // Click pedestal to view camera
  roomScene.add(pedestal);

  // Add decorative neon trim rings on pedestal
  const ringGeo = new THREE.TorusGeometry(0.61, 0.03, 8, 48);
  const neonBlueMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
  const neonRedMat = new THREE.MeshBasicMaterial({ color: 0xff0055 });

  const ringTop = new THREE.Mesh(ringGeo, neonBlueMat);
  ringTop.rotation.x = Math.PI / 2;
  ringTop.position.set(0, 1.9, 0);
  pedestal.add(ringTop);

  const ringBottom = new THREE.Mesh(ringGeo, neonRedMat);
  ringBottom.rotation.x = Math.PI / 2;
  ringBottom.position.set(0, -1.9, 0);
  pedestal.add(ringBottom);

  // 2. Load and Auto-scale the GLTF Model
  const gltf = loadedTextures.cameraModel;
  if (gltf) {
    const model = gltf.scene;

    // Compute bounding box to auto-scale the camera model in local coordinates
    const box = new THREE.Box3().setFromObject(model);
    const boxSize = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(boxSize.x, boxSize.y, boxSize.z);
    
    let scale = 1.0;
    if (isFinite(maxDim) && maxDim > 0.001) {
      // Set target size of the camera model (approx 1.5 units wide/high)
      const targetSize = 1.5;
      scale = targetSize / maxDim;
      model.scale.set(scale, scale, scale);

      // Align model locally: center X and Z, and set bottom Y to 0
      const center = box.getCenter(new THREE.Vector3());
      model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    } else {
      // Fallback scale if local bounding box computation returned 0/Infinity
      model.scale.set(0.18, 0.18, 0.18);
      model.position.set(0, 0, 0);
    }

    const modelWrapper = new THREE.Group();
    modelWrapper.position.set(0, -half + 3.8, 0); // sit on top of 3.8 pedestal
    modelWrapper.add(model);
    roomScene.add(modelWrapper);

    // Traverse and enable shadow casting, register camera meshes as interactive targets
    model.traverse((node) => {
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
        node.userData = { isCamera: true };
        interactiveObjects.push(node); // Click camera to look through viewfinder
        
        // Ensure standard physical materials shine properly under the spotlight
        if (node.material) {
          node.material.roughness = Math.min(node.material.roughness || 0.5, 0.6);
          node.material.metalness = Math.max(node.material.metalness || 0.0, 0.3);
        }
      }
    });

    // Set global reference for rotation in the render loop
    cameraModelMesh = modelWrapper;
  }

  // 3. Create Nirma University logo as a floating 3D plane in front of the camera lens (increased size)
  if (loadedTextures.nirmaLogo) {
    const nirmaGeo = new THREE.PlaneGeometry(3.2, 3.2);
    const nirmaMat = new THREE.MeshBasicMaterial({
      map: loadedTextures.nirmaLogo,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const nirmaMesh = new THREE.Mesh(nirmaGeo, nirmaMat);
    nirmaMesh.position.set(0, -3.55, -2.8); // Floats directly in front of viewfinder (Z = -2.8)
    nirmaMesh.rotation.y = 0; // face the camera
    nirmaMesh.visible = false; // Hidden by default, shown inside viewfinder mode
    
    roomScene.add(nirmaMesh);
    nirmaLogoMesh = nirmaMesh;
  }
}

// --- 10b. ADD STUDIO PHOTOGRAPHY PROPS ---
function addStudioProps(roomSize) {
  const half = roomSize / 2;

  // 1. Load & Place Ring Light on the right side
  const ringGltf = loadedTextures.ringLight;
  if (ringGltf) {
    const model = ringGltf.scene;
    const box = new THREE.Box3().setFromObject(model);
    const boxSize = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(boxSize.x, boxSize.y, boxSize.z);
    
    // Scale ring light stand (Increased size to 10.5)
    const targetSize = 10.5;
    const scale = targetSize / maxDim;
    model.scale.set(scale, scale, scale);
    
    // Position on the right side of room, standing straight
    model.position.set(6.5, -half, 1.8);
    model.rotation.set(0, -Math.PI / 4, 0); // Rotate Y only to stand perfectly straight!

    // Create dynamic light source emitted from the ring head
    ringLightSource = new THREE.SpotLight(0x00e5ff, 5.0, 20, Math.PI / 5, 0.5, 1);
    ringLightSource.position.set(6.5, -half + 7.5, 1.8);
    ringLightSource.target.position.set(0, -half + 3.0, 0);
    ringLightSource.castShadow = true;
    roomScene.add(ringLightSource);
    roomScene.add(ringLightSource.target);

    model.traverse((node) => {
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
        node.userData = { isRingLight: true };
        interactiveObjects.push(node); // click to toggle ring light
        
        // Find glow mesh (usually white glass/plastic ring)
        if (node.name.toLowerCase().includes("light") || node.name.toLowerCase().includes("glow") || node.material.name.toLowerCase().includes("white")) {
          ringLightGlowMesh = node;
        }
      }
    });

    roomScene.add(model);
    ringLightMesh = model;
  }

  // 2. Load & Place Studio Light (Softbox style) on the left side
  const studioGltf = loadedTextures.studioLight;
  if (studioGltf) {
    const model = studioGltf.scene;
    const box = new THREE.Box3().setFromObject(model);
    const boxSize = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(boxSize.x, boxSize.y, boxSize.z);
    
    // Scale softbox stand (Increased size to 11.8)
    const targetSize = 11.8;
    const scale = targetSize / maxDim;
    model.scale.set(scale, scale, scale);
    
    // Position on the left side of room, standing straight
    model.position.set(-6.5, -half, 1.8);
    model.rotation.set(0, Math.PI / 4, 0); // Rotate Y only to stand perfectly straight!

    // Create dynamic light source emitted from softbox face
    studioLightSource = new THREE.SpotLight(0xff0055, 5.0, 20, Math.PI / 5, 0.5, 1);
    studioLightSource.position.set(-6.5, -half + 8.2, 1.8);
    studioLightSource.target.position.set(0, -half + 3.0, 0);
    studioLightSource.castShadow = true;
    roomScene.add(studioLightSource);
    roomScene.add(studioLightSource.target);

    model.traverse((node) => {
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
        node.userData = { isStudioLight: true };
        interactiveObjects.push(node); // click to toggle softbox light
        
        // Find glow mesh (white rectangular diffuser face)
        if (node.name.toLowerCase().includes("softbox") || node.name.toLowerCase().includes("diffuser") || node.name.toLowerCase().includes("white")) {
          studioLightGlowMesh = node;
        }
      }
    });

    roomScene.add(model);
    studioLightMesh = model;
  }
}

// --- 10c. ADD FILM CLAPPERBOARD ---
function addClapperboard(roomSize) {
  const half = roomSize / 2;
  const gltf = loadedTextures.clapperboard;
  if (gltf) {
    const model = gltf.scene;
    const box = new THREE.Box3().setFromObject(model);
    const boxSize = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(boxSize.x, boxSize.y, boxSize.z);

    // Scale clapperboard (approx 1.5 units tall)
    const targetSize = 1.5;
    const scale = targetSize / maxDim;
    model.scale.set(scale, scale, scale);

    // Position in the middle of the room in front of camera pedestal
    model.position.set(0, -half, 2.2);
    model.rotation.set(0, 0, 0); // Stand straight facing forward

    model.traverse((node) => {
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
        node.userData = { isClapperboard: true };
        interactiveObjects.push(node); // Click to trigger clap animation
      }
    });

    roomScene.add(model);
    clapperboardMesh = model;
  }
}

// --- 10d. ADD FLYING DRONE ---
function addDrone(roomSize) {
  const half = roomSize / 2;
  const gltf = loadedTextures.drone;
  if (gltf) {
    const model = gltf.scene;
    const box = new THREE.Box3().setFromObject(model);
    const boxSize = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(boxSize.x, boxSize.y, boxSize.z);

    // Scale drone (approx 1.2 units wide)
    const targetSize = 1.25;
    const scale = targetSize / maxDim;
    model.scale.set(scale, scale, scale);

    // Position in the air initially
    model.position.set(0, 3.0, -4.0);

    model.traverse((node) => {
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
      }
    });

    roomScene.add(model);
    droneMesh = model;
  }
}

// --- 10e. ADD NEON SCROLLING BIRTHDAY TEXT TAPE ---
function addScrollingBirthdayText(roomSize) {
  const half = roomSize / 2;

  // 1. Create off-screen canvas to draw neon text
  const canvas = document.createElement('canvas');
  canvas.width = 4096;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Transparent background
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Setup text properties for high-end glowing look
  ctx.font = "bold 80px 'Outfit', 'Montserrat', sans-serif";
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  // Neon hot pink glow effect
  ctx.shadowColor = "#ff0055";
  ctx.shadowBlur = 20;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;

  // Duplicate text to form a seamless looping row
  const rawText = "HAPPY BIRTHDAY RAJA BHAIYA  •  GETTING OLDER ALONG WITH US 😶🌫️      ";
  const repeatedText = rawText.repeat(4);

  // Render text centered vertically
  ctx.fillText(repeatedText, 20, canvas.height / 2);

  // 2. Map canvas to Three.js texture (Mirror texture horizontally with repeat.x = -1 so it is readable from inside)
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.repeat.set(-1, 1);

  // 3. Create flat Box sitting just inside the room walls (walls are at 24 x 24)
  const boxGeo = new THREE.BoxGeometry(23.85, 1.8, 23.85);
  
  // Side material containing the scrolling text
  const sideMat = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    side: THREE.BackSide,
    depthWrite: false
  });

  // Invisible material for top/bottom faces of the box to prevent text rendering there
  const invisibleMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false
  });

  // Apply materials: Right (0), Left (1), Top (2), Bottom (3), Front (4), Back (5)
  const boxMaterials = [
    sideMat,      // Right
    sideMat,      // Left
    invisibleMat, // Top (transparent)
    invisibleMat, // Bottom (transparent)
    sideMat,      // Front
    sideMat       // Back
  ];

  const textWallBox = new THREE.Mesh(boxGeo, boxMaterials);
  // Position at the very top of the walls (just below the Y = 12 ceiling)
  textWallBox.position.set(0, 9.5, 0);

  roomScene.add(textWallBox);

  // Reference for rotation loop
  scrollingTextTexture = texture;
}

// --- 11. VIEWFINDER MODE AND EFFECTS ---
function enterViewfinderMode() {
  if (viewfinderMode) return;
  viewfinderMode = true;

  const half = 24 / 2; // roomSize is 24
  const eyeY = -half + 3.8 + 0.65; // -7.55 (viewfinder eyepiece height)

  // Show Nirma University logo floating in front of lens
  if (nirmaLogoMesh) {
    nirmaLogoMesh.visible = true;
    // Align Nirma logo to float at the correct eyepiece height for roomSize 24
    nirmaLogoMesh.position.y = eyeY;
  }

  // 1. Save original camera position & OrbitControls target
  savedCamPosition.copy(roomCamera.position);
  savedCamTarget.copy(roomControls.target);

  // Disable controls during camera move transition
  roomControls.enabled = false;

  // Hide general instructions overlay
  document.querySelector('.instructions').style.opacity = 0;

  // 2. Rotate camera model wrapper to face forward (align viewport with camera direction)
  gsap.to(cameraModelMesh.rotation, {
    y: Math.PI, // Facing towards the back gallery wall
    duration: 0.6,
    ease: "power2.out"
  });

  // 3. Move room camera directly to the retro camera viewfinder eyepiece
  gsap.to(roomCamera.position, {
    x: 0,
    y: eyeY,
    z: 2.2,
    duration: 1.6,
    ease: "power2.inOut"
  });

  // Animate FOV to wider lens (80 degrees) for panoramic feeling
  gsap.to(roomCamera, {
    fov: 80,
    duration: 1.6,
    ease: "power2.inOut",
    onUpdate: () => {
      roomCamera.updateProjectionMatrix();
    }
  });

  // Direct the look-at target straight forward through the camera body
  gsap.to(roomControls.target, {
    x: 0,
    y: eyeY,
    z: -10, // looking towards gallery images on the back wall
    duration: 1.6,
    ease: "power2.inOut",
    onComplete: () => {
      // Configure OrbitControls for 360-degree look-around from eyepiece
      roomControls.target.set(0, eyeY, 2.15); // Orbit center is right at eyepiece
      roomControls.minDistance = 0.04;
      roomControls.maxDistance = 0.05;
      roomControls.enabled = true; // Re-enable so user can drag to look around!
      roomControls.update();
      
      // Reveal viewfinder HUD once camera is fully aligned
      document.getElementById('viewfinder-hud').classList.remove('hidden-hud');
    }
  });
}

function exitViewfinderMode() {
  // Hide viewfinder HUD and reset lens blur
  document.getElementById('viewfinder-hud').classList.add('hidden-hud');
  
  // Hide Nirma University logo
  if (nirmaLogoMesh) {
    nirmaLogoMesh.visible = false;
  }

  // Clear any dynamic inline style filter and reset slider
  const canvasEl = document.getElementById('room-canvas');
  if (canvasEl) canvasEl.style.filter = '';

  const focusSlider = document.getElementById('hud-focus-slider');
  if (focusSlider) focusSlider.value = 0; // default focused sharp view

  // Disable controls during transition back
  roomControls.enabled = false;

  // Restore instructions overlay visibility
  document.querySelector('.instructions').style.opacity = 1;

  // Animate room camera back to original position
  gsap.to(roomCamera.position, {
    x: savedCamPosition.x,
    y: savedCamPosition.y,
    z: savedCamPosition.z,
    duration: 1.5,
    ease: "power2.out"
  });

  // Restore default FOV (65 degrees)
  gsap.to(roomCamera, {
    fov: 65,
    duration: 1.5,
    ease: "power2.out",
    onUpdate: () => {
      roomCamera.updateProjectionMatrix();
    }
  });

  // Restore OrbitControls target and limits
  gsap.to(roomControls.target, {
    x: savedCamTarget.x,
    y: savedCamTarget.y,
    z: savedCamTarget.z,
    duration: 1.5,
    ease: "power2.out",
    onComplete: () => {
      roomControls.minDistance = 2;
      roomControls.maxDistance = 22; // restore larger room limit
      viewfinderMode = false;
      roomControls.enabled = true;
      roomControls.update();
    }
  });
}

function setupViewfinderControls() {
  const focusSlider = document.getElementById('hud-focus-slider');
  const clickBtn = document.getElementById('hud-click-btn');
  const exitBtn = document.getElementById('hud-exit-btn');
  const canvasEl = document.getElementById('room-canvas');
  const flashEl = document.getElementById('shutter-flash');

  if (focusSlider && canvasEl) {
    // Set initial filter to sharp focused view
    canvasEl.style.filter = 'none';

    focusSlider.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      if (val === 0) {
        canvasEl.style.filter = 'none';
      } else {
        canvasEl.style.filter = `blur(${val}px)`;
      }
    });
  }

  if (clickBtn && flashEl) {
    clickBtn.addEventListener('click', () => {
      // Shutter Flash: Animate white flash opacity
      gsap.fromTo(flashEl, 
        { opacity: 1 }, 
        { opacity: 0, duration: 0.8, ease: "power2.out" }
      );
    });
  }

  if (exitBtn) {
    exitBtn.addEventListener('click', () => {
      exitViewfinderMode();
    });
  }
}

// --- 12. SPECIAL INTERACTION CALLBACKS ---
function playClapAnimation() {
  if (!clapperboardMesh) return;
  const half = 16 / 2; // roomSize is 16
  
  // Jump up and down
  gsap.fromTo(clapperboardMesh.position,
    { y: -half },
    { y: -half + 0.35, duration: 0.12, yoyo: true, repeat: 1, ease: "power2.out" }
  );

  // Shake rotation
  gsap.fromTo(clapperboardMesh.rotation,
    { z: 0 },
    { z: 0.1, duration: 0.08, yoyo: true, repeat: 2, ease: "power1.inOut" }
  );

  // Find the top bar hinge and rotate it downwards to "clap"
  let topBar = null;
  clapperboardMesh.traverse((child) => {
    if (child.name.includes("Cube.002") || child.name.includes("Object_11") || child.name.includes("Cube002")) {
      topBar = child;
    }
  });

  if (topBar) {
    gsap.fromTo(topBar.rotation,
      { x: 0 },
      { x: -0.4, duration: 0.1, yoyo: true, repeat: 1, ease: "bounce.out" }
    );
  }
}

function toggleRingLight() {
  if (!ringLightSource) return;
  ringLightOn = !ringLightOn;
  
  // Toggle Spotlight visibility
  ringLightSource.visible = ringLightOn;

  // Toggle emissive intensity of the ring bulb material
  if (ringLightMesh) {
    ringLightMesh.traverse((node) => {
      if (node.isMesh && node.material) {
        if (ringLightOn) {
          node.material.emissive = new THREE.Color(0x00e5ff);
          node.material.emissiveIntensity = 2.0;
        } else {
          node.material.emissive = new THREE.Color(0x000000);
          node.material.emissiveIntensity = 0.0;
        }
      }
    });
  }
}

function toggleStudioLight() {
  if (!studioLightSource) return;
  studioLightOn = !studioLightOn;

  // Toggle Spotlight visibility
  studioLightSource.visible = studioLightOn;

  // Toggle emissive intensity of softbox diffuser face material
  if (studioLightMesh) {
    studioLightMesh.traverse((node) => {
      if (node.isMesh && node.material) {
        if (studioLightOn) {
          node.material.emissive = new THREE.Color(0xff0055);
          node.material.emissiveIntensity = 2.0;
        } else {
          node.material.emissive = new THREE.Color(0x000000);
          node.material.emissiveIntensity = 0.0;
        }
      }
    });
  }
}

