import { app } from "/scripts/app.js";

// 控制台提示
console.log("%c >>> 3D POSE: FULL DIRECTIONAL MARKERS (FEET ADDED) <<< ", "background: navy; color: yellow; font-weight: bold;");

const VIEWER_HTML = `
<!DOCTYPE html>
<html>
<head>
    <style>
        body { margin: 0; overflow: hidden; background: #0a0a0f; font-family: 'Segoe UI', sans-serif; }
        /* 仪表盘 */
        #info { 
            position: absolute; top: 10px; left: 10px; 
            background: rgba(0, 0, 0, 0.8); 
            border-left: 3px solid #E93D82; 
            padding: 10px 15px; border-radius: 0 4px 4px 0;
            pointer-events: none; backdrop-filter: blur(5px);
            display: flex; flex-direction: column; gap: 4px;
            box-shadow: 2px 2px 10px rgba(0,0,0,0.5);
        }
        .prompt-main { 
            color: #fff; font-weight: bold; font-size: 14px; 
            text-transform: capitalize; 
            text-shadow: 0 0 10px rgba(233, 61, 130, 0.5);
        }
        .prompt-sub { color: #888; font-size: 11px; font-family: monospace; margin-top: 2px;}
        .data-tag { color: #00FFD0; font-size: 11px; font-weight: bold; }
    </style>
    <script type="importmap">
        { "imports": {
            "three": "https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.module.js",
            "three/addons/": "https://unpkg.com/three@0.160.0/examples/jsm/"
        } }
    </script>
</head>
<body>
    <div id="info">
        <div class="prompt-main" id="p-main">Initializing...</div>
        <div class="prompt-sub" id="p-sub">Waiting for input</div>
        <div class="data-tag" id="p-data">H:0 V:0 Z:0</div>
    </div>
    <script type="module">
        import * as THREE from 'three';
        import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

        const elMain = document.getElementById('p-main');
        const elSub = document.getElementById('p-sub');
        const elData = document.getElementById('p-data');

        let scene, camera, renderer, controls;
        let mannequinGroup;
        let state = { h: 0, v: 0, z: 5 };

        function getPrompt() {
            let h = state.h % 360; if(h < 0) h += 360;
            let v = state.v;
            let z = state.z;

            // 1. Horizontal
            let h_str = "front view";
            if (h < 22.5 || h >= 337.5)   h_str = "front view";
            else if (h < 67.5)            h_str = "front-right three-quarter view";
            else if (h < 112.5)           h_str = "right side profile";
            else if (h < 157.5)           h_str = "back-right view";
            else if (h < 202.5)           h_str = "back view";
            else if (h < 247.5)           h_str = "back-left view";
            else if (h < 292.5)           h_str = "left side profile";
            else                          h_str = "front-left three-quarter view";

            // 2. Vertical
            let v_str = "eye level";
            if (v > 70)        v_str = "overhead shot";
            else if (v > 35)   v_str = "high angle shot";
            else if (v > 15)   v_str = "slightly high angle";
            else if (v > -15)  v_str = "eye level shot";
            else if (v > -50)  v_str = "low angle shot";
            else               v_str = "worm's-eye view";

            // 3. Zoom
            let z_str = "medium shot";
            if (z < 2.0)       z_str = "extreme close-up";
            else if (z < 4.0)  z_str = "close-up";
            else if (z < 6.5)  z_str = "medium shot";
            else if (z < 12.0) z_str = "full body shot";
            else               z_str = "wide shot";

            return { main: \`\${h_str}, \${v_str}\`, sub: z_str };
        }

        // --- 3D Mannequin Model (更新：全方位颜色标记) ---
        function createMannequin() {
            const group = new THREE.Group();
            
            // --- 材质定义 ---
            const skinMat = new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.5 });
            const noseMat = new THREE.MeshBasicMaterial({ color: 0xE93D82 }); // 红鼻 (前)
            const backHeadMat = new THREE.MeshBasicMaterial({ color: 0x0066ff }); // 蓝脑勺 (后)
            
            // **新增脚部材质**
            const frontFootMat = new THREE.MeshBasicMaterial({ color: 0x00ff00 }); // 绿脚 (前)
            const backFootMat = new THREE.MeshBasicMaterial({ color: 0xffff00 });  // 黄脚后跟 (后)

            // 1. 头部组件
            const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.26), skinMat);
            head.position.y = 1.65; group.add(head);

            const nose = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.15), noseMat);
            nose.position.set(0, 1.65, 0.15); group.add(nose);

            const backMarker = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.20, 0.05), backHeadMat);
            backMarker.position.set(0, 1.65, -0.155); group.add(backMarker);
            
            // 2. 身体组件
            const chest = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.28), skinMat);
            chest.position.y = 1.3; group.add(chest);
            const waist = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.35, 0.25), skinMat);
            waist.position.y = 0.9; group.add(waist);
            
            // 3. 手臂
            const armGeo = new THREE.BoxGeometry(0.12, 0.7, 0.12);
            const lArm = new THREE.Mesh(armGeo, skinMat); lArm.position.set(0.36, 1.25, 0); group.add(lArm);
            const rArm = new THREE.Mesh(armGeo, skinMat); rArm.position.set(-0.36, 1.25, 0); group.add(rArm);
            
            // 4. 腿部 (带前后颜色标记)
            const legGeo = new THREE.BoxGeometry(0.16, 0.85, 0.16);
            
            // 辅助函数：创建带标记的腿
            function createLegWithMarkers(xPos) {
                const legGroup = new THREE.Group();
                legGroup.position.set(xPos, 0.42, 0); // 腿的中心位置

                // 主体
                const legMesh = new THREE.Mesh(legGeo, skinMat);
                legGroup.add(legMesh);

                // 正面标记 (绿色)
                const frontMark = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.15, 0.02), frontFootMat);
                frontMark.position.set(0, -0.3, 0.085); // 位于小腿下方前面
                legGroup.add(frontMark);

                // 背面标记 (黄色)
                const backMark = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.15, 0.02), backFootMat);
                backMark.position.set(0, -0.3, -0.085); // 位于小腿下方后面
                legGroup.add(backMark);

                return legGroup;
            }

            const lLeg = createLegWithMarkers(0.15);
            group.add(lLeg);

            const rLeg = createLegWithMarkers(-0.15);
            group.add(rLeg);

            return group;
        }

        function init() {
            scene = new THREE.Scene();
            scene.background = new THREE.Color(0x0a0a0f);
            scene.add(new THREE.GridHelper(20, 20, 0x333333, 0x111111));

            camera = new THREE.PerspectiveCamera(45, window.innerWidth/window.innerHeight, 0.1, 100);
            
            renderer = new THREE.WebGLRenderer({
                antialias: true, 
                preserveDrawingBuffer: true,
                alpha: true
            });
            renderer.setSize(window.innerWidth, window.innerHeight);
            document.body.appendChild(renderer.domElement);

            controls = new OrbitControls(camera, renderer.domElement);
            controls.target.set(0, 1, 0); 
            controls.enableDamping = true;

            scene.add(new THREE.AmbientLight(0xffffff, 0.5));
            const dl = new THREE.DirectionalLight(0xffffff, 1.0); 
            dl.position.set(2, 5, 5); scene.add(dl);
            const fl = new THREE.DirectionalLight(0xE93D82, 0.4); 
            fl.position.set(-2, 2, -2); scene.add(fl);
            
            mannequinGroup = createMannequin();
            scene.add(mannequinGroup);

            controls.addEventListener('change', updateInfo);
            controls.addEventListener('end', sendData);

            camera.position.set(0, 2, 7); 
            controls.update();
            animate();
            updateInfo();
            setTimeout(sendData, 500); 
        }

        function updateInfo() {
            const offset = new THREE.Vector3().subVectors(camera.position, controls.target);
            const r = offset.length();
            
            let theta = Math.atan2(offset.x, offset.z) * (180/Math.PI);
            let phi = Math.atan2(offset.y, Math.sqrt(offset.x*offset.x + offset.z*offset.z)) * (180/Math.PI);
            
            state.h = Math.round(theta);
            state.v = Math.round(phi);
            state.z = r;

            const p = getPrompt();
            elMain.innerText = p.main;
            elSub.innerText = p.sub;
            elData.innerText = \`H:\${state.h}° V:\${state.v}° Z:\${state.z.toFixed(1)}\`;
        }

        function sendData() {
            updateInfo();
            renderer.render(scene, camera);
            const url = renderer.domElement.toDataURL("image/jpeg", 0.8);
            window.parent.postMessage({ type: 'UPDATE', state: state, img: url }, '*');
        }

        function animate() {
            requestAnimationFrame(animate);
            controls.update();
            renderer.render(scene, camera);
        }

        init();
        
        window.addEventListener('resize', () => {
            camera.aspect = window.innerWidth/window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
        });

        window.addEventListener('message', (e) => {
            if(e.data.type === 'SYNC') {
                state.h = e.data.h; state.v = e.data.v; state.z = e.data.z;
                
                const r = state.z;
                const theta = state.h * (Math.PI/180);
                const phi = state.v * (Math.PI/180);
                
                const y = r * Math.sin(phi);
                const h_dist = r * Math.cos(phi);
                const x = h_dist * Math.sin(theta);
                const z = h_dist * Math.cos(theta);

                camera.position.set(x, y, z).add(controls.target);
                controls.update();
                updateInfo(); 
            }
        });
    </script>
</body>
</html>
`;

