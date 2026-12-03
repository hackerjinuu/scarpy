import { handleRequest } from './handler.js';

const port = Number(process.env.PORT || 5001);
Bun.serve({ hostname: '127.0.0.1', port, fetch: handleRequest });
console.log(`Tooniboy scraper running at http://localhost:${port}`);
