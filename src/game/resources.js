// Reference-counted ownership for generated track objects. Cached assets and
// shared palette resources are explicitly protected for the lifetime of the game.
const trackResourceRefs = new Map();
const trackResourceRoots = new Map();
const sharedTrackResources = new WeakSet();
const privateRigMeshes = new WeakSet();

function collectTrackResources(value, out = new Set()) {
  if (!value) return out;
  if (Array.isArray(value)) {
    for (const item of value) collectTrackResources(item, out);
  } else if (value.isMaterial) {
    out.add(value);
    for (const property of Object.values(value)) if (property && property.isTexture) out.add(property);
  } else if (value.isTexture || value.isBufferGeometry || value.isGeometry) {
    out.add(value);
  } else if (typeof value.traverse === 'function') {
    value.traverse(node => {
      // Three.js sprites share an internal singleton quad geometry.
      if (!node.isSprite) collectTrackResources(node.geometry, out);
      collectTrackResources(node.material, out);
    });
  }
  return out;
}

function protectTrackResources(value) {
  for (const resource of collectTrackResources(value)) sharedTrackResources.add(resource);
}

function ownTrackRoot(root) {
  if (!root || trackResourceRoots.has(root)) return root;
  const resources=collectTrackResources(root);
  trackResourceRoots.set(root,resources);
  for(const resource of resources)retainTrackResource(resource);
  return root;
}

// A streamed child can arrive after its segment was registered.
function retainTrackResources(root, child) {
  const resources = trackResourceRoots.get(root);
  if(!resources)return; // Scheduled for registration with the rest of the segment.
  for (const resource of collectTrackResources(child)) {
    if (resources.has(resource)) continue;
    resources.add(resource);
    retainTrackResource(resource);
  }
}
function retainTrackResource(resource) {
  if (!sharedTrackResources.has(resource)) trackResourceRefs.set(resource, (trackResourceRefs.get(resource) || 0) + 1);
}

function releaseTrackRoot(root) {
  if (!root) return;
  if (root.parent) root.parent.remove(root);
  const resources = trackResourceRoots.get(root);
  if (!resources) return; // Not owned: never guess ownership of a persistent object.
  trackResourceRoots.delete(root);
  root.traverse(node => {
    if (node.isInstancedMesh && typeof node.dispose === "function") node.dispose();
    // Bone textures are uploaded lazily by the renderer, after registration.
    // Release only private rigs still attached to this retired track root.
    if (privateRigMeshes.has(node)) node.skeleton.dispose();
  });
  for (const resource of resources) {
    if (!trackResourceRefs.has(resource)) continue;
    const remaining = trackResourceRefs.get(resource) - 1;
    if (remaining > 0) trackResourceRefs.set(resource, remaining);
    else {
      trackResourceRefs.delete(resource);
      if (!sharedTrackResources.has(resource) && typeof resource.dispose === 'function') resource.dispose();
    }
  }
  if (typeof releaseDetachedMixers === 'function') releaseDetachedMixers();
}

// Explicitly discard a just-loaded map that belongs to an invalidated track.
function discardUnattachedTrackRoot(root) {
  ownTrackRoot(root);
  releaseTrackRoot(root);
}


// Useful for smoke tests and profiling in the browser console (no telemetry).
function trackResourceStats() {
  return {
    roots: trackResourceRoots.size,
    disposableResources: trackResourceRefs.size,
    geometries: typeof R !== 'undefined' && R.info ? R.info.memory.geometries : null,
    textures: typeof R !== 'undefined' && R.info ? R.info.memory.textures : null,
    mixers: typeof MIXERS !== 'undefined' ? MIXERS.length : null
  };
}
