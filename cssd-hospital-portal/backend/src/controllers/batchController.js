const { query, getClient } = require('../config/db');
const { generateBatchNumber, previewNextBatchNumber, computeLifespan } = require('../utils/generators');
const { logActivity } = require('../utils/logger');

async function fetchBatchWithItems(batchId, executor = { query }) {
  const batchRes = await executor.query(
    `SELECT b.*, u.full_name AS operator_name
     FROM sterilization_batches b
     LEFT JOIN users u ON u.id = b.operator_id
     WHERE b.id = $1`,
    [batchId]
  );
  if (!batchRes.rows.length) return null;

  const itemsRes = await executor.query(
    `SELECT bi.id AS batch_item_id, bi.batch_id, bi.instrument_id, bi.scanned_instrument_type, bi.added_at,
            i.barcode, i.name, i.instrument_type, i.current_zone, i.current_stage,
            i.sterilization_cycles_count, i.max_cycles
     FROM batch_items bi
     JOIN instruments i ON i.id = bi.instrument_id
     WHERE bi.batch_id = $1
     ORDER BY bi.added_at DESC`,
    [batchId]
  );

  return {
    ...batchRes.rows[0],
    item_count: itemsRes.rows.length,
    items: itemsRes.rows.map((r) => ({ ...r, ...computeLifespan(r.sterilization_cycles_count, r.max_cycles) })),
  };
}

async function listBatches(req, res) {
  try {
    const { rows } = await query('SELECT id FROM sterilization_batches ORDER BY created_at DESC');
    const batches = await Promise.all(rows.map((r) => fetchBatchWithItems(r.id)));
    const next_batch_number = await previewNextBatchNumber();
    res.json({ batches, next_batch_number });
  } catch (err) {
    res.status(500).json({ error: 'Failed to retrieve sterilization batches.' });
  }
}

async function createBatch(req, res) {
  const client = await getClient();
  try {
    const { autoclave_machine = 'Autoclave-A1', cycle_type = 'Steam 134C / 18 min', temperature_c = 134.0, pressure_bar = 2.1, duration_minutes = 18, instrument_ids = [] } = req.body;
    await client.query('BEGIN');
    const batchNumber = await generateBatchNumber(client);
    const { rows } = await client.query(
      `INSERT INTO sterilization_batches
        (batch_number, autoclave_machine, cycle_type, temperature_c, pressure_bar, duration_minutes,
         zone, status, operator_id, operator_login_id, started_at)
       VALUES ($1,$2,$3,$4,$5,$6,'ZONE_II','PREPARING',$7,$8,NOW()) RETURNING id`,
      [batchNumber, autoclave_machine, cycle_type, Number(temperature_c), Number(pressure_bar), Number(duration_minutes), req.user.id, req.user.login_id]
    );
    const batchId = rows[0].id;

    for (const instId of instrument_ids) {
      const iRes = await client.query('SELECT id, instrument_type FROM instruments WHERE id = $1', [instId]);
      if (iRes.rows.length) {
        await client.query(`INSERT INTO batch_items (batch_id, instrument_id, scanned_instrument_type, added_by) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`, [batchId, iRes.rows[0].id, iRes.rows[0].instrument_type, req.user.id]);
        await client.query(`UPDATE instruments SET current_zone='ZONE_II', current_stage='STERILIZATION', updated_at=NOW() WHERE id=$1`, [iRes.rows[0].id]);
      }
    }

    await logActivity({
      actor: req.user,
      actionType: 'BATCH_CREATED',
      entityType: 'batch',
      entityId: batchNumber,
      whatHappened: `Created sterilization batch ${batchNumber} on ${autoclave_machine} (${cycle_type})`,
      whyReason: 'Prepared new Zone II autoclave sterilization load',
      zone: 'ZONE_II',
    }, client);

    const fullBatch = await fetchBatchWithItems(batchId, client);
    await client.query('COMMIT');
    res.status(201).json({ batch: fullBatch });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Failed to create sterilization batch.' });
  } finally {
    client.release();
  }
}

