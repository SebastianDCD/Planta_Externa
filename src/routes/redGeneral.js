const express = require('express');
const db = require('../database');
const { sendRedGeneralMovementToN8n } = require('../services/N8nService');

const router = express.Router();

// Tablas independientes: no alteran las fases, NAP ni materiales de UACH.
db.exec(`
  CREATE TABLE IF NOT EXISTS red_general_naps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    active INTEGER NOT NULL DEFAULT 1,
    FOREIGN KEY (project_id) REFERENCES projects(id),
    UNIQUE(project_id, name)
  );
  CREATE TABLE IF NOT EXISTS red_general_material_movements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nap_id INTEGER NOT NULL,
    meters REAL NOT NULL,
    poles_total INTEGER NOT NULL DEFAULT 0,
    poles_strapped INTEGER NOT NULL DEFAULT 0,
    materials_json TEXT NOT NULL,
    n8n_status TEXT NOT NULL DEFAULT 'PENDING',
    n8n_response TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    sent_at TEXT,
    FOREIGN KEY (nap_id) REFERENCES red_general_naps(id)
  );
  CREATE TABLE IF NOT EXISTS red_general_power_readings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nap_id INTEGER NOT NULL,
    power_dbm REAL NOT NULL,
    measured_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    notes TEXT,
    FOREIGN KEY (nap_id) REFERENCES red_general_naps(id)
  );
`);

const redGeneralProject = db.prepare(`
  INSERT OR IGNORE INTO projects (name) VALUES ('Red General')
`).run();
const project = db.prepare(`SELECT id FROM projects WHERE name = 'Red General'`).get();

function validProject(req, res, next) {
  const projectId = Number(req.params.projectId || req.query.project_id || req.body?.project_id || project.id);
  if (!Number.isInteger(projectId) || projectId !== project.id) {
    return res.status(400).json({ success: false, message: 'Proyecto Red General inválido.' });
  }
  req.redGeneralProjectId = projectId;
  next();
}
router.use(validProject);

router.get('/naps', (req, res) => {
  const naps = db.prepare(`
    SELECT n.id, n.name, n.created_at,
      (SELECT COUNT(*) FROM red_general_material_movements m WHERE m.nap_id=n.id) AS movements_count,
      (SELECT COUNT(*) FROM red_general_power_readings p WHERE p.nap_id=n.id) AS power_readings_count
    FROM red_general_naps n WHERE n.project_id=? AND n.active=1 ORDER BY n.name COLLATE NOCASE
  `).all(req.redGeneralProjectId);
  res.json({ success: true, data: naps });
});

router.post('/naps', (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name || name.length > 100) return res.status(400).json({ success: false, message: 'Escribe un nombre de NAP (máximo 100 caracteres).' });
  try {
    const result = db.prepare('INSERT INTO red_general_naps (project_id, name) VALUES (?, ?)').run(req.redGeneralProjectId, name);
    res.status(201).json({ success: true, data: db.prepare('SELECT * FROM red_general_naps WHERE id=?').get(result.lastInsertRowid) });
  } catch (error) {
    if (String(error.message).includes('UNIQUE')) return res.status(409).json({ success: false, message: 'Ya existe una NAP con ese nombre.' });
    throw error;
  }
});

router.get('/naps/:napId/history', (req, res) => {
  const napId = Number(req.params.napId);
  const nap = db.prepare('SELECT * FROM red_general_naps WHERE id=? AND project_id=?').get(napId, req.redGeneralProjectId);
  if (!nap) return res.status(404).json({ success: false, message: 'NAP no encontrada.' });
  const movements = db.prepare('SELECT * FROM red_general_material_movements WHERE nap_id=? ORDER BY id DESC').all(napId).map(row => ({ ...row, materials: JSON.parse(row.materials_json) }));
  const readings = db.prepare('SELECT * FROM red_general_power_readings WHERE nap_id=? ORDER BY measured_at DESC, id DESC').all(napId);
  res.json({ success: true, nap, movements, readings });
});

