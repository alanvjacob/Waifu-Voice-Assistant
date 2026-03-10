import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';

// --- UI Elements ---
const chatHistory = document.getElementById('chat-history');
const userInput = document.getElementById('userInput');
const sendBtn = document.getElementById('sendBtn');
const loadingOverlay = document.getElementById('loading');

function addMessage(text, className) {
    const el = document.createElement('div');
    el.className = `msg ${className}`;
    el.innerText = text;
    chatHistory.appendChild(el);
    chatHistory.scrollTop = chatHistory.scrollHeight;
}

// --- Three.js Setup ---
const canvas = document.getElementById('vrmCanvas');
const renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);

const camera = new THREE.PerspectiveCamera(30.0, window.innerWidth / window.innerHeight, 0.1, 20.0);
camera.position.set(0.0, 1.4, 3.0); // Adjust height/distance based on standard VRM height

const scene = new THREE.Scene();

// Light
const light = new THREE.DirectionalLight(0xffffff, Math.PI);
light.position.set(1.0, 1.0, 1.0).normalize();
scene.add(light);

// Custom Background Image
const textureLoader = new THREE.TextureLoader();
textureLoader.load('background.jpg', function (texture) {
    texture.colorSpace = THREE.SRGBColorSpace;
    scene.background = texture;

    // Fit to cover logic
    const renderAspect = window.innerWidth / window.innerHeight;
    const imageAspect = texture.image ? (texture.image.width / texture.image.height) : (16 / 9);

    // We adjust repeat/offset on window resize later for proper scaling, but set initial here
    texture.matrixAutoUpdate = false;
    texture.center.set(0.5, 0.5);

    if (renderAspect > imageAspect) {
        texture.repeat.set(1, imageAspect / renderAspect);
    } else {
        texture.repeat.set(renderAspect / imageAspect, 1);
    }
    texture.updateMatrix();

    window.addEventListener('resize', () => {
        const newRenderAspect = window.innerWidth / window.innerHeight;
        if (newRenderAspect > imageAspect) {
            texture.repeat.set(1, imageAspect / newRenderAspect);
        } else {
            texture.repeat.set(newRenderAspect / imageAspect, 1);
        }
        texture.updateMatrix();
    });
});

// --- VRM Loader Setup ---
let currentVrm = undefined;
const loader = new GLTFLoader();

// Install VRMLoaderPlugin
loader.register((parser) => {
    return new VRMLoaderPlugin(parser);
});

// Load the downloaded VRM model
// Assuming user places the downloaded file as "model.vrm" inside the static/assets/ folder
loader.load(
    'model.vrm', // We expect the user to put it at the root of static, but actually let's use the current directory '/model.vrm'
    (gltf) => {
        const vrm = gltf.userData.vrm;
        scene.add(vrm.scene);
        currentVrm = vrm;

        // Auto-adjust camera to the head
        const head = vrm.humanoid.getNormalizedBoneNode('head');
        if (head) {
            camera.position.set(0.0, head.getWorldPosition(new THREE.Vector3()).y, 2.5);
        }

        // Hide loading
        loadingOverlay.style.display = 'none';

        // Rotate Model 180 deg if it faces backwards
        vrm.scene.rotation.y = Math.PI;

        // Disable frustum culling so raycaster works strictly with meshes
        vrm.scene.traverse((obj) => {
            obj.frustumCulled = false;
        });

        // Fix the T-Pose into a cute resting pose
        const leftArm = vrm.humanoid.getNormalizedBoneNode('leftUpperArm');
        const rightArm = vrm.humanoid.getNormalizedBoneNode('rightUpperArm');
        if (leftArm) leftArm.rotation.z = Math.PI / 3.5; // Put arm down
        if (rightArm) rightArm.rotation.z = -Math.PI / 3.5; // Put arm down

        console.log("VRM loaded:", vrm);
    },
    (progress) => console.log('Loading model...', 100.0 * (progress.loaded / progress.total), '%'),
    (error) => {
        console.error('Model not found. Please place model.vrm in the static folder.', error);
        loadingOverlay.innerHTML = "<h2>Model Not Found</h2><p>Please download a .vrm file, name it <code>model.vrm</code> and place it in the <code>static/</code> directory!</p>";
    }
);

// --- Animation Loop ---
const clock = new THREE.Clock();
let currentAction = 'idle'; // Actions: idle, dance, walk, run, handshake
let isBlushing = false;