app.registerExtension({
    name: "Comfy.ThreeD_Human_Pose",
    async beforeRegisterNodeDef(nodeType, nodeData, app) {
        if (nodeData.name === "ThreeD_Human_Pose") {
            const onNodeCreated = nodeType.prototype.onNodeCreated;
            nodeType.prototype.onNodeCreated = function () {
                const r = onNodeCreated ? onNodeCreated.apply(this, arguments) : undefined;
                const node = this;
                node.setSize([400, 560]); 

                if (!node.widgets || !node.widgets.find(w => w.name === "snapshot")) {
                     const snapshotWidget = node.addWidget("text", "snapshot", "", (v) => {}, {});
                     snapshotWidget.computeSize = () => [0, -4]; 
                     snapshotWidget.type = "converted-widget";
                }

                setTimeout(() => {
                    const iframe = document.createElement("iframe");
                    iframe.style.width = "100%";
                    iframe.style.height = "380px";
                    iframe.style.border = "none";
                    iframe.style.borderRadius = "4px";
                    iframe.style.background = "#000";
                    iframe.src = URL.createObjectURL(new Blob([VIEWER_HTML], {type: "text/html"}));

                    const widget = node.addDOMWidget("3d_preview", "preview", iframe, {
                        getValue() { return "" }, setValue(v) {}
                    });
                    widget.element = iframe;

                    window.addEventListener('message', (e) => {
                        if(iframe.contentWindow && e.source === iframe.contentWindow && e.data.type === 'UPDATE') {
                            node._lock = true; 
                            const setVal = (n, v) => { const w = node.widgets.find(x=>x.name===n); if(w) w.value = v; };
                            setVal("horizontal_angle", e.data.state.h);
                            setVal("vertical_angle", e.data.state.v);
                            setVal("zoom", parseFloat(e.data.state.z.toFixed(2)));
                            setVal("snapshot", e.data.img);
                            node._lock = false;
                        }
                    });
                }, 50);

                const onWidgetChanged = this.onWidgetChanged;
                this.onWidgetChanged = function(name, value) {
                    if(onWidgetChanged) onWidgetChanged.apply(this, arguments);
                    if(!node._lock && ["horizontal_angle", "vertical_angle", "zoom"].includes(name)) {
                        const getVal = (n, d) => { const w = node.widgets.find(x=>x.name===n); return w ? w.value : d; };
                        const h = getVal("horizontal_angle", 0);
                        const v = getVal("vertical_angle", 0);
                        const z = getVal("zoom", 5);
                        
                        const domWidget = node.widgets.find(w => w.name === "3d_preview");
                        if (domWidget && domWidget.element && domWidget.element.contentWindow) {
                            domWidget.element.contentWindow.postMessage({type:'SYNC', h, v, z}, '*');
                        }
                    }
                }
                return r;
            };
        }
    }
});