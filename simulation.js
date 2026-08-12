let scene, camera, renderer;
let woodBlocks = [];
let currentModelIndex = 0;
let isRotating = false;
let isDragging = false;
let previousMousePosition = { x: 0, y: 0 };
let targetRotationX = 0;
let targetRotationY = 0;
let currentRotationX = 0;
let currentRotationY = 0;
let printState = { inkApplied: false, paperLaid: false, printed: false, revealed: false };
let paperMesh = null;
let selectedInkColor = '#000000';
let selectedInkName = '黑色';
let selectedPaperColor = '#fdf5e6';
let selectedPaperName = '米黄';
let pendingColorChange = null;
let patternImage = null;
let patternAlphaMask = null;
let patternImages = [];      // 每个雕版对应的图案图片
let patternAlphaMasks = [];   // 每个雕版对应的 Alpha 蒙版

const modelConfigs = [
    { name: '赵公明', craft: '木版年画雕版', material: '梨木', meaning: '招财进宝、镇宅辟邪', image: 'images/展示3.jpg', description: '赵公明又名赵玄坛、赵公元帅，道教所奉武财神。其像黑面浓须、头戴铁冠、手执铁鞭、身跨黑虎。始见于晋干宝《搜神记》，早期为瘟神，至明《封神演义》被姜子牙封为"金龙如意正一龙虎玄坛真君"，统帅招宝、纳珍、招财、利市四路神仙，专司迎祥纳福、商贾买卖，遂被民间奉为正财神。朱仙镇年画中常与燃灯道人配对成武门神，构图饱满、线条粗犷，承载招财进宝、镇宅辟邪之愿。' },
    { name: '秦叔宝', craft: '木版年画雕版', material: '梨木', meaning: '驱邪避凶、守护平安', image: 'images/展示2.png', description: '秦琼字叔宝，唐初名将，凌烟阁二十四功臣之一。相传唐太宗李世民因宫中闹鬼夜不能寐，秦琼与尉迟恭全副戎装守立宫门，遂得安宁，二人由此被民间奉为门神。朱仙镇年画中秦叔宝形象威武，有马上鞭、步下鞭、披袍等多种样式，常与尉迟敬德成对张贴于门户，是中原最具代表性的武将门神，寄托驱邪避凶、守护家宅平安之愿。' },
    { name: '岐山角', craft: '木版年画雕版', material: '梨木', meaning: '兴周灭商、正气昭彰', image: 'images/展示1.png', description: '《岐山角》为朱仙镇木版年画传统戏曲故事题材，取材于神魔小说《封神演义》。岐山乃周室发祥之地，武王姬发于此兴师伐纣，姜子牙辅佐周室、吊民伐罪，灭商后于封神台大封诸神。此题材早在清代、民国朱仙镇旧版中即有收录，省级代表性传承人张继中亦刻有《岐山脚》代表作。画面以戏曲工架造型刻画神仙斗法场景，线条刚劲、色彩浓烈，寄托替天行道、国泰民安之愿。' }
];

// 加载单个图案图片并构建 Alpha 蒙版
function loadSinglePattern(url) {
    return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => { resolve(img); };
        img.onerror = () => {
            const fallback = new Image();
            fallback.onload = () => { resolve(fallback); };
            fallback.onerror = () => { resolve(null); };
            fallback.src = url + '?t=' + Date.now();
        };
        img.src = url;
    });
}

// 为指定图片构建 Alpha 蒙版（深色区域为雕刻凹槽）
function buildAlphaMaskFor(img) {
    if (!img) return null;
    const W = 448, H = 640;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    const ratio = Math.max(W / img.width, H / img.height);
    const dw = img.width * ratio;
    const dh = img.height * ratio;
    const dx = (W - dw) / 2;
    const dy = (H - dh) / 2;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(img, dx, dy, dw, dh);
    const imgData = ctx.getImageData(0, 0, W, H);
    const data = imgData.data;
    const maskCanvas = document.createElement('canvas'); maskCanvas.width = W; maskCanvas.height = H;
    const mctx = maskCanvas.getContext('2d');
    const maskData = mctx.createImageData(W, H);
    const mdata = maskData.data;
    for (let i = 0; i < data.length; i += 4) {
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const gray = 0.299 * r + 0.587 * g + 0.114 * b;
        const alpha = Math.max(0, Math.min(255, 255 - gray));
        mdata[i] = 0; mdata[i + 1] = 0; mdata[i + 2] = 0; mdata[i + 3] = alpha;
    }
    mctx.putImageData(maskData, 0, 0);
    return maskCanvas;
}