async function addItemToBatch(req, res) {
  const client = await getClient();
  try {
    const { id } = req.params;
    const { code, instrument_id } = req.body;
    if (!code && !instrument_id) return res.status(400).json({ error: 'Provide an instrument barcode/QR code or ID.' });

    await client.query('BEGIN');
    const bRes = await client.query('SELECT * FROM sterilization_batches WHERE id = $1 FOR UPDATE', [id]);
    if (!bRes.rows.length || bRes.rows[0].status === 'COMPLETED') {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Batch not found or already completed.' });
    }

    const iRes = instrument_id
      ? await client.query('SELECT * FROM instruments WHERE id = $1', [instrument_id])
      : await client.query('SELECT * FROM instruments WHERE UPPER(barcode)=UPPER($1) OR UPPER(qr_code)=UPPER($1)', [code.trim()]);
    if (!iRes.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: `Instrument "${code || instrument_id}" not found.` });
    }

    const inst = iRes.rows[0];
    await client.query(`INSERT INTO batch_items (batch_id, instrument_id, scanned_instrument_type, added_by) VALUES ($1,$2,$3,$4) ON CONFLICT (batch_id, instrument_id) DO NOTHING`, [id, inst.id, inst.instrument_type, req.user.id]);
    await client.query(`UPDATE instruments SET current_zone='ZONE_II', current_stage='STERILIZATION', last_scanned_at=NOW(), last_scanned_by=$1, updated_at=NOW() WHERE id=$2`, [req.user.id, inst.id]);

    const updatedBatch = await fetchBatchWithItems(id, client);
    await logActivity({
      actor: req.user,
      actionType: 'BATCH_ITEM_ADDED',
      entityType: 'batch',
      entityId: updatedBatch.batch_number,
      whatHappened: `Added ${inst.name} (${inst.barcode}) to batch ${updatedBatch.batch_number} (Live Count: ${updatedBatch.item_count})`,
      whyReason: 'Loaded verified instrument into Zone II sterilization batch',
      zone: 'ZONE_II',
    }, client);

    await client.query('COMMIT');
    res.json({ batch: updatedBatch });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Failed to add instrument to batch.' });
  } finally {
    client.release();
  }
}

async function removeItemFromBatch(req, res) {
  const client = await getClient();
  try {
    const { id, instrumentId } = req.params;
    await client.query('BEGIN');
    const bRes = await client.query('SELECT * FROM sterilization_batches WHERE id = $1 FOR UPDATE', [id]);
    if (!bRes.rows.length || bRes.rows[0].status === 'COMPLETED') {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Batch not found or already completed.' });
    }

    const delRes = await client.query('DELETE FROM batch_items WHERE batch_id = $1 AND instrument_id = $2 RETURNING instrument_id', [id, instrumentId]);
    if (!delRes.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Instrument is not in this batch.' });
    }

    await client.query(`UPDATE instruments SET current_stage='INSPECTION_PACKING', updated_at=NOW() WHERE id=$1`, [instrumentId]);
    const updatedBatch = await fetchBatchWithItems(id, client);

    await logActivity({
      actor: req.user,
      actionType: 'BATCH_ITEM_REMOVED',
      entityType: 'batch',
      entityId: updatedBatch.batch_number,
      whatHappened: `Removed instrument ID ${instrumentId} from batch ${updatedBatch.batch_number} (Updated Live Count: ${updatedBatch.item_count})`,
      whyReason: 'Instrument unloaded from pending sterilization batch prior to cycle lock',
      zone: 'ZONE_II',
    }, client);

    await client.query('COMMIT');
    res.json({ batch: updatedBatch });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Failed to remove item from batch.' });
  } finally {
    client.release();
  }
}

