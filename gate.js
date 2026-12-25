// 公開版入口：密碼正確才解得開資料與照片。密碼不寫在任何檔案裡。
(() => {
  const STORE = 'ylsh-key';
  const b64 = u8 => btoa(String.fromCharCode(...u8));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  let key;

  const grab = async path => {
    const r = await fetch(path);
    if (!r.ok) throw new Error('load');
    return new Uint8Array(await r.arrayBuffer());
  };
  const decrypt = buf => crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12));
  const importKey = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);

  // 照片捲到附近才下載、解密
  const seen = new IntersectionObserver(list => list.forEach(async e => {
    if (!e.isIntersecting) return;
    seen.unobserve(e.target);
    const bytes = await decrypt(await grab(e.target.dataset.enc));
    e.target.src = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
  }), { rootMargin: '300px' });
  window.loadPhoto = (img, path) => { img.dataset.enc = path; seen.observe(img); };

  async function unlock() {
    const data = await decrypt(await grab('data.enc'));
    window.DATA = JSON.parse(new TextDecoder().decode(data));
    document.body.classList.remove('locked');
    document.getElementById('gate')?.remove();
    const s = document.createElement('script');
    s.src = 'app.js';
    document.body.append(s);
  }

  async function derive(password) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const salt = await grab('salt.bin');
    return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 }, base, 256));
  }

  function ask() {
    const box = document.createElement('form');
    box.id = 'gate';
    box.innerHTML = '<h1>宜中校史典藏</h1><p><strong>網站測試中</strong>，資料尚在校對。請輸入密碼進入。</p>' +
      '<input type="password" id="pw" autocomplete="current-password" aria-label="密碼" required> <button>進入</button><p role="alert"></p>';
    const msg = box.querySelector('[role=alert]');
    box.onsubmit = async e => {
      e.preventDefault();
      msg.textContent = '確認中…';
      try {
        const raw = await derive(box.querySelector('#pw').value);
        key = await importKey(raw);
        await unlock();
        sessionStorage.setItem(STORE, b64(raw));
      } catch (err) {
        msg.textContent = err.name === 'OperationError' ? '密碼錯誤' : '載入失敗，請重新整理後再試';
      }
    };
    document.body.append(box);
    box.querySelector('#pw').focus();
  }

  (async () => {
    const saved = sessionStorage.getItem(STORE);
    if (saved) {
      try { key = await importKey(unb64(saved)); await unlock(); return; }
      catch { sessionStorage.removeItem(STORE); }
    }
    ask();
  })();
})();