// 预加载所有雕版图案，并设置当前模型的图案
async function loadAllPatternImages() {
    // 逐个加载，确保每个模型的图案与索引严格对应
    for (let i = 0; i < modelConfigs.length; i++) {
        const img = await loadSinglePattern(modelConfigs[i].image);
        patternImages[i] = img;
        patternAlphaMasks[i] = buildAlphaMaskFor(img);
    }
    // 验证并修正映射（防止浏览器缓存导致图片错位）
    modelConfigs.forEach((cfg, i) => {
        const expectedName = cfg.image.split('/').pop();
        const actualName = patternImages[i] ? patternImages[i].src.split('/').pop().split('?')[0] : 'null';
        if (expectedName !== actualName && patternImages[i]) {
            // 重新加载正确的图片
            loadSinglePattern(cfg.image).then(img => {
                patternImages[i] = img;
                patternAlphaMasks[i] = buildAlphaMaskFor(img);
                if (i === currentModelIndex) setCurrentPattern(currentModelIndex);
            });
        }
    });
    // 设置初始模型（索引0）的图案为当前全局图案
    setCurrentPattern(0);
}

// 切换当前激活的图案（供 createCarvingTextureCanvas / applyInk / doPrint 等使用）
function setCurrentPattern(idx) {
    patternImage = patternImages[idx] || null;
    patternAlphaMask = patternAlphaMasks[idx] || null;
}

function init() {
    const canvas = document.getElementById('canvas');
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xfdf5e6);
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 3;
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    scene.add(new THREE.AmbientLight(0xffffff, 0.6));
    const dl = new THREE.DirectionalLight(0xffffff, 0.8);
    dl.position.set(5, 5, 5);
    dl.castShadow = true;
    scene.add(dl);
    const dl2 = new THREE.DirectionalLight(0xffaa00, 0.4);
    dl2.position.set(-5, -5, -5);
    scene.add(dl2);
    const pl = new THREE.PointLight(0xc41e3a, 0.5);
    pl.position.set(0, 3, 0);
    scene.add(pl);
    loadAllPatternImages().then(() => {
        createWoodBlocks();
    });
    window.addEventListener('resize', onWindowResize);
    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mouseup', onMouseUp);
    canvas.addEventListener('mouseleave', onMouseUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    document.getElementById('rotate-btn').addEventListener('click', toggleRotation);
    document.getElementById('reset-btn').addEventListener('click', resetView);
    document.getElementById('zoom-in').addEventListener('click', zoomIn);
    document.getElementById('zoom-out').addEventListener('click', zoomOut);
    document.getElementById('prev-model').addEventListener('click', prevModel);
    document.getElementById('next-model').addEventListener('click', nextModel);
    document.querySelectorAll('.model-selector li').forEach(li => {
        li.addEventListener('click', function() { selectModel(parseInt(this.dataset.index)); });
    });
    document.querySelectorAll('#ink-colors .color-option').forEach(option => {
        option.addEventListener('click', function() { handleInkColorSelection(this.dataset.color, this.dataset.name); });
    });
    document.querySelectorAll('#paper-colors .color-option').forEach(option => {
        option.addEventListener('click', function() { handlePaperColorSelection(this.dataset.color, this.dataset.name); });
    });
    document.getElementById('ink-confirm').addEventListener('click', confirmInkSelection);
    document.getElementById('paper-confirm').addEventListener('click', confirmPaperSelection);
    document.getElementById('step-ink').addEventListener('click', openInkPanel);
    document.getElementById('step-paper').addEventListener('click', openPaperPanel);
    document.getElementById('step-print').addEventListener('click', doPrint);
    document.getElementById('step-reveal').addEventListener('click', revealPaper);
    document.getElementById('step-reset').addEventListener('click', resetPrint);
    document.getElementById('close-modal').addEventListener('click', closeModal);
    document.getElementById('close-modal-btn').addEventListener('click', closeModal);
    document.getElementById('conflict-confirm').addEventListener('click', function() {
        if (pendingColorChange) {
            if (pendingColorChange.type === 'ink') { selectedInkColor = pendingColorChange.color; selectedInkName = pendingColorChange.name; }
            else if (pendingColorChange.type === 'paper') { selectedPaperColor = pendingColorChange.color; selectedPaperName = pendingColorChange.name; }
            pendingColorChange = null;
            updateColorUI();
        }
        document.getElementById('conflict-dialog').classList.remove('show');
    });
    document.getElementById('conflict-cancel').addEventListener('click', function() {
        pendingColorChange = null;
        document.getElementById('conflict-dialog').classList.remove('show');
    });
    animate();
}

