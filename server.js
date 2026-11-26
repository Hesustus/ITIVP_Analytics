const http = require('http');
const { Server } = require('socket.io');
const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);


require('dotenv').config();
const cors = require('cors');
const express = require('express');
const { Event, User, sequelize } = require('./models');
const mongoose = require('mongoose');
const authRoutes = require('./routes/auth');
const sitesRoutes = require('./routes/sites');
const authMiddleware = require('./middleware/auth');
const csrfMiddleware = require('./middleware/csrf');

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('✅ MongoDB connected'))
  .catch(err => console.error('❌ MongoDB connection error:', err));

const app = express();
app.use(cors());
app.use(express.json());


app.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK' });
});
app.use('/auth', authRoutes);


app.use(authMiddleware);


app.use(csrfMiddleware);

const mongoSitesRoutes = require('./routes/mongoSites');
app.use('/mongo-sites', mongoSitesRoutes);


app.get('/profile', async (req, res, next) => {
  try {
    const user = await User.findByPk(req.user.id, {
      attributes: ['id', 'email', 'name', 'created_at']
    });
    if (!user) return res.status(404).json({ error: 'Пользователь не найден' });
    res.json(user);
  } catch (err) {
    next(err);
  }
});


app.use('/sites', sitesRoutes);


app.get('/events', async (req, res, next) => {
  try {
    const events = await Event.findAll();
    res.json(events);
  } catch (err) { next(err); }
});

app.get('/events/:id', async (req, res, next) => {
  try {
    const event = await Event.findByPk(req.params.id);
    if (!event) return res.status(404).json({ error: 'Событие не найдено' });
    res.json(event);
  } catch (err) { next(err); }
});

app.post('/events', async (req, res, next) => {
  try {
    const { visitId, eventName, pageUrl, element } = req.body;
    if (!visitId || !eventName) {
      return res.status(400).json({ error: 'Необходимо указать visitId и eventName' });
    }
    const event = await Event.create({ visitId, eventName, pageUrl, element });

    const io = req.app.get('io');
    if (io) {
      io.emit('new_event_alert', {
        message: `Новое событие: ${eventName} на странице ${pageUrl}`,
        eventName
      });
    }
    res.status(201).json(event);
  } catch (err) {
    if (err.name === 'SequelizeForeignKeyConstraintError') {
      return res.status(400).json({ error: 'Указанный visitId не существует' });
    }
    next(err);
  }
});

app.put('/events/:id', async (req, res, next) => {
  try {
    const { visitId, eventName, pageUrl, element } = req.body;
    const [updated] = await Event.update(
      { visitId, eventName, pageUrl, element },
      { where: { id: req.params.id } }
    );
    if (!updated) return res.status(404).json({ error: 'Событие не найдено' });
    const event = await Event.findByPk(req.params.id);
    res.json(event);
  } catch (err) { next(err); }
});

app.delete('/events/:id', async (req, res, next) => {
  try {
    const deleted = await Event.destroy({ where: { id: req.params.id } });
    if (!deleted) return res.status(404).json({ error: 'Событие не найдено' });
    res.status(204).end();
  } catch (err) { next(err); }
});

app.use((req, res) => {
  res.status(404).json({ error: 'Маршрут не найден' });
});


app.use((err, req, res, next) => {
  console.error('❌', err.message);
  res.status(500).json({ error: 'Внутренняя ошибка сервера' });
});






const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"]
  }
});

app.set('io', io);
io.on('connection', (socket) => {
  console.log(`🟢 Подключен: ${socket.id}`);


  socket.on('user_typing', ({ userId, isTyping }) => {
    io.to('admin_room').emit('user_typing', { userId, isTyping });
  });

  socket.on('admin_typing', ({ targetUserId, isTyping }) => {
    io.to(`user_${targetUserId}`).emit('admin_typing', { isTyping });
  });

  socket.on('join_support', ({ userId, userName, role }) => {
    if (role === 'admin') {
      socket.join('admin_room');
    } else {
      socket.join(`user_${userId}`); 
    }
  });

  socket.on('support_message', ({ userId, userName, text }) => {
    const msg = { userId, userName, text, time: new Date().toLocaleTimeString('ru-RU') };
    io.to('admin_room').emit('new_support_message', msg);
    io.to(`user_${userId}`).emit('support_message', { ...msg, from: 'user' });
  });

  socket.on('admin_reply', ({ targetUserId, text }) => {
    const msg = { text, time: new Date().toLocaleTimeString('ru-RU'), from: 'admin' };
    io.to(`user_${targetUserId}`).emit('support_message', msg);
  });

  socket.on('disconnect', () => {
    console.log(`🔴 Отключен: ${socket.id}`);
  });
});





const port = 5500;
(async () => {
  try {
    await sequelize.authenticate();
    console.log('✅ Подключение к БД установлено');
    server.listen(port, () => console.log(`🚀 http://localhost:${port}`));
  } catch (err) {
    console.error('❌ Ошибка БД:', err.message);
    process.exit(1);
  }
})();