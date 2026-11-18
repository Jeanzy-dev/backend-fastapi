const path = require('path');
const express = require('express');
const cors = require('cors');
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });

const rutasPlantillas = require('./app/api/rutas_plantillas');
const rutasEnvios = require('./app/api/rutas_envios');
const rutasLogs = require('./app/api/rutas_logs');
const rutasCorreos = require('./app/api/rutas_correos');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = Number(process.env.PORT) || 3000;

app.get('/', (req, res) => {
    res.json({
        status: 'ok',
        mensaje: 'Servicio de correos y notificaciones en Express activo y funcional'
    });
});

// Rutas con prefijo /api (alineadas con FastAPI y el proxy del frontend)
app.use('/api/plantillas', rutasPlantillas);
app.use('/api/envios', rutasEnvios);
app.use('/api/logs', rutasLogs);
app.use('/api/correos', rutasCorreos);

// Alias directos por compatibilidad
app.use('/plantillas', rutasPlantillas);
app.use('/envios', rutasEnvios);
app.use('/logs', rutasLogs);
app.use('/correos', rutasCorreos);

const server = app.listen(PORT, () => {
    console.log(`Servidor Express de notificaciones corriendo en http://localhost:${PORT}`);
});

server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.error(`El puerto ${PORT} ya está en uso por otra instancia activa en http://localhost:${PORT}`);
    } else {
        console.error('Error al iniciar el servidor Express:', err.message);
    }
});

module.exports = app;