function openInkPanel() {
    if (printState.inkApplied) return;
    document.getElementById('paper-panel').style.display = 'none';
    const panel = document.getElementById('ink-panel');
    panel.style.display = panel.style.display === 'block' ? 'none' : 'block';
}

function confirmInkSelection() {
    document.getElementById('ink-panel').style.display = 'none';
    applyInk();
}

function openPaperPanel() {
    if (printState.paperLaid) return;
    document.getElementById('ink-panel').style.display = 'none';
    const panel = document.getElementById('paper-panel');
    panel.style.display = panel.style.display === 'block' ? 'none' : 'block';
}

function confirmPaperSelection() {
    document.getElementById('paper-panel').style.display = 'none';
    layPaper();
}

function handleInkColorSelection(color, name) {
    if ((selectedPaperColor === '#fdf5e6' && color === '#d4af37') || (selectedPaperColor === '#c41e3a' && color === '#c41e3a')) {
        pendingColorChange = { type: 'ink', color: color, name: name };
        showConflictMessage();
    } else {
        selectedInkColor = color; selectedInkName = name; updateColorUI();
    }
}

function handlePaperColorSelection(color, name) {
    if ((selectedInkColor === '#d4af37' && color === '#fdf5e6') || (selectedInkColor === '#c41e3a' && color === '#c41e3a')) {
        pendingColorChange = { type: 'paper', color: color, name: name };
        showConflictMessage();
    } else {
        selectedPaperColor = color; selectedPaperName = name; updateColorUI();
    }
}

function showConflictMessage() {
    document.getElementById('conflict-dialog').classList.add('show');
}

function updateColorUI() {
    document.querySelectorAll('#ink-colors .color-option').forEach(o => { o.classList.toggle('selected', o.dataset.color === selectedInkColor); });
    document.querySelectorAll('#paper-colors .color-option').forEach(o => { o.classList.toggle('selected', o.dataset.color === selectedPaperColor); });
    const inkNameEl = document.getElementById('current-ink-name');
    if (inkNameEl) inkNameEl.textContent = selectedInkName;
    const paperNameEl = document.getElementById('current-paper-name');
    if (paperNameEl) paperNameEl.textContent = selectedPaperName;
}

// 世界空间统一的圆角半径（与正面40px在448宽/1.4世界单位的映射一致）
// 40px * 1.4 / 448 = 0.125 世界单位
const WORLD_CORNER_RADIUS = 0.125;

