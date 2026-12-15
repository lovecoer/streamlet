let injected = false, detected = false, accessOrigin = null;
let savedName = 'Guest';
const nameReady = chrome.storage.local.get({displayName:'Guest'}).then(v=>{savedName=v.displayName;});
const allow = document.getElementById('allowAccess');
allow.onclick=async()=>{if(!accessOrigin)return;try{if(await chrome.permissions.request({origins:[accessOrigin]})){injected=false;await detectVideo();}}catch(e){console.warn(e);}};

let detectionPending = false;
async function detectVideo() {
  if (detectionPending) return;
  detectionPending = true;
  const status = document.getElementById('status');

  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true
    });


    accessOrigin=null;

    if (!/^https?:\/\//.test(tab.url||'')) {detected=false;allow.hidden=true;status.textContent='Open a streaming webpage to get started.';status.style.color='#c4b5d8';return;}
    accessOrigin=new URL(tab.url).origin+'/*';
    if (!injected) { await chrome.scripting.executeScript({target:{tabId:tab.id},files:["content.js","panel.js"]}); injected=true; }

    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const videos = [...(() => {
          const videos = [];
          const visited = new Set();

          function scan(doc) {
            if (!doc || visited.has(doc)) return;
            visited.add(doc);

            videos.push(...doc.querySelectorAll('video'));

            for (const frame of doc.querySelectorAll('iframe')) {
              try {
                scan(frame.contentDocument);
              } catch {
                // Inaccessible cross-origin frame.
              }
            }
          }

          scan(document);
          return videos;
        })()];

        const video = videos.sort(
          (a, b) =>
            b.clientWidth * b.clientHeight -
            a.clientWidth * a.clientHeight
        )[0];

        if (!video) return null;

        return {
          paused: video.paused,
          currentTime: video.currentTime,
          duration: Number.isFinite(video.duration)
            ? video.duration : null,
          isLive: video.duration === Infinity,
          liveDelay: video.seekable.length
            ? video.seekable.end(video.seekable.length - 1)
              - video.currentTime
            : null,
          windowLength: video.seekable.length ? video.seekable.end(video.seekable.length-1)-video.seekable.start(video.seekable.length-1) : 0,
          width: video.videoWidth,
          height: video.videoHeight,
          playbackRate: video.playbackRate
        };
      }
    });

    const video = results[0]?.result;

    allow.hidden=true;
    if (!video) {
      detected=false;
      document.getElementById('liveControls').hidden=true;
      status.textContent = '● No video detected';
      status.style.color = '#f59e0b';
      return;
    }

    detected=true;
    status.style.color='#e9ddff';
    document.getElementById('playVideo').hidden=!video.paused;
    document.getElementById('pauseVideo').hidden=video.paused;
    document.getElementById('liveControls').hidden=!video.isLive;
    const delay=Math.max(0,video.liveDelay||0);
    document.getElementById('liveDelay').textContent=video.liveDelay==null?'Live position unavailable':delay<=2?'Near live edge':`−${Math.round(delay)}s`;
    document.getElementById('liveProgress').value=video.windowLength?Math.max(0,Math.min(1,1-delay/video.windowLength)):0;
    const go=document.getElementById('goLive');go.textContent=delay<=2?'● LIVE':'● GO LIVE';go.classList.toggle('atLive',delay<=2);
    status.textContent = video.isLive ? 'Live broadcast' : 'Video detected';
    document.getElementById('videoMeta').textContent = `${video.width || '—'} × ${video.height || '—'} · ${video.paused?'Paused':'Playing'}`;
    document.getElementById('movieControls').hidden=video.isLive||!Number.isFinite(video.duration)||video.duration<=0;
    document.getElementById('movieProgress').value=video.duration?Math.min(1,Math.max(0,video.currentTime/video.duration)):0;
    document.getElementById('movieTime').textContent=formatTime(video.currentTime);
    document.getElementById('movieDuration').textContent=formatTime(video.duration);

  } catch (error) {
    detected=false; allow.hidden=!accessOrigin; status.textContent=accessOrigin?'Website access required. Allow access to connect.':'Open a streaming webpage to get started.';
    console.error('[Streamlet]', error);
    status.style.color = '#c4b5d8';
  } finally {
    if(!detected){for(const id of ['movieControls','liveControls'])document.getElementById(id).hidden=true;document.getElementById('videoMeta').textContent='';}
    detectionPending = false;
    await refreshParty();
  }
}

