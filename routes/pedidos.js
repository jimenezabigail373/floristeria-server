const express = require('express');
const jwt     = require('jsonwebtoken');
const db      = require('../db');
const router  = express.Router();

// Middleware para verificar token
function verificarToken(req, res, next) {
    const auth = req.headers['authorization'];
    if (!auth) return res.status(401).json({ error: 'Token requerido' });

    const token = auth.split(' ')[1];
    try {
        req.usuario = jwt.verify(token, process.env.JWT_SECRET);
        next();
    } catch {
        res.status(401).json({ error: 'Token inválido' });
    }
}

// Crear pedido
router.post('/', verificarToken, async (req, res) => {
    const { items, nombre_entrega, direccion, ciudad, telefono, email_contacto, notas } = req.body;

    if (!items || items.length === 0)
        return res.status(400).json({ error: 'El carrito está vacío' });

    try {
        // Calcular total
        let total = 0;
        for (const item of items) {
            const [rows] = await db.query('SELECT precio FROM productos WHERE id = ?', [item.producto_id]);
            if (rows.length === 0) return res.status(404).json({ error: `Producto ${item.producto_id} no encontrado` });
            total += rows[0].precio * item.cantidad;
        }

        // Insertar pedido
        const [pedido] = await db.query(
            `INSERT INTO pedidos (usuario_id, total, nombre_entrega, direccion, ciudad, telefono, email_contacto, notas)
             VALUES (?,?,?,?,?,?,?,?)`,
            [req.usuario.id, total, nombre_entrega, direccion, ciudad, telefono, email_contacto, notas || null]
        );

        // Insertar detalle
        for (const item of items) {
            const [rows] = await db.query('SELECT precio FROM productos WHERE id = ?', [item.producto_id]);
            await db.query(
                'INSERT INTO detalle_pedido (pedido_id, producto_id, cantidad, precio_unitario) VALUES (?,?,?,?)',
                [pedido.insertId, item.producto_id, item.cantidad, rows[0].precio]
            );
        }

        res.status(201).json({ mensaje: 'Pedido creado', pedido_id: pedido.insertId, total });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Ver mis pedidos
router.get('/mis-pedidos', verificarToken, async (req, res) => {
    try {
        const [rows] = await db.query(
            'SELECT * FROM pedidos WHERE usuario_id = ? ORDER BY creado_en DESC',
            [req.usuario.id]
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;