router.post('/naps/:napId/material-movements', async (req, res) => {
  const napId = Number(req.params.napId);
  const nap = db.prepare('SELECT * FROM red_general_naps WHERE id=? AND project_id=?').get(napId, req.redGeneralProjectId);
  if (!nap) return res.status(404).json({ success: false, message: 'NAP no encontrada.' });

  const meters = Number(req.body.meters);
  const polesTotal = Number(req.body.poles_total || 0);
  const polesStrapped = Number(req.body.poles_strapped || 0);
  if (!Number.isFinite(meters) || meters <= 0 || meters > 1000) return res.status(400).json({ success: false, message: 'El metraje debe ser mayor a 0 y no superar 1000 m por movimiento.' });
  if (!Number.isInteger(polesTotal) || !Number.isInteger(polesStrapped) || polesTotal < 0 || polesStrapped < 0 || polesStrapped > polesTotal) return res.status(400).json({ success: false, message: 'Verifica la cantidad de postes y postes flejados.' });

  // Nombres y unidades coinciden exactamente con el catálogo oficial de inventario.
  const catalog = [
    { input: 'Tensores TotalPlay', name: 'Tensores TotalPlay', unit: 'Piezas' },
    { input: 'Cajas NAP', name: 'Cajas NAP', unit: 'Piezas' },
    { input: 'Splitters 1x16', name: 'Splitters 1x16', unit: 'Piezas' },
    { input: 'Splitters 1x8', name: 'Splitters 1x8', unit: 'Piezas' },
    { input: 'Splitters 1x2', name: 'Splitters 1x2', unit: 'Piezas' },
    { input: 'Chamacos', name: 'Chamacos', unit: 'Piezas' },
    { input: 'Herrajes tipo D', name: 'Herrajes tipo D', unit: 'Piezas' },
    { input: 'Acero', name: 'Acero', unit: 'Instalaciones' },
    { input: 'Remates de aceros', name: 'Remates de aceros', unit: 'Piezas' }
  ];

  const materials = [];
  const reel = meters <= 500 ? 500 : 1000;
  materials.push({
    name: `Carretes unifibra ${reel} m`,
    actual_quantity: reel,
    unit: 'Meter'
  });

  // La regla de captura calcula piezas completas de 30 m por fleje.
  const flejePieces = Math.ceil((polesStrapped * 1.5) / 30);
  if (flejePieces > 0) {
    materials.push({
      name: 'Flejes 5/8',
      actual_quantity: flejePieces,
      unit: 'Piezas'
    });
  }

  for (const item of catalog) {
    const submittedQuantity = Number(req.body.materials?.[item.input] || 0);
    if (!Number.isFinite(submittedQuantity) || submittedQuantity < 0) {
      return res.status(400).json({ success: false, message: `Cantidad inválida para ${item.input}.` });
    }

    // Reglas automáticas de Red General: el servidor calcula estos valores.
    let quantity = submittedQuantity;
    if (item.input === 'Tensores TotalPlay') quantity = polesTotal * 2;
    if (item.input === 'Herrajes tipo D') quantity = polesStrapped * 2;
    if (item.input === 'Remates de aceros') {
      const acero = Number(req.body.materials?.['Acero'] || 0);
      if (!Number.isFinite(acero) || acero < 0) {
        return res.status(400).json({ success: false, message: 'Cantidad inválida para Acero.' });
      }
      quantity = acero * 2;
    }

    if (quantity > 0) {
      materials.push({
        name: item.name,
        actual_quantity: quantity,
        unit: item.unit
      });
    }
  }

  // Se guarda el JSON canónico, listo para enviarse sin transformaciones posteriores.
  const inserted = db.prepare(`INSERT INTO red_general_material_movements
    (nap_id, meters, poles_total, poles_strapped, materials_json, n8n_status)
    VALUES (?, ?, ?, ?, ?, 'PENDING')`).run(napId, meters, polesTotal, polesStrapped, JSON.stringify(materials));
  const movementId = Number(inserted.lastInsertRowid);

  res.status(201).json({
    success: true,
    message: 'Movimiento guardado correctamente. Puedes enviarlo a n8n cuando quieras.',
    movement_id: movementId,
    n8n_status: 'PENDING'
  });
});