detectVideo();

async function controlVideo(action) {
  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true
    });

    const party = await partyRequest({ type: 'partyStatus' });
    if (party.initialSync || (party.roomCode && party.liveMode && !party.isHost)) {
      throw new Error('Live playback is controlled by the host.');
    }

    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      args: [action],
      func: async (action) => {
        const video = [...(() => {
          const videos = [];
          const visited = new Set();

          function scan(doc) {
            if (!doc || visited.has(doc)) return;
            visited.add(doc);

            videos.push(...doc.querySelectorAll('video'));

            for (const frame of doc.querySelectorAll('iframe')) {
              try {
                scan(frame.contentDocument);
              } catch {
                // Inaccessible cross-origin frame.
              }
            }
          }

          scan(document);
          return videos;
        })()]
          .sort((a, b) =>
            b.clientWidth * b.clientHeight -
            a.clientWidth * a.clientHeight
          )[0];

        if (!video) throw new Error('No video detected.');

        if (action === 'live') {
          if(video.duration!==Infinity||!video.seekable.length) throw new Error('Live window unavailable');
          const i=video.seekable.length-1;video.currentTime=Math.max(video.seekable.start(i),video.seekable.end(i)-0.5);await video.play();
        }
        if (action === 'play') await video.play();
        if (action === 'pause') video.pause();

        if (action === 'rewind') {
          video.currentTime = Math.max(
            0, video.currentTime - 10
          );
        }

        if (action === 'forward') {
          video.currentTime = Math.min(
            video.duration, video.currentTime + 10
          );
        }
      }
    });

    await detectVideo();

  } catch (error) {
    document.getElementById('status').textContent =
      'Playback control failed: ' + error.message;
  }
}

document.getElementById('playVideo').onclick =
  () => controlVideo('play');

document.getElementById('pauseVideo').onclick =
  () => controlVideo('pause');

document.getElementById('rewindVideo').onclick =
  () => controlVideo('rewind');

document.getElementById('forwardVideo').onclick =
  () => controlVideo('forward');


let sharedPageUrl = null;

async function partyRequest(message) {
  const [tab] = await chrome.tabs.query({
    active: true,
    currentWindow: true
  });

  if (message.type === 'createParty') {
    const result = await chrome.tabs.sendMessage(
      tab.id, { type: 'inspectLive' }
    );

    if (!result?.hasVideo) throw new Error('Open a video before creating a room.');
    message.liveMode = result.isLive === true;
    message.currentTime = result.currentTime;
  }

  return chrome.runtime.sendMessage({
    ...message,
    tabId: tab.id,
    pageUrl: tab.url
  });
}

