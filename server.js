const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');
const crypto = require('crypto');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({
  server,
  maxPayload: 16384
});

const rooms = new Map();

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});


app.get('/vendor/hls.min.js', (req, res) => {
  res.sendFile(
    path.join(__dirname, 'node_modules',
      'hls.js', 'dist', 'hls.min.js')
  );
});


app.get('/vendor/dash.all.min.js', (req, res) => {
  res.sendFile(
    path.join(__dirname, 'node_modules',
      'dashjs', 'dist', 'dash.all.min.js')
  );
});

function send(ws, data) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

function broadcast(room, data, exclude = null) {
  for (const client of room.clients) {
    if (client !== exclude) {
      send(client, data);
    }
  }
}

function generateCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code;

  do {
    code = Array.from(
      { length: 6 },
      () => chars[crypto.randomInt(chars.length)]
    ).join('');
  } while (rooms.has(code));

  return code;
}

function validPageUrl(value) {
  if (typeof value !== 'string' || value.length > 4096) {
    return false;
  }

  try {
    const url = new URL(value);

    return (
      ['http:', 'https:'].includes(url.protocol) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

function validVideoUrl(value) {
  try {
    const url = new URL(value);

    return (
      url.protocol === 'https:' &&
      /\.(mp4|webm|m3u8|mpd|mov)$/i.test(url.pathname) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}


function broadcastSources(room) {
  broadcast(room, {
    type: 'sources',
    sources: room.sources,
    activeSourceId: room.activeSourceId
  });
}

function activateSource(room, source, preservePosition) {
  const previous = getState(room);

  room.activeSourceId = source.id;

  room.state = {
    videoUrl: source.url,
    playing: preservePosition ? previous.playing : false,
    currentTime: preservePosition ? previous.currentTime : 0,
    updatedAt: Date.now()
  };

  broadcastSources(room);

  broadcast(room, {
    type: 'sync',
    ...room.state
  });
}

function getState(room) {
  const now = Date.now();

  return {
    ...room.state,
    currentTime: room.state.currentTime +
      (room.state.playing
        ? (now - room.state.updatedAt) / 1000
        : 0),
    updatedAt: now
  };
}

function updateParticipants(room) {
  broadcast(room, {
    type: 'participants',
    count: room.clients.size,
    participants: Array.from(room.clients).map(client => ({
      id: client.id,
      name: client.name,
      host: client.id === room.hostId
    })),
    hostId: room.hostId,
    sharedControls: room.sharedControls
  });
}

function activity(room, text) {
  if (room.mode !== 'browser') return;
  const message={id:crypto.randomUUID(),system:true,text,time:Date.now()};
  room.chat ||= []; room.chat.push(message); if(room.chat.length>100)room.chat.shift();
  broadcast(room,{type:'chatMessage',message});
}
function stamp(n){return new Date(Math.min(n,86399)*1000).toISOString().slice(11,19).replace(/^00:/,'');}
function leaveRoom(ws) {
  const room = rooms.get(ws.roomCode);

  ws.roomCode = null;

  if (!room) return;

  room.clients.delete(ws);
  ws.telemetry = null;

  if (room.clients.size === 0) {
    rooms.delete(room.code);
    console.log('Room removed:', room.code);
    return;
  }

  if (room.hostId === ws.id) {
    room.hostId = room.clients.values().next().value.id;
  }

  activity(room, `${ws.name} left the watch party`);
  updateParticipants(room);
}

function joinRoom(ws, room, name) {
  if (ws.roomCode === room.code) {
    send(ws, { type: 'error', message: 'Already in this room.' });
    return;
  }

  leaveRoom(ws);

  ws.name = typeof name === 'string'
    ? name.trim().slice(0, 30) || 'Guest'
    : 'Guest';

  ws.roomCode = room.code;

  room.clients.add(ws);

  send(ws, {
    type: 'roomJoined',
    roomCode: room.code,
    mode: room.mode,
    liveMode: room.liveMode === true,
    pageUrl: room.pageUrl || null,
    participantId: ws.id,
    hostId: room.hostId,
    sharedControls: room.sharedControls
  });

  send(ws, {
    type: 'sync',
    ...getState(room)
  });

  if (room.liveMode && room.liveState) send(ws, room.liveState);
  send(ws, {type: "chatHistory", messages: room.chat || []});
  activity(room, `${ws.name} joined the watch party`);
  updateParticipants(room);
  broadcastSources(room);

  console.log(ws.name, 'joined room', room.code);
}

wss.on('connection', ws => {
  ws.id = crypto.randomUUID();
  ws.roomCode = null;
  ws.name = 'Guest';

  console.log('Device connected');

  ws.on('message', raw => {
    let data;

    try {
      data = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (!data || typeof data !== 'object') return;

    if (data.type === 'createRoom') {
      const mode = data.mode === 'browser'
        ? 'browser'
        : 'player';

      if (
        mode === 'browser' &&
        !validPageUrl(data.pageUrl)
      ) {
        send(ws, {
          type: 'error',
          message: 'A valid webpage URL is required.'
        });
        return;
      }

      const liveMode = mode === 'browser' &&
        data.liveMode === true;

      const code = generateCode();

      const room = {
        code,
        mode,
        pageUrl: mode === 'browser'
          ? data.pageUrl
          : null,
        liveMode,
        hostId: ws.id,
        sharedControls: true,
        clients: new Set(),
        sources: [],
        activeSourceId: null,
        state: {
          videoUrl: mode === 'browser'
            ? null
            : 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
          playing: false,
          currentTime: mode === "browser" && !liveMode && Number.isFinite(data.currentTime) && data.currentTime >= 0 ? data.currentTime : 0,
          updatedAt: Date.now()
        }
      };

      rooms.set(code, room);
      joinRoom(ws, room, data.name);

      console.log('Room created:', code, {
        liveMode: room.liveMode
      });
      return;
    }

    if (data.type === 'joinRoom') {
      const code = String(data.roomCode || '')
        .trim()
        .toUpperCase();

      const room = rooms.get(code);

      if (!room) {
        send(ws, {
          type: 'error',
          message: 'Room not found.'
        });
        return;
      }

      const requestedMode = data.mode === 'browser'
        ? 'browser'
        : 'player';

      if (room.mode !== requestedMode) {
        send(ws, {
          type: 'error',
          message: room.mode === 'browser'
            ? 'Use Streamlet Connect to join this room.'
            : 'This room uses the Streamlet Player.'
        });
        return;
      }

      joinRoom(ws, room, data.name);
      return;
    }

    if (data.type === 'leaveRoom') {
      leaveRoom(ws);
      send(ws, { type: 'roomLeft' });
      return;
    }

    const room = rooms.get(ws.roomCode);

    if (!room) return;

    const isHost = ws.id === room.hostId;

    if (data.type === 'renameSelf') {
      if (typeof data.name !== 'string' || !data.name.trim() || data.name.trim().length > 30) return;
      const oldName=ws.name;
      ws.name = data.name.trim();
      if(oldName!==ws.name)activity(room, `${oldName} changed their name to ${ws.name}`);
      updateParticipants(room);
      return;
    }
    if (data.type === 'chatSend') {
      if (room.mode !== 'browser' || typeof data.text !== 'string') return;
      const text = data.text.trim();
      if (!text || text.length > 500) return;
      const now = Date.now();
      if (now - (ws.lastChat || 0) < 700) return;
      ws.lastChat = now;
      const message = {id: crypto.randomUUID(), senderId: ws.id, name: ws.name, text, time: now};
      room.chat ||= [];
      room.chat.push(message);
      if (room.chat.length > 100) room.chat.shift();
      broadcast(room, {type:'chatMessage', message});
      return;
    }
    if (data.type === 'telemetry') {
      if (room.mode !== 'browser') return;
      const now = Date.now();
      if (now - (ws.telemetry?.at || 0) < 150) return;
      if (!['playing','paused','buffering','seeking','noVideo','unknown'].includes(data.status)) return;
      ws.telemetry = {status:data.status, position:Number.isFinite(data.position)&&data.position>=0?data.position:null, live:data.live===true, at:now};
      publishTelemetry(room);
      return;
    }
    if (data.type === 'liveSample') {
      console.log('[LIVE DEBUG]', {
        room: room.code,
        liveMode: room.liveMode,
        isHost,
        liveDelay: data.liveDelay,
        participants: room.clients.size
      });
      if (!room.liveMode || !isHost) return;

      if (!Number.isFinite(data.liveDelay) ||
          data.liveDelay < 0 ||
          data.liveDelay > 86400 ||
          typeof data.playing !== 'boolean') return;

      if(room.liveState && room.liveState.playing!==data.playing)activity(room, `${ws.name} ${data.playing?'resumed live playback':'paused live playback'}`);
      if(data.action==='seeked')activity(room, `${ws.name} changed live position (${Math.round(data.liveDelay)}s behind live)`);
      room.liveState = {type:'liveSync',liveDelay:data.liveDelay,playing:data.playing};
      broadcast(room, room.liveState, ws);

      return;
    }

    if (room.liveMode &&
        ['play', 'pause', 'seek'].includes(data.type)) {
      return;
    }

    if (data.type === 'endRoom') {
      if (!isHost) return;

      broadcast(room, { type: 'roomEnded' });

      for (const client of room.clients) {
        client.roomCode = null;
      }

      rooms.delete(room.code);
      return;
    }

    if (data.type === 'setPage') {
      if (!isHost || room.mode !== 'browser') return;

      if (!validPageUrl(data.pageUrl)) {
        send(ws, {
          type: 'error',
          message: 'Invalid webpage URL.'
        });
        return;
      }

      if (room.pageUrl === data.pageUrl) return;

      room.pageUrl = data.pageUrl;

      room.state = {
        videoUrl: null,
        playing: false,
        currentTime: 0,
        updatedAt: Date.now()
      };

      broadcast(room, {
        type: 'pageChanged',
        pageUrl: room.pageUrl
      });

      broadcast(room, {
        type: 'sync',
        ...room.state
      });

      return;
    }

    if (data.type === 'setControls') {
      if (!isHost) return;

      room.sharedControls = data.sharedControls === true;
      updateParticipants(room);
      return;
    }

    if (!isHost && !room.sharedControls) {
      send(ws, {
        type: 'error',
        message: 'Playback controls are host only.'
      });

      send(ws, {
        type: 'sync',
        ...getState(room)
      });

      return;
    }


    if (
      room.mode === 'browser' &&
      ['addSource', 'selectSource',
       'removeSource', 'loadVideo'].includes(data.type)
    ) {
      send(ws, {
        type: 'error',
        message: 'Browser Sync uses the local video player.'
      });
      return;
    }

    if (data.type === 'addSource') {
      if (!validVideoUrl(data.url)) {
        send(ws, {
          type: 'error',
          message: 'Unsupported video URL.'
        });
        return;
      }

      if (room.sources.length >= 10) {
        send(ws, {
          type: 'error',
          message: 'Maximum of 10 sources per room.'
        });
        return;
      }

      if (room.sources.some(source => source.url === data.url)) {
        send(ws, {
          type: 'error',
          message: 'This source already exists.'
        });
        return;
      }

      const name = typeof data.name === 'string'
        ? data.name.trim().slice(0, 40)
        : '';

      const source = {
        id: crypto.randomUUID(),
        name: name || 'Source ' + (room.sources.length + 1),
        url: data.url
      };

      room.sources.push(source);

      if (!room.activeSourceId) {
        activateSource(room, source, false);
      } else {
        broadcastSources(room);
      }

      return;
    }

    if (data.type === 'selectSource') {
      const source = room.sources.find(
        item => item.id === data.sourceId
      );

      if (!source || source.id === room.activeSourceId) return;

      activateSource(room, source, true);
      return;
    }

    if (data.type === 'removeSource') {
      const source = room.sources.find(
        item => item.id === data.sourceId
      );

      if (!source) return;

      if (source.id === room.activeSourceId) {
        send(ws, {
          type: 'error',
          message: 'Switch sources before removing the active source.'
        });
        return;
      }

      room.sources = room.sources.filter(
        item => item.id !== source.id
      );

      broadcastSources(room);
      return;
    }

    if (data.type === 'loadVideo') {
      if (!validVideoUrl(data.videoUrl)) {
        send(ws, {
          type: 'error',
          message: 'Enter a valid HTTPS MP4, WebM, MOV, HLS or DASH link.'
        });
        return;
      }

      const source = {
        id: crypto.randomUUID(),
        name: 'Source 1',
        url: data.videoUrl
      };

      room.sources = [source];
      activateSource(room, source, false);

      return;
    }

    if(data.type==='rate' && room.mode==='browser' && Number.isFinite(data.rate) && data.rate>0 && data.rate<=16){activity(room, `${ws.name} changed playback speed to ${data.rate}×`);return;}
    if (
      ['play', 'pause', 'seek'].includes(data.type) &&
      Number.isFinite(data.currentTime) &&
      data.currentTime >= 0 &&
      typeof data.playing === 'boolean'
    ) {
      if(data.type==='seek')activity(room, `${ws.name} skipped to ${stamp(data.currentTime)}`);
      else if(room.state.playing!==data.playing)activity(room, `${ws.name} ${data.playing?'resumed playback':'paused at '+stamp(data.currentTime)}`);
      room.state = {
        ...room.state,
        playing: data.playing,
        currentTime: data.currentTime,
        updatedAt: Date.now()
      };

      broadcast(room, {
        type: 'sync',
        ...room.state
      }, ws);
    }
  });

  ws.on('close', () => {
    leaveRoom(ws);
    console.log('Device disconnected');
  });

  ws.on('error', () => {
    leaveRoom(ws);
  });
});

function publishTelemetry(room) {
  if (room.mode !== 'browser') return;
  const now = Date.now();
  const people = [...room.clients].map(c => {
    const t = c.telemetry;
    if (!t || now-t.at>6500) return {id:c.id,name:c.name,host:c.id===room.hostId,status:'unknown',position:null};
    return {id:c.id,name:c.name,host:c.id===room.hostId,status:t.status,live:t.live,position:t.position===null?null:t.position+(t.live?(t.status==='paused'?(now-t.at)/1000:0):(t.status==='playing'?(now-t.at)/1000:0))};
  });
  const known=people.every(p=>p.position!==null&&p.live===room.liveMode&&['playing','paused'].includes(p.status));
  const positions=people.map(p=>p.position);
  const aligned=people.length>1&&known&&people.every(p=>p.status===people[0].status)&&Math.max(...positions)-Math.min(...positions)<=(room.liveMode?2:0.5);
  broadcast(room,{type:'telemetryStatus',people,aligned});
}

const syncInterval = setInterval(() => {
  for (const room of rooms.values()) {
    publishTelemetry(room);
    broadcast(room, {
      type: 'heartbeat',
      ...getState(room)
    });
  }
}, 2000);

server.on('close', () => {
  clearInterval(syncInterval);
});

server.listen(8080, '0.0.0.0', () => {
  console.log('Streamlet server running on port 8080');
  console.log('Private room system enabled');
});
