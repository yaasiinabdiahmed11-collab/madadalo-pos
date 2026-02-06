require('dotenv').config();
const express = require('express');
const path = require('path');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const { connectToDb, getDb } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Layouts for EJS
const expressLayouts = require('express-ejs-layouts');
app.use(expressLayouts);
app.set('layout', 'layout');

app.use(express.static(path.join(__dirname, 'public')));
// Support nested form fields (e.g., items[][id] and items[][qty])
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Session
app.use(session({
  secret: process.env.SESSION_SECRET || 'change_me',
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({ mongoUrl: process.env.MONGODB_URI }),
  cookie: { httpOnly: true, sameSite: true }
}));

// Make session user and cart info available in templates
app.use((req, res, next) => {
  res.locals.currentUser = req.session.user || null;
  res.locals.customer = req.session.customer || null;
  const cart = req.session.employeeCart || [];
  res.locals.employeeCartCount = cart.reduce((s, c) => s + (parseInt(c.qty || 0)), 0);
  const publicCart = req.session.cart || [];
  res.locals.publicCartCount = publicCart.reduce((s, c) => s + (parseInt(c.qty || 0)), 0);
  next();
});

// Routes
const publicRoutes = require('./routes/public');
const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const employeeRoutes = require('./routes/employee');
const apiRoutes = require('./routes/api');

app.use('/', publicRoutes);
app.use('/', authRoutes);
app.use('/admin', adminRoutes);
app.use('/employee', employeeRoutes);
app.use('/api', apiRoutes);

// Health endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime(), env: process.env.NODE_ENV || 'development' });
});

// Start server after DB connection with dynamic port fallback and graceful shutdown
(async function start() {
  try {
    await connectToDb();

    const startPort = parseInt(process.env.PORT, 10) || 3000;
    const maxAttempts = 20;
    let port = startPort;
    let server = null;

    for (let i = 0; i < maxAttempts; i++) {
      try {
        server = await new Promise((resolve, reject) => {
          const s = app.listen(port, () => resolve(s));
          s.on('error', (err) => reject(err));
        });
        console.log(`Server running on http://localhost:${port}`);
        break;
      } catch (err) {
        if (err && err.code === 'EADDRINUSE') {
          console.warn(`Port ${port} in use, trying ${port + 1}`);
          port += 1;
          continue;
        }
        throw err;
      }
    }

    if (!server) {
      throw new Error('Could not bind to any available port');
    }

    // Graceful shutdown (waits for server close, better logs)
    const { closeDb } = require('./db');
    const shutdown = async (signal) => {
      console.log(`[${new Date().toISOString()}] Received ${signal}. Shutting down...`);
      try {
        // Wait for the HTTP server to close
        await new Promise((resolve) => {
          server.close(() => {
            console.log('HTTP server closed');
            resolve();
          });
        });

        await closeDb();
        console.log('Shutdown complete. Exiting process.');
      } catch (e) {
        console.error('Error during shutdown', e);
      } finally {
        // Give any pending logs a tick before exiting
        setTimeout(() => process.exit(0), 50);
      }
    };

    // Nodemon uses SIGUSR2 for restarts; log that too so it's easier to distinguish
    process.on('SIGUSR2', () => {
      console.log('Received SIGUSR2 (nodemon restart).');
      shutdown('SIGUSR2');
    });

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));

    process.on('unhandledRejection', (reason) => {
      console.error('Unhandled Rejection:', reason);
    });

  } catch (err) {
    console.error('Failed to start server', err);
    process.exit(1);
  }
})();

// Error handler: render friendly error page for upload/other errors
app.use((err, req, res, next) => {
  console.error('Error handler caught:', err && err.message ? err.message : err);
  const status = err && err.status ? err.status : 400;
  // If the request is a form submission, show the error page with a Back link
  res.status(status);
  try {
    return res.render('error', { error: err.message || 'An error occurred' });
  } catch (e) {
    return res.send(`Error: ${err.message || 'An error occurred'}`);
  }
});

module.exports = app;