function animate() {
    requestAnimationFrame(animate);
    const deltaTime = clock.getDelta();
    const time = clock.elapsedTime;

    if (currentVrm) {
        // Update VRM animations/physics
        currentVrm.update(deltaTime);

        const head = currentVrm.humanoid.getNormalizedBoneNode('head');
        const spine = currentVrm.humanoid.getNormalizedBoneNode('spine');
        const leftArm = currentVrm.humanoid.getNormalizedBoneNode('leftUpperArm');
        const rightArm = currentVrm.humanoid.getNormalizedBoneNode('rightUpperArm');
        const leftLowerArm = currentVrm.humanoid.getNormalizedBoneNode('leftLowerArm');
        const leftLeg = currentVrm.humanoid.getNormalizedBoneNode('leftUpperLeg');
        const rightLeg = currentVrm.humanoid.getNormalizedBoneNode('rightUpperLeg');
        const rightLowerArm = currentVrm.humanoid.getNormalizedBoneNode('rightLowerArm');

        // Ensure legs exist or fallbacks
        const legLeftRot = leftLeg ? leftLeg.rotation : { x: 0, y: 0, z: 0 };
        const legRightRot = rightLeg ? rightLeg.rotation : { x: 0, y: 0, z: 0 };

        if (currentAction === 'dance') {
            // High-energy dance logic using math waves mapped to bones
            const speed = 4.0;
            currentVrm.scene.position.y = Math.abs(Math.sin(time * speed)) * 0.05; // Bouncing
            currentVrm.scene.position.x = Math.sin(time * speed * 0.5) * 0.1; // Swaying side to side

            if (spine) spine.rotation.z = Math.sin(time * speed) * 0.1;
            if (head) head.rotation.z = Math.cos(time * speed) * 0.1; // Head bop

            // Arms wave up
            if (leftArm) leftArm.rotation.z = Math.PI / 2 + Math.sin(time * speed) * 0.5;
            if (rightArm) rightArm.rotation.z = -Math.PI / 2 - Math.cos(time * speed) * 0.5;

            legLeftRot.x = 0; legRightRot.x = 0;
            if (rightLowerArm) rightLowerArm.rotation.z = 0;

        } else if (currentAction === 'walk') {
            // Walking animation (moving legs, swimming arms gently)
            const speed = 5.0;
            currentVrm.scene.position.y = Math.abs(Math.sin(time * speed)) * 0.02; // Light bobbing
            currentVrm.scene.position.x = 0; // Fix x

            if (spine) spine.rotation.z = Math.sin(time * speed * 0.5) * 0.05; // tiny sway
            if (head) head.rotation.z = Math.sin(time * speed * 0.5) * 0.02; // Head natural sway

            if (leftArm) leftArm.rotation.z = Math.PI / 3.5;
            if (leftArm) leftArm.rotation.x = Math.sin(time * speed) * 0.3; // Swing arm

            if (rightArm) rightArm.rotation.z = -Math.PI / 3.5;
            if (rightArm) rightArm.rotation.x = -Math.sin(time * speed) * 0.3; // Swing arm opposite

            legLeftRot.x = -Math.sin(time * speed) * 0.4; // Swing leg opposite to arm
            legRightRot.x = Math.sin(time * speed) * 0.4;
            if (rightLowerArm) rightLowerArm.rotation.z = 0;

        } else if (currentAction === 'run') {
            // Running animation (faster and more aggressive bone angles)
            const speed = 10.0;
            currentVrm.scene.position.y = Math.abs(Math.sin(time * speed)) * 0.06 - 0.02; // Heavy bobbing
            currentVrm.scene.position.x = 0;

            if (spine) spine.rotation.x = 0.2; // Lean forward
            if (head) head.rotation.x = -0.1; // Head look forward

            if (leftArm) leftArm.rotation.z = Math.PI / 3.0;
            if (leftArm) leftArm.rotation.x = Math.sin(time * speed) * 0.8;

            if (rightArm) rightArm.rotation.z = -Math.PI / 3.0;
            if (rightArm) rightArm.rotation.x = -Math.sin(time * speed) * 0.8;

            legLeftRot.x = -Math.sin(time * speed) * 0.8;
            legRightRot.x = Math.sin(time * speed) * 0.8;
            if (rightLowerArm) rightLowerArm.rotation.z = 0;

        } else if (currentAction === 'handshake') {
            // Handshake animation (extend right arm and pump up/down)
            currentVrm.scene.position.x = 0;
            currentVrm.scene.position.y = 0;

            if (spine) spine.rotation.x = 0.05; // Slight lean in

            if (leftArm) leftArm.rotation.z = Math.PI / 3.5; // Left rest
            if (leftArm) leftArm.rotation.x = 0;

            // Extend right arm and bend elbow
            if (rightArm) rightArm.rotation.z = -Math.PI / 8;
            if (rightArm) rightArm.rotation.x = -Math.PI / 4;
            if (rightLowerArm) rightLowerArm.rotation.z = -Math.PI / 4;
            // Pump logic
            if (rightArm) rightArm.rotation.x += Math.sin(time * 10.0) * 0.1;

            legLeftRot.x = 0; legRightRot.x = 0;

        } else {
            // Idle 
            currentVrm.scene.position.x = 0;
            currentVrm.scene.position.y = Math.abs(Math.sin(time)) * 0.01; // Soft breathing

            if (spine) { spine.rotation.z = Math.sin(time * 0.5) * 0.02; spine.rotation.x = 0; }
            if (head) {
                // Head follows mouse slightly
                const targetHeadRotY = mouse.x * 0.2;
                const targetHeadRotX = -mouse.y * 0.2;
                head.rotation.y += (targetHeadRotY - head.rotation.y) * 0.1;
                head.rotation.x += (targetHeadRotX - head.rotation.x) * 0.1;
                head.rotation.z = Math.sin(time * 0.5) * 0.03; // Cute head tilt
            }

            // Cute rest pose (hands clasped below torso)
            if (leftArm) {
                leftArm.rotation.z = Math.PI / 4 + Math.sin(time * 0.5) * 0.02;
                leftArm.rotation.x = -Math.PI / 8; // Bring forward
            }
            // ensure LowerArms exist and are applied correctly
            if (leftLowerArm) {
                leftLowerArm.rotation.z = -Math.PI / 8; // Angle in
                leftLowerArm.rotation.x = -Math.PI / 4.5; // Bring up to torso
                leftLowerArm.rotation.y = -Math.PI / 4; // Twist to clasp
            }

            if (rightArm) {
                rightArm.rotation.z = -Math.PI / 4 - Math.sin(time * 0.5) * 0.02;
                rightArm.rotation.x = -Math.PI / 8; // Bring forward
            }
            if (rightLowerArm) {
                rightLowerArm.rotation.z = Math.PI / 8; // Angle in
                rightLowerArm.rotation.x = -Math.PI / 4.5; // Bring up to torso
                rightLowerArm.rotation.y = Math.PI / 4; // Twist to clasp
            }

            legLeftRot.x = 0; legRightRot.x = 0;
            if (leftLeg) leftLeg.rotation.z = -0.05; // Cute pigeon-toed stance
            if (rightLeg) rightLeg.rotation.z = 0.05;
        }

        // --- Expressions Logic ---
        const expressionManager = currentVrm.expressionManager;
        if (expressionManager) {
            // Constant cute joy expression, unless blushing
            if (!isBlushing) {
                expressionManager.setValue('joy', 0.5);
                expressionManager.setValue('surprised', 0.0);
            }

            // --- Lip Sync Logic ---
            let mouthOpen = 0;
            if (analyser && isPlaying) {
                analyser.getByteFrequencyData(dataArray);
                let sum = 0;
                for (let i = 0; i < bufferLength; i++) {
                    sum += dataArray[i];
                }
                let average = sum / bufferLength;

                // Map the average volume to mouth opening (ExpressionName.aa)
                mouthOpen = Math.min(1.0, (average / 150.0));
            }

            expressionManager.setValue('aa', mouthOpen);
            expressionManager.setValue('ih', mouthOpen * 0.5); // Adds a bit of nuance
            expressionManager.update();
        }
    }

    renderer.render(scene, camera);
}
animate();

