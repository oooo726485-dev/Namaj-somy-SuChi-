// নামাজের সময়সূচি - অফলাইন ক্যাশ
// কোনো নোটিফিকেশন বা পপআপ নেই: নতুন ভার্সন চুপচাপ ব্যাকগ্রাউন্ডে নেওয়া হয়
// এবং পরের বার অ্যাপ খুললে কাজ করে।

const CACHE = 'namaz-jamalpur-v2';
const ASSETS = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      // একটি ফাইল না পেলেও বাকিগুলো সেভ হবে
      Promise.all(ASSETS.map((u) => cache.add(u).catch(() => {})))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // ইন্টারনেটের API (সময়/নামাজের সময়) সরাসরি নেটওয়ার্কে যাবে, এখানে ক্যাশ হবে না
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      // ?utm_source=... ইত্যাদি কুয়েরি থাকলেও ক্যাশ মিলবে
      const cached = await cache.match(req, { ignoreSearch: true });

      // ব্যাকগ্রাউন্ডে নতুন কপি এনে ক্যাশ আপডেট (চুপচাপ)
      const refresh = fetch(req)
        .then((res) => {
          if (res && res.ok) cache.put(req, res.clone());
          return res;
        })
        .catch(() => null);

      if (cached) {
        refresh; // অপেক্ষা না করে সেভ করা কপিই দেখানো
        return cached;
      }

      const net = await refresh;
      if (net) return net;

      // অফলাইনে নতুন লিংকে ঢুকলেও মূল পেজ দেখাবে
      if (req.mode === 'navigate') {
        const home = await cache.match('index.html', { ignoreSearch: true });
        if (home) return home;
      }
      return new Response('', { status: 504, statusText: 'Offline' });
    })
  );
});
