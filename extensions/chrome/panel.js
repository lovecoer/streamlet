(() => {
  if (document.getElementById('streamlet-panel-root')) return;

  const root = document.createElement('div');
  root.id = 'streamlet-panel-root';
  root.style.setProperty('display', 'none', 'important');

  const shadow = root.attachShadow({ mode: 'closed' });

  shadow.innerHTML = `
    <style>
      :host {
        all: initial;
        position: fixed;
        top: 0;
        right: 0;
        z-index: 2147483647;
        pointer-events: none;
        font-family: -apple-system, BlinkMacSystemFont,
          Arial, sans-serif;
      }

      * {
        box-sizing: border-box;
      }

      #panel {
        position: fixed;
        top: 0;
        right: 0;
        width: min(320px, 90vw);
        height: 100vh;
        height: 100dvh;
        background: linear-gradient(160deg,#503574b8,#20172be8 50%,#120e1be8);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border-left: 1px solid rgba(255,255,255,0.12);
        color: white;
        padding: 20px;
        overflow-y: auto;
        pointer-events: auto;
      }

      #handle {
        position: fixed;
        right: 0;
        top: 50%;
        transform: translateY(-50%);
        background: #513a79d9;
        backdrop-filter: blur(12px);
        color: white;
        border: 1px solid rgba(255,255,255,0.15);
        border-radius: 10px 0 0 10px;
        padding: 16px 10px;
        cursor: pointer;
        pointer-events: auto;
      }

      header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 24px;
      }

      h2 {
        margin: 0;
        font-size: 22px;
        letter-spacing: -1px;
      }

      button {
        font: inherit;
        cursor: pointer;
        color: white;
        background: rgba(255,255,255,0.10);
        border: 0;
        border-radius: 8px;
        padding: 10px;
      }

      p {
        font-size: 13px;
        line-height: 1.5;
      }

      [hidden] {
        display: none !important;
      }
    
      #fullscreenWindow {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
      }

      #fullscreenStatus {
        margin-top: 18px;
        font-size: 12px;
      }

      .shortcut-label {
        margin: 16px 0 8px;
        font-size: 12px;
        font-weight: 500;
      }

      .key-row {
        display: flex;
        gap: 6px;
        align-items: center;
      }

      kbd {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 36px;
        height: 36px;
        padding: 0 10px;
        background: rgba(255,255,255,0.10);
        border: 1px solid rgba(255,255,255,0.18);
        border-bottom-width: 3px;
        border-radius: 7px;
        font-family: inherit;
        font-size: 18px;
        color: white;
      }

      .guide-note {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        margin-top: 20px;
        padding-top: 14px;
        border-top: 1px solid rgba(255,255,255,0.12);
        color: rgba(255,255,255,0.55);
        font-size: 11px;
        line-height: 1.5;
      }

      .guide-note svg {
        flex-shrink: 0;
      }
      #playbackToast {
        position: fixed;
        top: 24px;
        left: 50%;
        transform: translateX(-50%);
        width: max-content;
        max-width: 85vw;
        padding: 14px 20px;
        border-radius: 14px;
        background: linear-gradient(135deg,#503574ed,#211831ed);
        backdrop-filter: blur(16px);
        border: 1px solid rgba(255,255,255,.15);
        color: white;
        font-size: 14px;
        pointer-events: none;
      }
      #playbackToast strong { display: block; margin-bottom: 4px; }
      #playbackToast span { font-size: 12px; color: #ddd; }
      #notificationSetting { display: flex; gap: 8px; align-items: center; font-size: 13px; }
      #panel,#handle{transition:opacity 300ms ease} .idle{opacity:.15} .slcard{background:#ffffff0c;border:1px solid #ffffff18;border-radius:14px;padding:13px;margin:12px 0} .slrow{display:flex;align-items:center;justify-content:space-between;gap:8px} .slcontrols{display:flex;justify-content:center;gap:8px;margin:12px 0} .slcontrols button{flex:1} button:disabled{opacity:.35;cursor:default} #slToggle{background:#c4a7ff;color:#20142e} #slLive{color:#ff8594} #slLive.atLive{background:#dc354c;color:white} #slProgress{width:100%;height:6px;accent-color:#c4a7ff} .person{display:flex;align-items:center;gap:9px;margin:10px 0;font-size:13px} .avatar{background:#8860c4;border-radius:50%;width:28px;height:28px;display:grid;place-items:center} .sub{color:#c2b5d5;font-size:12px} input{accent-color:#a78bfa} #slLeave{color:#ff8594;width:100%}

      #panel{padding:16px;font-size:13px} header{margin-bottom:8px} #panel>p{margin:8px 0 14px;color:#c2b5d5} .slcard{border:0!important;padding:12px!important;margin:10px 0!important} .slcontrols button{border-radius:50%;width:42px;height:42px;flex:none!important;padding:0;display:grid;place-items:center} .slcontrols{justify-content:center;gap:16px!important} #slCopy{padding:8px} #slLeave{background:transparent;margin-top:12px} .tabs{display:flex;background:#ffffff0b;border-radius:10px;padding:3px;gap:3px} .tabs button{flex:1;font-size:12px;background:transparent;padding:9px 4px} .tabs button[aria-selected=true]{background:#ffffff19;color:#e1ccff} #chatLog{max-height:42vh;overflow:auto;display:flex;flex-direction:column;gap:10px;padding:8px 0} .bubble{max-width:88%;overflow-wrap:anywhere;background:#ffffff12;padding:9px 12px;border-radius:12px;white-space:pre-wrap} .mine{align-self:flex-end;background:#7654a8} .chatName{font-size:11px;color:#c2b5d5;margin-bottom:4px} #chatForm{display:flex;gap:6px;margin-top:10px} #chatInput{min-width:0;flex:1;background:#ffffff12;color:white;border:1px solid #ffffff20;border-radius:10px;padding:10px;font:inherit} #syncSummary{font-weight:600;margin-bottom:8px} .syncPerson{display:flex;justify-content:space-between;gap:8px;margin:7px 0;color:#d8cce9;font-size:12px} #chatError{color:#ff8594;font-size:12px} .emoji{display:flex;justify-content:space-between;margin-top:10px} .emoji button{padding:6px} #partyView .person{margin:8px 0} button:focus-visible,input:focus-visible{outline:2px solid #c4a7ff} 
    
      #panel{top:8px;right:8px;height:calc(100dvh - 16px);border-radius:22px;box-shadow:0 12px 40px #0005;transition:transform 320ms cubic-bezier(.2,.8,.2,1),opacity 300ms,visibility 320ms}
      #panel.closed{transform:translateX(calc(100% + 16px));opacity:0;visibility:hidden;pointer-events:none}
      #handle{right:8px;border-radius:14px;touch-action:none;transition:opacity 300ms,transform 320ms,visibility 320ms;box-shadow:0 4px 20px #0004}
      #handle.closed{opacity:0;transform:translate(60px,-50%);visibility:hidden;pointer-events:none}
      #chatPeek{position:fixed;right:52px;top:50%;width:min(260px,70vw);transform:translate(24px,-50%);opacity:0;visibility:hidden;transition:transform 300ms,opacity 300ms,visibility 300ms;background:linear-gradient(135deg,#503574f5,#211831f5);border:1px solid #ffffff20;border-radius:16px;padding:12px;text-align:left;box-shadow:0 8px 30px #0005;pointer-events:none;overflow-wrap:anywhere}
      #chatPeek.show{transform:translate(0,-50%);opacity:1;visibility:visible;pointer-events:auto} #chatPeek strong,#chatPeek span{display:block} #chatPeek span{font-size:12px;margin-top:5px;color:#e2d6f4;white-space:pre-wrap} #chatPeek strong{font-size:12px;color:#c4a7ff}
      .unreadBadge{display:inline-flex;align-items:center;justify-content:center;background:#e65376;color:white;border-radius:999px;min-width:19px;height:19px;padding:0 4px;font-size:10px;font-weight:700;box-sizing:border-box} .unreadBadge[hidden]{display:none!important} #handleUnread{position:absolute;top:2px;right:2px;pointer-events:none} #tabUnread{margin-left:4px}
      .pref{display:flex;gap:8px;align-items:center;margin:12px 0} @media(prefers-reduced-motion:reduce){#panel,#handle,#chatPeek{transition:none}}
    </style>

    <div id="playbackToast" role="status" hidden>
      <strong id="toastTitle"></strong><span id="toastMessage"></span>
    </div>
    <button id="handle" title="Open Streamlet">
      &#10094;<span id="handleUnread" class="unreadBadge" hidden></span>
    </button>

    <button id="chatPeek" aria-label="Open room chat"><strong id="peekName"></strong><span id="peekText"></span></button>
    <section id="panel" class="closed" inert>
      <header>
        <h2>streamlet<span style="color:#c4a7ff">.</span></h2>
        <button id="minimize" title="Minimize">
          &#10095;
        </button>
      </header>

      <p>Together in every frame.</p>

      <nav class="tabs" aria-label="Panel tabs"><button data-tab="party" aria-selected="true">Party</button><button data-tab="chat" aria-selected="false">Chat<span id="tabUnread" class="unreadBadge" hidden></span></button><button data-tab="settings" aria-selected="false">Settings</button></nav>
      <div id="partyView">
      <div class="slcard"><div class="slrow"><span class="sub">WATCH PARTY</span><span id="slRole" class="sub"></span></div><div class="slrow"><h2 id="slCode">No room</h2><button id="slCopy" hidden>Copy</button></div><p id="slCount"></p></div>
      <div class="slcard"><div class="slrow"><strong>Playback</strong><span id="slType" class="sub"></span></div><div class="slcontrols"><button id="slBack">−10s</button><button id="slToggle">Play</button><button id="slForward">+10s</button></div><div id="slLiveRow" hidden><progress id="slProgress" max="1"></progress><div class="slrow"><span id="slDelay" class="sub"></span><button id="slLive">● GO LIVE</button></div></div><p id="slFeedback" class="sub"></p></div>
      <div id="slPeopleCard" class="slcard" hidden><strong>Participants</strong><div id="slPeople"></div><form id="selfRename" hidden><input id="selfName" maxlength="30" required placeholder="Your name"><button type="submit">Save</button><button id="cancelRename" type="button">Cancel</button></form></div><button id="slLeave" hidden>Leave watch party</button>

      </div>
      <div id="chatView" hidden>
        <div class="slcard"><div id="syncSummary" role="status">Waiting for playback status</div><div id="syncPeople"></div></div>
        <div id="chatLog" role="log" aria-label="Room messages"></div>
        <div class="emoji">${['😂','❤️','🔥','🍿','👏'].map(e=>`<button data-emoji="${e}">${e}</button>`).join('')}</div>
        <form id="chatForm"><input id="chatInput" maxlength="500" placeholder="Message everyone…" aria-label="Message"><button type="submit" aria-label="Send">➤</button></form><p id="chatError" role="status"></p>
      </div>
      <div id="settingsView" hidden>
      <p>Notifications</p>
      <label id="notificationSetting">
        <input id="playbackNotifications" type="checkbox" checked>
        Playback notifications
      </label>
      <hr style="opacity:0.15">
      <p>Display</p>
      <label class="pref"><input id="expandOnHover" type="checkbox"> Edge hover</label><label class="pref"><input id="autoMinimize" type="checkbox"> Automatically minimize</label>
      <p class="sub">Slide away after 8 seconds of inactivity.</p>
      <label class="pref"><input id="panelFade" type="checkbox" checked> Auto-fade panel</label>
      <label class="pref"><input id="chatNotices" type="checkbox" checked> Chat message previews</label>
      <label class="pref"><input id="unreadSetting" type="checkbox" checked> Show unread message count</label>
      <label class="pref"><input id="soundEnabled" type="checkbox" checked> Notification sounds</label>
      <label class="pref"><input id="soundMuted" type="checkbox"> Silence notifications</label>

      <button id="fullscreenWindow"
        style="width:100%">
        <svg width="18" height="18"
          viewBox="0 0 24 24" fill="none"
          stroke="currentColor" stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round">
          <path d="M8 3H3v5M16 3h5v5
                   M21 16v5h-5M3 16v5h5"/>
        </svg>
        Fullscreen guide
      </button>

      <div id="fullscreenStatus" hidden></div>

      </div>
    </section>
  `;

  const panel = shadow.getElementById('panel');
  const handle = shadow.getElementById('handle');
  const minimize = shadow.getElementById('minimize');

  let enabled=false, expanded=false, autoFade=true, autoMinimize=false, idleTimer, chatNotices=true;
  let dragging=false, moved=false, originY=0, originTop=0, position=.5, peekTimer;
  const peek=shadow.getElementById('chatPeek');
  function placeHandle(){const y=Math.max(32,Math.min(innerHeight-32,position*innerHeight));handle.style.top=y+'px';peek.style.top=Math.max(70,Math.min(innerHeight-70,y))+'px';}
  function visibility(){root.style.setProperty('display',enabled?'block':'none','important');root.inert=!enabled;panel.classList.toggle('closed',!enabled||!expanded);panel.inert=!enabled||!expanded;handle.classList.toggle('closed',!enabled||expanded);handle.inert=!enabled||expanded;if(!enabled||expanded)peek.classList.remove('show');}
  let hoverEnabled=false, hoverOpen=false, hoverTimer, collapseTimer, hoverBlocked=false;
  function openPanel(){if(!enabled)return;hoverOpen=false;expanded=true;visibility();wake();refresh();}
  function closePanel(){hoverBlocked=true;hoverOpen=false;clearTimeout(hoverTimer);clearTimeout(collapseTimer);if(panel.contains(shadow.activeElement))shadow.activeElement.blur();expanded=false;overPanel=false;visibility();wake();}
  handle.onclick=()=>{if(!moved)openPanel();moved=false;};
  minimize.onclick=closePanel;
  let overHandle=false, overPanel=false, overEdge=false;
  function scheduleHover(){if(hoverEnabled&&enabled&&!expanded&&!dragging&&(overHandle||overEdge)&&!hoverBlocked){openPanel();hoverOpen=true;}}
  handle.addEventListener('pointerenter',e=>{if(e.pointerType==='touch')return;overHandle=true;wake();scheduleHover();});
  function queueCollapse(){if(hoverOpen&&!dragging&&!panel.contains(shadow.activeElement)&&!overPanel&&!overHandle&&!overEdge)closePanel();}
  handle.addEventListener('pointerleave',()=>{overHandle=false;});
  panel.addEventListener('pointerenter',()=>{overPanel=true;wake();});
  panel.addEventListener('pointerleave',e=>{overPanel=false;const r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)queueCollapse();});
  panel.addEventListener('focusout',()=>queueMicrotask(queueCollapse));
  panel.addEventListener('pointerdown',()=>{hoverOpen=false;});
  document.addEventListener('pointermove',e=>{
    if(!enabled||e.pointerType==='touch')return;
    overEdge=e.clientX>=innerWidth-12&&e.clientX<=innerWidth&&e.clientY>=0&&e.clientY<innerHeight;
    const r=handle.getBoundingClientRect();
    if(!expanded)overHandle=e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
    if(!overEdge&&!overHandle)hoverBlocked=false;
    if(!expanded){if(!e.buttons)scheduleHover();return;}
    if(hoverOpen){const left=innerWidth-panel.offsetWidth-8;if(!overEdge&&(e.clientX<left||e.clientY<8||e.clientY>innerHeight-8)){overPanel=false;overHandle=false;queueCollapse();}}
  },{capture:true,passive:true});
  document.addEventListener('pointerout',e=>{if(e.relatedTarget===null){overEdge=false;overHandle=false;overPanel=false;queueCollapse();}},{capture:true,passive:true});
  handle.addEventListener('pointerdown',e=>{if(e.button!==0)return;dragging=true;moved=false;originY=e.clientY;originTop=handle.getBoundingClientRect().top+handle.offsetHeight/2;handle.setPointerCapture(e.pointerId);});
  handle.addEventListener('pointermove',e=>{if(!dragging)return;const dy=e.clientY-originY;if(Math.abs(dy)>5)moved=true;if(moved){position=Math.max(32,Math.min(innerHeight-32,originTop+dy))/innerHeight;placeHandle();}});
  function finishDrag(){if(!dragging)return;dragging=false;if(moved)chrome.storage.local.set({handlePosition:position}).catch(()=>{});wake();}
  handle.addEventListener('pointerup',finishDrag);handle.addEventListener('pointercancel',finishDrag);window.addEventListener('resize',placeHandle);placeHandle();
  peek.onclick=()=>{openPanel();shadow.querySelector('[data-tab="chat"]').click();};

  const fullscreenButton =
    shadow.getElementById('fullscreenWindow');



  fullscreenButton.onclick = () => {
    const status =
      shadow.getElementById('fullscreenStatus');

    if (!status.hidden) {
      status.hidden = true;
      return;
    }

    const isMac = /Mac/i.test(navigator.platform);

    status.innerHTML = isMac ? `
      <div class="shortcut-label">
        Enter or exit fullscreen
      </div>
      <div class="key-row">
        <kbd title="Control">&#8963;</kbd>
        <kbd title="Command">&#8984;</kbd>
        <kbd>F</kbd>
      </div>

      <div class="shortcut-label">
        Show or hide browser toolbar
      </div>
      <div class="key-row">
        <kbd title="Command">&#8984;</kbd>
        <kbd title="Shift">&#8679;</kbd>
        <kbd>F</kbd>
      </div>
    ` : `
      <div class="shortcut-label">
        Enter or exit fullscreen
      </div>
      <div class="key-row">
        <kbd>F11</kbd>
      </div>
    `;

    status.innerHTML += `
      <div class="guide-note">
        <svg width="15" height="15"
          viewBox="0 0 24 24" fill="none"
          stroke="currentColor" stroke-width="1.8">
          <circle cx="12" cy="12" r="9"/>
          <path d="M12 11v6M12 7v1"/>
        </svg>
        <span>Native video fullscreen may hide
        the Streamlet side panel.</span>
      </div>
    `;

    status.hidden = false;
  };

  let minTimer, lastMotion=performance.now(), pointerDoc=document, px=0, py=0, cursorHidden=false;
  const busy=()=>dragging||(expanded&&panel.matches(':hover'))||(expanded&&panel.contains(shadow.activeElement)&&shadow.activeElement.matches('input,textarea,[contenteditable="true"]'))||(!expanded&&handle.matches(':hover'))||peek.matches(':hover');
  function wake(){lastMotion=performance.now();cursorHidden=false;panel.classList.remove('idle');handle.classList.remove('idle');}
  const watched=new WeakSet();
  function watch(doc){if(watched.has(doc))return;watched.add(doc);for(const type of ['pointermove','pointerdown'])doc.addEventListener(type,e=>{pointerDoc=doc;px=e.clientX;py=e.clientY;wake();},{passive:true,capture:true});}
  watch(document);
  setInterval(()=>{
    try{const doc=globalThis.streamletConnect?.video?.ownerDocument;if(doc)watch(doc);}catch{}
    if(!enabled)return; if(busy()){lastMotion=performance.now();return;}
    let hidden=false;
    try{const target=pointerDoc.elementFromPoint(px,py);hidden=!!target&&pointerDoc.defaultView.getComputedStyle(target).cursor==='none';}catch{}
    const idle=hidden||performance.now()-lastMotion>=3000;
    if(!idle)return;
    if(autoMinimize&&expanded&&performance.now()-lastMotion>=8000){closePanel();lastMotion=performance.now()-3000;}
    if(autoFade){panel.classList.add('idle');handle.classList.add('idle');}
  },100);
  panel.addEventListener('pointerleave',wake);panel.addEventListener('focusout',wake);panel.addEventListener('input',wake);handle.addEventListener('pointerleave',wake);
  let soundEnabled=true,soundMuted=false,audio=null;
  function unlockSound(){if(!soundEnabled||soundMuted)return;try{audio ||= new AudioContext();if(audio.state==='suspended')audio.resume().catch(()=>{});}catch{}}
  document.addEventListener('pointerdown',unlockSound,true);
  document.addEventListener('keydown',unlockSound,true);
  function chime(){if(!soundEnabled||soundMuted||audio?.state!=='running')return;try{const t=audio.currentTime;for(const [i,hz] of [660,880].entries()){const o=audio.createOscillator(),g=audio.createGain(),start=t+i*.09;o.type='sine';o.frequency.value=hz;g.gain.setValueAtTime(0,start);g.gain.linearRampToValueAtTime(.045,start+.015);g.gain.exponentialRampToValueAtTime(.001,start+.15);o.connect(g);g.connect(audio.destination);o.start(start);o.stop(start+.16);}}catch{}}
  const minSetting=shadow.getElementById('autoMinimize'),fadeSetting=shadow.getElementById('panelFade'),chatSetting=shadow.getElementById('chatNotices');
  function applyPrefs(v){enabled=v.sidePanelEnabled!==false;if(!enabled){expanded=false;hoverOpen=false;hoverBlocked=false;overHandle=false;overPanel=false;overEdge=false;dragging=false;moved=false;clearTimeout(hoverTimer);clearTimeout(collapseTimer);clearTimeout(peekTimer);clearTimeout(toastTimer);toast.hidden=true;peek.classList.remove('show');if(shadow.activeElement)shadow.activeElement.blur();}visibility();hoverEnabled=v.expandOnHover===true;if(!hoverEnabled){clearTimeout(hoverTimer);hoverOpen=false;clearTimeout(collapseTimer);}else if(enabled&&overHandle)scheduleHover();shadow.getElementById("expandOnHover").checked=hoverEnabled;shadow.getElementById("unreadSetting").checked=v.showUnread!==false;updateUnreadBadge();soundEnabled=v.soundEnabled!==false;soundMuted=v.soundMuted===true;shadow.getElementById("soundEnabled").checked=soundEnabled;shadow.getElementById("soundMuted").checked=soundMuted;autoFade=v.autoFade!==false;autoMinimize=v.autoMinimize===true;chatNotices=v.chatNotices!==false;position=Number.isFinite(v.handlePosition)?v.handlePosition:.5;minSetting.checked=autoMinimize;fadeSetting.checked=autoFade;chatSetting.checked=chatNotices;if(!chatNotices)peek.classList.remove('show');placeHandle();visibility();wake();}
  const defaults={showUnread:true,soundEnabled:true,soundMuted:false,sidePanelEnabled:true,autoFade:true,autoMinimize:false,expandOnHover:false,chatNotices:true,handlePosition:.5};
  let prefsRevision=0;
  function readPrefs(){const revision=++prefsRevision;chrome.storage.local.get(defaults).then(v=>{if(revision===prefsRevision)applyPrefs(v);}).catch(e=>console.warn('Streamlet preferences:',e));}
  readPrefs();chrome.storage.onChanged.addListener((c,a)=>{if(a==='local'&&Object.keys(defaults).some(k=>k in c)){if(c.sidePanelEnabled?.newValue===false){enabled=false;visibility();}readPrefs();}});
  shadow.getElementById('soundEnabled').onchange=e=>chrome.storage.local.set({soundEnabled:e.target.checked});
  shadow.getElementById('soundMuted').onchange=e=>chrome.storage.local.set({soundMuted:e.target.checked});
  shadow.getElementById("unreadSetting").onchange=e=>{updateUnreadBadge();chrome.storage.local.set({showUnread:e.target.checked});};
  shadow.getElementById("expandOnHover").onchange=e=>chrome.storage.local.set({expandOnHover:e.target.checked});
  minSetting.onchange=()=>chrome.storage.local.set({autoMinimize:minSetting.checked});fadeSetting.onchange=()=>chrome.storage.local.set({autoFade:fadeSetting.checked});chatSetting.onchange=()=>chrome.storage.local.set({chatNotices:chatSetting.checked});
  chrome.runtime.onMessage.addListener((m,sender,respond)=>{if(m.type==='openPanel'&&enabled){openPanel();if(m.tab==='chat')shadow.querySelector('[data-tab="chat"]').click();respond({ok:true});}if(m.type==='getPanelUnread')respond({count:el('unreadSetting').checked?unread:0});});
  const el=id=>shadow.getElementById(id);let party={};
  let activeTab='party', seen='', chatRoom=null, lastSend=0;
  const glyph=(path)=>`<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
  const playIcon=glyph('<path d="m8 5 12 7-12 7z"/>'),pauseIcon=glyph('<path d="M9 5v14M15 5v14"/>');
  el('slBack').innerHTML=glyph('<path d="M3 11a9 9 0 1 1 3 8M3 4v7h7"/>');el('slBack').title='Rewind 10 seconds';
  el('slForward').innerHTML=glyph('<path d="M21 11a9 9 0 1 0-3 8M21 4v7h-7"/>');el('slForward').title='Forward 10 seconds';
  el('slCopy').innerHTML=glyph('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>');el('slCopy').title='Copy room code';
  for(const b of shadow.querySelectorAll('[data-tab]'))b.onclick=()=>{activeTab=b.dataset.tab;for(const x of shadow.querySelectorAll('[data-tab]'))x.setAttribute('aria-selected',String(x===b));for(const t of ['party','chat','settings'])el(t+'View').hidden=t!==activeTab;renderChat();if(activeTab==="chat"&&enabled&&expanded&&!document.hidden)markRead();wake();};
  function renderChat(){
    const room=party.roomCode||null;if(room!==chatRoom){chatRoom=room;seen='';el('chatLog').replaceChildren();el('chatInput').value='';}
    const t=party.telemetry;const fresh=t&&Date.now()-t.at<6500;const people=fresh?t.people||[]:[];
    const paused=people.find(p=>p.status==='paused'&&p.id!==party.participantId)||people.find(p=>p.status==='paused');
    const buffering=people.find(p=>p.status==='buffering');
    const summary=!room?'Join a watch party':!fresh||people.length!==party.participants||people.some(p=>p.status==='unknown'||p.status==='noVideo')?'Waiting for playback status':paused?`${paused.host?'Host':paused.name} paused playback${t.aligned?' · In sync':''}`:buffering?`${buffering.name} is buffering`:t.aligned?'Everyone is in sync':people.length<2?'Waiting for participants':'Synchronizing playback';
    el('syncSummary').textContent=summary;el('syncSummary').style.color=t?.aligned&&fresh&&!paused?'#69dfa8':'#e7c78f';
    el('syncPeople').replaceChildren();for(const p of people){const row=document.createElement('div');row.className='syncPerson';const name=document.createElement('span');name.textContent=p.name+(p.id===party.participantId?' (You)':'')+(p.host?' · Host':'');const status=document.createElement('span');status.textContent=({playing:'▶ Playing',paused:'Ⅱ Paused',buffering:'Buffering',seeking:'Synchronizing',noVideo:'No video',unknown:'Unknown'})[p.status]||'Unknown';row.append(name,status);el('syncPeople').append(row);}
    const messages=party.chat||[];const signature=messages.map(m=>m.id).join(',');if(signature!==seen){seen=signature;const log=el('chatLog');log.replaceChildren();for(const m of messages){if(m.system){const note=document.createElement("div");note.style.cssText="text-align:center;color:#b6a7cb;font-size:11px;padding:3px 6px;overflow-wrap:anywhere";note.textContent=m.text;log.append(note);continue;}const bubble=document.createElement('div');bubble.className='bubble'+(m.senderId===party.participantId?' mine':'');const label=document.createElement('div');label.className='chatName';label.textContent=(m.senderId===party.participantId?'You':m.name)+' · '+new Date(m.time).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});const body=document.createElement('div');body.textContent=m.text;bubble.append(label,body);log.append(bubble);}log.scrollTop=log.scrollHeight;}
    el('chatInput').disabled=!room;el('chatForm').querySelector('button').disabled=!room;
  }
  async function sendChat(text){text=text.trim();if(!text||!party.roomCode||Date.now()-lastSend<750)return false;lastSend=Date.now();try{const r=await chrome.runtime.sendMessage({type:'chatSend',text});el('chatError').textContent=r?.ok?'':'Open the shared webpage to chat.';return !!r?.ok;}catch(e){el('chatError').textContent=e.message;return false;}}
  for(const event of ['keydown','keyup','keypress'])el('chatInput').addEventListener(event,e=>e.stopPropagation());
  el('chatForm').onsubmit=async e=>{e.preventDefault();const input=el('chatInput'),text=input.value;if(await sendChat(text)&&input.value===text)input.value='';};for(const b of shadow.querySelectorAll('[data-emoji]'))b.onclick=()=>sendChat(b.dataset.emoji);

  let unread=0;
  function updateUnreadBadge(){const show=shadow.getElementById("unreadSetting").checked;for(const id of ["handleUnread","tabUnread"]){const b=el(id);b.hidden=!show||!unread;b.textContent=unread>99?"99+":String(unread);}handle.setAttribute("aria-label",show&&unread?`Open Streamlet, ${unread} unread messages`:"Open Streamlet");}
  function markRead(){unread=0;updateUnreadBadge();}
  let noticeRoom=null, noticeIds=new Set(), refreshing=false;
  let memberRoom=null, memberIds=new Set();
  function checkMembers(){const room=party.roomCode||null;const people=party.people||[];if(room!==memberRoom){memberRoom=room;memberIds=new Set(people.map(p=>p.id));return;}const joined=people.filter(p=>p.id!==party.participantId&&!memberIds.has(p.id));memberIds=new Set(people.map(p=>p.id));if(!enabled||!room||!joined.length||!setting.checked)return;shadow.getElementById('toastTitle').textContent=joined.map(p=>p.name).join(', ')+' joined';shadow.getElementById('toastMessage').textContent=party.participants+' participants connected';chime();toast.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{toast.hidden=true;},3000);}

  function checkNotices(){const room=party.roomCode||null;const messages=party.chat||[];if(room!==noticeRoom){noticeRoom=room;markRead();noticeIds=new Set(messages.map(m=>m.id));peek.classList.remove('show');return;}const incoming=messages.filter(m=>!m.system&&!noticeIds.has(m.id)&&m.senderId!==party.participantId);noticeIds=new Set(messages.map(m=>m.id));if(enabled&&expanded&&activeTab==="chat"&&!document.hidden)markRead();else if(room&&incoming.length){unread+=incoming.length;updateUnreadBadge();}if(!room||!incoming.length)return;if(!expanded||activeTab!=="chat")chime();if(!enabled||!chatNotices||expanded)return;const m=incoming[incoming.length-1];el('peekName').textContent=m.name;el('peekText').textContent=String(m.text).slice(0,160);peek.classList.add('show');clearTimeout(peekTimer);peekTimer=setTimeout(()=>peek.classList.remove('show'),5000);}
  for(const event of ['keydown','keyup','keypress'])el('selfName').addEventListener(event,e=>e.stopPropagation());
  el('cancelRename').onclick=()=>{el('selfRename').hidden=true;};
  el('selfRename').onsubmit=async e=>{e.preventDefault();const name=el('selfName').value.trim();if(!name||name.length>30)return;const r=await chrome.runtime.sendMessage({type:'renameSelf',name});if(r?.ok){await chrome.storage.local.set({displayName:name});el('selfRename').hidden=true;}};
  async function refresh(){if(refreshing)return;refreshing=true;try{party=await chrome.runtime.sendMessage({type:'partyStatus'});checkNotices();checkMembers();if(!enabled||!expanded)return;const v=globalThis.streamletConnect?.video;const locked=party.initialSync||(party.roomCode&&party.liveMode&&!party.isHost);el('slCode').textContent=party.roomCode||'No room';el('slRole').textContent=party.roomCode?(party.isHost?'Host':'Guest'):'';el('slCount').textContent=party.roomCode?`${party.participants} connected`:'Create or join in the extension';for(const id of ['slCopy','slLeave','slPeopleCard'])el(id).hidden=!party.roomCode;el('slPeople').replaceChildren();for(const person of party.people||[]){const row=document.createElement('div');row.className='person';const avatar=document.createElement('span');avatar.className='avatar';avatar.textContent=(person.name||'G')[0].toUpperCase();const name=document.createElement('span');name.textContent=person.name+(person.id===party.participantId?' (You)':'')+(person.host?' · Host':'');row.append(avatar,name);if(person.id===party.participantId){const b=document.createElement('button');b.textContent='✎';b.title='Edit your name';b.onclick=()=>{const input=el('selfName');input.value=person.name;el('selfRename').hidden=false;input.focus();};row.append(b);}el('slPeople').append(row);}for(const id of ['slBack','slToggle','slForward','slLive'])el(id).disabled=!v||Boolean(locked);el('slToggle').innerHTML=v&&!v.paused?pauseIcon:playIcon;el('slToggle').title=v&&!v.paused?'Pause':'Play';el('slType').textContent=v?(v.duration===Infinity?'Live broadcast':'Video detected'):'No video';el('slLiveRow').hidden=!v||v.duration!==Infinity;if(v?.duration===Infinity&&v.seekable.length){const i=v.seekable.length-1,end=v.seekable.end(i),start=v.seekable.start(i),delay=Math.max(0,end-v.currentTime);el('slDelay').textContent=delay<=2?'Near live edge':`−${Math.round(delay)}s`;el('slProgress').value=end>start?Math.max(0,Math.min(1,1-delay/(end-start))):0;el('slLive').textContent=delay<=2?'● LIVE':'● GO LIVE';el('slLive').classList.toggle('atLive',delay<=2);}el('slFeedback').textContent=party.initialSync?'Synchronizing playback…':locked?'Controlled by host':'';renderChat();}catch(e){el('slFeedback').textContent=e.message;}finally{refreshing=false;}}
  async function control(action){try{const current=await chrome.runtime.sendMessage({type:'partyStatus'});if(current.initialSync||(current.roomCode&&current.liveMode&&!current.isHost))return;const v=globalThis.streamletConnect?.video;if(!v)return;const i=v.seekable.length-1,start=i>=0?v.seekable.start(i):0,end=i>=0?v.seekable.end(i):v.duration;if(action==='toggle'){if(v.paused)await v.play();else v.pause();}else if(action==='live'){if(v.duration!==Infinity||i<0)return;v.currentTime=Math.max(start,end-.5);await v.play();}else if(Number.isFinite(end))v.currentTime=Math.max(start,Math.min(end,v.currentTime+(action==='back'?-10:10)));await refresh();}catch(e){el('slFeedback').textContent=e.message;}}
  el('slBack').onclick=()=>control('back');el('slForward').onclick=()=>control('forward');el('slToggle').onclick=()=>control('toggle');el('slLive').onclick=()=>control('live');el('slCopy').onclick=()=>navigator.clipboard.writeText(party.roomCode).catch(e=>{el('slFeedback').textContent=e.message;});el('slLeave').onclick=async()=>{if(confirm('Leave watch party?')){await chrome.runtime.sendMessage({type:'leaveParty'});await refresh();}};
  setInterval(refresh,1000);wake();
  const setting = shadow.getElementById('playbackNotifications');
  const toast = shadow.getElementById('playbackToast');
  let toastTimer;
  chrome.storage.local.get({ playbackNotifications: true }).then(value => {
    setting.checked = value.playbackNotifications;
  }).catch(() => {});
  setting.onchange = () => {
    chrome.storage.local.set({ playbackNotifications: setting.checked }).catch(() => {});
    if (!setting.checked) toast.hidden = true;
  };
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes.playbackNotifications) return;
    setting.checked = changes.playbackNotifications.newValue !== false;
    if (!setting.checked) toast.hidden = true;
  });
  chrome.runtime.onMessage.addListener(message => {
    if (!enabled || message.type !== 'playbackNotice' || !setting.checked) return;
    shadow.getElementById('toastTitle').textContent = message.playing
      ? 'Playback resumed' : 'Playback paused';
    shadow.getElementById('toastMessage').textContent = message.playing
      ? (message.liveMode ? 'The host has resumed playback.' : 'Watch party playback has resumed.')
      : (message.liveMode ? 'The host has paused playback.' : 'Watch party playback has paused.');
    chime();
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 3000);
  });
  document.documentElement.appendChild(root);


  console.log('[Streamlet] Side panel initialized');
})();