async function refreshParty() {
  try {
    const data = await partyRequest({
      type: 'partyStatus'
    });

    document.getElementById('partyLobby').hidden =
      Boolean(data.roomCode);

    document.getElementById('activeParty').hidden =
      !data.roomCode;

    document.getElementById('partyCode').textContent =
      data.roomCode || '';

    document.getElementById('partyRole').textContent =
      data.isHost ? 'You are the host' : 'Participant';

    document.getElementById('partyParticipants').textContent =
      data.participants + ' connected';

    document.getElementById('partyStatus').textContent =
      data.status;

    document.getElementById('leaveParty').hidden=!data.roomCode;
    document.getElementById('partyStatus').classList.toggle('waiting',Boolean(data.roomCode&&data.participants===1));
    document.getElementById('openChat').hidden=!data.roomCode||!document.getElementById('sidePanelEnabled').checked;
    if(data.roomCode){const [active]=await chrome.tabs.query({active:true,currentWindow:true});const unread=await chrome.tabs.sendMessage(active.id,{type:'getPanelUnread'}).catch(()=>null);const badge=document.getElementById('chatUnread');badge.hidden=!unread?.count;badge.textContent=unread?.count>99?'99+':String(unread?.count||0);}
    const locked = !detected || data.initialSync || Boolean(data.roomCode && data.liveMode && !data.isHost);
    if(data.initialSync && data.roomCode) document.getElementById("partyStatus").textContent="Synchronizing playback…";
    document.getElementById('createParty').disabled=!detected;
    if(data.roomCode && data.participants===1) document.getElementById('partyStatus').textContent='Waiting for participants…';
    const own=data.people?.find(p=>p.id===data.participantId);const input=document.getElementById('renameInput');if(own&&document.activeElement!==input)input.value=own.name;
    for (const id of ['playVideo', 'pauseVideo', 'rewindVideo', 'forwardVideo', 'goLive']) {
      const button = document.getElementById(id);
      button.disabled = locked;
      button.title = locked ? (detected?'Host only':'No video detected') : button.getAttribute('aria-label')||'';
    }
    sharedPageUrl = data.pageUrl || null;

    document.getElementById('sharedPagePanel').hidden =
      !sharedPageUrl;

    document.getElementById('sharedPageUrl').textContent =
      sharedPageUrl || '';

    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true
    });

    const samePage = tab.url === sharedPageUrl;

    document.getElementById('openSharedPage').hidden =
      samePage || !sharedPageUrl;


  } catch (error) {
    document.getElementById('partyStatus').textContent =
      'Unable to connect: ' + error.message;
  }
}

async function partyAction(message) {
  try {
    await nameReady;
    if (["createParty","joinParty"].includes(message.type)) message.name=savedName;
    await partyRequest(message);
    await refreshParty();
  } catch (error) {
    document.getElementById('partyStatus').textContent =
      error.message;
  }
}

document.getElementById('createParty').onclick = () =>
  partyAction({
    type: 'createParty',
  });

document.getElementById('joinParty').onclick = () =>
  partyAction({
    type: 'joinParty',
    roomCode: document.getElementById('roomInput')
      .value.trim().toUpperCase()
  });

document.getElementById('leaveParty').onclick = () =>
  partyAction({
    type: 'leaveParty'
  });

document.getElementById('copyPartyCode').onclick = () =>
  navigator.clipboard.writeText(
    document.getElementById('partyCode').textContent
  );

refreshParty();
setInterval(refreshParty, 1000);