router.post('/naps/:napId/material-movements/:movementId/retry', async (req, res) => {
  const napId = Number(req.params.napId), movementId = Number(req.params.movementId);
  const nap = db.prepare('SELECT * FROM red_general_naps WHERE id=? AND project_id=?').get(napId, req.redGeneralProjectId);
  const movement = db.prepare('SELECT * FROM red_general_material_movements WHERE id=? AND nap_id=?').get(movementId, napId);
  if (!nap || !movement) return res.status(404).json({ success: false, message: 'NAP o movimiento no encontrado.' });
  // Se permite reenviar el mismo movimiento desde el historial.
  // No se crea un registro nuevo; se actualiza el estado y la respuesta del envío.
  // Contrato exacto aceptado en producción: sin NAP ni campos adicionales.
  // Reenviar usa el mismo movimiento guardado y no crea un registro nuevo.
  const materials = JSON.parse(movement.materials_json)
    .filter(item => Number(item.actual_quantity) > 0)
    .map(item => ({
      name: item.name,
      actual_quantity: Number(item.actual_quantity),
      unit: item.unit
    }));

  if (materials.some(item => !item.name || !item.unit || !Number.isFinite(item.actual_quantity))) {
    return res.status(400).json({ success: false, message: 'El movimiento contiene materiales con datos inválidos.' });
  }

  const payload = {
    source: 'planta-externa',
    materials
  };
  try {
    const response = await sendRedGeneralMovementToN8n(payload);
    db.prepare(`UPDATE red_general_material_movements SET n8n_status='SENT', n8n_response=?, sent_at=CURRENT_TIMESTAMP WHERE id=?`).run(JSON.stringify(response), movementId);
    res.json({ success: true, n8n_status: 'SENT' });
  } catch (error) {
    db.prepare(`UPDATE red_general_material_movements SET n8n_status='ERROR', n8n_response=? WHERE id=?`).run(String(error.message), movementId);
    res.status(502).json({ success: false, message: error.message });
  }
});

router.post('/naps/:napId/power-readings', (req, res) => {
  const napId = Number(req.params.napId);
  const nap = db.prepare('SELECT id FROM red_general_naps WHERE id=? AND project_id=?').get(napId, req.redGeneralProjectId);
  if (!nap) return res.status(404).json({ success: false, message: 'NAP no encontrada.' });
  const power = Number(req.body.power_dbm);
  if (!Number.isFinite(power) || power < -100 || power > 10) return res.status(400).json({ success: false, message: 'La potencia debe ser un valor válido entre -100 y 10 dBm.' });
  const measuredAt = req.body.measured_at ? new Date(req.body.measured_at) : new Date();
  if (Number.isNaN(measuredAt.getTime())) return res.status(400).json({ success: false, message: 'Fecha de medición inválida.' });
  const result = db.prepare('INSERT INTO red_general_power_readings (nap_id, power_dbm, measured_at, notes) VALUES (?, ?, ?, ?)').run(napId, power, measuredAt.toISOString(), String(req.body.notes || '').trim() || null);
  res.status(201).json({ success: true, data: db.prepare('SELECT * FROM red_general_power_readings WHERE id=?').get(result.lastInsertRowid) });
});

router.get('/inventory', (req, res) => {
  const rows = db.prepare(`SELECT m.materials_json
    FROM red_general_material_movements m
    JOIN red_general_naps n ON n.id=m.nap_id
    WHERE n.project_id=?`).all(req.redGeneralProjectId);

  const legacyNameMap = {
    'carrete 500 m': ['Carretes unifibra 500 m', 'Meter', 500],
    'carrete 1000 m': ['Carretes unifibra 1000 m', 'Meter', 1000],
    'fleje': ['Flejes 5/8', 'Piezas', 1],
    'tensores total play': ['Tensores TotalPlay', 'Piezas', 1],
    'caja nap': ['Cajas NAP', 'Piezas', 1],
    'splitter 1x2': ['Splitters 1x2', 'Piezas', 1],
    'herrajes tipo d': ['Herrajes tipo D', 'Piezas', 1],
    'preformado acero': ['Remates de aceros', 'Piezas', 1]
  };

  const totals = new Map();
  for (const row of rows) {
    for (const item of JSON.parse(row.materials_json)) {
      let name = item.name || item.ItemName;
      let quantity = Number(item.actual_quantity ?? item.cantidad ?? 0);
      let unit = item.unit || null;

      const legacy = legacyNameMap[String(name).trim().toLowerCase()];
      if (legacy) {
        name = legacy[0];
        unit = legacy[1];
        if (String(item.ItemName || '').toLowerCase().startsWith('carrete ')) quantity *= legacy[2];
      } else if (!unit) {
        const known = {
          'splitters 1x16': ['Splitters 1x16', 'Piezas'],
          'splitters 1x8': ['Splitters 1x8', 'Piezas'],
          'chamacos': ['Chamacos', 'Piezas'],
          'acero': ['Acero', 'Instalaciones']
        }[String(name).trim().toLowerCase()];
        if (known) [name, unit] = known;
      }

      const key = `${name}|||${unit || ''}`;
      const current = totals.get(key) || { name, unit, quantity: 0 };
      current.quantity += quantity;
      totals.set(key, current);
    }
  }

  res.json({
    success: true,
    data: [...totals.values()].sort((a, b) => a.name.localeCompare(b.name, 'es'))
  });
});

module.exports = router;