// --- Window Resize ---
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- Audio Lip Sync Setup ---
let audioContext;
let analyser;
let dataArray;
let bufferLength;
let isPlaying = false;

function setupAudioAnalysis(audioElement) {
    if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        bufferLength = analyser.frequencyBinCount;
        dataArray = new Uint8Array(bufferLength);

        const source = audioContext.createMediaElementSource(audioElement);
        source.connect(analyser);
        analyser.connect(audioContext.destination);
    }
}


// --- Chat Logic ---
async function sendMessage(overrideText = null) {
    const text = overrideText || userInput.value.trim();
    if (!text) return;

    // UI Updates
    addMessage(text, 'user');
    userInput.value = '';
    sendBtn.disabled = true;
    const thinkingEl = document.createElement('div');
    thinkingEl.className = 'msg system';
    thinkingEl.innerText = "Thinking...";
    chatHistory.appendChild(thinkingEl);
    chatHistory.scrollTop = chatHistory.scrollHeight;

    try {
        const response = await fetch('http://localhost:5000/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: text })
        });

        const data = await response.json();
        chatHistory.removeChild(thinkingEl);

        if (data.error) {
            addMessage("Error: " + data.error, 'system');
        } else {
            let aiMsg = data.reply;

            // Check for Animation Triggers passed from Python Brain
            if (aiMsg.includes("[START_DANCE]")) { aiMsg = aiMsg.replace("[START_DANCE]", "").trim(); triggerAction('dance'); }
            if (aiMsg.includes("[START_WALK]")) { aiMsg = aiMsg.replace("[START_WALK]", "").trim(); triggerAction('walk'); }
            if (aiMsg.includes("[START_RUN]")) { aiMsg = aiMsg.replace("[START_RUN]", "").trim(); triggerAction('run'); }
            if (aiMsg.includes("[START_HANDSHAKE]")) { aiMsg = aiMsg.replace("[START_HANDSHAKE]", "").trim(); triggerAction('handshake'); }

            addMessage(aiMsg, 'ai');

            // Play Audio
            playAudioBase64(data.audio_base64);
        }
    } catch (err) {
        if (chatHistory.contains(thinkingEl)) chatHistory.removeChild(thinkingEl);
        addMessage("Connection error to Python brain.", 'system');
        console.error(err);
    } finally {
        sendBtn.disabled = false;
        userInput.focus();
    }
}

