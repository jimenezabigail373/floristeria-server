require('dotenv').config();

const express = require('express');
const cors    = require('cors');
const app     = express();
const PORT    = process.env.PORT || 3000;

app.use(cors({
    origin: '*',
    methods: ['GET','POST','PUT','DELETE']
}));
app.use(express.json());

app.use('/api/auth',      require('./routes/auth'));
app.use('/api/productos', require('./routes/productos'));
app.use('/api/pedidos',   require('./routes/pedidos'));
app.use('/api/pagos',     require('./routes/pagos'));
app.use('/api/admin',     require('./routes/admin'));


app.get('/', (req, res) => {
    res.json({ mensaje: '🌸 API Floristería funcionando correctamente' });
});

app.use((req, res) => {
    res.status(404).json({ error: 'Ruta no encontrada' });
});

app.listen(PORT, () => {
    console.log(`🌸 Servidor corriendo en http://localhost:${PORT}`);
});