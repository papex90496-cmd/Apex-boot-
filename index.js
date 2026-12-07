const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const pino = require('pino');

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('auth');
  const sock = makeWASocket({
    auth: state,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: false,
    browser: ['ApexBoot', 'Chrome', '4.0']
  });

  sock.ev.on('creds.update', saveCreds);

  if (!sock.authState.creds.registered) {
    console.log('Waiting 5 sec before requesting code...');
    await new Promise(r => setTimeout(r, 5000));
    try {
      const code = await sock.requestPairingCode('256792852385');
      console.log('YOUR PAIRING CODE: ' + code + ' - Valid for 60 sec, type it NOW');
    } catch (e) {
      console.log('Failed to get code, retrying in 60 sec...');
      setTimeout(start, 60000);
      return;
    }
  }

  sock.ev.on('connection.update', async (u) => {
    const { connection, lastDisconnect } = u;
    if (connection === 'open') console.log('CONNECTED! ApexBoot V4 Online');
    if (connection === 'close') {
      const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      if (shouldReconnect) {
        console.log('Disconnected, waiting 60 sec before reconnect...');
        setTimeout(start, 60000);
      } else {
        console.log('Logged out - Delete auth folder and pair again');
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message || msg.key.fromMe) return;
    const from = msg.key.remoteJid;
    const text = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
    const cmd = text.trim().toLowerCase();

    if (cmd === '.ping' || cmd === 'ping') {
      await sock.sendMessage(from, { text: 'Pong! ApexBoot V4 is Online ✅' });
    }
    if (cmd === '.menu' || cmd === 'menu') {
      await sock.sendMessage(from, { text: '*APEXBOOT V4 MENU*\n\n.ping - Check if bot is alive\n.menu - Show this menu\n.owner - Owner info' });
    }
    if (cmd === '.owner') {
      await sock.sendMessage(from, { text: 'Owner: 256792852385' });
    }
  });
}

start();
