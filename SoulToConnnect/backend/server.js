const app = require('./src/app')
const connectToDB = require('./src/config/db')
const http = require('http')
const initSocketIO = require('./src/config/socket')
const mongoose = require('mongoose')
const { startNotificationWorker, closeNotificationWorker } = require('./src/workers/notification.worker')
const { closeNotificationQueue } = require('./src/services/notificationQueue.service')
const { closeRedisConnections } = require('./src/config/redis')
const { verifyEmailTransport } = require('./src/services/email.service')



connectToDB();

const server = http.createServer(app);
const io = initSocketIO(server);
app.set('io', io);
const port = process.env.PORT || 3000;
verifyEmailTransport().catch((error) => {
  console.error(`[Email] Startup verification failed: ${error.message}`);
});
startNotificationWorker();

app.get("/health",(req,res)=>{
   res.json({ status: 'ok' });
})

server.listen(port,()=>{
    console.log(`server listening on port ${port}`)
})

let shuttingDown = false;
const shutdown = async (signal) => {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received; closing server`);
  server.close();
  await Promise.allSettled([
    closeNotificationWorker(),
    closeNotificationQueue(),
  ]);
  await closeRedisConnections();
  await mongoose.connection.close();
  process.exit(0);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
