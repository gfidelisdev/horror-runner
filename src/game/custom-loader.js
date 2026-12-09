// Remote loader for custom Blender .glb levels and 3D Level Editor JSON levels
// Load custom/replaced Blender .glb levels from /api/levels when served via server.js
(async function loadCustomLevels() {
  try {
    const res = await fetch('/api/levels');
    if (!res.ok) return;
    const manifest = await res.json();
    if (manifest.overrides) {
      for (const c of LVC) {
        if (manifest.overrides[c.id]) c.customMapUrl = manifest.overrides[c.id].url;
      }
    }
    if (manifest.custom && manifest.custom.length) {
      const wrap = $('customWrap'), box = $('customBtns');
      if (wrap && box) {
        wrap.style.display = '';
        box.innerHTML = '';
        for (const cm of manifest.custom) {
          const basePreset = LVC.find(x => x.biome === cm.biome) || LVC[0];
          const lvIdx = LVC.length;
          LVC.push({
            ...basePreset,
            id: cm.id,
            goal: Number(cm.goal) || 2000,
            charForm: cm.charForm || 'adult',
            pursuer: cm.pursuer || 'eldritch',
            customMapUrl: cm.url,
            graphMap: false,
            outroCutscene: null,
            next: null,
            winTtl: cm.name || cm.id,
            winSub: 'Custom level completed.'
          });
          const btn = document.createElement('button');
          btn.textContent = `${cm.name || cm.id} (${(Number(cm.goal) / 1000).toFixed(1)} km)`;
          btn.onclick = () => start(lvIdx);
          box.appendChild(btn);
        }
      }
    }
    // Load custom assets & JSON levels created in /level-editor
    const edRes = await fetch('/api/editor-levels');
    if (edRes.ok) {
      const edData = await edRes.json();
      if (edData.customAssets) {
        for (const k in edData.customAssets) {
          ASSET_DEFS[k] = edData.customAssets[k];
          loadExtraAsset(k, ASSET_DEFS[k]);
        }
      }
      if (edData.customTextures && typeof registerCustomTextures === 'function') {
        registerCustomTextures(edData.customTextures);
      }
      const playId = new URLSearchParams(location.search).get('playEditor');
      const wrap = $('customWrap'), box = $('customBtns');
      for (const meta of (edData.levels || [])) {
        const lRes = await fetch(`/api/editor-levels/${encodeURIComponent(meta.id)}`);
        if (!lRes.ok) continue;
        const fullEd = await lRes.json();
        const existingIdx = LVC.findIndex(x => x.id === fullEd.id);
        let lvIdx;
        if (existingIdx >= 0) {
          lvIdx = existingIdx;
          if (fullEd.config) Object.assign(LVC[existingIdx], fullEd.config);
          LVC[existingIdx].biome = fullEd.biome || LVC[existingIdx].biome;
          LVC[existingIdx].charForm = fullEd.charForm || LVC[existingIdx].charForm;
          LVC[existingIdx].pursuer = fullEd.pursuer || LVC[existingIdx].pursuer;
          LVC[existingIdx].timeLimit = fullEd.timeLimit != null ? fullEd.timeLimit : LVC[existingIdx].timeLimit;
          LVC[existingIdx].editorLevel = fullEd;
          LVC[existingIdx].graphMap = true;
        } else {
          const sourcePreset = fullEd.sourceId ? LVC.find(x => x.id === fullEd.sourceId) : null;
          const biomePreset = LVC.find(x => x.biome === fullEd.biome) || LVC[4];
          const basePreset = (sourcePreset && sourcePreset.biome === fullEd.biome) ? sourcePreset : biomePreset;
          lvIdx = LVC.length;
          LVC.push({
            ...basePreset,
            ...(fullEd.config || {}),
            id: fullEd.id,
            biome: fullEd.biome || basePreset.biome,
            charForm: fullEd.charForm || basePreset.charForm || 'boy',
            pursuer: fullEd.pursuer || basePreset.pursuer || 'gang',
            timeLimit: fullEd.timeLimit != null ? fullEd.timeLimit : (basePreset.timeLimit || 0),
            graphMap: true,
            editorLevel: fullEd,
            outroCutscene: null,
            next: null,
            winTtl: (fullEd.config && fullEd.config.winTtl) || fullEd.name || fullEd.id,
            winSub: (fullEd.config && fullEd.config.winSub) || 'Custom editor level completed!'
          });
          if (wrap && box) {
            wrap.style.display = '';
            const btn = document.createElement('button');
            btn.textContent = `${fullEd.name || fullEd.id} (Editor)`;
            btn.onclick = () => start(lvIdx);
            box.appendChild(btn);
          }
        }
        if (playId && playId === fullEd.id) {
          setTimeout(() => start(lvIdx), 400);
        }
      }
    }
  } catch (e) {}
})();