document.getElementById('openSharedPage').onclick =
  async () => {
    if (!sharedPageUrl) return;

    const url = new URL(sharedPageUrl);

    if (!['http:', 'https:'].includes(url.protocol) ||
        url.username || url.password) return;

    if (!confirm(
      'Open the shared webpage?\n\n' + url.href
    )) return;

    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true
    });

    await chrome.tabs.update(tab.id, {
      url: url.href
    });
  };

 document.getElementById('goLive').onclick=()=>controlVideo('live');
 document.getElementById('settingsButton').onclick=()=>{const el=document.getElementById('preferences');el.hidden=!el.hidden;document.getElementById('mainView').hidden=!el.hidden;document.getElementById('settingsButton').setAttribute('aria-expanded',String(!el.hidden));document.getElementById('settingsButton').innerHTML=el.hidden?settingsIcon:backIcon;};
 const defaults={sidePanelEnabled:true,autoFade:true,playbackNotifications:true,autoMinimize:false,expandOnHover:false,chatNotices:true,soundEnabled:true,soundMuted:false,showUnread:true};
 function renderPrefs(values){for(const key of Object.keys(defaults)){if(key in values)document.getElementById(key).checked=key==='expandOnHover'?values[key]===true:values[key]!==false;}document.getElementById('settingsPanel').checked=document.getElementById('sidePanelEnabled').checked;document.getElementById('openPanel').hidden=!document.getElementById('sidePanelEnabled').checked;if(!document.getElementById('sidePanelEnabled').checked)document.getElementById('openChat').hidden=true;}
 chrome.storage.local.get(defaults).then(renderPrefs);
 for(const key of Object.keys(defaults))document.getElementById(key).onchange=()=>chrome.storage.local.set({[key]:document.getElementById(key).checked});
 chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local')renderPrefs(Object.fromEntries(Object.entries(changes).map(([k,v])=>[k,v.newValue])));});
 document.getElementById('openPanel').onclick=async()=>{try{const [tab]=await chrome.tabs.query({active:true,currentWindow:true});await chrome.tabs.sendMessage(tab.id,{type:'openPanel'});window.close();}catch(e){document.getElementById('status').textContent=e.message;}};
 setInterval(detectVideo,2000);

document.getElementById('renameForm').onsubmit=async e=>{e.preventDefault();const name=document.getElementById('renameInput').value.trim();if(!name||name.length>30)return;const r=await partyRequest({type:'renameSelf',name});if(r?.ok){savedName=name;await chrome.storage.local.set({displayName:name});}await refreshParty();};

function formatTime(n){if(!Number.isFinite(n))return '—';n=Math.max(0,Math.floor(n));return (n>=3600?Math.floor(n/3600)+':':'')+String(Math.floor(n/60)%60).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
const glyph=p=>`<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const settingsIcon=glyph('<path d="M12 2h2l.7 3 2 .9 2.7-1.6 2.3 2.3-1.6 2.7.9 2 3 .7v3l-3 .7-.9 2 1.6 2.7-2.3 2.3-2.7-1.6-2 .9-.7 3h-3l-.7-3-2-.9-2.7 1.6-2.3-2.3 1.6-2.7-.9-2-3-.7v-3l3-.7.9-2-1.6-2.7 2.3-2.3 2.7 1.6 2-.9.7-3z" transform="translate(1 0) scale(.88)"/><circle cx="12" cy="12" r="3"/>');
const backIcon=glyph('<path d="m15 5-7 7 7 7"/>');
for(const [id,icon] of Object.entries({settingsButton:settingsIcon,playVideo:glyph('<path d="m8 5 12 7-12 7z"/>'),pauseVideo:glyph('<path d="M9 5v14M15 5v14"/>'),rewindVideo:glyph('<path d="M3 11a9 9 0 1 1 3 8M3 4v7h7"/><text x="12" y="15" font-size="8" text-anchor="middle" fill="currentColor" stroke="none">10</text>'),forwardVideo:glyph('<path d="M21 11a9 9 0 1 0-3 8M21 4v7h-7"/><text x="12" y="15" font-size="8" text-anchor="middle" fill="currentColor" stroke="none">10</text>'),copyPartyCode:glyph('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>')}))document.getElementById(id).innerHTML=icon;
const roomInput=document.getElementById('roomInput');roomInput.oninput=()=>{document.getElementById('joinParty').disabled=!/^[A-Z0-9]{6}$/i.test(roomInput.value.trim());};roomInput.oninput();
document.getElementById('settingsPanel').onchange=e=>chrome.storage.local.set({sidePanelEnabled:e.target.checked});
document.getElementById('openChat').onclick=async()=>{try{const [tab]=await chrome.tabs.query({active:true,currentWindow:true});await chrome.tabs.sendMessage(tab.id,{type:'openPanel',tab:'chat'});window.close();}catch(e){document.getElementById('partyStatus').textContent='Open the shared webpage to chat.';}};
