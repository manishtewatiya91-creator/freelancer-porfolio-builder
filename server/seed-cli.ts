import 'dotenv/config';
import { createDatabase } from './db.ts';
import { seedDatabase } from './seed.ts';

const reset = process.argv.includes('--reset');
const db = createDatabase();
seedDatabase(db, reset);
console.log(
  reset
    ? 'Database reset and seeded with sample student freelancer portfolios.'
    : 'Database initialized and seeded (if empty).'
);
