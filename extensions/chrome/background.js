const sessions = new Map();

function snapshot(session) {
  return {
    roomCode: session?.roomCode || null,
    initialSync: Boolean(session?.initialSync),
    pageUrl: session?.pageUrl || null,
    participants: session?.participants || 0,
    people: session?.people || [],
    chat: session?.roomCode ? session.chat || [] : [],
    telemetry: session?.roomCode ? session.telemetry || null : null,
    participantId: session?.participantId || null,
    isHost: Boolean(
      session?.participantId &&
      session.participantId === session.hostId
    ),
    liveMode: session?.liveMode === true,
    status: session?.status || 'Not connected to a room'
  };
}

function disconnect(tabId) {
  const session = sessions.get(tabId);

  sessions.delete(tabId);

  if (session?.socket) {
    session.socket.close();
  }
}

function validPageUrl(value) {
  try {
    const url = new URL(value);

    return ['http:', 'https:'].includes(url.protocol) &&
      !url.username && !url.password;
  } catch {
    return false;
  }
}


function samePage(first, second) {
  try {
    const a = new URL(first);
    const b = new URL(second);

    a.hash = '';
    b.hash = '';

    return a.href === b.href;
  } catch {
    return false;
  }
}

function connect(tabId, message) {
  disconnect(tabId);

  const session = {
    socket: null,
    roomCode: null,
    pageUrl: null,
    participantId: null,
    hostId: null,
    participants: 0,
    status: 'Connecting...',
    initialSync: message.type === 'joinParty'
  };

  sessions.set(tabId, session);

  const socket = new WebSocket(
    'ws://localhost:8080'
  );

  session.socket = socket;

  socket.onopen = () => {
    if (sessions.get(tabId) !== session) return;

    socket.send(JSON.stringify({
      type: message.type === 'createParty'
        ? 'createRoom'
        : 'joinRoom',
      mode: 'browser',
      name: message.name || 'Guest',
      roomCode: message.roomCode,
      pageUrl: message.pageUrl,
      liveMode: message.liveMode === true,
      currentTime: message.currentTime
    }));
  };

  socket.onmessage = event => {
    if (sessions.get(tabId) !== session) return;

    const data = JSON.parse(event.data);

    if (data.type === 'chatHistory') session.chat = data.messages || [];
    if (data.type === 'chatMessage') session.chat = [...(session.chat || []),data.message].slice(-100);
    if (data.type === 'telemetryStatus') session.telemetry = {people:data.people,aligned:data.aligned,at:Date.now()};
    if (data.type === 'roomJoined') {
      session.roomCode = data.roomCode;
      session.liveMode = data.liveMode === true;
      session.pageUrl = data.pageUrl;
      session.participantId = data.participantId;
      session.hostId = data.hostId;
      session.status = 'Connected to watch party';
    }

    if (data.type === 'liveSync' ||
        (!session.liveMode && ['sync', 'heartbeat'].includes(data.type))) {
      if (session.participantId !== session.hostId &&
          typeof data.playing === 'boolean') {
        const previous = session.lastPlaying;
        session.lastPlaying = data.playing;
        if (typeof previous === 'boolean' && previous !== data.playing) {
          chrome.tabs.get(tabId).then(tab => {
            if (sessions.get(tabId) !== session ||
                !samePage(tab.url, session.pageUrl)) return;
            return chrome.tabs.sendMessage(tabId, {
              type: 'playbackNotice', playing: data.playing, liveMode: session.liveMode
            });
          }).catch(() => {});
        }
      } else {
        session.lastPlaying = undefined;
      }
    }

    if (data.type === 'liveSync') {
      session.liveState = data;
      if (!session.liveMode ||
          session.participantId === session.hostId) return;

      chrome.tabs.get(tabId).then(tab => {
        if (sessions.get(tabId) !== session || session.initialSync) return;
        if (!samePage(tab.url, session.pageUrl)) return;

        return chrome.tabs.sendMessage(tabId, {
          type: 'livePlayback',
          liveDelay: data.liveDelay,
          playing: data.playing
        });
      }).catch(() => {});
    }

    if (data.type === 'participants') {
      session.participants = data.count;
      session.people = data.participants || [];
      if (session.hostId !== data.hostId) session.lastPlaying = undefined;
      session.hostId = data.hostId;
    }


    if (
      data.type === 'sync' ||
      data.type === 'heartbeat'
    ) {
      session.playbackState = data;

      chrome.tabs.get(tabId).then(tab => {
        if (sessions.get(tabId) !== session || session.initialSync) return;
        if (!samePage(tab.url, session.pageUrl)) return;

        return chrome.tabs.sendMessage(tabId, {
          type: 'remotePlayback',
          playback: data
        });
      }).catch(() => {});
    }

    if (data.type === 'pageChanged') {
      session.lastPlaying = undefined;
      session.pageUrl = data.pageUrl;
      session.status = 'Host changed the webpage';
    }

    if (data.type === 'error') {
      session.status = data.message;
    }

    if (data.type === 'roomEnded') {
      disconnect(tabId);
    }
  };

  socket.onclose = () => {
    if (sessions.get(tabId) !== session) return;

    session.roomCode = null;
    session.participants = 0;
    session.status = 'Disconnected from server';
  };

  socket.onerror = () => {
    session.status = 'Unable to connect to server';
  };
}

