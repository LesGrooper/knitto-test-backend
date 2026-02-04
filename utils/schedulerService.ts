import cron from 'node-cron';
import * as fs from 'fs';
import * as path from 'path';
const scheduledTasks: Map<string, any> = new Map();

export const schedulerService = {
  startOrderProcessingWorker: (): void => {
    const taskName = 'order-processing-worker';

    const task = cron.schedule('*/10 * * * * *', async () => {
      console.log(`[${new Date().toISOString()}] Running scheduled task: ${taskName}`);
      try {
        const srcDir = path.join(process.cwd(), 'database', 'customerorder');
        const destDir = path.join(process.cwd(), 'database', 'deliveredorder');

        if (!fs.existsSync(srcDir)) return;
        if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });

        const files = fs.readdirSync(srcDir).filter(f => f.endsWith('.json'));
        if (files.length === 0) return;

        const concurrency = 10;
        let idx = 0;

        const workers: Promise<void>[] = [];

        const processNext = async (): Promise<void> => {
          const file = files[idx++];
          if (!file) return;
          await processFileWithRetry(path.join(srcDir, file), destDir, 3).catch(err => {
            console.error(`Failed processing ${file}:`, err instanceof Error ? err.message : err);
          });
          if (idx < files.length) {
            await processNext();
          }
        };

        for (let i = 0; i < Math.min(concurrency, files.length); i++) {
          workers.push(processNext());
        }

        await Promise.all(workers);
      } catch (error) {
        console.error(`${taskName} failed:`, error);
      }
    });

    scheduledTasks.set(taskName, task);
    console.log(`Order processing worker scheduled: Every 10 seconds`);
  },
  startRekapWorker: (): void => {
    const taskName = 'rekap-worker';

    const task = cron.schedule('*/5 * * * * *', async () => {
      console.log(`[${new Date().toISOString()}] Running scheduled task: ${taskName}`);
      try {
        const deliveredDir = path.join(process.cwd(), 'database', 'deliveredorder');
        const rekapDir = path.join(process.cwd(), 'database', 'rekap-order');

        if (!fs.existsSync(deliveredDir)) return;
        if (!fs.existsSync(rekapDir)) fs.mkdirSync(rekapDir, { recursive: true });

        const processedFile = path.join(rekapDir, 'rekap-processed.json');
        let processed: Set<string> = new Set();
        if (fs.existsSync(processedFile)) {
          try {
            const content = fs.readFileSync(processedFile, 'utf-8');
            const arr = JSON.parse(content) as string[];
            processed = new Set(arr);
          } catch (e) {
            console.error('Failed to read rekap processed file:', e);
          }
        }

        const files = fs.readdirSync(deliveredDir).filter(f => f.endsWith('.json'));
        const toProcess = files.filter(f => !processed.has(f));
        if (toProcess.length === 0) return;

        const now = new Date();
        const day = String(now.getDate()).padStart(2, '0');
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const year = String(now.getFullYear()).slice(-2);
        const dateString = `${day}${month}${year}`;
        const rekapFile = path.join(rekapDir, `REKAP-ORDER-${dateString}.json`);

        let rekapArr: any[] = [];
        if (fs.existsSync(rekapFile)) {
          try {
            const content = fs.readFileSync(rekapFile, 'utf-8');
            rekapArr = JSON.parse(content) as any[];
          } catch (e) {
            console.error('Failed to read existing rekap file:', e);
            rekapArr = [];
          }
        }

        for (const file of toProcess) {
          const filePath = path.join(deliveredDir, file);
          try {
            const content = fs.readFileSync(filePath, 'utf-8');
            const order = JSON.parse(content);
            rekapArr.push(order);
            processed.add(file);
          } catch (e) {
            console.error(`Failed to include delivered file ${file}:`, e);
          }
        }

        try {
          fs.writeFileSync(rekapFile, JSON.stringify(rekapArr, null, 2));
          fs.writeFileSync(processedFile, JSON.stringify(Array.from(processed), null, 2));
        } catch (e) {
          console.error('Failed to write rekap or processed files:', e);
        }
      } catch (error) {
        console.error(`${taskName} failed:`, error);
      }
    });

    scheduledTasks.set(taskName, task);
    console.log(`Rekap worker scheduled: Every 5 seconds`);
  },


  startAllTasks: (): void => {
    console.log('\nStarting all scheduled tasks...\n');
    schedulerService.startOrderProcessingWorker();
    schedulerService.startRekapWorker();
    console.log('\nAll scheduled tasks started\n');
  },

  stopAllTasks: (): void => {
    console.log('\nStopping all scheduled tasks...\n');
    scheduledTasks.forEach((task, taskName) => {
      if (task && typeof task.stop === 'function') {
        task.stop();
      }
      console.log(`Stopped: ${taskName}`);
    });
    scheduledTasks.clear();
    console.log('\nAll scheduled tasks stopped\n');
  },

  getActiveTasks: (): string[] => {
    return Array.from(scheduledTasks.keys());
  },
};
async function processFileWithRetry(srcFilePath: string, destDir: string, maxRetries: number): Promise<void> {
  let attempt = 0;
  const fileName = path.basename(srcFilePath);

  while (attempt < maxRetries) {
    try {
      attempt++;

      const raw = fs.readFileSync(srcFilePath, 'utf-8');
      const order = JSON.parse(raw);

      if (order.status && String(order.status).toLowerCase().includes('dikirim')) {
        const destPathCheck = path.join(destDir, fileName);
        if (!fs.existsSync(destPathCheck)) {
          fs.writeFileSync(destPathCheck, JSON.stringify(order, null, 2));
        }
        return;
      }

      order.status = 'Dikirim ke customer';
      order.updated_at = new Date().toISOString();

      fs.writeFileSync(srcFilePath, JSON.stringify(order, null, 2));

      const destPath = path.join(destDir, fileName);
      if (!fs.existsSync(destPath)) {
        fs.writeFileSync(destPath, JSON.stringify(order, null, 2));
      }

      
    } catch (err) {
      console.error(`Attempt ${attempt} failed for ${fileName}:`, err instanceof Error ? err.message : err);
      if (attempt >= maxRetries) {
        throw err;
      }
      const backoff = Math.pow(2, attempt) * 100;
      await new Promise(resolve => setTimeout(resolve, backoff));
    }
  }
}
