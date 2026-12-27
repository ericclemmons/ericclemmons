/** A room connection that heals itself (phones drop sockets every time they lock). */
export function connect(code, { hello, onMessage, onStatus }) {
  let ws, timer, beat, tries = 0, over = false;
  const open = () => {
    clearTimeout(timer);
    const sock = (ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${import.meta.env.BASE_URL}api/room/${code}`));
    let heard = Date.now();
    sock.onopen = () => {
      tries = 0;
      sock.send(JSON.stringify({ t: 'join', ...hello() }));
      clearInterval(beat);
      beat = setInterval(() => {
        if (Date.now() - heard > 25000) return drop();
        if (sock.readyState === 1) sock.send('ping');
      }, 10000);
    };
    sock.onmessage = (e) => {
      if (sock !== ws) return;
      heard = Date.now();
      if (e.data === 'pong') return;
      onStatus('ok');
      onMessage(JSON.parse(e.data));
    };
    const drop = () => {
      if (sock !== ws || over) return;
      ws = null;
      clearInterval(beat);
      onStatus('lost');
      timer = setTimeout(open, Math.min(500 * 2 ** tries++, 5000));
    };
    sock.onclose = (e) => {
      if (e.code === 4001 || e.code === 4000) { over = true; onStatus(e.reason); return; }
      drop();
    };
  };
  open();
  const wake = () => {
    if (document.visibilityState !== 'visible' || over) return;
    if (!ws || ws.readyState > 1) open();
    else if (ws.readyState === 1) ws.send('ping');
  };
  document.addEventListener('visibilitychange', wake);
  addEventListener('online', wake);
  return (m) => ws?.readyState === 1 && ws.send(JSON.stringify(m));
}
