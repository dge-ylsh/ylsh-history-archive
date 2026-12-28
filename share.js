// 專屬連結入口：鑰匙在網址 # 之後（不會傳到伺服器），只解得開一位師長的紀念冊
window.onhashchange = () => location.reload();  // 換了鑰匙就重新開啟
(async () => {
  const msg = document.getElementById('msg');
  try {
    const raw = Uint8Array.from(atob(location.hash.slice(1).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    if (raw.length !== 16) throw new Error('key');
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', raw));
    const dir = 'share/' + [...hash.subarray(0, 12)].map(b => b.toString(16).padStart(2, '0')).join('') + '/';
    const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    const grab = async path => {
      const r = await fetch(path);
      if (!r.ok) throw new Error('load');
      const buf = new Uint8Array(await r.arrayBuffer());
      return crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12));
    };
    window.DATA = JSON.parse(new TextDecoder().decode(await grab(dir + 'data.enc')));

    // 照片捲到附近才下載、解密
    const seen = new IntersectionObserver(list => list.forEach(async e => {
      if (!e.isIntersecting) return;
      seen.unobserve(e.target);
      e.target.src = URL.createObjectURL(new Blob([await grab(e.target.dataset.enc)], { type: 'image/jpeg' }));
    }), { rootMargin: '300px' });
    window.loadPhoto = (img, path) => { img.dataset.enc = path; seen.observe(img); };

    msg.remove();
    const s = document.createElement('script');
    s.src = 'app.js';
    document.body.append(s);
  } catch {
    msg.textContent = '這個連結無法開啟，請確認網址完整，或向學校索取新的連結。';
  }
})();