// 为侧面(+X/-X/+Y/-Y)生成带圆角裁切的木纹贴图
// 世界尺寸映射：X/Y/Z分别为宽/高/深
function createSideTextureCanvas(worldW, worldH, texW, texH) {
    // 计算该侧面上对应世界圆角半径的纹理像素数
    const cornerRadius = Math.round(WORLD_CORNER_RADIUS * texW / worldW);
    const c = document.createElement('canvas'); c.width = texW; c.height = texH;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, texW, texH);
    ctx.save();
    applyRoundedRectClip(ctx, 0, 0, texW, texH, cornerRadius);
    const g = ctx.createLinearGradient(0, 0, texW, texH);
    g.addColorStop(0, '#deb887'); g.addColorStop(0.3, '#d2b48c'); g.addColorStop(0.5, '#c4a47a');
    g.addColorStop(0.7, '#d2b48c'); g.addColorStop(1, '#deb887');
    ctx.fillStyle = g; ctx.fillRect(0, 0, texW, texH);
    ctx.strokeStyle = 'rgba(160, 128, 96, 0.18)'; ctx.lineWidth = 1;
    for (let i = 0; i < Math.floor(texH / 36); i++) {
        ctx.beginPath(); ctx.moveTo(0, i * 36 + Math.random() * 10); ctx.lineTo(texW, i * 36 + Math.random() * 10); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(139, 105, 20, 0.12)'; ctx.lineWidth = 1;
    for (let i = 0; i < Math.max(1, Math.floor(texH / 200)); i++) {
        ctx.beginPath(); ctx.moveTo(0, i * 200 + 60 + Math.random() * 30); ctx.lineTo(texW, i * 200 + 60 + Math.random() * 30); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(139,69,19,0.02)';
    for (let i = 0; i < 20; i++) { ctx.fillRect(Math.random() * texW, Math.random() * texH, Math.random() * 30, Math.random() * 5); }
    // 圆角内侧深色描边，与正面保持一致
    ctx.strokeStyle = 'rgba(101, 67, 33, 0.35)';
    ctx.lineWidth = 3;
    drawRoundedRectPath(ctx, 1.5, 1.5, texW - 3, texH - 3, Math.max(0, cornerRadius - 1.5));
    ctx.stroke();
    ctx.restore();
    return c;
}

function createCarvingTextureCanvas(flip) {
    const W = 448, H = 640;
    const DEFAULT_RADIUS = 40;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    applyRoundedRectClip(ctx, 0, 0, W, H, DEFAULT_RADIUS);
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#deb887'); g.addColorStop(0.3, '#d2b48c'); g.addColorStop(0.5, '#c4a47a');
    g.addColorStop(0.7, '#d2b48c'); g.addColorStop(1, '#deb887');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // 减轻木纹线条：降低不透明度、减少数量
    ctx.strokeStyle = 'rgba(160, 128, 96, 0.18)'; ctx.lineWidth = 1;
    for (let i = 0; i < 18; i++) { ctx.beginPath(); ctx.moveTo(0, i * 36 + Math.random() * 10); ctx.lineTo(W, i * 36 + Math.random() * 10); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(139, 105, 20, 0.12)'; ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(0, i * 200 + 60 + Math.random() * 30); ctx.lineTo(W, i * 200 + 60 + Math.random() * 30); ctx.stroke(); }
    ctx.fillStyle = 'rgba(139,69,19,0.02)';
    for (let i = 0; i < 20; i++) { ctx.fillRect(Math.random() * W, Math.random() * H, Math.random() * 30, Math.random() * 5); }
    if (flip) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    if (patternImage) {
        // 与 buildAlphaMaskFor / applyInk / doPrint 保持一致的 cover 模式，使雕版图案填满画面，大小与拓印结果一致
        const ratio = Math.max(W / patternImage.width, H / patternImage.height);
        const dw = patternImage.width * ratio;
        const dh = patternImage.height * ratio;
        const dx = (W - dw) / 2;
        const dy = (H - dh) / 2;
        ctx.save();
        ctx.fillStyle = 'rgba(74, 55, 40, 0.55)';
        ctx.globalCompositeOperation = 'source-over';
        if (patternAlphaMask) {
            ctx.drawImage(patternAlphaMask, dx, dy, dw, dh);
        } else {
            ctx.drawImage(patternImage, dx, dy, dw, dh);
        }
        ctx.restore();
    }
    ctx.restore();
    // 在圆角边界内侧绘制一圈柔和深色描边，强化圆滑边缘的视觉效果
    ctx.save();
    applyRoundedRectClip(ctx, 0, 0, W, H, DEFAULT_RADIUS);
    ctx.strokeStyle = 'rgba(101, 67, 33, 0.35)';
    ctx.lineWidth = 3;
    drawRoundedRectPath(ctx, 1.5, 1.5, W - 3, H - 3, DEFAULT_RADIUS - 1.5);
    ctx.stroke();
    ctx.restore();
    return c;
}

// 绘制带圆角的矩形路径并裁切，保证半径一致、过渡自然，避免硬棱角
function applyRoundedRectClip(ctx, x, y, w, h, r) {
    if (!r || r <= 0) { ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); return; }
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
    ctx.clip();
}

// 仅绘制圆角矩形路径（不裁切），用于描边轮廓
function drawRoundedRectPath(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
}

// 从雕刻贴图生成独立 bumpMap：透明区填中性灰(128)避免 RGB=0 伪影，保留图案凹凸
function createBumpMapCanvas(sourceCanvas) {
    const w = sourceCanvas.width, h = sourceCanvas.height;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    // 先填中性灰，作为 bumpMap 的基准平面（无凹凸）
    ctx.fillStyle = 'rgb(128,128,128)';
    ctx.fillRect(0, 0, w, h);
    // 将源贴图绘制上去，仅保留不透明区域的灰度作为凹凸信息
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(sourceCanvas, 0, 0);
    // 将彩色像素转为灰度，保证 bumpMap 仅含亮度信息
    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
        const gray = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
        // 透明区(alpha<128)恢复为中性灰，防止边缘出现暗色凹凸
        if (data[i + 3] < 128) {
            data[i] = 128; data[i + 1] = 128; data[i + 2] = 128;
        } else {
            data[i] = gray; data[i + 1] = gray; data[i + 2] = gray;
        }
        data[i + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
    return c;
}

function createWoodBlocks() {
    modelConfigs.forEach((config, idx) => {
        // 设置当前模型的图案，使 createCarvingTextureCanvas 使用对应图片
        setCurrentPattern(idx);
        const geometry = new THREE.BoxGeometry(1.4, 2.0, 0.15);
        // 为所有6个面生成带统一世界圆角半径的贴图
        // 左/右侧面：世界尺寸 深(0.15) × 高(2.0)，贴图96×1280，圆角80px
        const sideLRWorldW = 0.15, sideLRWorldH = 2.0;
        const sideLRCanvas = createSideTextureCanvas(sideLRWorldW, sideLRWorldH, 96, 1280);
        const sideLRTexture = new THREE.CanvasTexture(sideLRCanvas);
        sideLRTexture.wrapS = THREE.ClampToEdgeWrapping; sideLRTexture.wrapT = THREE.ClampToEdgeWrapping;
        sideLRTexture.generateMipmaps = false;
        sideLRTexture.minFilter = THREE.LinearFilter;
        sideLRTexture.magFilter = THREE.LinearFilter;
        sideLRTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
        if (THREE.SRGBColorSpace) sideLRTexture.colorSpace = THREE.SRGBColorSpace;
        // 顶/底面：世界尺寸 宽(1.4) × 深(0.15)，贴图1280×120，圆角100px
        const sideTBWorldW = 1.4, sideTBWorldH = 0.15;
        const sideTBCanvas = createSideTextureCanvas(sideTBWorldW, sideTBWorldH, 1280, 120);
        const sideTBTexture = new THREE.CanvasTexture(sideTBCanvas);
        sideTBTexture.wrapS = THREE.ClampToEdgeWrapping; sideTBTexture.wrapT = THREE.ClampToEdgeWrapping;
        sideTBTexture.generateMipmaps = false;
        sideTBTexture.minFilter = THREE.LinearFilter;
        sideTBTexture.magFilter = THREE.LinearFilter;
        sideTBTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
        if (THREE.SRGBColorSpace) sideTBTexture.colorSpace = THREE.SRGBColorSpace;
        const frontCanvas = createCarvingTextureCanvas(false);
        const frontTexture = new THREE.CanvasTexture(frontCanvas);
        frontTexture.wrapS = THREE.ClampToEdgeWrapping; frontTexture.wrapT = THREE.ClampToEdgeWrapping;
        frontTexture.generateMipmaps = false;
        frontTexture.minFilter = THREE.LinearFilter;
        frontTexture.magFilter = THREE.LinearFilter;
        if (THREE.SRGBColorSpace) frontTexture.colorSpace = THREE.SRGBColorSpace;
        const backCanvas = createCarvingTextureCanvas(true);
        const backTexture = new THREE.CanvasTexture(backCanvas);
        backTexture.wrapS = THREE.ClampToEdgeWrapping; backTexture.wrapT = THREE.ClampToEdgeWrapping;
        backTexture.generateMipmaps = false;
        backTexture.minFilter = THREE.LinearFilter;
        backTexture.magFilter = THREE.LinearFilter;
        if (THREE.SRGBColorSpace) backTexture.colorSpace = THREE.SRGBColorSpace;
        const frontBumpCanvas = createBumpMapCanvas(frontCanvas);
        const frontBumpTexture = new THREE.CanvasTexture(frontBumpCanvas);
        frontBumpTexture.generateMipmaps = false;
        frontBumpTexture.minFilter = THREE.LinearFilter;
        const backBumpCanvas = createBumpMapCanvas(backCanvas);
        const backBumpTexture = new THREE.CanvasTexture(backBumpCanvas);
        backBumpTexture.generateMipmaps = false;
        backBumpTexture.minFilter = THREE.LinearFilter;
        // 左/右侧面材质：透明渲染，圆角世界半径统一为0.125
        const sideLRMat = new THREE.MeshStandardMaterial({
            map: sideLRTexture, roughness: 0.85, metalness: 0.1,
            transparent: true, alphaTest: 0.015, side: THREE.DoubleSide, depthWrite: true
        });
        // 顶/底面材质：透明渲染
        const sideTBMat = new THREE.MeshStandardMaterial({
            map: sideTBTexture, roughness: 0.85, metalness: 0.1,
            transparent: true, alphaTest: 0.015, side: THREE.DoubleSide, depthWrite: true
        });
        const frontMat = new THREE.MeshStandardMaterial({
            map: frontTexture, roughness: 0.7, metalness: 0.1, bumpMap: frontBumpTexture, bumpScale: 0.008,
            transparent: true, alphaTest: 0.015, side: THREE.DoubleSide, depthWrite: true
        });
        const backMat = new THREE.MeshStandardMaterial({
            map: backTexture, roughness: 0.7, metalness: 0.1, bumpMap: backBumpTexture, bumpScale: 0.008,
            transparent: true, alphaTest: 0.015, side: THREE.DoubleSide, depthWrite: true
        });
        // BoxGeometry材质数组顺序：[+X, -X, +Y, -Y, +Z, -Z]
        // 即：[右, 左, 上, 下, 前, 后]
        const materials = [sideLRMat, sideLRMat, sideTBMat, sideTBMat, frontMat, backMat];
        const block = new THREE.Mesh(geometry, materials);
        block.castShadow = true; block.receiveShadow = true;
        block.userData = { ...config, frontTexture, backTexture, frontBumpTexture, backBumpTexture, frontCanvas, backCanvas, sideLRTexture, sideTBTexture, sideLRCanvas, sideTBCanvas };
        woodBlocks.push(block); scene.add(block);
        if (woodBlocks.length === modelConfigs.length) {
            document.getElementById('loading').style.display = 'none';
            updateInfoPanel();
            // 循环结束后 patternImage/patternAlphaMask 停留在最后一个模型，需重置回当前模型
            setCurrentPattern(currentModelIndex);
        }
    });
}

function animate() {
    requestAnimationFrame(animate);
    woodBlocks.forEach((block, index) => {
        block.visible = (index === currentModelIndex);
        if (index === currentModelIndex) {
            if (isRotating && !isDragging) { block.rotation.y += 0.005; }
            else {
                currentRotationX += (targetRotationX - currentRotationX) * 0.05;
                currentRotationY += (targetRotationY - currentRotationY) * 0.05;
                block.rotation.x = currentRotationX; block.rotation.y = currentRotationY;
            }
        }
    });
    renderer.render(scene, camera);
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

function onMouseDown(e) { isDragging = true; previousMousePosition = { x: e.clientX, y: e.clientY }; }
function onMouseMove(e) {
    if (!isDragging) return;
    targetRotationY += (e.clientX - previousMousePosition.x) * 0.01;
    targetRotationX += (e.clientY - previousMousePosition.y) * 0.01;
    targetRotationX = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, targetRotationX));
    previousMousePosition = { x: e.clientX, y: e.clientY };
}
function onMouseUp() { isDragging = false; }
function onWheel(e) { e.preventDefault(); camera.position.z += e.deltaY * 0.005; camera.position.z = Math.max(1.5, Math.min(8, camera.position.z)); }
function toggleRotation() { isRotating = !isRotating; document.getElementById('rotate-btn').classList.toggle('active', isRotating); }
function resetView() { camera.position.z = 3; camera.position.x = 0; targetRotationX = 0; targetRotationY = 0; currentRotationX = 0; currentRotationY = 0; }
function zoomIn() { camera.position.z = Math.max(1.5, camera.position.z - 0.3); }
function zoomOut() { camera.position.z = Math.min(8, camera.position.z + 0.3); }

function updateInfoPanel() {
    const c = modelConfigs[currentModelIndex];
    document.getElementById('model-name').textContent = c.name;
    document.getElementById('model-craft').textContent = c.craft;
    document.getElementById('model-material').textContent = c.material;
    document.getElementById('model-meaning').textContent = c.meaning;
    document.getElementById('model-counter').textContent = (currentModelIndex + 1) + ' / ' + modelConfigs.length;
    document.querySelectorAll('.model-selector li').forEach(li => li.classList.toggle('active', parseInt(li.dataset.index) === currentModelIndex));
}

function selectModel(i) { resetPrint(); currentModelIndex = i; setCurrentPattern(i); updateInfoPanel(); }
function prevModel() { resetPrint(); currentModelIndex = (currentModelIndex - 1 + modelConfigs.length) % modelConfigs.length; setCurrentPattern(currentModelIndex); updateInfoPanel(); }
function nextModel() { resetPrint(); currentModelIndex = (currentModelIndex + 1) % modelConfigs.length; setCurrentPattern(currentModelIndex); updateInfoPanel(); }
function setStepEnabled(id, en) { document.getElementById(id).classList.toggle('disabled', !en); }

function updateStepButtons() {
    const inkBtn = document.getElementById('step-ink');
    if (printState.inkApplied) { setStepEnabled('step-ink', false); inkBtn.classList.add('completed'); setStepEnabled('step-paper', true); }
    else { setStepEnabled('step-ink', true); inkBtn.classList.remove('completed'); setStepEnabled('step-paper', false); }
    if (printState.paperLaid) { setStepEnabled('step-paper', false); document.getElementById('step-paper').classList.add('completed'); setStepEnabled('step-print', true); }
    else { setStepEnabled('step-print', false); }
    if (printState.printed) { setStepEnabled('step-print', false); document.getElementById('step-print').classList.add('completed'); setStepEnabled('step-reveal', true); }
    else { setStepEnabled('step-reveal', false); }
    if (printState.revealed) { setStepEnabled('step-reveal', false); document.getElementById('step-reveal').classList.add('completed'); }
}

function applyInk() {
    if (printState.inkApplied) return;
    printState.inkApplied = true;
    const block = woodBlocks[currentModelIndex];
    if (block) {
        const W = 448, H = 640;
        const inkCanvas = document.createElement('canvas'); inkCanvas.width = W; inkCanvas.height = H;
        const ctx = inkCanvas.getContext('2d');
        ctx.fillStyle = 'rgba(0,0,0,0)'; ctx.fillRect(0, 0, W, H);
        if (patternAlphaMask) {
            const ratio = Math.max(W / patternAlphaMask.width, H / patternAlphaMask.height);
            const dw = patternAlphaMask.width * ratio;
            const dh = patternAlphaMask.height * ratio;
            const dx = (W - dw) / 2;
            const dy = (H - dh) / 2;
            ctx.save();
            ctx.fillStyle = selectedInkColor;
            ctx.globalAlpha = 1.0;
            ctx.drawImage(patternAlphaMask, dx, dy, dw, dh);
            ctx.globalCompositeOperation = 'source-in';
            ctx.fillStyle = selectedInkColor;
            ctx.fillRect(0, 0, W, H);
            ctx.restore();
        } else if (patternImage) {
            const ratio = Math.max(W / patternImage.width, H / patternImage.height);
            const dw = patternImage.width * ratio;
            const dh = patternImage.height * ratio;
            const dx = (W - dw) / 2;
            const dy = (H - dh) / 2;
            ctx.drawImage(patternImage, dx, dy, dw, dh);
            ctx.globalCompositeOperation = 'source-in';
            ctx.fillStyle = selectedInkColor;
            ctx.fillRect(0, 0, W, H);
        }
        const inkTexture = new THREE.CanvasTexture(inkCanvas);
        if (THREE.SRGBColorSpace) inkTexture.colorSpace = THREE.SRGBColorSpace;
        block.material[4].map = inkTexture; block.material[4].bumpMap = block.userData.frontBumpTexture;
        block.material[4].needsUpdate = true;
    }
    updateStepButtons();
}

function layPaper() {
    if (!printState.inkApplied || printState.paperLaid) return;
    printState.paperLaid = true;
    const paperCanvas = document.createElement('canvas'); paperCanvas.width = 448; paperCanvas.height = 640;
        const ctx = paperCanvas.getContext('2d');
        ctx.fillStyle = selectedPaperColor; ctx.fillRect(0, 0, 448, 640);
        ctx.fillStyle = 'rgba(139,69,19,0.02)';
        for (let i = 0; i < 100; i++) { ctx.fillRect(Math.random()*448, Math.random()*640, Math.random()*5, Math.random()*5); }
        const paperTexture = new THREE.CanvasTexture(paperCanvas);
        if (THREE.SRGBColorSpace) paperTexture.colorSpace = THREE.SRGBColorSpace;
        const paperGeo = new THREE.PlaneGeometry(1.45, 2.05);
    const paperMat = new THREE.MeshStandardMaterial({ map: paperTexture, roughness: 0.9, metalness: 0, transparent: true, opacity: 0.9 });
    paperMesh = new THREE.Mesh(paperGeo, paperMat);
    paperMesh.position.z = 0.08; paperMesh.castShadow = true; paperMesh.receiveShadow = true;
    woodBlocks[currentModelIndex].add(paperMesh);
    updateStepButtons();
}

function doPrint() {
    if (!printState.paperLaid || printState.printed) return;
    printState.printed = true;
    if (paperMesh) {
        const W = 448, H = 640;
        const printCanvas = document.createElement('canvas'); printCanvas.width = W; printCanvas.height = H;
        const ctx = printCanvas.getContext('2d');
        ctx.fillStyle = selectedPaperColor; ctx.fillRect(0, 0, W, H);
        if (patternAlphaMask) {
            const ratio = Math.max(W / patternAlphaMask.width, H / patternAlphaMask.height);
            const dw = patternAlphaMask.width * ratio;
            const dh = patternAlphaMask.height * ratio;
            const dx = (W - dw) / 2;
            const dy = (H - dh) / 2;
            ctx.save();
            ctx.fillStyle = selectedInkColor;
            ctx.drawImage(patternAlphaMask, dx, dy, dw, dh);
            ctx.globalCompositeOperation = 'source-in';
            ctx.fillStyle = selectedInkColor;
            ctx.fillRect(0, 0, W, H);
            ctx.restore();
        } else if (patternImage) {
            const ratio = Math.max(W / patternImage.width, H / patternImage.height);
            const dw = patternImage.width * ratio;
            const dh = patternImage.height * ratio;
            const dx = (W - dw) / 2;
            const dy = (H - dh) / 2;
            ctx.drawImage(patternImage, dx, dy, dw, dh);
            ctx.globalCompositeOperation = 'source-in';
            ctx.fillStyle = selectedInkColor;
            ctx.fillRect(0, 0, W, H);
        }
        const printTexture = new THREE.CanvasTexture(printCanvas);
        if (THREE.SRGBColorSpace) printTexture.colorSpace = THREE.SRGBColorSpace;
        paperMesh.material.map = printTexture; paperMesh.material.needsUpdate = true;
    }
    updateStepButtons();
}

function revealPaper() {
    if (!printState.printed || printState.revealed) return;
    printState.revealed = true;
    const canvas = document.getElementById('result-canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = 448; canvas.height = 640;
    ctx.fillStyle = selectedPaperColor; ctx.fillRect(0, 0, 448, 640);
    const W = 448, H = 640;
    if (patternAlphaMask || patternImage) {
        const srcCanvas = patternAlphaMask || patternImage;
        const ratio = Math.max(W / srcCanvas.width, H / srcCanvas.height);
        const dw = srcCanvas.width * ratio;
        const dh = srcCanvas.height * ratio;
        const dx = (W - dw) / 2;
        const dy = (H - dh) / 2;
        const tempCanvas = document.createElement('canvas'); tempCanvas.width = W; tempCanvas.height = H;
        const tctx = tempCanvas.getContext('2d');
        tctx.save();
        tctx.translate(W, 0); tctx.scale(-1, 1);
        tctx.drawImage(srcCanvas, dx, dy, dw, dh);
        tctx.globalCompositeOperation = 'source-in';
        tctx.fillStyle = selectedInkColor;
        tctx.fillRect(0, 0, W, H);
        tctx.restore();
        // 结果画布与临时画布尺寸一致(448×640)，直接 1:1 绘制，避免非等比拉伸
        ctx.drawImage(tempCanvas, 0, 0);
    }
    const config = modelConfigs[currentModelIndex];
    document.getElementById('result-title').textContent = config.name;
    document.getElementById('result-meaning').textContent = '寓意：' + config.meaning;
    document.getElementById('result-desc').textContent = config.description;
    document.getElementById('result-modal').classList.add('show');
    updateStepButtons();
}

function resetPrint() {
    printState = { inkApplied: false, paperLaid: false, printed: false, revealed: false };
    document.getElementById('ink-panel').style.display = 'none';
    document.getElementById('paper-panel').style.display = 'none';
    document.getElementById('step-ink').classList.remove('completed');
    document.getElementById('step-paper').classList.remove('completed');
    document.getElementById('step-print').classList.remove('completed');
    document.getElementById('step-reveal').classList.remove('completed');
    setStepEnabled('step-ink', true); setStepEnabled('step-paper', false);
    setStepEnabled('step-print', false); setStepEnabled('step-reveal', false);
    document.getElementById('result-modal').classList.remove('show');
    if (paperMesh) { if (paperMesh.parent) paperMesh.parent.remove(paperMesh); paperMesh.geometry.dispose(); paperMesh.material.dispose(); paperMesh = null; }
    const block = woodBlocks[currentModelIndex];
    if (block) { block.material[4].map = block.userData.frontTexture; block.material[4].bumpMap = block.userData.frontBumpTexture; block.material[4].needsUpdate = true; }
    selectedInkColor = '#000000'; selectedInkName = '黑色';
    selectedPaperColor = '#fdf5e6'; selectedPaperName = '米黄';
    updateColorUI();
}

function closeModal() { document.getElementById('result-modal').classList.remove('show'); resetPrint(); }
window.addEventListener('load', init);
