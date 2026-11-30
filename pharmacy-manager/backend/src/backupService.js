import fs from 'fs';
import path from 'path';
import archiver from 'archiver';
import nodemailer from 'nodemailer';
import cron from 'node-cron';
import { pool, getSetting, setSetting } from './db.js';

const backupDir = path.resolve(process.env.BACKUP_DIR || './backups');
if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });

export async function createZipBackup() {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const zipPath = path.join(backupDir, `pharmacy-backup-${stamp}.zip`);

  const tables = ['medicines', 'stock_batches', 'sales', 'sale_items', 'stock_adjustments', 'settings'];
  const dump = {};
  for (const t of tables) {
    const { rows } = await pool.query(`SELECT * FROM ${t}`);
    dump[t] = rows;
  }

  await new Promise((resolve, reject) => {
    const output = fs.createWriteStream(zipPath);
    const archive = archiver('zip', { zlib: { level: 9 } });
    output.on('close', resolve);
    archive.on('error', reject);
    archive.pipe(output);
    archive.append(JSON.stringify(dump, null, 2), { name: 'pharmacy-backup.json' });
    archive.finalize();
  });

  const files = fs.readdirSync(backupDir)
    .filter(f => f.startsWith('pharmacy-backup-') && f.endsWith('.zip'))
    .sort()
    .reverse();
  for (const old of files.slice(30)) {
    fs.unlinkSync(path.join(backupDir, old));
  }

  return zipPath;
}

export async function sendBackupEmail(zipPath) {
  const to = await getSetting('BackupTo');
  const host = await getSetting('SmtpHost');
  const user = await getSetting('SmtpUser');
  const pass = await getSetting('SmtpPass');
  if (!to || !host || !user) return 'not_configured';

  try {
    const port = parseInt(await getSetting('SmtpPort', '587'), 10) || 587;
    const shop = await getSetting('ShopName', 'হোলিস্টিক হারবাল মেডিকেল সেন্টার');
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
      connectionTimeout: 30000,
    });

    await transporter.sendMail({
      from: user,
      to,
      subject: `Backup - ${shop} - ${new Date().toISOString().slice(0, 10)}`,
      text: 'Daily pharmacy backup attached.',
      attachments: [{ filename: path.basename(zipPath), path: zipPath }],
    });
    return null;
  } catch (err) {
    console.warn('Backup email failed:', err.message);
    return 'send_failed';
  }
}

export async function runBackup() {
  const zip = await createZipBackup();
  const err = await sendBackupEmail(zip);
  const today = new Date().toISOString().slice(0, 10);
  await setSetting('LastBackupDate', today);
  await setSetting('PendingBackup', err === 'send_failed' ? zip : '');
  await setSetting('LastBackupResult', err || 'sent');
  return { file: path.basename(zip), mailError: err };
}

export function startBackupScheduler() {
  let tick = 0;
  cron.schedule('* * * * *', async () => {
    try {
      const at = await getSetting('BackupTime', '21:30');
      const now = new Date();
      const today = now.toISOString().slice(0, 10);
      const currentHHMM = now.toTimeString().slice(0, 5);
      const doneToday = (await getSetting('LastBackupDate')) === today;

      if (currentHHMM >= at && !doneToday) {
        await runBackup();
      } else if (++tick % 15 === 0) {
        const pending = await getSetting('PendingBackup');
        if (pending && fs.existsSync(pending)) {
          if ((await sendBackupEmail(pending)) === null) {
            await setSetting('PendingBackup', '');
            await setSetting('LastBackupResult', 'sent');
          }
        }
      }
    } catch (e) {
      console.error('Scheduler error:', e);
    }
  });
}
