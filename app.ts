import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import routes from './routes/routes';
import { schedulerService } from './utils/schedulerService';

const app: Express = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api', routes);

// Health check endpoint
app.get('/api/health', (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: 'Server is running',
    timestamp: new Date().toISOString()
  });
});

// 404 handler
app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint not found'
  });
});

// Start server
const server = app.listen(PORT, () => {
  // Start scheduled tasks
  schedulerService.startAllTasks();
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('\nSIGTERM received, shutting down gracefully...');
  schedulerService.stopAllTasks();
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

export default app;
