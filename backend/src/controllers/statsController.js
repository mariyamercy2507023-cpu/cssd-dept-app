const { query } = require('../config/db');

async function getPublicStats(req, res) {
  try {
    const [instRes, cyclesRes, auditsRes, zoneRes] = await Promise.all([
      query('SELECT COUNT(*)::int AS total_instruments FROM instruments WHERE is_active = TRUE'),
      query('SELECT COALESCE(SUM(sterilization_cycles_count), 0)::int AS total_cycles FROM instruments'),
      query('SELECT COUNT(*)::int AS audits_passed FROM compliance_audits WHERE passed = TRUE'),
      query(`SELECT current_zone, COUNT(*)::int AS count FROM instruments WHERE is_active = TRUE GROUP BY current_zone`),
    ]);
    const zones = { ZONE_I: 0, ZONE_II: 0, ZONE_III: 0 };
    for (const r of zoneRes.rows) zones[r.current_zone] = r.count;

    res.json({
      instruments_tracked: instRes.rows[0].total_instruments,
      sterilization_cycles: cyclesRes.rows[0].total_cycles,
      audits_passed: auditsRes.rows[0].audits_passed,
      zone_summary: zones,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load public CSSD statistics.' });
  }
}

async function getDashboardStats(req, res) {
  try {
    const isGuest = req.user.role === 'guest';
    const [instRes, batchRes, auditRes, eolRes, stageRes, setRes] = await Promise.all([
      query(`SELECT
               COUNT(*)::int AS total_instruments,
               COALESCE(SUM(sterilization_cycles_count), 0)::int AS total_cycles,
               COUNT(*) FILTER (WHERE current_zone = 'ZONE_I')::int AS zone_1_count,
               COUNT(*) FILTER (WHERE current_zone = 'ZONE_II')::int AS zone_2_count,
               COUNT(*) FILTER (WHERE current_zone = 'ZONE_III')::int AS zone_3_count,
               COUNT(*) FILTER (WHERE current_stage = 'DELIVERED_TO_DEPARTMENT')::int AS delivered_count
             FROM instruments WHERE is_active = TRUE`),
      query(`SELECT
               COUNT(*)::int AS total_batches,
               COUNT(*) FILTER (WHERE status IN ('PREPARING', 'IN_PROGRESS'))::int AS active_batches,
               COUNT(*) FILTER (WHERE status = 'COMPLETED')::int AS completed_batches
             FROM sterilization_batches`),
      query(`SELECT COUNT(*)::int AS audits_passed, COALESCE(AVG(score_pct), 100)::numeric(5,2) AS avg_score
             FROM compliance_audits WHERE passed = TRUE`),
      query(`SELECT COUNT(*) FILTER (WHERE sterilization_cycles_count >= max_cycles)::int AS retired_eol,
                    COUNT(*) FILTER (WHERE sterilization_cycles_count < max_cycles AND (sterilization_cycles_count::float / GREATEST(max_cycles,1)) >= 0.8)::int AS nearing_eol
             FROM instruments WHERE is_active = TRUE`),
      query(`SELECT current_stage, COUNT(*)::int AS count FROM instruments WHERE is_active = TRUE GROUP BY current_stage`),
      query(`SELECT COUNT(*)::int AS total_sets FROM surgical_sets`),
    ]);

    const payload = {
      role: req.user.role,
      restricted_guest_view: isGuest,
      kpis: {
        ...instRes.rows[0],
        ...batchRes.rows[0],
        audits_passed: auditRes.rows[0].audits_passed,
        compliance_score: Number(auditRes.rows[0].avg_score),
        retired_eol: eolRes.rows[0].retired_eol,
        nearing_eol: eolRes.rows[0].nearing_eol,
        total_sets: setRes.rows[0].total_sets,
      },
      stages: stageRes.rows,
    };

    if (!isGuest) {
      const [recentRes, eolListRes] = await Promise.all([
        query(`SELECT id, actor_login_id, actor_name, actor_role, action_type, entity_type, entity_id,
                      what_happened, why_reason, zone, created_at
               FROM activity_logs ORDER BY created_at DESC LIMIT 12`),
        query(`SELECT id, barcode, name, instrument_type, sterilization_cycles_count, max_cycles, current_zone, current_stage
               FROM instruments
               WHERE is_active = TRUE AND (sterilization_cycles_count::float / GREATEST(max_cycles,1)) >= 0.8
               ORDER BY (sterilization_cycles_count::float / GREATEST(max_cycles,1)) DESC
               LIMIT 10`),
      ]);
      payload.recent_activity = recentRes.rows;
      payload.eol_alerts = eolListRes.rows;
    }

    res.json(payload);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load dashboard overview.' });
  }
}

module.exports = { getPublicStats, getDashboardStats };
