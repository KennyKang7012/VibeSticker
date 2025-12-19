document.addEventListener('DOMContentLoaded', () => {
    // 1. 初始化 Fabric.js 畫布
    const canvas = new fabric.Canvas('canvas', {
        width: 500,
        height: 500,
        backgroundColor: '#0f172a',
        selection: false,
        preserveObjectStacking: true
    });

    // 2. DOM 元素引用
    const elements = {
        fileInput: document.getElementById('file-input'),
        uploadBtn: document.getElementById('upload-btn'),
        uploadPlaceholder: document.getElementById('upload-placeholder'),
        textInput: document.getElementById('text-input'),
        addTextBtn: document.getElementById('add-text-btn'),
        clearTextBtn: document.getElementById('clear-text-btn'),
        undoBtn: document.getElementById('undo-btn'),
        fontSelect: document.getElementById('font-family-select'),
        boldBtn: document.getElementById('bold-btn'),
        italicBtn: document.getElementById('italic-btn'),
        underlineBtn: document.getElementById('underline-btn'),
        downloadBtn: document.getElementById('download-btn'),
        fullPageBtn: document.getElementById('full-page-btn'),
        zoomInBtn: document.getElementById('zoom-in-btn'),
        zoomOutBtn: document.getElementById('zoom-out-btn'),
        zoomResetBtn: document.getElementById('zoom-reset-btn'),
        zoomLevelDisplay: document.getElementById('zoom-level'),
        panToolBtn: document.getElementById('pan-tool-btn'),
        textColorPreview: document.getElementById('text-color-preview'),
        strokeColorPreview: document.getElementById('stroke-color-preview'),
        bgColorPreview: document.getElementById('bg-color-preview'),
        colorPickerHidden: document.getElementById('color-picker-hidden'),
        eyeDropperBtn: document.getElementById('eye-dropper-btn'),
        textTrigger: document.getElementById('text-picker-trigger'),
        strokeTrigger: document.getElementById('stroke-picker-trigger'),
        bgTrigger: document.getElementById('bg-picker-trigger')
    };

    // 3. 狀態管理
    let roiRect = null;
    let isDragging = false, isPanningMode = false, isActualPanning = false;
    let startX, startY, lastPosX, lastPosY, currentZoom = 1, lastActivePosition = null;
    let historyStack = []; // 復原紀錄棧

    let currentState = {
        textColor: '#7a7a7a',
        strokeColor: '#ffffff',
        bgColor: '#ffffff',
        targetType: 'bg'
    };

    // --- 核心：復原功能 (Undo) ---
    function saveState() {
        if (historyStack.length > 20) historyStack.shift(); // 限制最多 20 步
        historyStack.push(JSON.stringify(canvas.toJSON(['name', 'selectable', 'evented', 'shadow', 'strokeUniform', 'paintFirst'])));
    }

    if (elements.undoBtn) {
        elements.undoBtn.addEventListener('click', () => {
            if (historyStack.length > 0) {
                const lastState = historyStack.pop();
                canvas.loadFromJSON(lastState, () => {
                    canvas.renderAll();
                    // 重新獲得背景圖與 ROI 引用
                    roiRect = canvas.getObjects().find(o => o.name === 'temp-roi');
                });
            }
        });
    }

    // --- 全螢幕模式 ---
    if (elements.fullPageBtn) {
        elements.fullPageBtn.addEventListener('click', () => {
            const url = chrome.runtime.getURL('popup.html');
            chrome.tabs.create({ url });
        });
    }

    // --- 圖片上傳 ---
    function handleImage(file) {
        if (!file || !file.type.startsWith('image/')) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            fabric.Image.fromURL(e.target.result, (img) => {
                saveState(); // 上傳前存一步
                canvas.clear();
                canvas.setWidth(img.width);
                canvas.setHeight(img.height);
                img.set({ left: 0, top: 0, selectable: false, evented: false, name: 'background-image' });
                canvas.add(img);
                if (elements.uploadPlaceholder) elements.uploadPlaceholder.style.display = 'none';
                fitToView();
                sampleInitialColors(img);
                canvas.renderAll();
            });
        };
        reader.readAsDataURL(file);
    }

    function fitToView() {
        const container = document.querySelector('.canvas-section');
        if (!container) return;
        const scale = Math.min((container.clientWidth - 40) / canvas.width, (container.clientHeight - 40) / canvas.height, 1);
        updateZoom(scale);
        canvas.viewportTransform[4] = (container.clientWidth - canvas.width * scale) / 2;
        canvas.viewportTransform[5] = (container.clientHeight - canvas.height * scale) / 2;
    }

    function sampleInitialColors(img) {
        try {
            const temp = document.createElement('canvas'); temp.width = img.width; temp.height = img.height;
            const ctx = temp.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img._element, 0, 0);
            const p = ctx.getImageData(10, 10, 1, 1).data;
            updateBgColor(rgbToHex(p[0], p[1], p[2]));
            updateStrokeColor('#ffffff'); updateTextColor('#333333');
        } catch (e) { }
    }

    function rgbToHex(r, g, b) { return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1); }
    elements.uploadBtn.addEventListener('click', () => elements.fileInput.click());
    elements.fileInput.addEventListener('change', (e) => handleImage(e.target.files[0]));

    // --- 縮放與導覽 ---
    function updateZoom(newZoom) {
        currentZoom = Math.min(Math.max(0.01, newZoom), 20);
        canvas.setZoom(currentZoom);
        if (elements.zoomLevelDisplay) elements.zoomLevelDisplay.innerText = `${Math.round(currentZoom * 100)}%`;
        canvas.renderAll();
    }

    if (elements.zoomInBtn) elements.zoomInBtn.addEventListener('click', () => updateZoom(currentZoom * 1.2));
    if (elements.zoomOutBtn) elements.zoomOutBtn.addEventListener('click', () => updateZoom(currentZoom / 1.2));
    if (elements.zoomResetBtn) elements.zoomResetBtn.addEventListener('click', fitToView);

    if (elements.panToolBtn) {
        elements.panToolBtn.addEventListener('click', () => {
            isPanningMode = !isPanningMode;
            elements.panToolBtn.classList.toggle('active', isPanningMode);
            canvas.defaultCursor = isPanningMode ? 'grab' : 'default';
            canvas.forEachObject(o => { if (o.type !== 'image' && o.name !== 'background-image') o.selectable = !isPanningMode; });
            if (isPanningMode) canvas.discardActiveObject().renderAll();
        });
    }

    canvas.on('mouse:wheel', (opt) => {
        const delta = opt.e.deltaY;
        let zoom = canvas.getZoom() * (0.999 ** delta);
        zoom = Math.min(Math.max(0.01, zoom), 20);
        canvas.zoomToPoint(new fabric.Point(opt.e.offsetX, opt.e.offsetY), zoom);
        currentZoom = zoom;
        if (elements.zoomLevelDisplay) elements.zoomLevelDisplay.innerText = `${Math.round(currentZoom * 100)}%`;
        opt.e.preventDefault(); opt.e.stopPropagation();
    });

    // --- 框選行為 ---
    canvas.on('mouse:down', (options) => {
        const e = options.e;
        if (isPanningMode || e.altKey) {
            isActualPanning = true; canvas.defaultCursor = 'grabbing';
            lastPosX = e.clientX; lastPosY = e.clientY; return;
        }
        if (options.target && options.target.type !== 'image' && options.target.name !== 'background-image') return;
        isDragging = true;
        const pointer = canvas.getPointer(e); startX = pointer.x; startY = pointer.y;
        if (roiRect && roiRect.name !== 'permanent-mask') canvas.remove(roiRect);
        roiRect = new fabric.Rect({
            left: startX, top: startY, width: 0, height: 0,
            fill: 'rgba(255, 255, 0, 0.1)', stroke: 'yellow',
            strokeWidth: 2 / currentZoom, strokeDashArray: [5 / currentZoom, 5 / currentZoom],
            selectable: true, name: 'temp-roi'
        });
        canvas.add(roiRect);
    });

    canvas.on('mouse:move', (options) => {
        const e = options.e;
        if (isActualPanning) {
            const vpt = canvas.viewportTransform;
            vpt[4] += e.clientX - lastPosX; vpt[5] += e.clientY - lastPosY;
            canvas.requestRenderAll(); lastPosX = e.clientX; lastPosY = e.clientY; return;
        }
        if (!isDragging || !roiRect || roiRect.name === 'permanent-mask') return;
        const pointer = canvas.getPointer(e);
        roiRect.set({ left: Math.min(startX, pointer.x), top: Math.min(startY, pointer.y), width: Math.abs(startX - pointer.x), height: Math.abs(startY - pointer.y) });
        canvas.renderAll();
    });

    canvas.on('mouse:up', () => {
        isDragging = false;
        if (isActualPanning) { isActualPanning = false; canvas.defaultCursor = isPanningMode ? 'grab' : 'default'; }
        if (roiRect && roiRect.name !== 'permanent-mask') {
            if (roiRect.width < 5 || roiRect.height < 5) { canvas.remove(roiRect); roiRect = null; }
            else {
                canvas.setActiveObject(roiRect);
                lastActivePosition = { left: roiRect.left, top: roiRect.top, width: roiRect.width, height: roiRect.height };
                sampleTripleColors(roiRect);
            }
        }
    });

    // --- 顏色與清除 ---
    function updateTextColor(c) { currentState.textColor = c; if (elements.textColorPreview) elements.textColorPreview.style.backgroundColor = c; const o = canvas.getActiveObject(); if (o && o.type === 'i-text') { o.set('fill', c); canvas.renderAll(); } }
    function updateStrokeColor(c) { currentState.strokeColor = c; if (elements.strokeColorPreview) elements.strokeColorPreview.style.backgroundColor = c; const o = canvas.getActiveObject(); if (o && o.type === 'i-text') { o.set({ stroke: c, strokeWidth: o.fontSize * 0.15 }); canvas.renderAll(); } }
    function updateBgColor(c) { currentState.bgColor = c; if (elements.bgColorPreview) elements.bgColorPreview.style.backgroundColor = c; const o = canvas.getActiveObject(); if (o && o.type === 'rect') { o.set({ fill: c, shadow: new fabric.Shadow({ color: c, blur: 20 / currentZoom, offsetX: 0, offsetY: 0 }) }); canvas.renderAll(); } }

    Object.keys(triggers = { text: elements.textTrigger, stroke: elements.strokeTrigger, bg: elements.bgTrigger }).forEach(k => { if (triggers[k]) triggers[k].addEventListener('click', () => { currentState.targetType = k; elements.colorPickerHidden.click(); }) });
    if (elements.colorPickerHidden) elements.colorPickerHidden.addEventListener('input', (e) => {
        const v = e.target.value;
        if (currentState.targetType === 'text') updateTextColor(v); else if (currentState.targetType === 'stroke') updateStrokeColor(v); else updateBgColor(v);
    });

    if (elements.eyeDropperBtn) {
        elements.eyeDropperBtn.addEventListener('click', async () => {
            if (!window.EyeDropper) return;
            try { const r = await new EyeDropper().open(); const hex = r.sRGBHex; if (currentState.targetType === 'text') updateTextColor(hex); else if (currentState.targetType === 'stroke') updateStrokeColor(hex); else updateBgColor(hex); } catch (e) { }
        });
    }

    if (elements.clearTextBtn) {
        elements.clearTextBtn.addEventListener('click', () => {
            saveState(); // 清除前存一步
            let t = canvas.getActiveObject(); if (!t || t.type !== 'rect') t = roiRect;
            if (t && t.type === 'rect') {
                t.set({ fill: currentState.bgColor, stroke: 'transparent', strokeDashArray: null, name: 'permanent-mask', shadow: new fabric.Shadow({ color: currentState.bgColor, blur: 20 / currentZoom, offsetX: 0, offsetY: 0 }) });
                lastActivePosition = { left: t.left, top: t.top, width: t.width, height: t.height }; roiRect = null; canvas.discardActiveObject().renderAll();
            } else alert('請先框選區域');
        });
    }

    // --- 應用文字與字型 ---
    if (elements.addTextBtn) {
        elements.addTextBtn.addEventListener('click', () => {
            const text = elements.textInput.value.trim();
            if (!text || !lastActivePosition) { if (!lastActivePosition) alert('請先框選目標區域'); return; }
            saveState(); // 新增文字前存一步
            const pos = lastActivePosition; const fs = Math.min(250, pos.height * 0.9);
            const selectedFont = elements.fontSelect ? elements.fontSelect.value : '-apple-system';

            const textObj = new fabric.IText(text, {
                left: pos.left + pos.width / 2, top: pos.top + pos.height / 2, originX: 'center', originY: 'center',
                fontFamily: selectedFont, fill: currentState.textColor, fontSize: fs,
                stroke: currentState.strokeColor, strokeWidth: fs * 0.15, strokeUniform: true, paintFirst: 'stroke',
                fontWeight: elements.boldBtn.classList.contains('active') ? 'bold' : 'normal',
                fontStyle: elements.italicBtn.classList.contains('active') ? 'italic' : 'normal',
                underline: elements.underlineBtn.classList.contains('active')
            });
            canvas.add(textObj).bringToFront(textObj).setActiveObject(textObj);
            elements.textInput.value = ''; canvas.renderAll();
        });
    }

    // --- 字型即時預覽 (如果選取了文字) ---
    if (elements.fontSelect) {
        elements.fontSelect.addEventListener('change', () => {
            const obj = canvas.getActiveObject();
            if (obj && obj.type === 'i-text') {
                obj.set('fontFamily', elements.fontSelect.value);
                canvas.renderAll();
            }
        });
    }

    function sampleTripleColors(rect) {
        const bg = canvas.getObjects().find(o => o.name === 'background-image'); if (!bg) return;
        try {
            const temp = document.createElement('canvas'); temp.width = bg.width; temp.height = bg.height;
            const ctx = temp.getContext('2d', { willReadFrequently: true }); ctx.drawImage(bg._element, 0, 0); const rx = rect.left, ry = rect.top, rw = rect.width, rh = rect.height;
            const cD = ctx.getImageData(rx + rw / 2, ry + rh / 2, 1, 1).data; updateTextColor(rgbToHex(cD[0], cD[1], cD[2]));
            const sD = ctx.getImageData(rx + rw / 4, ry + rh / 4, 1, 1).data; updateStrokeColor(rgbToHex(sD[0], sD[1], sD[2]));
            const bD = ctx.getImageData(Math.max(0, rx - 5), Math.max(0, ry - 5), 1, 1).data; updateBgColor(rgbToHex(bD[0], bD[1], bD[2]));
        } catch (e) { }
    }

    if (elements.downloadBtn) {
        elements.downloadBtn.addEventListener('click', () => {
            const sz = canvas.getZoom(), svpt = canvas.viewportTransform.slice();
            canvas.setZoom(1); canvas.setViewportTransform([1, 0, 0, 1, 0, 0]);
            canvas.discardActiveObject().renderAll();
            const link = document.createElement('a');
            link.download = `sticker_${Date.now()}.png`; link.href = canvas.toDataURL({ format: 'png', quality: 1.0 });
            link.click();
            canvas.setZoom(sz); canvas.setViewportTransform(svpt); canvas.renderAll();
        });
    }

    window.addEventListener('keydown', (e) => {
        if ((e.key === 'Delete' || e.key === 'Backspace') && canvas.getActiveObject() && !canvas.getActiveObject().isEditing) {
            saveState(); canvas.remove(canvas.getActiveObject()); canvas.renderAll();
        }
        if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); elements.undoBtn.click(); }
    });

    [elements.boldBtn, elements.italicBtn, elements.underlineBtn].forEach(btn => {
        if (btn) btn.addEventListener('click', () => {
            btn.classList.toggle('active'); const o = canvas.getActiveObject();
            if (o && o.type === 'i-text') {
                if (btn === elements.boldBtn) o.set('fontWeight', btn.classList.contains('active') ? 'bold' : 'normal');
                if (btn === elements.italicBtn) o.set('fontStyle', btn.classList.contains('active') ? 'italic' : 'normal');
                if (btn === elements.underlineBtn) o.set('underline', btn.classList.contains('active'));
                canvas.renderAll();
            }
        })
    });
});