function triggerAction(actionName) {
    currentAction = actionName;
    // Reset action after 8 seconds back to idle
    setTimeout(() => {
        if (currentAction === actionName) {
            currentAction = 'idle';
        }
    }, 8000);
}

function playAudioBase64(base64str) {
    const audio = new Audio("data:audio/mp3;base64," + base64str);

    // We must ensure AudioContext is resumed after user interaction
    if (audioContext && audioContext.state === 'suspended') {
        audioContext.resume();
    }
    setupAudioAnalysis(audio);

    audio.addEventListener('play', () => { isPlaying = true; });
    audio.addEventListener('ended', () => {
        isPlaying = false;
        // Reset mouth
        if (currentVrm && currentVrm.expressionManager) {
            currentVrm.expressionManager.setValue('aa', 0);
            currentVrm.expressionManager.update();
        }
    });

    audio.play();
}

// --- Interaction (Touch/Click Raycasting) ---
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
// Initialize mouse so head tracking doesn't jump
mouse.x = 0; mouse.y = 0;
let lastTouchTime = 0;

// Track mouse movement for head tracking independently of clicks
window.addEventListener('mousemove', (event) => {
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
});

function handleInteraction(event) {
    // Prevent spam clicking while talking/thinking
    if (!currentVrm || sendBtn.disabled || isPlaying || (Date.now() - lastTouchTime < 3000)) return;

    // Convert mouse/touch position to normalized device coordinates
    let clientX = event.clientX;
    let clientY = event.clientY;

    if (event.touches && event.touches.length > 0) {
        clientX = event.touches[0].clientX;
        clientY = event.touches[0].clientY;

        // Touch events don't trigger mousemove natively for the head tracking
        mouse.x = (clientX / window.innerWidth) * 2 - 1;
        mouse.y = -(clientY / window.innerHeight) * 2 + 1;
    }

    // Raycast to find meshes
    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(scene.children, true);

    if (intersects.length > 0) {
        // We clicked the waifu!
        lastTouchTime = Date.now();
        isBlushing = true;

        // Temporarily change expression to blushing/surprised using VRM expressions
        const expressionManager = currentVrm.expressionManager;
        if (expressionManager) {
            // common VRM expression names: 'surprised', 'blink', 'joy', 'angry', 'sorrow', 'fun'
            expressionManager.setValue('surprised', 1.0);
            expressionManager.update();

            setTimeout(() => {
                isBlushing = false;
                expressionManager.setValue('surprised', 0.0);
                expressionManager.update();
            }, 2000);
        }

        // Trigger a hidden chat message to generate a startled audio response
        sendMessage("*Senpai just poked you! React softly with surprise and affection!*");
    }
}

window.addEventListener('click', handleInteraction);
window.addEventListener('touchstart', handleInteraction);

// Event Listeners
sendBtn.addEventListener('click', () => sendMessage());
userInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendMessage();
});

// Initial Welcome
addMessage("H-hello Senpai! Ask me anything!", 'ai');
