const express = require('express');
const https = require('https');
const WebSocket = require('ws');
const cors = require('cors');
const fs = require('fs');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const serverOptions = process.env.NODE_ENV === 'production' ? {
  cert: fs.readFileSync(process.env.SSL_CERT_PATH),
  key: fs.readFileSync(process.env.SSL_KEY_PATH)
} : {};

const server = process.env.NODE_ENV === 'production'
  ? https.createServer(serverOptions, app)
  : require('http').createServer(app);

const wss = new WebSocket.Server({ server, path: '/apply' });

const validKeys = ['ZSEN-SIHB-MZJJ-21T3'];

app.use((req, res, next) => {
  console.log([${new Date().toLocaleTimeString()}] ${req.method} ${req.url});
  next();
});

app.post('/validate-key', (req, res) => {
  const { key } = req.body;
  if (!key) {
    return res.status(400).json({ valid: false, message: 'Chave não fornecida' });
  }
  if (validKeys.includes(key)) {
    return res.status(200).json({ valid: true });
  }
  return res.status(401).json({ valid: false, message: 'Chave inválida' });
});

app.post('/apply', (req, res) => {
  const { type, data } = req.body;
  if (!type || !data || !data.key || !data.game) {
    return res.status(400).json({ error: 'Dados inválidos' });
  }
  if (!validKeys.includes(data.key)) {
    return res.status(401).json({ error: 'Chave inválida' });
  }
  if (data.game !== 'freefire') {
    return res.status(400).json({ error: 'Jogo inválido. Este backend suporta apenas Free Fire.' });
  }
  if (type === 'apply') {
    console.log('Configurações recebidas para Free Fire:', data);
    return res.status(200).json({ status: 'ok' });
  } else if (type === 'stop') {
    console.log('Comando de parada recebido para Free Fire');
    return res.status(200).json({ status: 'stopped' });
  }
  return res.status(400).json({ error: 'Tipo inválido' });
});

wss.on('connection', (ws) => {
  console.log('Cliente WebSocket conectado');
  ws.on('message', (message) => {
    try {
      const { type, data } = JSON.parse(message);
      if (!type || !data || !data.key || !data.game) {
        ws.send(JSON.stringify({ error: 'Dados inválidos' }));
        return;
      }
      if (!validKeys.includes(data.key)) {
        ws.send(JSON.stringify({ error: 'Chave inválida' }));
        return;
      }
      if (data.game !== 'freefire') {
        ws.send(JSON.stringify({ error: 'Jogo inválido. Este backend suporta apenas Free Fire.' }));
        return;
      }
      if (type === 'apply') {
        console.log('Configurações recebidas via WS para Free Fire:', data);
        ws.send(JSON.stringify({ status: 'ok' }));
      } else if (type === 'stop') {
        console.log('Comando de parada recebido via WS para Free Fire');
        ws.send(JSON.stringify({ status: 'stopped' }));
      } else {
        ws.send(JSON.stringify({ error: 'Tipo inválido' }));
      }
    } catch (e) {
      console.error('Erro no WebSocket:', e.message);
      ws.send(JSON.stringify({ error: 'Mensagem inválida' }));
    }
  });
  ws.on('close', () => {
    console.log('Cliente WebSocket desconectado');
  });
  ws.on('error', (err) => {
    console.error('Erro no WebSocket:', err.message);
  });
});

const PORT = process.env.PORT || 7777;
server.listen(PORT, () => {
  console.log(Servidor rodando em ${process.env.NODE_ENV === 'production' ? 'https' : 'http'}://localhost:${PORT});
});