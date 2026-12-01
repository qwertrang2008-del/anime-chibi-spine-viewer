(() => {
  "use strict";

  const CAT_TABS = [
    { key: "all", label: "Tất cả" },
    { key: "sanim", label: "Nhân vật Chiến đấu" },
    { key: "sbody", label: "Nhân vật Tạo hình" },
    { key: "seffect", label: "Hiệu ứng Kỹ năng" },
    { key: "sbuff", label: "Hiệu ứng Buff" },
    { key: "uieffect", label: "Hiệu ứng UI" },
  ];

  const state = {
    all: [],
    byIndex: new Map(),
    filtered: [],
    search: "",
    category: "all",
    feature: "all",
    sort: "index",
    view: "grid",
    currentModalIdx: -1,
    currentItem: null,
  };

  // DOM refs
  const searchInput = document.getElementById("search-input");
  const clearSearchBtn = document.getElementById("clear-search");
  const featureSelect = document.getElementById("feature-filter");
  const sortSelect = document.getElementById("sort-select");
  const viewGridBtn = document.getElementById("view-grid-btn");
  const viewTableBtn = document.getElementById("view-table-btn");
  const catTabsEl = document.getElementById("cat-tabs");
  const resultCountEl = document.getElementById("result-count");
  const gridEl = document.getElementById("grid-container");
  const tableWrapEl = document.getElementById("table-container");
  const tableBodyEl = document.getElementById("table-body");
  const emptyStateEl = document.getElementById("empty-state");
  const resetFiltersBtn = document.getElementById("reset-filters-btn");

  // Modal DOM refs
  const modalBackdrop = document.getElementById("inspector-modal");
  const modalIndex = document.getElementById("modal-index");
  const modalTitle = document.getElementById("modal-title");
  const modalSubtitle = document.getElementById("modal-subtitle");
  const prevBtn = document.getElementById("prev-btn");
  const nextBtn = document.getElementById("next-btn");
  const closeModalBtn = document.getElementById("close-modal-btn");

  const stageBox = document.getElementById("stage-box");
  const canvas = document.getElementById("spine-canvas");
  const fallbackThumb = document.getElementById("fallback-thumb");
  const stageStatus = document.getElementById("stage-status");
  const fitViewBtn = document.getElementById("fit-view-btn");
  const flipXBtn = document.getElementById("flip-x-btn");
  const snapshotBtn = document.getElementById("snapshot-btn");
  const bgDots = document.querySelectorAll(".bg-dot");

  const playPauseBtn = document.getElementById("play-pause-btn");
  const speedRange = document.getElementById("speed-range");
  const speedReadout = document.getElementById("speed-readout");
  const loopToggle = document.getElementById("loop-toggle");
  const debugBonesToggle = document.getElementById("debug-bones-toggle");
  const pmaToggle = document.getElementById("pma-toggle");

  const animCountEl = document.getElementById("anim-count");
  const animListEl = document.getElementById("anim-list");
  const relatedSectionEl = document.getElementById("related-section");
  const relatedCountEl = document.getElementById("related-count");
  const relatedListEl = document.getElementById("related-list");

  const metaCategory = document.getElementById("meta-category");
  const metaId = document.getElementById("meta-id");
  const metaFolder = document.getElementById("meta-folder");
  const metaAtlas = document.getElementById("meta-atlas");
  const metaSpine = document.getElementById("meta-spine");
  const metaStats = document.getElementById("meta-stats");
  const dlJsonBtn = document.getElementById("dl-json-btn");
  const dlAtlasBtn = document.getElementById("dl-atlas-btn");
  const dlPngBtn = document.getElementById("dl-png-btn");
  const modalStaticThumb = document.getElementById("modal-static-thumb");
  const metaThumbName = document.getElementById("meta-thumb-name");

  // Spine runtime state
  let glContext = null;
  let sceneRenderer = null;
  let activeAssetManager = null;
  let activeSkeleton = null;
  let activeAnimState = null;
  let activeAnimName = "";
  let isPlaying = true;
  let playbackSpeed = 1;
  let isFlippedX = false;
  let lastFrameTime = 0;
  let rafId = null;
  let loadToken = 0;
  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let camStartX = 0;
  let camStartY = 0;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function padIndex(n) {
    return String(n).padStart(3, "0");
  }

  function isEffectCategory(cat) {
    return cat === "seffect" || cat === "sbuff" || cat === "uieffect";
  }

  function catBadgeHtml(item) {
    return `<span class="cat-tag cat-${escapeHtml(item.category)}">${escapeHtml(item.category_short)}</span>`;
  }

  function buildCatTabs() {
    const counts = { all: state.all.length };
    for (const item of state.all) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    catTabsEl.innerHTML = "";
    for (const tab of CAT_TABS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cat-pill" + (state.category === tab.key ? " active" : "");
      btn.dataset.cat = tab.key;
      btn.textContent = `${tab.label} (${counts[tab.key] || 0})`;
      btn.addEventListener("click", () => {
        state.category = tab.key;
        buildCatTabs();
        applyFilters();
      });
      catTabsEl.appendChild(btn);
    }
  }

  function applyFilters() {
    const q = state.search.trim().toLowerCase().replace(/^#/, "");
    let list = state.all.filter((it) => {
      if (state.category !== "all" && it.category !== state.category) return false;
      if (state.feature === "characters" && it.category !== "sanim" && it.category !== "sbody") return false;
      if (state.feature === "effects" && !isEffectCategory(it.category)) return false;
      if (state.feature === "linked" && (!it.related || it.related.length === 0)) return false;
      if (state.feature === "ultimateskill" && !it.animations.includes("ultimateskill")) return false;
      if (state.feature === "superskill" && !it.animations.some((a) => a.startsWith("superskill"))) return false;
      if (state.feature === "many-anims" && it.anim_count < 10) return false;

      if (!q) return true;
      return (
        it.id.toLowerCase().includes(q) ||
        it.code.toLowerCase().includes(q) ||
        it.name.toLowerCase().includes(q) ||
        it.category_label.toLowerCase().includes(q) ||
        it.category_short.toLowerCase().includes(q) ||
        it.folder_name.toLowerCase().includes(q) ||
        String(it.index) === q ||
        padIndex(it.index) === q ||
        it.animations.some((a) => a.toLowerCase().includes(q))
      );
    });

    if (state.sort === "id") {
      list = [...list].sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
    } else if (state.sort === "anims") {
      list = [...list].sort((a, b) => b.anim_count - a.anim_count || a.index - b.index);
    } else if (state.sort === "bones") {
      list = [...list].sort((a, b) => b.bones_count - a.bones_count || a.index - b.index);
    } else {
      list = [...list].sort((a, b) => a.index - b.index);
    }

    state.filtered = list;
    clearSearchBtn.hidden = state.search.length === 0;
    resultCountEl.textContent = `Hiển thị ${list.length} / ${state.all.length}`;
    renderResults();
  }

  function renderResults() {
    const list = state.filtered;
    if (list.length === 0) {
      gridEl.hidden = true;
      tableWrapEl.hidden = true;
      emptyStateEl.hidden = false;
      return;
    }

    emptyStateEl.hidden = true;

    if (state.view === "grid") {
      gridEl.hidden = false;
      tableWrapEl.hidden = true;
      const frag = document.createDocumentFragment();
      list.forEach((it, idx) => {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "spine-card";
        const fxClass = isEffectCategory(it.category) ? " stage-fx" : "";
        card.innerHTML = `
          <div class="card-stage${fxClass}">
            <span class="card-idx mono">#${padIndex(it.index)}</span>
            ${catBadgeHtml(it)}
            <img src="thumbs/${it.index}.png" alt="${escapeHtml(it.name)}" loading="lazy" />
          </div>
          <p class="card-title">${escapeHtml(it.name)}</p>
          <div class="card-meta-row">
            <span class="card-id mono">${escapeHtml(it.id)}</span>
            <span class="card-anims">${it.anim_count} anim</span>
          </div>
        `;
        card.addEventListener("click", () => openModalByFilteredIdx(idx));
        frag.appendChild(card);
      });
      gridEl.innerHTML = "";
      gridEl.appendChild(frag);
    } else {
      gridEl.hidden = true;
      tableWrapEl.hidden = false;
      const frag = document.createDocumentFragment();
      list.forEach((it, idx) => {
        const tr = document.createElement("tr");
        const fxClass = isEffectCategory(it.category) ? " thumb-fx" : "";
        tr.innerHTML = `
          <td><img class="table-thumb${fxClass}" src="thumbs/${it.index}.png" alt="${escapeHtml(it.name)}" loading="lazy" /></td>
          <td class="mono">#${padIndex(it.index)}</td>
          <td><strong>${escapeHtml(it.name)}</strong><div class="mono" style="font-size:11.5px;color:var(--ink-muted)">${escapeHtml(it.id)}</div></td>
          <td>${catBadgeHtml(it)}</td>
          <td class="mono">${it.anim_count} anim</td>
          <td class="mono">${it.bones_count} / ${it.slots_count}</td>
          <td class="mono" style="font-size:12px">${escapeHtml(it.folder_name)}</td>
          <td><button type="button" class="btn btn-secondary btn-sm">Xem Spine</button></td>
        `;
        tr.addEventListener("click", () => openModalByFilteredIdx(idx));
        frag.appendChild(tr);
      });
      tableBodyEl.innerHTML = "";
      tableBodyEl.appendChild(frag);
    }
  }

  // Resilient AtlasAttachmentLoader: trims trailing whitespace and safely skips missing optional regions
  function createSafeAtlasLoader(atlas) {
    const loader = new spine.AtlasAttachmentLoader(atlas);
    const findRegionSafe = (path) => {
      if (!path) return null;
      return atlas.findRegion(path) || atlas.findRegion(path.trim());
    };
    loader.newRegionAttachment = function (skin, name, path) {
      const region = findRegionSafe(path);
      if (!region) return null;
      region.renderObject = region;
      const attachment = new spine.RegionAttachment(name);
      attachment.setRegion(region);
      return attachment;
    };
    loader.newMeshAttachment = function (skin, name, path) {
      const region = findRegionSafe(path);
      if (!region) return null;
      region.renderObject = region;
      const attachment = new spine.MeshAttachment(name);
      attachment.region = region;
      return attachment;
    };
    return loader;
  }

  // Spine WebGL Renderer setup
  function ensureWebGL() {
    if (sceneRenderer) return true;
    try {
      if (typeof spine === "undefined" || !spine.webgl) return false;
      glContext = new spine.webgl.ManagedWebGLRenderingContext(canvas, { alpha: true, preserveDrawingBuffer: true });
      if (!glContext.gl) return false;
      sceneRenderer = new spine.webgl.SceneRenderer(canvas, glContext, true);
      return true;
    } catch (e) {
      console.warn("WebGL init failed:", e);
      return false;
    }
  }

  function syncCanvasSize() {
    if (!sceneRenderer || !glContext || !glContext.gl) return;
    const rect = stageBox.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    glContext.gl.viewport(0, 0, canvas.width, canvas.height);
    sceneRenderer.camera.setViewport(canvas.width, canvas.height);
    sceneRenderer.camera.update();
  }

  function computeVisibleBounds(skeleton) {
    const temp = [];
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const drawOrder = skeleton.drawOrder;
    for (let i = 0; i < drawOrder.length; i++) {
      const slot = drawOrder[i];
      if (slot.color.a <= 0.01) continue;
      const att = slot.getAttachment();
      let len = 0;
      if (att instanceof spine.RegionAttachment) {
        len = 8;
        att.computeWorldVertices(slot.bone, temp, 0, 2);
      } else if (att instanceof spine.MeshAttachment) {
        len = att.worldVerticesLength;
        att.computeWorldVertices(slot, 0, len, temp, 0, 2);
      } else {
        continue;
      }
      let sMinX = Infinity, sMinY = Infinity, sMaxX = -Infinity, sMaxY = -Infinity;
      for (let j = 0; j < len; j += 2) {
        const x = temp[j], y = temp[j + 1];
        if (!isFinite(x) || !isFinite(y)) continue;
        if (x < sMinX) sMinX = x;
        if (x > sMaxX) sMaxX = x;
        if (y < sMinY) sMinY = y;
        if (y > sMaxY) sMaxY = y;
      }
      if ((sMaxX - sMinX) > 0.5 && (sMaxY - sMinY) > 0.5) {
        if (sMinX < minX) minX = sMinX;
        if (sMaxX > maxX) maxX = sMaxX;
        if (sMinY < minY) minY = sMinY;
        if (sMaxY > maxY) maxY = sMaxY;
      }
    }
    if (!isFinite(minX)) {
      const off = new spine.Vector2();
      const sz = new spine.Vector2();
      skeleton.getBounds(off, sz, []);
      return { x: off.x, y: off.y, width: sz.x, height: sz.y };
    }
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  }

  function fitSkeletonToCamera() {
    if (!sceneRenderer || !activeSkeleton) return;
    syncCanvasSize();
    const bounds = computeVisibleBounds(activeSkeleton);
    if (!isFinite(bounds.width) || !isFinite(bounds.height) || bounds.width <= 1 || bounds.height <= 1) {
      sceneRenderer.camera.position.x = 0;
      sceneRenderer.camera.position.y = 80;
      sceneRenderer.camera.zoom = 1;
      sceneRenderer.camera.update();
      return;
    }
    const pad = 1.38;
    const zoomX = (bounds.width * pad) / Math.max(canvas.width, 1);
    const zoomY = (bounds.height * pad) / Math.max(canvas.height, 1);
    sceneRenderer.camera.position.x = bounds.x + bounds.width / 2;
    sceneRenderer.camera.position.y = bounds.y + bounds.height / 2;
    sceneRenderer.camera.zoom = Math.max(zoomX, zoomY, 0.15);
    sceneRenderer.camera.update();
  }

  function pickDefaultAnimation(animations) {
    if (!animations || animations.length === 0) return "";
    const names = animations.map((a) => a.name);
    const preferred = [
      "holdon", "win", "animation", "animation_0", "animation_1",
      "move", "att", "skill", "standby", "idle"
    ];
    for (const p of preferred) {
      if (names.includes(p)) return p;
    }
    return names[0];
  }

  function applyFlip() {
    if (!activeSkeleton) return;
    activeSkeleton.flipX = isFlippedX;
    flipXBtn.classList.toggle("active", isFlippedX);
  }

  function playAnimation(name, advanceSample = false) {
    if (!activeAnimState || !activeSkeleton) return;
    activeAnimName = name;
    activeSkeleton.setToSetupPose();
    applyFlip();
    activeAnimState.setAnimation(0, name, loopToggle.checked);
    if (advanceSample) {
      const anim = activeSkeleton.data.findAnimation(name);
      if (anim && anim.duration > 0) {
        activeAnimState.update(Math.min(anim.duration * 0.25, 0.35));
      }
    }
    activeAnimState.apply(activeSkeleton);
    activeSkeleton.updateWorldTransform();
    for (const btn of animListEl.querySelectorAll(".anim-pill")) {
      btn.classList.toggle("active", btn.dataset.anim === name);
    }
  }

  function renderFrame(dt) {
    if (!sceneRenderer || !glContext || !glContext.gl) return;
    syncCanvasSize();
    const gl = glContext.gl;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    if (activeSkeleton && activeAnimState) {
      if (isPlaying && dt > 0) {
        activeAnimState.update(dt * playbackSpeed);
      }
      activeAnimState.apply(activeSkeleton);
      activeSkeleton.updateWorldTransform();

      try {
        sceneRenderer.begin();
        sceneRenderer.drawSkeleton(activeSkeleton, pmaToggle.checked);
        if (debugBonesToggle.checked) {
          sceneRenderer.drawSkeletonDebug(activeSkeleton, pmaToggle.checked);
        }
        sceneRenderer.end();
      } catch (err) {
        console.error("Spine render error:", err);
        try { sceneRenderer.end(); } catch (_) {}
        activeSkeleton = null;
        fallbackThumb.hidden = false;
        stageStatus.textContent = `Lỗi render WebGL: ${err.message}`;
        stageStatus.hidden = false;
      }
    }
  }

  function startRenderLoop() {
    if (rafId !== null) return;
    lastFrameTime = performance.now();
    const tick = (now) => {
      rafId = requestAnimationFrame(tick);
      if (modalBackdrop.hidden) return;
      const dt = Math.min((now - lastFrameTime) / 1000, 0.05);
      lastFrameTime = now;
      renderFrame(dt);
    };
    rafId = requestAnimationFrame(tick);
  }

  function stopRenderLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function disposeCurrentSpine() {
    activeSkeleton = null;
    activeAnimState = null;
    activeAnimName = "";
    if (activeAssetManager) {
      try {
        activeAssetManager.dispose();
      } catch (_) {}
      activeAssetManager = null;
    }
  }

  function setStageBg(bgClass) {
    for (const d of bgDots) {
      d.classList.toggle("active", d.dataset.bg === bgClass);
    }
    stageBox.classList.remove("bg-light", "bg-checker", "bg-dark");
    stageBox.classList.add(bgClass);
  }

  function loadSpineItem(item) {
    const token = ++loadToken;
    disposeCurrentSpine();
    animListEl.innerHTML = "";
    animCountEl.textContent = "0";
    metaStats.textContent = "Đang tải...";
    fallbackThumb.src = `thumbs/${item.index}.png`;
    fallbackThumb.hidden = true;
    stageStatus.textContent = `Đang tải Spine ${item.spine_version}...`;
    stageStatus.hidden = false;

    if (!ensureWebGL()) {
      fallbackThumb.hidden = false;
      stageStatus.textContent = "Trình duyệt không hỗ trợ WebGL — hiển thị ảnh tĩnh.";
      return;
    }

    startRenderLoop();

    const atlasUrl = `spine/${item.index}/${item.atlas_file}`;
    const skelUrl = `spine/${item.index}/skeleton.json`;

    const am = new spine.webgl.AssetManager(glContext, "");
    activeAssetManager = am;
    am.loadTextureAtlas(atlasUrl);
    am.loadText(skelUrl);

    function pollLoad() {
      if (token !== loadToken || modalBackdrop.hidden) return;
      if (am.isLoadingComplete()) {
        const errKeys = Object.keys(am.errors || {});
        if (errKeys.length > 0) {
          fallbackThumb.hidden = false;
          stageStatus.textContent = "Không tải được asset Spine — hiển thị ảnh tĩnh.";
          console.error("Spine load errors:", am.errors);
          return;
        }
        try {
          const atlas = am.get(atlasUrl);
          const jsonText = am.get(skelUrl);
          const atlasLoader = createSafeAtlasLoader(atlas);
          const skelJson = new spine.SkeletonJson(atlasLoader);
          const skeletonData = skelJson.readSkeletonData(jsonText);

          const skeleton = new spine.Skeleton(skeletonData);
          const stateData = new spine.AnimationStateData(skeletonData);
          stateData.defaultMix = 0.15;
          const animState = new spine.AnimationState(stateData);

          activeSkeleton = skeleton;
          activeAnimState = animState;

          const anims = skeletonData.animations || [];
          animCountEl.textContent = String(anims.length);
          metaStats.textContent = `${skeletonData.bones.length} xương · ${skeletonData.slots.length} slot`;

          animListEl.innerHTML = "";
          for (const a of anims) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "anim-pill";
            btn.dataset.anim = a.name;
            btn.textContent = `${a.name} (${a.duration.toFixed(2)}s)`;
            btn.addEventListener("click", () => {
              playAnimation(a.name, false);
              fitSkeletonToCamera();
            });
            animListEl.appendChild(btn);
          }

          const defAnim = pickDefaultAnimation(anims);
          if (defAnim) {
            // For FX categories, advance slightly so frame 0 isn't empty before fitting bounds
            playAnimation(defAnim, isEffectCategory(item.category));
          } else {
            skeleton.setToSetupPose();
            applyFlip();
            skeleton.updateWorldTransform();
          }

          fitSkeletonToCamera();
          stageStatus.hidden = true;
          fallbackThumb.hidden = true;
          renderFrame(0);
        } catch (err) {
          console.error("Spine parse error:", err);
          fallbackThumb.hidden = false;
          stageStatus.textContent = `Lỗi đọc Spine: ${err.message}`;
        }
      } else {
        requestAnimationFrame(pollLoad);
      }
    }

    requestAnimationFrame(pollLoad);
  }

  function renderRelatedLinks(item) {
    const rel = (item.related || [])
      .map((idx) => state.byIndex.get(idx))
      .filter(Boolean);

    if (rel.length === 0) {
      relatedSectionEl.hidden = true;
      relatedListEl.innerHTML = "";
      return;
    }

    relatedSectionEl.hidden = false;
    relatedCountEl.textContent = String(rel.length);
    relatedListEl.innerHTML = "";
    for (const r of rel) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "related-chip";
      btn.innerHTML = `${catBadgeHtml(r)} <span class="mono">${escapeHtml(r.id)}</span>`;
      btn.addEventListener("click", () => openModalByItem(r));
      relatedListEl.appendChild(btn);
    }
  }

  function openModalByFilteredIdx(filteredIdx) {
    if (filteredIdx < 0 || filteredIdx >= state.filtered.length) return;
    state.currentModalIdx = filteredIdx;
    openModalByItem(state.filtered[filteredIdx], filteredIdx);
  }

  function openModalByItem(item, knownFilteredIdx = -1) {
    if (!item) return;
    const fIdx = knownFilteredIdx >= 0
      ? knownFilteredIdx
      : state.filtered.findIndex((x) => x.index === item.index);
    state.currentModalIdx = fIdx;
    state.currentItem = item;

    modalIndex.textContent = `#${padIndex(item.index)}`;
    modalTitle.textContent = item.name;
    modalSubtitle.textContent = `${item.id} · ${item.category_label} · Spine ${item.spine_version}`;
    metaCategory.innerHTML = `${catBadgeHtml(item)} <span style="margin-left:6px">${escapeHtml(item.category_label)}</span>`;
    metaId.textContent = item.id;
    metaFolder.textContent = item.folder_name;
    metaAtlas.textContent = item.atlas_file;
    metaSpine.textContent = item.spine_project_file || "—";
    modalStaticThumb.src = `thumbs/${item.index}.png`;
    modalStaticThumb.alt = item.name;
    metaThumbName.textContent = `thumbs/${item.index}.png`;

    dlJsonBtn.href = `spine/${item.index}/skeleton.json`;
    dlJsonBtn.download = item.orig_json_file || `${item.id}.json`;
    dlAtlasBtn.href = `spine/${item.index}/${item.atlas_file}`;
    dlAtlasBtn.download = item.atlas_file;
    const firstPng = (item.atlas_pages && item.atlas_pages[0]) || `${item.id}.png`;
    dlPngBtn.href = `spine/${item.index}/${firstPng}`;
    dlPngBtn.download = firstPng;

    // Auto-select dark stage for bright FX, light stage for characters
    setStageBg(isEffectCategory(item.category) ? "bg-dark" : "bg-light");

    renderRelatedLinks(item);

    prevBtn.disabled = fIdx <= 0;
    nextBtn.disabled = fIdx < 0 || fIdx >= state.filtered.length - 1;

    modalBackdrop.hidden = false;
    document.body.style.overflow = "hidden";
    loadSpineItem(item);
  }

  function closeModal() {
    loadToken++;
    modalBackdrop.hidden = true;
    document.body.style.overflow = "";
    stopRenderLoop();
    disposeCurrentSpine();
  }

  // Event listeners
  searchInput.addEventListener("input", (e) => {
    state.search = e.target.value;
    applyFilters();
  });

  clearSearchBtn.addEventListener("click", () => {
    state.search = "";
    searchInput.value = "";
    applyFilters();
    searchInput.focus();
  });

  featureSelect.addEventListener("change", (e) => {
    state.feature = e.target.value;
    applyFilters();
  });

  sortSelect.addEventListener("change", (e) => {
    state.sort = e.target.value;
    applyFilters();
  });

  viewGridBtn.addEventListener("click", () => {
    state.view = "grid";
    viewGridBtn.classList.add("active");
    viewTableBtn.classList.remove("active");
    renderResults();
  });

  viewTableBtn.addEventListener("click", () => {
    state.view = "table";
    viewTableBtn.classList.add("active");
    viewGridBtn.classList.remove("active");
    renderResults();
  });

  resetFiltersBtn.addEventListener("click", () => {
    state.search = "";
    state.category = "all";
    state.feature = "all";
    searchInput.value = "";
    featureSelect.value = "all";
    buildCatTabs();
    applyFilters();
  });

  closeModalBtn.addEventListener("click", closeModal);
  modalBackdrop.addEventListener("click", (e) => {
    if (e.target === modalBackdrop) closeModal();
  });

  prevBtn.addEventListener("click", () => {
    if (state.currentModalIdx > 0) openModalByFilteredIdx(state.currentModalIdx - 1);
  });

  nextBtn.addEventListener("click", () => {
    if (state.currentModalIdx >= 0 && state.currentModalIdx < state.filtered.length - 1) {
      openModalByFilteredIdx(state.currentModalIdx + 1);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (modalBackdrop.hidden) return;
    if (e.key === "Escape") closeModal();
    if (e.key === "ArrowLeft" && state.currentModalIdx > 0) openModalByFilteredIdx(state.currentModalIdx - 1);
    if (e.key === "ArrowRight" && state.currentModalIdx >= 0 && state.currentModalIdx < state.filtered.length - 1) {
      openModalByFilteredIdx(state.currentModalIdx + 1);
    }
    if (e.key === " " && e.target.tagName !== "INPUT" && e.target.tagName !== "BUTTON") {
      e.preventDefault();
      isPlaying = !isPlaying;
      playPauseBtn.textContent = isPlaying ? "Tạm dừng" : "Phát tiếp";
    }
  });

  playPauseBtn.addEventListener("click", () => {
    isPlaying = !isPlaying;
    playPauseBtn.textContent = isPlaying ? "Tạm dừng" : "Phát tiếp";
  });

  speedRange.addEventListener("input", (e) => {
    playbackSpeed = parseFloat(e.target.value);
    speedReadout.textContent = `${playbackSpeed.toFixed(2)}x`;
  });

  loopToggle.addEventListener("change", () => {
    if (activeAnimName) playAnimation(activeAnimName, false);
  });

  flipXBtn.addEventListener("click", () => {
    isFlippedX = !isFlippedX;
    applyFlip();
    if (activeSkeleton) {
      activeSkeleton.updateWorldTransform();
      renderFrame(0);
    }
  });

  snapshotBtn.addEventListener("click", () => {
    if (!canvas || !state.currentItem) return;
    renderFrame(0);
    const link = document.createElement("a");
    link.download = `${state.currentItem.id}_${activeAnimName || "pose"}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  });

  fitViewBtn.addEventListener("click", fitSkeletonToCamera);

  for (const dot of bgDots) {
    dot.addEventListener("click", () => setStageBg(dot.dataset.bg));
  }

  // Camera pan & zoom
  stageBox.addEventListener("wheel", (e) => {
    if (!sceneRenderer || !activeSkeleton) return;
    e.preventDefault();
    const factor = e.deltaY > 0 ? 1.12 : 0.89;
    sceneRenderer.camera.zoom = Math.min(Math.max(sceneRenderer.camera.zoom * factor, 0.1), 8);
    sceneRenderer.camera.update();
  }, { passive: false });

  stageBox.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".stage-overlay-top")) return;
    if (!sceneRenderer || !activeSkeleton) return;
    isDragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    camStartX = sceneRenderer.camera.position.x;
    camStartY = sceneRenderer.camera.position.y;
    stageBox.setPointerCapture(e.pointerId);
  });

  stageBox.addEventListener("pointermove", (e) => {
    if (!isDragging || !sceneRenderer) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const dx = (e.clientX - dragStartX) * dpr * sceneRenderer.camera.zoom;
    const dy = (e.clientY - dragStartY) * dpr * sceneRenderer.camera.zoom;
    sceneRenderer.camera.position.x = camStartX - dx;
    sceneRenderer.camera.position.y = camStartY + dy;
    sceneRenderer.camera.update();
  });

  stageBox.addEventListener("pointerup", (e) => {
    if (isDragging) {
      isDragging = false;
      try {
        stageBox.releasePointerCapture(e.pointerId);
      } catch (_) {}
    }
  });

  window.addEventListener("resize", () => {
    if (!modalBackdrop.hidden && activeSkeleton) {
      syncCanvasSize();
    }
  });

  // Boot
  fetch("spine_list.json")
    .then((res) => res.json())
    .then((data) => {
      state.all = data;
      state.byIndex = new Map(data.map((it) => [it.index, it]));
      buildCatTabs();
      applyFilters();
      const params = new URLSearchParams(window.location.search);
      const openParam = params.get("open");
      if (openParam) {
        const asInt = parseInt(openParam, 10);
        const match = !isNaN(asInt)
          ? state.byIndex.get(asInt)
          : state.all.find((it) => it.id === openParam || it.code === openParam);
        if (match) openModalByItem(match);
      }
    })
    .catch((err) => {
      resultCountEl.textContent = "Lỗi tải dữ liệu";
      console.error(err);
    });
})();