async function updateBatchChecklist(req, res) {
  try {
    const { id } = req.params;
    const { checklist } = req.body;
    const requiredKeys = ['bowie_dick_passed', 'chemical_indicator_verified', 'biological_indicator_loaded', 'pouch_seal_integrity', 'load_dryness_verified'];
    const allComplete = requiredKeys.every((k) => Boolean(checklist?.[k]));

    const { rows } = await query(
      `UPDATE sterilization_batches SET checklist = $1::jsonb, checklist_completed = $2, updated_at = NOW() WHERE id = $3 RETURNING id`,
      [JSON.stringify(checklist || {}), allComplete, id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Batch not found.' });

    const updated = await fetchBatchWithItems(id);
    await logActivity({
      actor: req.user,
      actionType: 'BATCH_CHECKLIST_UPDATED',
      entityType: 'batch',
      entityId: updated.batch_number,
      whatHappened: `Updated sterilization checklist for ${updated.batch_number} (${allComplete ? 'ALL 5 CHECKS PASSED' : 'IN PROGRESS'})`,
      whyReason: 'CSSD staff verified stage completion safety indicators',
      zone: updated.zone,
    });
    res.json({ batch: updated });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update batch checklist.' });
  }
}

async function completeBatch(req, res) {
  const client = await getClient();
  try {
    const { id } = req.params;
    const { drawer_id = null } = req.body;

    await client.query('BEGIN');
    const batch = await fetchBatchWithItems(id, client);
    if (!batch) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Batch not found.' }); }
    if (batch.status === 'COMPLETED') { await client.query('ROLLBACK'); return res.status(400).json({ error: 'Batch is already completed.' }); }
    if (!batch.checklist_completed) { await client.query('ROLLBACK'); return res.status(400).json({ error: 'Cannot complete batch until all 5 safety checklist items are verified.' }); }
    if (batch.item_count === 0) { await client.query('ROLLBACK'); return res.status(400).json({ error: 'Cannot complete an empty batch.' }); }

    await client.query(`UPDATE sterilization_batches SET status='COMPLETED', zone='ZONE_III', completed_at=NOW(), updated_at=NOW() WHERE id=$1`, [id]);

    const eolFlagged = [];
    for (const item of batch.items) {
      const { rows: iRows } = await client.query(
        `UPDATE instruments
         SET sterilization_cycles_count = sterilization_cycles_count + 1,
             current_zone = 'ZONE_III', current_stage = 'STERILE_STORE_ISSUE',
             drawer_id = COALESCE($1, drawer_id), last_scanned_at = NOW(), last_scanned_by = $2, updated_at = NOW()
         WHERE id = $3 RETURNING *`,
        [drawer_id || null, req.user.id, item.instrument_id]
      );
      const inst = iRows[0];
      const life = computeLifespan(inst.sterilization_cycles_count, inst.max_cycles);

      await client.query(
        `INSERT INTO workflow_logs
          (instrument_id, barcode_scanned, scanned_instrument_type, entry_method,
           from_zone, to_zone, from_stage, to_stage, batch_id, drawer_id,
           checklist_snapshot, performed_by, performed_by_login_id, reason)
         VALUES ($1,$2,$3,'SCAN','ZONE_II','ZONE_III','STERILIZATION','STERILE_STORE_ISSUE',$4,$5,$6::jsonb,$7,$8,$9)`,
        [inst.id, inst.barcode, inst.instrument_type, id, inst.drawer_id, JSON.stringify(batch.checklist), req.user.id, req.user.login_id, `Batch ${batch.batch_number} sterilization completed`]
      );

      if (life.lifespan_status !== 'OK') {
        eolFlagged.push({ barcode: inst.barcode, name: inst.name, status: life.lifespan_status, pct: life.lifespan_pct });
        await logActivity({
          actor: req.user,
          actionType: 'LIFESPAN_ALERT',
          entityType: 'instrument',
          entityId: inst.barcode,
          whatHappened: `Lifespan Alert: ${inst.name} (${inst.barcode}) reached ${inst.sterilization_cycles_count}/${inst.max_cycles} cycles (${life.lifespan_status})`,
          whyReason: 'Automated cycle lifespan check triggered upon sterilization batch completion',
          zone: 'ZONE_III',
        }, client);
      }
    }

    await logActivity({
      actor: req.user,
      actionType: 'BATCH_COMPLETED',
      entityType: 'batch',
      entityId: batch.batch_number,
      whatHappened: `Completed sterilization batch ${batch.batch_number} (${batch.item_count} instruments released to Zone III Sterile Store)`,
      whyReason: `All 5 checklist indicators passed on ${batch.autoclave_machine} (${batch.cycle_type})`,
      zone: 'ZONE_III',
    }, client);

    const finalBatch = await fetchBatchWithItems(id, client);
    await client.query('COMMIT');
    res.json({ batch: finalBatch, eol_flagged: eolFlagged });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Failed to complete sterilization batch.' });
  } finally {
    client.release();
  }
}

module.exports = { listBatches, createBatch, addItemToBatch, removeItemFromBatch, updateBatchChecklist, completeBatch };
