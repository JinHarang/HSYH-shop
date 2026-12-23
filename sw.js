/* =========================================================
   sw.js — 서비스 워커 (앱 다운로드 기능은 없앴고, 오프라인 화면 보관용으로만 써요)
   https 또는 localhost 서버에서만 동작합니다.
   화면 파일을 저장해 두었다가, 인터넷이 끊겨도 마지막으로 본 화면을 보여줍니다.
   ========================================================= */
const CACHE="hsyh-v101";
const FILES=["./", "account.html", "admin.html", "brand.html", "cart.html", "coupons.html", "giftcard.html", "index.html", "insight.html", "login.html", "products.html", "reviews.html", "css/style.css", "js/core.js", "js/main.js", "js/reviews.js", "img/brand/poster.webp", "img/goods/banner-bolbal.webp", "img/goods/banner-btc.webp", "img/goods/banner-hama.webp", "img/goods/banner-mongle.webp", "img/goods/bolbal-blanket.webp", "img/goods/bolbal-cushion.webp", "img/goods/bolbal-keyring.webp", "img/goods/bolbal-mascot.webp", "img/goods/bolbal-mug.webp", "img/goods/bolbal-pouch.webp", "img/goods/bolbal-stationery.webp", "img/goods/btc-acrylic-keyring.webp", "img/goods/btc-acrylic-stand.webp", "img/goods/btc-cap.webp", "img/goods/btc-felt-figure.webp", "img/goods/btc-glasses.webp", "img/goods/btc-mascot.webp", "img/goods/btc-mouse.webp", "img/goods/btc-pen.webp", "img/goods/btc-photocard-set.webp", "img/goods/btc-sneakers.webp", "img/goods/btc-sticker-set.webp", "img/goods/btc-tumbler.webp", "img/goods/hama-coinpurse.webp", "img/goods/hama-keycap.webp", "img/goods/hama-keyring.webp", "img/goods/hama-mascot.webp", "img/goods/hama-mousepad.webp", "img/goods/hama-phonecase.webp", "img/goods/hama-powerbank.webp", "img/goods/icon-bolbal.webp", "img/goods/icon-btc.webp", "img/goods/icon-hama.webp", "img/goods/icon-mongle.webp", "img/goods/mongle-badge.webp", "img/goods/mongle-doll.webp", "img/goods/mongle-ecobag.webp", "img/goods/mongle-keyring.webp", "img/goods/mongle-mascot.webp", "img/goods/mongle-mug.webp", "img/goods/mongle-phonecase.webp", "img/goods/mongle-stand.webp", "img/goods/mongle-sticker.webp", "img/icon-180.png", "img/icon-32.png", "img/logo.png", "img/wordmark.png", "img/xmas/banner.webp"];

self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});

/* 먼저 인터넷에서 최신 파일을 받고, 실패하면 저장해 둔 파일을 씀 */
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  /* 상담 서버 요청(/api/)은 저장하지 않고 그대로 보냄 (대화 내용이 브라우저에 남지 않게) */
  if(e.request.method!=="GET"||u.origin!==location.origin||u.pathname.startsWith("/api/")||u.pathname.startsWith("/__gift-ai/")||u.pathname.endsWith(".mp4"))return;   /* 영상은 브라우저가 나눠 받아서 따로 저장하지 않음 */
  e.respondWith(fetch(e.request).then(r=>{const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));return r})
    .catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match("index.html"))));
});
