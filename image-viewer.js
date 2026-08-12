(function() {
    'use strict';

    var MIN_SCALE = 1;
    var MAX_SCALE = 5;
    var SCALE_STEP = 0.2;

    var viewer = null;
    var viewerImg = null;
    var viewerStage = null;
    var scaleLabel = null;
    var currentScale = 1;
    var offsetX = 0;
    var offsetY = 0;
    var dragging = false;
    var dragStartX = 0;
    var dragStartY = 0;
    var dragStartOffsetX = 0;
    var dragStartOffsetY = 0;
    var active = false;

    function ensureViewer() {
        if (viewer) return;

        viewer = document.createElement('div');
        viewer.id = 'globalImgViewer';
        viewer.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.96);z-index:999999;display:none;justify-content:center;align-items:center;';

        viewer.innerHTML = 
            '<div style="position:absolute;top:20px;left:50%;transform:translateX(-50%);background:rgba(255,255,255,0.1);color:rgba(255,255,255,0.8);padding:8px 20px;border-radius:20px;font-size:12px;backdrop-filter:blur(10px);pointer-events:none;" id="viewerHint">滚轮缩放 · 拖拽移动 · Esc关闭</div>' +
            '<button type="button" id="viewerClose" style="position:absolute;top:20px;right:30px;width:44px;height:44px;background:rgba(255,255,255,0.1);border:2px solid rgba(255,255,255,0.3);color:#fff;font-size:20px;border-radius:50%;cursor:pointer;display:flex;align-items:center;justify-content:center;z-index:10;">✕</button>' +
            '<div id="viewerStage" style="width:100%;height:100%;display:flex;justify-content:center;align-items:center;overflow:hidden;touch-action:none;cursor:default;">' +
            '<img id="viewerImg" style="max-width:90vw;max-height:85vh;object-fit:contain;transition:transform 0.12s ease-out;user-select:none;-webkit-user-drag:none;pointer-events:none;will-change:transform;" alt="">' +
            '</div>' +
            '<div style="position:absolute;bottom:30px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:15px;background:rgba(255,255,255,0.1);border:1px solid rgba(255,255,255,0.2);border-radius:30px;padding:10px 20px;backdrop-filter:blur(10px);z-index:10;">' +
            '<button type="button" id="viewerZoomOut" style="width:36px;height:36px;background:rgba(255,255,255,0.15);border:none;color:#fff;font-size:16px;border-radius:50%;cursor:pointer;display:flex;align-items:center;justify-content:center;">−</button>' +
            '<span id="viewerScale" style="color:#fff;font-size:14px;font-weight:500;min-width:55px;text-align:center;">100%</span>' +
            '<button type="button" id="viewerZoomIn" style="width:36px;height:36px;background:rgba(255,255,255,0.15);border:none;color:#fff;font-size:16px;border-radius:50%;cursor:pointer;display:flex;align-items:center;justify-content:center;">+</button>' +
            '<button type="button" id="viewerReset" style="width:36px;height:36px;background:rgba(255,255,255,0.15);border:none;color:#fff;font-size:14px;border-radius:50%;cursor:pointer;display:flex;align-items:center;justify-content:center;">⟲</button>' +
            '</div>';

        document.body.appendChild(viewer);

        viewerImg = document.getElementById('viewerImg');
        viewerStage = document.getElementById('viewerStage');
        scaleLabel = document.getElementById('viewerScale');

        document.getElementById('viewerClose').addEventListener('click', hideViewer);
        document.getElementById('viewerZoomIn').addEventListener('click', function(e) { e.stopPropagation(); changeScale(SCALE_STEP); });
        document.getElementById('viewerZoomOut').addEventListener('click', function(e) { e.stopPropagation(); changeScale(-SCALE_STEP); });
        document.getElementById('viewerReset').addEventListener('click', function(e) { e.stopPropagation(); resetScale(); });

        viewerStage.addEventListener('wheel', onWheel, { passive: false });
        viewerStage.addEventListener('mousedown', onMouseDown);
        viewerStage.addEventListener('touchstart', onTouchStart, { passive: false });
        viewerStage.addEventListener('touchmove', onTouchMove, { passive: false });
        viewerStage.addEventListener('touchend', onTouchEnd);

        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
        document.addEventListener('keydown', onKeyDown);
    }

    function showViewer(src, alt) {
        ensureViewer();
        if (!src) return;

        currentScale = 1;
        offsetX = 0;
        offsetY = 0;

        viewerImg.onload = function() {
            applyTransform();
        };
        viewerImg.onerror = function() {
            viewerImg.alt = '图片加载失败';
        };
        viewerImg.src = src;
        viewerImg.alt = alt || '';
        viewerImg.style.opacity = '1';

        viewer.style.display = 'flex';
        viewerStage.style.cursor = 'grab';
        document.body.style.overflow = 'hidden';
        active = true;

        var hint = document.getElementById('viewerHint');
        if (hint) {
            hint.style.opacity = '1';
            setTimeout(function() { hint.style.opacity = '0'; }, 3000);
        }
    }

    function hideViewer() {
        if (!active) return;
        active = false;
        viewer.style.display = 'none';
        viewerStage.style.cursor = 'default';
        document.body.style.overflow = '';
        currentScale = 1;
        offsetX = 0;
        offsetY = 0;
        applyTransform();
    }

    function applyTransform() {
        if (viewerImg) {
            viewerImg.style.transform = 'translate(' + offsetX + 'px,' + offsetY + 'px) scale(' + currentScale + ')';
        }
    }

    function changeScale(delta, centerX, centerY) {
        var newScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, currentScale + delta));
        if (newScale === currentScale) return;

        var stageRect = viewerStage.getBoundingClientRect();
        var cx = (centerX !== undefined) ? centerX - stageRect.left : stageRect.width / 2;
        var cy = (centerY !== undefined) ? centerY - stageRect.top : stageRect.height / 2;

        offsetX = cx - (cx - offsetX) * (newScale / currentScale);
        offsetY = cy - (cy - offsetY) * (newScale / currentScale);

        currentScale = newScale;
        applyTransform();
        updateScaleText();
    }

    function resetScale() {
        currentScale = 1;
        offsetX = 0;
        offsetY = 0;
        applyTransform();
        updateScaleText();
    }

    function updateScaleText() {
        if (scaleLabel) {
            scaleLabel.textContent = Math.round(currentScale * 100) + '%';
        }
    }

    function onWheel(e) {
        e.preventDefault();
        var d = e.deltaY < 0 ? SCALE_STEP : -SCALE_STEP;
        changeScale(d, e.clientX, e.clientY);
    }

    function onMouseDown(e) {
        if (e.button !== 0) return;
        e.preventDefault();
        dragging = true;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        dragStartOffsetX = offsetX;
        dragStartOffsetY = offsetY;
        viewerStage.style.cursor = 'grabbing';
    }

    function onMouseMove(e) {
        if (!dragging) return;
        offsetX = dragStartOffsetX + e.clientX - dragStartX;
        offsetY = dragStartOffsetY + e.clientY - dragStartY;
        applyTransform();
    }

    function onMouseUp() {
        dragging = false;
        viewerStage.style.cursor = currentScale > 1 ? 'grab' : 'default';
    }

    var touchStartDistance = 0;
    var touchStartScale = 1;
    var lastTapTime = 0;

    function onTouchStart(e) {
        if (e.touches.length === 2) {
            e.preventDefault();
            touchStartDistance = calcTouchDistance(e.touches);
            touchStartScale = currentScale;
        } else if (e.touches.length === 1) {
            var now = Date.now();
            if (now - lastTapTime < 300) {
                handleTouchDoubleTap(e.touches[0]);
            }
            lastTapTime = now;

            dragging = true;
            dragStartX = e.touches[0].clientX;
            dragStartY = e.touches[0].clientY;
            dragStartOffsetX = offsetX;
            dragStartOffsetY = offsetY;
        }
    }

    function onTouchMove(e) {
        if (e.touches.length === 2 && touchStartDistance > 0) {
            e.preventDefault();
            var dist = calcTouchDistance(e.touches);
            var newScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, touchStartScale * (dist / touchStartDistance)));
            currentScale = newScale;
            applyTransform();
            updateScaleText();
        } else if (e.touches.length === 1 && dragging) {
            e.preventDefault();
            offsetX = dragStartOffsetX + e.touches[0].clientX - dragStartX;
            offsetY = dragStartOffsetY + e.touches[0].clientY - dragStartY;
            applyTransform();
        }
    }

    function onTouchEnd() {
        dragging = false;
        touchStartDistance = 0;
        if (currentScale < MIN_SCALE) {
            resetScale();
        }
    }

    function calcTouchDistance(touches) {
        var dx = touches[0].clientX - touches[1].clientX;
        var dy = touches[0].clientY - touches[1].clientY;
        return Math.sqrt(dx * dx + dy * dy);
    }

    function handleTouchDoubleTap(touch) {
        var rect = viewerStage.getBoundingClientRect();
        var tx = touch.clientX - rect.left;
        var ty = touch.clientY - rect.top;

        if (currentScale === 1) {
            offsetX = tx - rect.width / 2;
            offsetY = ty - rect.height / 2;
            currentScale = 2;
        } else {
            resetScale();
            return;
        }
        applyTransform();
        updateScaleText();
    }

    function onKeyDown(e) {
        if (!active) return;
        switch (e.key) {
            case 'Escape': hideViewer(); break;
            case '+': case '=': changeScale(SCALE_STEP); break;
            case '-': case '_': changeScale(-SCALE_STEP); break;
            case '0': resetScale(); break;
        }
    }

    function getImgSrc(el) {
        if (!el) return '';
        if (el.tagName === 'IMG') {
            var s = el.getAttribute('data-src') || el.getAttribute('src') || '';
            if (s && s.indexOf('data:') === 0) s = el.getAttribute('data-src') || '';
            return s;
        }
        var bg = el.style.backgroundImage || '';
        var m = bg.match(/url\(["']?([^"')]+)["']?\)/);
        return m ? m[1] : '';
    }

    function handleDocClick(e) {
        var target = e.target;
        if (!target || !target.closest) return;

        if (target.closest('#globalImgViewer')) return;
        // 文创展示页卡片介绍浮层（.card-body）上的点击不触发图片查看器
        if (target.closest('.cultural-card .card-body')) return;

        var imgEl = target.closest('.image-container img, .detail-image img, .step-img img, .cultural-card .card-img img, .zodiac-grid .zodiac-cell img');
        if (imgEl) {
            e.preventDefault();
            e.stopPropagation();
            showViewer(getImgSrc(imgEl), imgEl.alt || '');
            return;
        }

        var bgEl = target.closest('.work-image, .artist-image, .product-image');
        if (bgEl) {
            e.preventDefault();
            e.stopPropagation();
            var src = getImgSrc(bgEl);
            if (src) showViewer(src, bgEl.title || '');
            return;
        }

        var container = target.closest('.image-container');
        if (container && target.tagName !== 'IMG') {
            var innerImg = container.querySelector('img');
            if (innerImg) {
                e.preventDefault();
                e.stopPropagation();
                showViewer(getImgSrc(innerImg), innerImg.alt || '');
            } else {
                var bgSrc = getImgSrc(container);
                if (bgSrc) {
                    e.preventDefault();
                    e.stopPropagation();
                    var tooltip = container.querySelector('.image-tooltip');
                    showViewer(bgSrc, tooltip ? tooltip.textContent.trim() : '');
                }
            }
        }
    }

    function addZoomStyles() {
        var style = document.createElement('style');
        style.textContent =
            '.image-container img, .detail-image img, .work-image, .artist-image, .product-image, .step-img img { cursor: zoom-in !important; }' +
            '.feature-image.image-container { cursor: zoom-in !important; }' +
            '.cultural-card .card-img img, .zodiac-grid .zodiac-cell img { cursor: zoom-in !important; }' +
            'img { -webkit-user-drag: none; user-select: none; }';
        document.head.appendChild(style);
    }

    function init() {
        addZoomStyles();
        document.addEventListener('click', handleDocClick, false);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