chrome.runtime.onMessage.addListener(
  (message, sender, respond) => {

    if (['chatSend','telemetry'].includes(message.type)) {
      const session = sessions.get(sender.tab?.id);
      if (!session?.roomCode || !samePage(sender.url,session.pageUrl) || session.socket?.readyState!==WebSocket.OPEN) {respond({ok:false});return;}
      const payload = message.type==='chatSend'?{type:'chatSend',text:message.text}:{type:'telemetry',status:message.status,position:message.position,live:message.live};
      session.socket.send(JSON.stringify(payload));respond({ok:true});return;
    }
    if (message.type === 'liveSample') {
      const session = sessions.get(sender.tab?.id);

      if (session?.liveMode &&
          session.roomCode &&
          session.participantId === session.hostId &&
          samePage(sender.url, session.pageUrl) &&
          session.socket?.readyState === WebSocket.OPEN) {

        session.socket.send(JSON.stringify({
          type: 'liveSample',
          action: message.action,
          liveDelay: message.liveDelay,
          playing: message.playing
        }));
      }

      respond({ received: true });
      return;
    }

    if (message.type === 'localPlayback') {
      const tabId = sender.tab?.id;
      const session = sessions.get(tabId);

      if (
        session?.roomCode && !session.initialSync &&
        samePage(sender.url, session.pageUrl) &&
        session.socket?.readyState === WebSocket.OPEN &&
        ['play', 'pause', 'seek', 'rate'].includes(message.action) &&
        Number.isFinite(message.currentTime) &&
        message.currentTime >= 0 &&
        typeof message.playing === 'boolean'
      ) {
        session.socket.send(JSON.stringify({
          type: message.action, rate: message.rate,
          currentTime: message.currentTime,
          playing: message.playing
        }));
      }

      respond({ received: true });
      return;
    }


    const tabId = sender.tab?.id ?? message.tabId;

    if (!Number.isInteger(tabId)) return;

    if (message.type === 'initialSyncState') {
      const session = sessions.get(tabId);
      const matching = session?.roomCode && samePage(sender.url, session.pageUrl);
      if (matching && message.ready && session.initialSync) session.initialSync = false;
      respond({active: Boolean(matching && session.initialSync), live: session?.liveMode,
        target: matching ? (session.liveMode ? session.liveState : session.playbackState) : null});
      return;
    }
    if (message.type === 'createParty') {
      if (!validPageUrl(message.pageUrl)) {
        respond({
          status: 'Invalid webpage URL'
        });
        return;
      }

      connect(tabId, message);
    }

    if (message.type === 'joinParty') {
      connect(tabId, message);
    }

    if (message.type === 'renameSelf') {
      const session = sessions.get(tabId);
      const name = typeof message.name === 'string' ? message.name.trim() : '';
      if (!session?.roomCode || session.socket?.readyState !== WebSocket.OPEN || !name || name.length > 30) {respond({ok:false});return;}
      session.socket.send(JSON.stringify({type:'renameSelf',name}));
      respond({ok:true});return;
    }
    if (message.type === 'leaveParty') {
      disconnect(tabId);
    }

    respond(snapshot(sessions.get(tabId)));
  }
);

chrome.tabs.onRemoved.addListener(tabId => {
  disconnect(tabId);
});

// Reattach after navigation when the user has granted access to the shared origin.
chrome.tabs.onUpdated.addListener((tabId, change, tab) => {
  const session = sessions.get(tabId);
  if (!session?.roomCode || !samePage(tab.url, session.pageUrl)) return;
  if (change.status === 'loading' && session.participantId !== session.hostId) session.initialSync = true;
  if (change.status === 'complete') chrome.scripting.executeScript({target:{tabId},files:['content.js','panel.js']}).catch(()=>{});
});
