const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const multer = require('multer');
const mongoose = require('mongoose');

const authRoutes = require('./routes/authRoutes');
const donorRoutes = require('./routes/donorRoutes');
const hospitalRoutes = require('./routes/hospitalRoutes');
const adminRoutes = require('./routes/adminRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const documentRoutes = require('./routes/documentRoutes');
const publicRoutes = require('./routes/publicRoutes');

function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(
    cors({
      origin: process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(',') : '*',
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/api/health', (_req, res) => {
    const dbStateMap = {
      0: 'disconnected',
      1: 'connected',
      2: 'connecting',
      3: 'disconnecting',
    };
    const readyState = mongoose.connection.readyState;
    const isConnected = readyState === 1;
    res.status(isConnected ? 200 : 503).json({
      status: isConnected ? 'ok' : 'degraded',
      service: 'lifelink-api',
      database: {
        status: dbStateMap[readyState] || 'unknown',
        host: mongoose.connection.host || null,
        name: mongoose.connection.name || null,
      },
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/public', publicRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/donor', donorRoutes);
  app.use('/api/hospital', hospitalRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/documents', documentRoutes);

  // 404 handler
  app.use((_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // Centralized error handler
  app.use((err, _req, res, _next) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: 'Uploaded document exceeds the 5 MB limit.' });
      }
      return res.status(400).json({ error: err.message });
    }
    if (err.message && err.message.includes('Unsupported document type')) {
      return res.status(400).json({ error: err.message });
    }
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Invalid JSON request payload.' });
    }
    if (err?.code === 11000) {
      return res.status(409).json({ error: 'A record with that unique value already exists.' });
    }
    if (err?.name === 'ValidationError') {
      const message = Object.values(err.errors || {})
        .map((e) => e.message)
        .join(' ');
      return res.status(400).json({ error: message || 'Invalid request data.' });
    }
    if (err?.name === 'CastError') {
      return res.status(400).json({ error: 'Invalid identifier or field format.' });
    }
    console.error('[API Error]', err);
    return res.status(err.status || 500).json({
      error: err.message || 'Internal server error',
    });
  });

  return app;
}

module.exports = { createApp };
