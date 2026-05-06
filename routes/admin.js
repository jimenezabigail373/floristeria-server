const express = require('express');
const jwt     = require('jsonwebtoken');
const db      = require('../db');
const router  = express.Router();

function verificarAdmin(req, res, next) {
    const auth = req.headers['authorization'];
    if (!auth) return res.status(401).json({ error: 'Token requerido' });
    const token = auth.split(' ')[1];
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (decoded.rol !== 'admin') return res.status(403).json({ error: 'Acceso denegado' });
        req.usuario = decoded;
        next();
    } catch {
        res.status(401).json({ error: 'Token inválido' });
    }
}

// Ver todos los pedidos
router.get('/pedidos', verificarAdmin, async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM pedidos ORDER BY creado_en DESC');
        res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Cambiar estado de pedido
router.put('/pedidos/:id/estado', verificarAdmin, async (req, res) => {
    try {
        await db.query('UPDATE pedidos SET estado = ? WHERE id = ?', [req.body.estado, req.params.id]);
        res.json({ mensaje: 'Estado actualizado' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Agregar producto
router.post('/productos', verificarAdmin, async (req, res) => {
    const { nombre, descripcion, precio, stock, imagen_url, categoria_id } = req.body;
    try {
        const [result] = await db.query(
            'INSERT INTO productos (nombre, descripcion, precio, stock, imagen_url, categoria_id) VALUES (?,?,?,?,?,?)',
            [nombre, descripcion || null, precio, stock, imagen_url || null, categoria_id]
        );
        res.status(201).json({ mensaje: 'Producto agregado', id: result.insertId });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Eliminar producto
router.delete('/productos/:id', verificarAdmin, async (req, res) => {
    try {
        await db.query('UPDATE productos SET activo = 0 WHERE id = ?', [req.params.id]);
        res.json({ mensaje: 'Producto eliminado' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Ver todos los usuarios
router.get('/usuarios', verificarAdmin, async (req, res) => {
    try {
        const [rows] = await db.query('SELECT id, nombre, email, telefono, rol, creado_en FROM usuarios ORDER BY creado_en DESC');
        res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Ventas diarias últimos 7 días
router.get('/reportes/ventas-diarias', verificarAdmin, async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT 
                DATE(creado_en) AS fecha,
                COUNT(*) AS total_pedidos,
                SUM(total) AS ingresos
            FROM pedidos
            WHERE creado_en >= DATE_SUB(NOW(), INTERVAL 7 DAY)
            AND estado != 'cancelado'
            GROUP BY DATE(creado_en)
            ORDER BY fecha ASC
        `);
        res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Productos más vendidos
router.get('/reportes/mas-vendidos', verificarAdmin, async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT 
                p.nombre,
                p.precio,
                SUM(dp.cantidad) AS total_vendido,
                SUM(dp.cantidad * dp.precio_unitario) AS ingresos_generados
            FROM detalle_pedido dp
            JOIN productos p ON dp.producto_id = p.id
            JOIN pedidos pe ON dp.pedido_id = pe.id
            WHERE pe.estado != 'cancelado'
            GROUP BY p.id
            ORDER BY total_vendido DESC
            LIMIT 10
        `);
        res.json(rows);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Resumen general
router.get('/reportes/resumen', verificarAdmin, async (req, res) => {
    try {
        const [[hoy]] = await db.query(`
            SELECT COUNT(*) AS pedidos_hoy, COALESCE(SUM(total), 0) AS ventas_hoy
            FROM pedidos WHERE DATE(creado_en) = CURDATE() AND estado != 'cancelado'
        `);
        const [[semana]] = await db.query(`
            SELECT COUNT(*) AS pedidos_semana, COALESCE(SUM(total), 0) AS ventas_semana
            FROM pedidos WHERE creado_en >= DATE_SUB(NOW(), INTERVAL 7 DAY) AND estado != 'cancelado'
        `);
        const [[mes]] = await db.query(`
            SELECT COUNT(*) AS pedidos_mes, COALESCE(SUM(total), 0) AS ventas_mes
            FROM pedidos WHERE MONTH(creado_en) = MONTH(NOW()) AND YEAR(creado_en) = YEAR(NOW()) AND estado != 'cancelado'
        `);
        res.json({ hoy, semana, mes });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;