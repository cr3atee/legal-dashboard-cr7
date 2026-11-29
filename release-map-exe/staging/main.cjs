const { app, BrowserWindow, shell } = require('electron');
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');
const { ProxyAgent } = require('proxy-agent');

const corporateProxyUrl = process.env.MAP_PROXY_URL === undefined
  ? 'http://192.168.227.254:3128'
  : process.env.MAP_PROXY_URL;
const corporateProxyAgent = corporateProxyUrl ? new ProxyAgent(corporateProxyUrl) : undefined;

const root = path.join(__dirname, 'dist');

const proxies = [
  { prefix: '/nspd', target: 'https://nspd.gov.ru' },
  { prefix: '/fg', target: 'https://fg.avto-spory.ru' },
  { prefix: '/pkkros', target: 'https://pkk.rosreestr.ru' },
  { prefix: '/pkk', target: 'https://pkk5.rosreestr.ru' },
  { prefix: '/nominatim', target: 'https://nominatim.openstreetmap.org' },
  { prefix: '/photon', target: 'https://photon.komoot.io' }
];

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

let server;

function send(res, status, body, type = 'text/plain; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type });
  res.end(body);
}

function serveStatic(req, res, url) {
  let pathname = decodeURIComponent(url.pathname || '/');
  if (pathname === '/') pathname = '/index.html';

  const filePath = path.resolve(root, pathname.replace(/^\/+/, ''));
  if (!filePath.startsWith(root)) {
    send(res, 403, 'Forbidden');
    return;
  }

  fs.stat(filePath, (error, stat) => {
    if (!error && stat.isFile()) {
      res.writeHead(200, {
        'Content-Type': mime[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
        'Cache-Control': 'no-cache'
      });
      fs.createReadStream(filePath).pipe(res);
      return;
    }

    if (path.extname(pathname)) {
      send(res, 404, 'File not found');
      return;
    }

    fs.createReadStream(path.join(root, 'index.html'))
      .on('error', () => send(res, 404, 'Map build not found.'))
      .pipe(res);
  });
}

function proxyRequest(req, res, url, proxy) {
  const target = new URL(proxy.target);
  const targetPath = (url.pathname.replace(proxy.prefix, '') || '/') + url.search;
  const headers = {
    ...req.headers,
    host: target.host,
    origin: proxy.target,
    referer: proxy.target + '/',
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    accept: req.headers.accept || 'application/json,image/png,text/plain,*/*'
  };

  delete headers.connection;
  delete headers['content-length'];

  const upstream = https.request({
    protocol: target.protocol,
    hostname: target.hostname,
    port: target.port || 443,
    path: targetPath,
    method: req.method,
    headers,
    agent: corporateProxyAgent,
    rejectUnauthorized: false,
    timeout: 60000
  }, upstreamRes => {
    res.writeHead(upstreamRes.statusCode || 200, {
      ...upstreamRes.headers,
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET,POST,PUT,DELETE,OPTIONS',
      'access-control-allow-headers': '*'
    });
    upstreamRes.pipe(res);
  });

  upstream.on('timeout', () => upstream.destroy(new Error('Proxy timeout')));
  upstream.on('error', error => send(res, 502, 'Proxy error: ' + error.message));
  req.pipe(upstream);
}

function startServer() {
  return new Promise((resolve, reject) => {
    server = http.createServer((req, res) => {
      try {
        const url = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
        if (req.method === 'OPTIONS') {
          send(res, 204, '');
          return;
        }

        const proxy = proxies.find(item => url.pathname === item.prefix || url.pathname.startsWith(item.prefix + '/'));
        if (proxy) {
          proxyRequest(req, res, url, proxy);
          return;
        }

        serveStatic(req, res, url);
      } catch (error) {
        send(res, 500, error.message || 'Server error');
      }
    });

    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolve(`http://127.0.0.1:${address.port}`);
    });
  });
}

async function createWindow() {
  const baseUrl = await startServer();
  const window = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    backgroundColor: '#ffffff',
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  window.setMenuBarVisibility(false);
  window.once('ready-to-show', () => window.show());
  window.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
  await window.loadURL(baseUrl);
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (server) server.close();
  app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
