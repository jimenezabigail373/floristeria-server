const express    = require('express');
const bcrypt     = require('bcryptjs');
const jwt        = require('jsonwebtoken');
const db         = require('../db');
const router     = express.Router();

// ── REGISTRO ──────────────────────────────────────────────
router.post('/registro', async (req, res) => {
    const { nombre, email, password, telefono } = req.body;

    if (!nombre || !email || !password)
        return res.status(400).json({ error: 'Nombre, email y password son obligatorios' });

    try {
        const [existe] = await db.query('SELECT id FROM usuarios WHERE email = ?', [email]);
        if (existe.length > 0)
            return res.status(400).json({ error: 'El email ya está registrado' });

        const hash = await bcrypt.hash(password, 10);
        const [result] = await db.query(
            'INSERT INTO usuarios (nombre, email, password_hash, telefono) VALUES (?,?,?,?)',
            [nombre, email, hash, telefono || null]
        );

        const token = jwt.sign(
            { id: result.insertId, rol: 'cliente' },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES }
        );

        res.status(201).json({ mensaje: 'Usuario registrado correctamente', token });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ── LOGIN ─────────────────────────────────────────────────
router.post('/login', async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password)
        return res.status(400).json({ error: 'Email y password son obligatorios' });

    try {
        const [rows] = await db.query('SELECT * FROM usuarios WHERE email = ?', [email]);
        if (rows.length === 0)
            return res.status(401).json({ error: 'Credenciales incorrectas' });

        const usuario = rows[0];
        const valido  = await bcrypt.compare(password, usuario.password_hash);
        if (!valido)
            return res.status(401).json({ error: 'Credenciales incorrectas' });

        const token = jwt.sign(
            { id: usuario.id, rol: usuario.rol },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES }
        );

        res.json({ mensaje: 'Login exitoso', token, rol: usuario.rol, nombre: usuario.nombre });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;