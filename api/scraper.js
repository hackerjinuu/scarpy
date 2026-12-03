import { handleRequest } from '../handler.js';

export default {
  fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/api/scraper') {
      const endpoint = url.searchParams.get('_tooniboy_endpoint');
      url.searchParams.delete('_tooniboy_endpoint');
      url.pathname = endpoint ? '/api/v1/' + encodeURIComponent(endpoint) : '/ping';
    }
    return handleRequest(new Request(url, { method: request.method }));
  },
};
