const express = require('express');
const jwt     = require('jsonwebtoken');
const db      = require('../db');
const router  = express.Router();

// Middleware token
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

// Crear intención de pago
router.post('/crear-pago', verificarToken, async (req, res) => {
    const { pedido_id } = req.body;

    try {
        const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

        const [rows] = await db.query('SELECT * FROM pedidos WHERE id = ? AND usuario_id = ?',
            [pedido_id, req.usuario.id]);

        if (rows.length === 0)
            return res.status(404).json({ error: 'Pedido no encontrado' });

        const pedido = rows[0];

        const paymentIntent = await stripe.paymentIntents.create({
            amount:   Math.round(pedido.total * 100),
            currency: 'mxn',
            metadata: { pedido_id: pedido.id }
        });

        await db.query(
            'INSERT INTO pagos (pedido_id, stripe_payment_intent, monto) VALUES (?,?,?)',
            [pedido.id, paymentIntent.id, pedido.total]
        );

        res.json({ client_secret: paymentIntent.client_secret });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;