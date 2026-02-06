function normalizeItems(body) {
  const normalized = [];
  if (!body) return normalized;

  let items = body.items;

  // Case 1: items is already an array of objects
  if (Array.isArray(items)) {
    for (const it of items) {
      if (!it) continue;
      const id = it.id || it._id || it.menuId;
      const qty = parseInt(it.qty || it.quantity || 0, 10) || 0;
      if (id && qty > 0) normalized.push({ id: String(id), qty });
    }
    if (normalized.length) return normalized;
  }

  // Case 2: items is an object with arrays like { id: [...], qty: [...] }
  if (items && typeof items === 'object') {
    if (Array.isArray(items.id) && Array.isArray(items.qty)) {
      for (let i = 0; i < items.id.length; i++) {
        const id = items.id[i];
        const qty = parseInt(items.qty[i] || 0, 10) || 0;
        if (id && qty > 0) normalized.push({ id: String(id), qty });
      }
      if (normalized.length) return normalized;
    }

    // Case 3: items is an object with numeric keys { '0': {id, qty}, '1': {...} }
    const vals = Object.values(items);
    for (const it of vals) {
      if (!it || typeof it !== 'object') continue;
      const id = it.id || it._id || it.menuId;
      const qty = parseInt(it.qty || it.quantity || 0, 10) || 0;
      if (id && qty > 0) normalized.push({ id: String(id), qty });
    }
    if (normalized.length) return normalized;
  }

  // Case 4: form keys like items[0][id], items[0][qty]
  const indexMap = {};
  const pattern = /^items\[(\d+)\]\[(id|qty)\]$/;
  for (const key of Object.keys(body)) {
    const m = key.match(pattern);
    if (m) {
      const idx = m[1];
      const field = m[2];
      indexMap[idx] = indexMap[idx] || {};
      indexMap[idx][field] = body[key];
    }
  }
  const idxKeys = Object.keys(indexMap).sort((a,b)=>a-b);
  for (const k of idxKeys) {
    const entry = indexMap[k];
    const id = entry.id;
    const qty = parseInt(entry.qty || 0, 10) || 0;
    if (id && qty > 0) normalized.push({ id: String(id), qty });
  }
  if (normalized.length) return normalized;

  // Case 5: parallel unnamed arrays like items[][id] and items[][qty] parsed as arrays under these keys
  const idsRaw = body['items[][id]'] || body['items[0][id]'] || body['items[id]'];
  const qtysRaw = body['items[][qty]'] || body['items[0][qty]'] || body['items[qty]'];
  if (idsRaw && qtysRaw) {
    const ids = Array.isArray(idsRaw) ? idsRaw : [idsRaw];
    const qtys = Array.isArray(qtysRaw) ? qtysRaw : [qtysRaw];
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      const qty = parseInt(qtys[i] || 0, 10) || 0;
      if (id && qty > 0) normalized.push({ id: String(id), qty });
    }
    if (normalized.length) return normalized;
  }

  return normalized;
}

module.exports = { normalizeItems };
