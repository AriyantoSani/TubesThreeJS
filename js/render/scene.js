(function (root) {
    'use strict';

    function createSceneRenderer(game, container) {
        var scene;
        var camera;
        var renderer;
        var cameraMode = 'follow';
        var cameraLookTarget = new THREE.Vector3();
        var cameraDesiredPosition = new THREE.Vector3();
        var cameraDesiredTarget = new THREE.Vector3();
        var dotMeshes = new Map();
        var actorMeshes = { player: null, ghosts: [] };
        var solarSystems = [];
        var clockTime = 0;
        var useBlenderPacman = new URLSearchParams(root.location.search).get('blenderPacman') === '1';

        function worldX(x) {
            return x - (game.width - 1) / 2;
        }

        function worldZ(y) {
            return y - (game.height - 1) / 2;
        }

        function createFloorAndMaze() {
            var floorTexture = new THREE.TextureLoader().load('textures/lantai.jpg');
            floorTexture.wrapS = THREE.RepeatWrapping;
            floorTexture.wrapT = THREE.RepeatWrapping;
            floorTexture.repeat.set(game.width / 5, game.height / 5);
            var floorMaterial = new THREE.MeshStandardMaterial({
                color: 0x141d3b,
                map: floorTexture,
                roughness: 0.88,
                metalness: 0.12
            });
            var floor = new THREE.Mesh(new THREE.PlaneGeometry(game.width + 2, game.height + 2), floorMaterial);
            floor.rotation.x = -Math.PI / 2;
            floor.position.y = -0.09;
            scene.add(floor);

            var wallGeometry = new THREE.BoxGeometry(0.94, 0.84, 0.94);
            var edgeGeometry = new THREE.EdgesGeometry(wallGeometry);
            var edgeMaterial = new THREE.LineBasicMaterial({
                color: 0x8c8578,
                transparent: true,
                opacity: 0.25
            });
            var wallTexture = new THREE.TextureLoader().load('textures/wall.jpg');
            wallTexture.wrapS = THREE.RepeatWrapping;
            wallTexture.wrapT = THREE.RepeatWrapping;
            var wallMaterial = new THREE.MeshLambertMaterial({ map: wallTexture });
            var wallMaterials = [wallMaterial, wallMaterial, wallMaterial];
            var wallGroups = [[], [], []];
            var allWalls = [];
            for (var y = 0; y < game.height; y += 1) {
                for (var x = 0; x < game.width; x += 1) {
                    if (game.cells[y][x] !== '#') continue;
                    var wall = { x: x, y: y, group: (x + y * 2) % wallMaterials.length };
                    wallGroups[wall.group].push(wall);
                    allWalls.push(wall);
                }
            }

            // Instancing keeps the detailed maze while reducing hundreds of wall
            // meshes to three draw calls. The edges are merged into one LineSegments.
            var matrix = new THREE.Matrix4();
            wallGroups.forEach(function (walls, groupIndex) {
                var mesh = new THREE.InstancedMesh(wallGeometry, wallMaterials[groupIndex], walls.length);
                walls.forEach(function (wall, index) {
                    matrix.makeTranslation(worldX(wall.x), 0.42, worldZ(wall.y));
                    mesh.setMatrixAt(index, matrix);
                });
                mesh.instanceMatrix.needsUpdate = true;
                scene.add(mesh);
            });

            var edgePositions = edgeGeometry.attributes.position;
            var mergedEdgePositions = new Float32Array(allWalls.length * edgePositions.count * 3);
            var edgeOffset = 0;
            allWalls.forEach(function (wall) {
                for (var i = 0; i < edgePositions.count; i += 1) {
                    mergedEdgePositions[edgeOffset] = edgePositions.getX(i) + worldX(wall.x);
                    mergedEdgePositions[edgeOffset + 1] = edgePositions.getY(i) + 0.42;
                    mergedEdgePositions[edgeOffset + 2] = edgePositions.getZ(i) + worldZ(wall.y);
                    edgeOffset += 3;
                }
            });
            var mergedEdgeGeometry = new THREE.BufferGeometry();
            mergedEdgeGeometry.setAttribute('position', new THREE.BufferAttribute(mergedEdgePositions, 3));
            scene.add(new THREE.LineSegments(mergedEdgeGeometry, edgeMaterial));
        }

        function createCollectibles() {
            var dotTexture = new THREE.TextureLoader().load('textures/dot.jpeg');
            var cherryTexture = new THREE.TextureLoader().load('textures/cherry.jpg');
            var dotGeometry = new THREE.SphereGeometry(0.075, 8, 8);
            var dotMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, map: dotTexture });
            var powerGeometry = new THREE.SphereGeometry(0.17, 16, 16);
            var powerMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, map: cherryTexture });
            var ringGeometry = new THREE.TorusGeometry(0.27, 0.022, 8, 24);
            var ringMaterial = new THREE.MeshBasicMaterial({ color: 0xffb4c5, transparent: true, opacity: 0.65 });

            game.initialDots.forEach(function (item, key) {
                var isPower = item.type === 'power';
                var mesh = new THREE.Mesh(isPower ? powerGeometry : dotGeometry, isPower ? powerMaterial : dotMaterial);
                mesh.position.set(worldX(item.x), isPower ? 0.29 : 0.18, worldZ(item.y));
                mesh.userData.isPower = isPower;
                mesh.userData.phase = item.x * 0.7 + item.y * 0.4;
                if (isPower) {
                    var ring = new THREE.Mesh(ringGeometry, ringMaterial);
                    ring.rotation.x = Math.PI / 2;
                    mesh.add(ring);
                }
                scene.add(mesh);
                dotMeshes.set(key, mesh);
            });
        }

        function createSolarSystem(decoration) {
            var group = new THREE.Group();
            var loader = new THREE.TextureLoader();
            var sunMaterial = new THREE.MeshStandardMaterial({
                color: 0xffd37a,
                map: loader.load('textures/matahari.jpg'),
                emissive: 0xff9d32,
                emissiveIntensity: 0.65,
                roughness: 0.6
            });
            var sun = new THREE.Mesh(new THREE.SphereGeometry(0.43, 24, 16), sunMaterial);
            group.add(sun);
            var specs = [
                { texture: 'merkurius.jpg', radius: 0.72, size: 0.09, speed: 0.8, phase: 0.2 },
                { texture: 'venus.jpg', radius: 1.02, size: 0.14, speed: 0.55, phase: 2.1 },
                { texture: 'bumi.jpg', radius: 1.36, size: 0.17, speed: 0.4, phase: 4.0 },
                { texture: 'mars.jpg', radius: 1.7, size: 0.12, speed: 0.3, phase: 1.2 },
                { texture: 'jupiter.jpg', radius: 2.05, size: 0.28, speed: 0.22, phase: 3.2 },
                { texture: 'saturnus.jpg', radius: 2.4, size: 0.24, speed: 0.18, phase: 5.1, ring: 'cincin.jpg' }
            ];
            var planets = specs.map(function (spec) {
                var material = new THREE.MeshStandardMaterial({
                    color: 0xffffff,
                    map: loader.load('textures/' + spec.texture),
                    roughness: 0.72
                });
                var planet = new THREE.Mesh(new THREE.SphereGeometry(spec.size, 16, 12), material);
                if (spec.ring) {
                    var ring = new THREE.Mesh(
                        new THREE.RingGeometry(spec.size * 1.25, spec.size * 1.8, 32),
                        new THREE.MeshBasicMaterial({ map: loader.load('textures/' + spec.ring), side: THREE.DoubleSide, transparent: true })
                    );
                    ring.rotation.x = Math.PI / 2;
                    planet.add(ring);
                }
                group.add(planet);
                return { mesh: planet, radius: spec.radius, speed: spec.speed, phase: spec.phase };
            });
            group.position.set(worldX(decoration.x), 1.35, worldZ(decoration.y));
            group.scale.setScalar(0.72);
            scene.add(group);
            solarSystems.push({ group: group, sun: sun, planets: planets });
        }

        function createShadow() {
            var shadow = new THREE.Mesh(
                new THREE.CircleGeometry(0.36, 24),
                new THREE.MeshBasicMaterial({ color: 0x02040d, transparent: true, opacity: 0.32, depthWrite: false })
            );
            shadow.rotation.x = -Math.PI / 2;
            shadow.position.y = -0.43;
            return shadow;
        }

        function addActorShadow(group) {
            var shadow = createShadow();
            group.add(shadow);
            group.userData.shadow = shadow;
        }

        function createFaceTexture(isOpen) {
            var canvas = document.createElement('canvas');
            canvas.width = 256;
            canvas.height = 256;
            var context = canvas.getContext('2d');
            context.clearRect(0, 0, 256, 256);
            context.fillStyle = '#f4f6ff';
            [72, 184].forEach(function (x) {
                context.beginPath();
                context.ellipse(x, 62, 29, 37, 0, 0, Math.PI * 2);
                context.fill();
                context.fillStyle = '#111831';
                context.beginPath();
                context.arc(x, 72, 13, 0, Math.PI * 2);
                context.fill();
                context.fillStyle = '#f4f6ff';
            });
            context.fillStyle = '#171407';
            context.beginPath();
            context.moveTo(82, 158);
            context.lineTo(174, 158);
            context.lineTo(128, isOpen ? 98 : 134);
            context.closePath();
            context.fill();
            var texture = new THREE.CanvasTexture(canvas);
            if (THREE.sRGBEncoding) texture.encoding = THREE.sRGBEncoding;
            return texture;
        }

        function createPacmanFace() {
            var group = new THREE.Group();
            var openTexture = createFaceTexture(true);
            var closedTexture = createFaceTexture(false);
            var material = new THREE.MeshBasicMaterial({
                map: closedTexture,
                transparent: true,
                side: THREE.DoubleSide,
                depthTest: false,
                depthWrite: false
            });
            var face = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.78), material);
            face.position.set(0, 0.45, 0);
            face.rotation.set(-Math.PI / 2, 0, Math.PI);
            face.renderOrder = 10;
            group.add(face);
            group.userData.mouth = {
                material: material,
                openTexture: openTexture,
                closedTexture: closedTexture,
                isOpen: false
            };
            return group;
        }

        function createPacmanEyes() {
            var group = new THREE.Group();
            var whiteMaterial = new THREE.MeshBasicMaterial({ color: 0xf4f6ff });
            var pupilMaterial = new THREE.MeshBasicMaterial({ color: 0x111831 });
            [-0.14, 0.14].forEach(function (x) {
                var eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 12), whiteMaterial);
                eye.position.set(x, 0.30, 0.30);
                group.add(eye);
                var pupil = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), pupilMaterial);
                pupil.position.set(x, 0.36, 0.35);
                group.add(pupil);
            });
            return group;
        }

        function createDirectionMouth() {
            var shape = new THREE.Shape();
            shape.moveTo(-0.20, 0.16);
            shape.lineTo(0.20, 0.16);
            shape.lineTo(0, -0.24);
            shape.closePath();
            var mouth = new THREE.Mesh(
                new THREE.ShapeGeometry(shape),
                new THREE.MeshBasicMaterial({ color: 0x171407, side: THREE.DoubleSide })
            );
            mouth.rotation.x = -Math.PI / 2;
            mouth.position.set(0, 0.32, 0.18);
            mouth.renderOrder = 2;
            return mouth;
        }

        function createMouthPivot(model, mouth) {
            if (!mouth) return null;
            model.updateMatrixWorld(true);
            var box = new THREE.Box3().setFromObject(mouth);
            var center = box.getCenter(new THREE.Vector3());
            var pivot = new THREE.Group();
            pivot.position.copy(center);
            model.add(pivot);
            pivot.updateMatrixWorld(true);
            pivot.attach(mouth);
            return pivot;
        }

        function createPacmanMesh() {
            var group = new THREE.Group();
            var bodyGeometry = new THREE.SphereGeometry(0.42, 32, 24);
            var bodyMaterial = new THREE.MeshStandardMaterial({
                color: 0xffd84d,
                emissive: 0x6b4b00,
                emissiveIntensity: 0.28,
                roughness: 0.35,
                metalness: 0.04
            });
            var body = new THREE.Mesh(bodyGeometry, bodyMaterial);
            group.add(body);
            var face = createPacmanFace();
            group.add(face);
            group.userData.face = face;
            group.userData.mouth = face.userData.mouth;
            group.userData.directionMouth = null;
            addActorShadow(group);
            group.userData.body = body;
            return group;
        }

        function createGhostMesh(index) {
            var colors = [0xff5c7a, 0x62e6ff, 0xffa64d, 0xb58cff];
            var baseColor = colors[index % colors.length];
            var group = new THREE.Group();
            var bodyMaterial = new THREE.MeshStandardMaterial({
                color: baseColor,
                emissive: baseColor,
                emissiveIntensity: 0.18,
                roughness: 0.42,
                metalness: 0.08
            });
            var body = new THREE.Mesh(new THREE.SphereGeometry(0.39, 24, 16), bodyMaterial);
            body.position.y = 0.06;
            body.scale.y = 1.08;
            group.add(body);
            [-1, 0, 1].forEach(function (offset) {
                var foot = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), bodyMaterial);
                foot.position.set(offset * 0.2, -0.3, 0);
                group.add(foot);
            });
            var whiteMaterial = new THREE.MeshBasicMaterial({ color: 0xf4f6ff });
            var pupilMaterial = new THREE.MeshBasicMaterial({ color: 0x111831 });
            [-0.13, 0.13].forEach(function (x) {
                var eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), whiteMaterial);
                eye.position.set(x, 0.15, 0.32);
                group.add(eye);
                var pupil = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), pupilMaterial);
                pupil.position.set(x, 0.15, 0.395);
                group.add(pupil);
            });
            addActorShadow(group);
            group.userData.bodyMaterial = bodyMaterial;
            group.userData.baseColor = baseColor;
            return group;
        }

        function createActors() {
            container.dataset.ghostModel = 'loading';
            container.dataset.pacmanModel = 'loading';
            container.dataset.pacmanRenderer = 'custom';
            actorMeshes.player = createPacmanMesh();
            scene.add(actorMeshes.player);
            actorMeshes.ghosts = game.ghosts.map(function (ghost, index) {
                var mesh = createGhostMesh(index);
                scene.add(mesh);
                return mesh;
            });
            loadBlenderModels();
        }

        function loadAsset(loader, url) {
            return new Promise(function (resolve, reject) {
                loader.load(url, resolve, undefined, reject);
            });
        }

        function normalizeActorModel(model, anchor, height, bottom, rotationY) {
            var wrapper = new THREE.Group();
            if (rotationY) model.rotation.y = rotationY;
            wrapper.add(model);
            wrapper.updateMatrixWorld(true);
            var box = new THREE.Box3().setFromObject(anchor || model);
            var center = box.getCenter(new THREE.Vector3());
            var size = box.getSize(new THREE.Vector3());
            var scale = height / Math.max(size.y, 0.0001);
            wrapper.scale.setScalar(scale);
            wrapper.position.set(-center.x * scale, bottom - box.min.y * scale, -center.z * scale);
            return wrapper;
        }

        function prepareGhostModel(template, index) {
            var model = template.clone(true);
            var baseColor = actorMeshes.ghosts[index].userData.baseColor;
            var bodyMaterial = null;
            model.traverse(function (child) {
                if (!child.isMesh) return;
                child.material = child.material.clone();
                if (child.name === 'Sphere.001_0' || child.material.name === 'Material.003') {
                    bodyMaterial = child.material;
                    bodyMaterial.color.setHex(baseColor);
                    if (bodyMaterial.emissive) bodyMaterial.emissive.setHex(baseColor);
                    bodyMaterial.emissiveIntensity = 0.18;
                }
            });
            return {
                model: normalizeActorModel(model, null, 0.86, -0.42, 0),
                bodyMaterial: bodyMaterial
            };
        }

        function preparePacmanModel(model) {
            var remove = [];
            var mouth = null;
            model.traverse(function (child) {
                if (!child.isMesh) return;
                if (/pavimento|luce|occhio/i.test(child.name)) {
                    remove.push(child);
                    return;
                }
                if (child.name === 'pac_Sphere') {
                    child.material = new THREE.MeshStandardMaterial({
                        color: 0xffd84d,
                        emissive: 0x6b4b00,
                        emissiveIntensity: 0.28,
                        roughness: 0.35,
                        metalness: 0.04
                    });
                } else if (/bocca/i.test(child.name)) {
                    mouth = child;
                    child.material = new THREE.MeshBasicMaterial({ color: 0x171407 });
                }
            });
            remove.forEach(function (child) { child.parent.remove(child); });
            var mouthPivot = createMouthPivot(model, mouth);
            var body = model.getObjectByName('pac_Sphere');
            var normalized = normalizeActorModel(model, body, 0.84, -0.42, Math.PI);
            normalized.userData.mouthPivot = mouthPivot;
            return normalized;
        }

        function installActorModel(actorMesh, model, bodyMaterial, isPlayer) {
            if (!actorMesh || actorMesh.userData.model) return;
            actorMesh.children.slice().forEach(function (child) {
                if (child !== actorMesh.userData.shadow) child.visible = false;
            });
            actorMesh.add(model);
            actorMesh.userData.model = model;
            if (isPlayer) {
                actorMesh.userData.body = null;
                var eyes = createPacmanEyes();
                actorMesh.add(eyes);
                actorMesh.userData.face = eyes;
                var directionMouth = createDirectionMouth();
                actorMesh.add(directionMouth);
                actorMesh.userData.directionMouth = directionMouth;
                actorMesh.userData.mouth = null;
                actorMesh.userData.mouthPivot = model.userData.mouthPivot;
            } else {
                actorMesh.userData.bodyMaterial = bodyMaterial;
            }
        }

        function loadBlenderModels() {
            if (typeof THREE.GLTFLoader !== 'function') container.dataset.ghostModel = 'fallback';
            if (typeof THREE.MTLLoader !== 'function' || typeof THREE.OBJLoader !== 'function') container.dataset.pacmanModel = 'fallback';
            if (typeof THREE.GLTFLoader === 'function') {
                loadAsset(new THREE.GLTFLoader(), 'models/Ghost.gltf').then(function (gltf) {
                    actorMeshes.ghosts.forEach(function (mesh, index) {
                        var prepared = prepareGhostModel(gltf.scene, index);
                        installActorModel(mesh, prepared.model, prepared.bodyMaterial, false);
                    });
                    container.dataset.ghostModel = 'loaded';
                }).catch(function (error) {
                    container.dataset.ghostModel = 'fallback';
                    console.warn('Ghost.gltf gagal dimuat; memakai model procedural.', error);
                });
            }

            if (typeof THREE.MTLLoader === 'function' && typeof THREE.OBJLoader === 'function') {
                loadAsset(new THREE.MTLLoader(), 'models/Pacmannblend.mtl').then(function (materials) {
                    materials.preload();
                    return loadAsset(new THREE.OBJLoader().setMaterials(materials), 'models/Pacmannblend.obj');
                }).then(function (model) {
                    if (useBlenderPacman) {
                        installActorModel(actorMeshes.player, preparePacmanModel(model), null, true);
                        container.dataset.pacmanRenderer = 'blender';
                    }
                    container.dataset.pacmanModel = 'loaded';
                }).catch(function (error) {
                    container.dataset.pacmanModel = 'fallback';
                    console.warn('Pacmannblend.obj gagal dimuat; memakai model procedural.', error);
                });
            }
        }

        function setupRenderer() {
            scene = new THREE.Scene();
            var backgroundTexture = new THREE.TextureLoader().load('textures/bg.jpg');
            if (THREE.sRGBEncoding) backgroundTexture.encoding = THREE.sRGBEncoding;
            scene.background = backgroundTexture;
            scene.fog = new THREE.Fog(0x050817, 100, 300);
            camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
            renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' });
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
            if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
            // Blob shadows on actors are enough; skipping the shadow pass keeps mobile smooth.
            renderer.shadowMap.enabled = false;
            container.appendChild(renderer.domElement);

            scene.add(new THREE.HemisphereLight(0x9db4ff, 0x111226, 0.45));
            var keyLight = new THREE.DirectionalLight(0xffffff, 0.65);
            keyLight.position.set(-12, 28, 18);
            scene.add(keyLight);
            var rimLight = new THREE.PointLight(0x5267ff, 0.45, 75);
            rimLight.position.set(0, 8, -18);
            scene.add(rimLight);
        }

        function buildWorld() {
            createFloorAndMaze();
            createCollectibles();
            game.decorations.forEach(createSolarSystem);
            createActors();
        }

        function updateCamera(delta, immediate) {
            if (!camera) return;
            var playerPosition = game.getPosition(game.player);
            var playerX = worldX(playerPosition.x);
            var playerZ = worldZ(playerPosition.y);

            if (cameraMode === 'overview') {
                var portrait = camera.aspect < 0.85;
                var overviewScale = portrait ? Math.max(1, 0.95 / camera.aspect) : Math.max(1, 1.15 / camera.aspect);
                if (portrait) cameraDesiredPosition.set(0, 40 * overviewScale, 14 * overviewScale);
                else cameraDesiredPosition.set(0, 33 * overviewScale, 31 * overviewScale);
                cameraDesiredTarget.set(0, 0, 0);
            } else {
                var forwardX = game.player.direction.x;
                var forwardZ = game.player.direction.y;
                if (forwardX === 0 && forwardZ === 0) forwardZ = -1;
                // Above and slightly behind Pac-Man, looking in the direction of travel.
                cameraDesiredPosition.set(playerX - forwardX * 4.5, 7, playerZ - forwardZ * 4.5);
                cameraDesiredTarget.set(playerX + forwardX * 3, 0, playerZ + forwardZ * 3);
            }

            if (immediate) {
                camera.position.copy(cameraDesiredPosition);
                cameraLookTarget.copy(cameraDesiredTarget);
            } else {
                var blend = 1 - Math.exp(-delta * 7);
                camera.position.lerp(cameraDesiredPosition, blend);
                cameraLookTarget.lerp(cameraDesiredTarget, blend);
            }
            camera.lookAt(cameraLookTarget);
        }

        function resize() {
            if (!renderer || !camera) return;
            var width = container.clientWidth || window.innerWidth;
            var height = container.clientHeight || window.innerHeight;
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
            renderer.setSize(width, height, false);
            camera.aspect = width / Math.max(1, height);
            camera.updateProjectionMatrix();
            updateCamera(1, true);
        }

        function toggleCameraMode() {
            cameraMode = cameraMode === 'follow' ? 'overview' : 'follow';
            updateCamera(1, true);
            return cameraMode;
        }

        function updateActorMesh(mesh, actor, isPlayer) {
            if (!mesh || !actor) return;
            var position = game.getPosition(actor);
            mesh.position.set(worldX(position.x), 0.49, worldZ(position.y));
            mesh.scale.setScalar(cameraMode === 'overview' ? 1.25 : 1);
            if (actor.direction.x !== 0 || actor.direction.y !== 0) {
                mesh.rotation.y = Math.atan2(actor.direction.x, actor.direction.y);
            } else if (isPlayer) {
                mesh.rotation.y = Math.PI;
            } else {
                mesh.rotation.y = 0;
            }
            var blinking = isPlayer && game.state === 'dying' && Math.floor(clockTime * 12) % 2 === 0;
            mesh.visible = !actor.eaten && !blinking;

            if (isPlayer) {
                var body = mesh.userData.body;
                var mouth = mesh.userData.mouth;
                var mouthPivot = mesh.userData.mouthPivot;
                var directionMouth = mesh.userData.directionMouth;
                var mouthOpen = actor.moving ? (Math.sin(clockTime * 18) + 1) * 0.5 : 0.2;
                if (mouth && mouth.material) {
                    var shouldOpen = actor.moving && Math.sin(clockTime * 18) > 0;
                    if (mouth.isOpen !== shouldOpen) {
                        mouth.material.map = shouldOpen ? mouth.openTexture : mouth.closedTexture;
                        mouth.material.needsUpdate = true;
                        mouth.isOpen = shouldOpen;
                    }
                } else if (directionMouth) {
                    directionMouth.scale.y = 0.65 + mouthOpen * 0.35;
                }
                if (mouthPivot) {
                    mouthPivot.scale.y = 0.35 + mouthOpen * 0.65;
                } else if (mouth && mouth.isMesh) {
                    mouth.scale.y = 0.25 + mouthOpen * 0.35;
                    mouth.scale.z = 0.18 + mouthOpen * 0.25;
                } else if (body && !directionMouth && !mouth) {
                    var chomp = actor.moving ? Math.sin(clockTime * 18) * 0.035 : 0;
                    body.scale.set(1 + chomp, 1 - chomp * 0.4, 1);
                }
            } else {
                var material = mesh.userData.bodyMaterial;
                if (material) {
                    var frightened = game.powerTimer > 0 && !actor.eaten;
                    material.color.setHex(frightened ? 0x5577ff : mesh.userData.baseColor);
                    material.emissive.setHex(frightened ? 0x1533aa : mesh.userData.baseColor);
                    material.emissiveIntensity = frightened ? 0.55 : 0.18;
                }
            }
        }

        function syncVisuals() {
            dotMeshes.forEach(function (mesh, key) {
                mesh.visible = game.dots.has(key);
                if (mesh.visible && mesh.userData.isPower) {
                    var pulse = 1 + Math.sin(clockTime * 5 + mesh.userData.phase) * 0.12;
                    mesh.scale.setScalar(pulse);
                    mesh.rotation.y = clockTime * 0.8;
                }
            });
            updateActorMesh(actorMeshes.player, game.player, true);
            actorMeshes.ghosts.forEach(function (mesh, index) {
                updateActorMesh(mesh, game.ghosts[index], false);
            });
            solarSystems.forEach(function (system) {
                system.sun.rotation.y = clockTime * 0.15;
                system.planets.forEach(function (planet) {
                    var angle = clockTime * planet.speed + planet.phase;
                    planet.mesh.position.set(Math.cos(angle) * planet.radius, Math.sin(angle * 0.7) * 0.12, Math.sin(angle) * planet.radius);
                });
            });
        }

        setupRenderer();
        return {
            buildWorld: buildWorld,
            resize: resize,
            update: function (delta) {
                clockTime += delta;
                syncVisuals();
                updateCamera(delta, false);
            },
            render: function () {
                renderer.render(scene, camera);
            },
            toggleCameraMode: toggleCameraMode,
            getCameraMode: function () {
                return cameraMode;
            },
            snapCamera: function () {
                updateCamera(1, true);
            }
        };
    }

    root.PacmanRender = { createSceneRenderer: createSceneRenderer };
}(typeof globalThis !== 'undefined' ? globalThis : this));
