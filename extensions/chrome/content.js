(() => {
  if (globalThis.streamletConnect) return;

  const state = {
    video: null,
    events: 0
  };

  globalThis.streamletConnect = state;

  function findVideo() {
    return [...(() => {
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
      )[0] || null;
  }

  function onPlaybackEvent(event) {

    if (state.initialSync || state.applyingRemote ||
        Date.now() < (state.suppressUntil || 0)) {
      return;
    }

    if (state.video?.duration === Infinity) return;

    state.events++;

    const video = state.video;

    if (video && Number.isFinite(video.currentTime)) {
      const eventType = {
        play: 'play',
        pause: 'pause',
        seeked: 'seek',
        ended: 'pause', ratechange: 'rate'
      }[event.type];

      if (eventType) {
        chrome.runtime.sendMessage({
          type: 'localPlayback',
          action: eventType, rate: video.playbackRate,
          currentTime: video.currentTime,
          playing: !video.paused && !video.ended
        }).catch(() => {});
      }
    }


    console.log('[Streamlet Connect]', {
      event: event.type,
      currentTime: state.video.currentTime,
      playing: !state.video.paused,
      events: state.events
    });
  }

  const events = ['play', 'pause', 'seeked', 'ended', 'ratechange'];

  function attachVideo() {
    const video = findVideo();

    if (video === state.video) return;

    if (state.video) {
      events.forEach(event =>
        state.video.removeEventListener(
          event, onPlaybackEvent
        )
      );
    }

    state.video = video;

    if (!video) return;

    events.forEach(event =>
      video.addEventListener(event, onPlaybackEvent)
    );

    console.log('[Streamlet Connect] Video attached');
  }

  attachVideo();
  setInterval(attachVideo, 1000);

  console.log('[Streamlet Connect] Listener active');
})();



(() => {
  const state = globalThis.streamletConnect;

  if (!state || state.syncInitialized) return;

  state.syncInitialized = true;
  state.applyingRemote = false;
  state.suppressUntil = 0;

  async function applyPlayback(data) {
    const video = state.video;

    if (!video || video.readyState < 2) return;

    // Live streams require a separate synchronization timeline.
    if (video.duration === Infinity) return;
    if (!Number.isFinite(data.currentTime)) return;
    if (state.applyingRemote) return;

    const target = Math.max(
      0,
      Math.min(
        data.currentTime,
        Number.isFinite(video.duration)
          ? video.duration
          : data.currentTime
      )
    );

    const drift = target - video.currentTime;
    const heartbeat = data.type === 'heartbeat';

    state.applyingRemote = true;

    try {
      if (
        Math.abs(drift) > (heartbeat ? 1 : 0.25)
      ) {
        state.suppressUntil = Date.now() + 700;
        video.currentTime = target;
      }

      if (data.playing && video.paused) {
        state.suppressUntil = Date.now() + 700;
        await video.play();
      }

      if (!data.playing && !video.paused) {
        state.suppressUntil = Date.now() + 700;
        video.pause();
      }

      console.log('[Streamlet Sync]', {
        drift: drift.toFixed(3),
        playing: data.playing,
        type: data.type
      });

    } catch (error) {
      console.warn(
        '[Streamlet Sync]', error.message
      );
    } finally {
      state.applyingRemote = false;
    }
  }

  chrome.runtime.onMessage.addListener(
    (message, sender, respond) => {
      if (message.type !== 'remotePlayback') return;

      applyPlayback(message.playback);
      respond({ received: true });
    }
  );
})();


// Dedicated live stream synchronization.
(() => {
  const state = globalThis.streamletConnect;

  if (!state || state.liveInitialized) return;
  state.liveInitialized = true;

  function getLiveWindow() {
    const v = state.video;

    if (!v || v.duration !== Infinity ||
        !v.seekable.length || v.readyState < 2) {
      return null;
    }

    const i = v.seekable.length - 1;

    return {
      video: v,
      start: v.seekable.start(i),
      end: v.seekable.end(i)
    };
  }

  function sendLiveSample(event) {
    const live = getLiveWindow();

    if (!live) return;

    try {
      chrome.runtime.sendMessage({
        type: 'liveSample',
        action: event?.type === 'seeked' ? 'seeked' : undefined,
        playing: !live.video.paused,
        liveDelay: Math.max(
          0, live.end - live.video.currentTime
        )
      }).catch(() => {});
    } catch {
      // Extension may have been reloaded.
    }
  }

  setInterval(sendLiveSample, 2000);

  let observedVideo = null;

  function observeLiveControls() {
    const video = state.video;

    if (video === observedVideo) return;

    if (observedVideo) {
      for (const event of ['play', 'pause', 'seeked']) {
        observedVideo.removeEventListener(
          event, sendLiveSample
        );
      }
    }

    observedVideo = video;

    if (video) {
      for (const event of ['play', 'pause', 'seeked']) {
        video.addEventListener(event, sendLiveSample);
      }
    }
  }

  observeLiveControls();
  setInterval(observeLiveControls, 1000);

  chrome.runtime.onMessage.addListener(
    (message, sender, respond) => {
      if (message.type === 'inspectLive') {
        respond({
          isLive: state.video?.duration === Infinity,
          currentTime: state.video?.currentTime,
          hasVideo: Boolean(state.video && state.video.readyState >= 1)
        });
        return;
      }

      if (message.type !== 'livePlayback') return;

      const live = getLiveWindow();

      if (!live ||
          !Number.isFinite(message.liveDelay) ||
          typeof message.playing !== 'boolean') {
        respond({ applied: false });
        return;
      }

      const target = Math.max(
        live.start + 0.5,
        Math.min(
          live.end - 0.5,
          live.end - message.liveDelay
        )
      );

      const drift = target - live.video.currentTime;

      try {
        if (!message.playing && !live.video.paused) {
          live.video.pause();
        }

        if (!live.video.seeking &&
            live.end - live.start > 1 &&
            Math.abs(drift) > 2) {
          live.video.currentTime = target;
        }

        if (message.playing && live.video.paused) {
          live.video.play().catch(error => {
            console.warn(
              '[Streamlet Live] Resume failed:',
              error.message
            );
          });
        }

        console.log('[Streamlet Live Sync]', {
          hostDelay: message.liveDelay.toFixed(2),
          localDelay: (
            live.end - live.video.currentTime
          ).toFixed(2),
          drift: drift.toFixed(2)
        });

        respond({ applied: true });
      } catch {
        respond({ applied: false });
      }
    }
  );
})();

(() => {
 const state=globalThis.streamletConnect;
 if(!state||state.telemetryInitialized)return;
 state.telemetryInitialized=true;
 function report(){
  const v=state.video; const live=v?.duration===Infinity;
  let status=!v?'noVideo':v.seeking?'seeking':v.paused?'paused':v.readyState<3?'buffering':'playing';
  let position=v?.currentTime;
  if(live)position=v.seekable.length?Math.max(0,v.seekable.end(v.seekable.length-1)-v.currentTime):null;
  try{chrome.runtime.sendMessage({type:'telemetry',status,live,position:Number.isFinite(position)?position:null}).catch(()=>{});}catch{}
 }
 let previous;
 const events=['play','pause','waiting','playing','seeking','seeked','ended'];
 setInterval(()=>{if(previous!==state.video){for(const e of events){previous?.removeEventListener(e,report);state.video?.addEventListener(e,report);}previous=state.video;}report();},2000);
})();

// Initial guest synchronization: verify the actual player, not a countdown.
(() => {
 const s=globalThis.streamletConnect;if(!s||s.initialSyncInstalled)return;s.initialSyncInstalled=true;
 let busy=false, started=0, overlay, heading, detail, retry, stable=0, lastVideo=null, lastSeek=0;
 function show(title, text, slow=false){
  if(!overlay){overlay=document.createElement('div');const shadow=overlay.attachShadow({mode:'closed'});shadow.innerHTML=`<style>:host{all:initial;position:fixed;z-index:2147483647;display:grid;place-items:center;background:#100b19dd;color:white;font:14px system-ui;backdrop-filter:blur(8px)}section{text-align:center;padding:20px}i{display:block;margin:0 auto 16px;width:32px;height:32px;border:3px solid #ffffff25;border-top-color:#c4a7ff;border-radius:50%;animation:spin 1s linear infinite}h3{margin:0 0 8px;font-size:19px}p{color:#c2b8d1;margin:0 0 12px}small{color:#c4a7ff}button{display:block;margin:12px auto;background:#c4a7ff;border:0;border-radius:8px;padding:8px 16px;cursor:pointer}button[hidden]{display:none}@keyframes spin{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){i{animation:none}}</style><section role="status"><i></i><h3></h3><p></p><small>streamlet.</small><button hidden>Retry synchronization</button></section>`;heading=shadow.querySelector('h3');detail=shadow.querySelector('p');retry=shadow.querySelector('button');retry.onclick=()=>{started=Date.now();stable=0;lastSeek=0;};document.documentElement.append(overlay);}
  const v=s.video;let r=v?.getBoundingClientRect();if(r){let w=v.ownerDocument.defaultView;let x=r.left,y=r.top;try{while(w!==window){const f=w.frameElement.getBoundingClientRect();x+=f.left;y+=f.top;w=w.parent;}}catch{}r={left:x,top:y,width:r.width,height:r.height};}if(!r||r.width<30||r.height<30)r={left:0,top:0,width:innerWidth,height:innerHeight};Object.assign(overlay.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});heading.textContent=title;detail.textContent=text;retry.hidden=!slow;
 }
 function clear(){overlay?.remove();overlay=null;started=0;stable=0;lastVideo=null;s.initialSync=false;}
 async function tick(){if(busy)return;busy=true;try{
  const info=await chrome.runtime.sendMessage({type:'initialSyncState'});if(!info?.active){clear();return;}
  s.initialSync=true;if(!started)started=Date.now();const slow=Date.now()-started>30000;
  const v=s.video,t=info.target;if(v!==lastVideo){lastVideo=v;stable=0;lastSeek=0;}
  show(slow?'Taking a little longer':!v||v.readyState<2?'Getting your video ready':'Synchronizing playback',slow?'Still waiting for playback to match the host.': 'Matching your playback with the host.',slow);
  if(!v||!t||v.readyState<1){if(v&&!info.live&&!v.paused)v.pause();return;}
  let target,tolerance=info.live?2:0.5;
  if(info.live){if(!v.seekable.length)return;const i=v.seekable.length-1;target=Math.max(v.seekable.start(i),Math.min(v.seekable.end(i)-0.1,v.seekable.end(i)-t.liveDelay));}
  else {if(!Number.isFinite(t.currentTime)||!Number.isFinite(v.duration))return;target=Math.min(v.duration,Math.max(0,t.currentTime+(t.playing?Math.max(0,Date.now()-t.updatedAt)/1000:0)));}
  if(v.seeking)return;
  if(Math.abs(v.currentTime-target)>tolerance){stable=0;if(Date.now()-lastSeek>1000){lastSeek=Date.now();if(!info.live&&!v.paused)v.pause();v.currentTime=target;}return;}
  if(v.readyState<2|| (t.playing&&v.readyState<3)){stable=0;return;}
  if(t.playing&&v.paused){v.play().catch(()=>{if(detail)detail.textContent='Playback needs your permission. Use the player to resume.';});return;}
  if(!t.playing&&!v.paused){v.pause();return;}
  if(++stable<2)return;
  const result=await chrome.runtime.sendMessage({type:'initialSyncState',ready:true});if(result?.active)return;
  s.suppressUntil=Date.now()+700;clear();const toast=document.createElement('div');toast.textContent="✓ You're in sync!";Object.assign(toast.style,{position:'fixed',top:'20px',right:'20px',zIndex:'2147483647',background:'#201b2d',color:'#a7e9c7',padding:'14px 20px',borderRadius:'12px',font:'14px system-ui',pointerEvents:'none'});document.documentElement.append(toast);setTimeout(()=>toast.remove(),3000);
 }catch(e){console.debug('[Streamlet initial sync]',e.message);}finally{busy=false;}}
 tick();setInterval(tick,300);
})();
