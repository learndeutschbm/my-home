// Bottom bar, sharing, installing and automatic updates.
{
  const bar = document.createElement('nav'), note = document.createElement('div');
  const draw = /^\/draw/.test(location.pathname);
  bar.id = 'appbar';
  bar.setAttribute('aria-label', 'Main');
  bar.innerHTML = `<a href="/" ${draw ? '' : 'aria-current="page"'}>House</a><a href="/draw" ${draw ? 'aria-current="page"' : ''}>Draw plan</a><a href="/#pdf">PDF</a><button id="appshare">Share</button><button id="appinstall">Install</button>`;
  note.id = 'appnote';
  note.hidden = true;
  note.setAttribute('role', 'status');
  document.body.append(bar, note);

  let timer;
  const say = (text) => { note.textContent = text; note.hidden = false; clearTimeout(timer); timer = setTimeout(() => { note.hidden = true; }, 7000); };

  document.getElementById('appshare').onclick = async () => {
    // If the plan was changed on this phone, the link carries the changed plan.
    const plan = typeof HomePlan === 'object' && HomePlan.read(HomePlan.KEY);
    const data = { title: 'My home', url: location.origin + '/' + (plan ? '#p=' + HomePlan.encode(plan) : '') };
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(data.url); say('Link copied.'); }
    } catch (e) { if (e.name !== 'AbortError') say('Copy this link: ' + data.url); }
  };

  const install = document.getElementById('appinstall');
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  let prompt = null;
  if (installed()) install.hidden = true, install.style.display = 'none';
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; });
  addEventListener('appinstalled', () => { install.style.display = 'none'; say('Installed. Open it from your home screen.'); });
  install.onclick = async () => {
    if (prompt) { prompt.prompt(); await prompt.userChoice; prompt = null; return; }
    say(/iphone|ipad|ipod/i.test(navigator.userAgent)
      ? 'In Safari, tap the Share button, then "Add to Home Screen".'
      : 'Open the browser menu (three dots), then tap "Install app" or "Add to Home screen".');
  };

  if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost') {
    navigator.serviceWorker?.register('/sw.js').then((r) => {
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') r.update().catch(() => {}); });
    }).catch(() => {});
  }
}
