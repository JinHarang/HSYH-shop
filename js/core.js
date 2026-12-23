/* =========================================================
   core.js — 헤이시 공용 로직 (브라우저 · 서버 · 로컬 Node 모두에서 실행)

   화면(document)이나 브라우저 저장소(localStorage)를 직접 쓰지 않는
   '순수한' 쇼핑몰 규칙만 모아 둔 파일이에요.
     - 상품·캐릭터·기획전 데이터, 상품 목록 검사(clean)
     - 금액 표시·할인율 같은 도우미
     - 쿠폰북·기프트카드(createWallet) — 저장소는 밖에서 넘겨받음
     - 장바구니 결제 금액 계산(quoteCart)
     - 선물 추천 '간단 모드' 규칙(simpleGift)

   쓰는 법
     브라우저:  <script src="js/core.js"></script>  →  전역 HSYHCore
     Node.js:   const core = require("./js/core.js")
   설치할 패키지는 없어요. (Node.js 18 이상)
   ========================================================= */
(function (root, factory) {
  const core = factory();
  if (typeof module === "object" && module.exports) module.exports = core;   /* Node.js */
  else root.HSYHCore = core;                                                /* 브라우저 */
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
"use strict";

/* ---------- 상품 데이터 ---------- */
/* 캐릭터(카테고리): [코드, 이름, 아이콘 이미지, 한 줄 소개] */
const CATS=[["mongle","몽글이","img/goods/icon-mongle.webp","연꽃 모자를 쓴 민트빛 개구리"],["bolbal","볼발가사리","img/goods/icon-bolbal.webp","볼이 발그레한 분홍 별꽃"],["btc","BTC","img/goods/icon-btc.webp","양모 펠트 아저씨와 금빛 회로 굿즈"],["hama","HAMA","img/goods/icon-hama.webp","긴 머리 치비 소녀 하마"]];

/* 파스텔 색과 그 색에 맞는 연한 배경색 */
const M="#bfe5c8",K="#ffc3c0",Y="#fde8a8",L="#d9cff2",O="#ffd4b5",S="#c9e4f6";
const BG={[M]:"#eef9f1",[K]:"#fff0ef",[Y]:"#fff8e2",[L]:"#f4f0fd",[O]:"#fff3ea",[S]:"#edf6fd"};
const COLS=[[K,"핑크"],[M,"민트"],[Y,"버터"],[L,"라벤더"],[O,"피치"],[S,"하늘"]];

/* 일러스트 모양: [코드, 이름] */
const ARTS=[["mug","머그컵"],["note","다이어리"],["lamp","무드등"],["key","키링"],["tumbler","텀블러"],["pouch","파우치"],["candle","캔들"],["cushion","쿠션"],["sticker","스티커"],["tote","토트백"],["clock","시계"],["plant","화분"],["socks","양말"],["tube","튜브"],["plate","접시"],["jar","병"],["pad","전자기기"],["pencil","색연필"],["tag","가격표"]];

/* 기획전: [코드, 제목, 설명, 배경색, 일러스트, 일러스트 색] */
const EVENTS=[["winter","포근한 겨울 굿즈","담요·쿠션·인형·머그컵처럼 따뜻한 굿즈",M,"cushion",L,"img/goods/mongle-doll.webp"],["gift","만 원대 선물 고르기","스티커·키링·뱃지처럼 가볍게 주기 좋은 굿즈",K,"key",Y,"img/goods/bolbal-keyring.webp"]];

/* 기본 상품 (연습용 가상 데이터) — 캐릭터별 굿즈 (2026-12 사진으로 최신화, 31개)
   [상품 번호, 상품명, 캐릭터 이름, 캐릭터 코드, 정가, 할인가(0=없음), 대체 일러스트, 색, 랭킹, 신상품(1/0), 기획전, 상품 사진, 설명]
   상품 번호는 장바구니·찜에 저장되니, 이미 있던 상품은 번호를 바꾸지 마세요. */
const DEF=[
["mg1","몽글이 연꽃모자 인형","몽글이","mongle",32000,0,"cushion",M,1,0,"winter","mongle-doll","연꽃 모자를 쓴 몽글이를 그대로 옮긴 말랑한 인형이에요."],
["bb2","볼발가사리 미니 쿠션","볼발가사리","bolbal",22000,0,"cushion",K,2,0,"winter","bolbal-cushion","진주 목걸이와 하늘색 리본을 단 별 모양 털 쿠션이에요."],
["hm3","HAMA 아크릴 키링","HAMA","hama",8000,0,"key",L,3,0,"gift","hama-keyring","손을 흔드는 하마가 쏙 들어간 투명 아크릴 키링이에요."],
["bt8","BTC 회로무늬 텀블러","BTC","btc",28000,0,"tumbler",Y,4,0,"winter","btc-tumbler","금빛 회로 무늬와 BTC 코인 로고를 새긴 보온 텀블러예요."],
["bb34","볼발가사리 담요","볼발가사리","bolbal",29000,0,"tote",K,5,1,"winter","bolbal-blanket","볼발가사리가 가득 그려진 포근한 분홍 담요예요."],
["mg9","몽글이 머그컵","몽글이","mongle",15000,0,"mug",M,6,0,"winter","mongle-mug","연꽃 모자 몽글이가 그려진 하얀 머그컵이에요."],
["hm30","HAMA 동전지갑","HAMA","hama",12000,0,"pouch",L,7,1,"gift","hama-coinpurse","하마 얼굴 모양 그대로 만든 동그란 동전지갑이에요."],
["bt12","BTC 무선 마우스","BTC","btc",45000,0,"pad",Y,8,0,"","btc-mouse","회로 무늬 금장 디자인의 무선 마우스예요."],
["mg13","몽글이 아크릴 키링","몽글이","mongle",9000,0,"key",M,9,0,"gift","mongle-keyring","가방에 달기 좋은 몽글이 아크릴 키링이에요."],
["bb10","볼발가사리 뷰티 파우치 세트","볼발가사리","bolbal",18000,0,"pouch",K,10,0,"gift","bolbal-pouch","파우치·손거울·곱창 밴드가 함께 든 분홍 뷰티 세트예요."],
["hm19","HAMA 보조배터리","HAMA","hama",33000,0,"pad",L,11,0,"","hama-powerbank","하마가 그려진 연보라 고속 충전 보조배터리예요."],
["mg31","몽글이 아크릴 스탠드","몽글이","mongle",12000,0,"sticker",M,12,1,"gift","mongle-stand","책상 위에 세워 두는 몽글이 아크릴 스탠드예요."],
["bt16","BTC 자수 볼캡","BTC","btc",32000,0,"tag",Y,13,0,"","btc-cap","금사로 BTC 로고를 수놓은 워싱 볼캡이에요."],
["bb6","볼발가사리 아크릴 키링","볼발가사리","bolbal",9500,0,"key",K,14,0,"gift","bolbal-keyring","하트 참과 리본이 달린 볼발가사리 아크릴 키링이에요."],
["hm11","HAMA 키캡 키링","HAMA","hama",12000,0,"key",L,15,0,"gift","hama-keycap","하마 얼굴 키캡과 곰 키캡이 함께 달린 키링이에요."],
["mg32","몽글이 폰케이스","몽글이","mongle",19000,0,"pad",M,16,1,"","mongle-phonecase","민트빛 몽글이가 그려진 말랑한 실리콘 폰케이스예요."],
["bt20","BTC 만년필","BTC","btc",48000,0,"pencil",Y,17,0,"","btc-pen","금장 회로 무늬가 들어간 BTC 만년필이에요."],
["bb18","볼발가사리 머그컵","볼발가사리","bolbal",14000,0,"mug",K,18,0,"winter","bolbal-mug","'Little Star' 글씨와 볼발가사리가 그려진 머그컵이에요."],
["mg33","몽글이 에코백","몽글이","mongle",18000,0,"tote",M,19,1,"","mongle-ecobag","몽글이가 크게 프린트된 튼튼한 캔버스 에코백이에요."],
["hm23","HAMA 폰케이스","HAMA","hama",19000,0,"pad",L,20,0,"","hama-phonecase","두 팔 벌린 하마와 하트 장식이 그려진 폰케이스예요."],
["mg17","몽글이 캔뱃지","몽글이","mongle",4500,0,"sticker",M,21,0,"gift","mongle-badge","동그란 몽글이 얼굴 캔뱃지예요."],
["bt24","BTC 스니커즈","BTC","btc",89000,0,"socks",Y,22,0,"","btc-sneakers","검정 바탕에 금색 BTC 코인 장식을 단 스니커즈예요."],
["bb35","볼발가사리 문구 세트","볼발가사리","bolbal",7000,0,"note",K,23,1,"gift","bolbal-stationery","메모지와 스티커가 함께 든 볼발가사리 문구 세트예요."],
["hm26","HAMA 마우스 장패드","HAMA","hama",18000,0,"pad",L,24,0,"","hama-mousepad","키보드와 마우스를 함께 올리는 넉넉한 하마 장패드예요."],
["mg21","몽글이 다이컷 스티커","몽글이","mongle",3500,0,"sticker",M,25,0,"gift","mongle-sticker","몽글이 모양 그대로 자른 도톰한 다이컷 스티커예요."],
["bt27","BTC 안경테","BTC","btc",59000,0,"tag",Y,26,0,"","btc-glasses","BTC 아저씨가 쓰는 동그란 뿔테 안경테예요."],
/* 2026-12-17 추가: BTC 펠트 캐릭터 시트로 만든 굿즈 5개 */
["bt40","BTC 양모 펠트 피규어","BTC","btc",39000,0,"tag",Y,27,1,"winter","btc-felt-figure","엄지 척 포즈의 BTC 아저씨를 양모 펠트로 한 땀씩 만든 피규어예요. 나무 받침이 함께 와요."],
["bt41","BTC 아크릴 스탠드","BTC","btc",13000,0,"sticker",Y,28,1,"gift","btc-acrylic-stand","주머니에 손을 넣은 BTC 아저씨 아크릴 스탠드예요. 책상 위에 세워 두기 좋아요."],
["bt42","BTC 아크릴 키링","BTC","btc",9000,0,"key",Y,29,1,"gift","btc-acrylic-keyring","엄지를 든 BTC 아저씨가 쏙 들어간 투명 아크릴 키링이에요."],
["bt43","BTC 다이컷 스티커 세트","BTC","btc",4500,0,"sticker",Y,30,1,"gift","btc-sticker-set","앞·옆·뒤 네 가지 모습의 BTC 아저씨 다이컷 스티커 세트예요."],
["bt44","BTC 포토카드 세트","BTC","btc",6000,0,"note",Y,31,1,"gift","btc-photocard-set","파스텔 배경에 BTC 아저씨가 담긴 포토카드 3장 세트예요."]
].map(a=>({id:a[0],name:a[1],brand:a[2],cat:a[3],price:a[4],sale:a[5],art:a[6],c1:a[7],c2:BG[a[7]],rank:a[8],isNew:a[9],ev:a[10],photo:"img/goods/"+a[11]+".webp",desc:a[12],img:""}));

/* 예전에 상품 자체에 들어 있던 할인가(2026-12 이전).
   할인은 이제 '관리자 > 카테고리 할인'에서만 정해요. 처음 열 때 이 값이 카테고리 할인의 '할인가 지정' 규칙으로 옮겨져요. */
const LEGACY_SALES=[["mg9",12000],["bt12",39000],["bb10",14400],["hm19",28000],["bt20",42000]];

/* 저장된 상품 목록을 검사해서 안전한 값만 남김 (백업 불러오기에도 사용) */
const PHOTO_OK=/^img\/goods\/[\w-]+\.(webp|png|jpe?g)$/;
const IMG_OK=/^data:image\/(png|jpe?g|webp|gif);base64,/;
function clean(a){
  if(!Array.isArray(a))return null;
  return a.filter(x=>x&&typeof x.name==="string"&&x.name.trim()&&+x.price>0).map((x,i)=>{
    const price=Math.round(+x.price),c1=BG[x.c1]?x.c1:K;
    return{id:String(x.id||"u"+Date.now()+i).replace(/[^\w-]/g,"").slice(0,40)||"u"+Date.now()+i,name:x.name.slice(0,40),brand:String(x.brand||"").slice(0,20),
      cat:CATS.some(c=>c[0]===x.cat)?x.cat:"stat",price,sale:0,   /* 상품 자체 할인가는 쓰지 않아요 → 카테고리 할인 */
      rank:Math.round(+x.rank)||i+1,isNew:x.isNew?1:0,
      ev:["winter","gift"].includes(x.ev)?x.ev:"",desc:String(x.desc||"").slice(0,300),photo:typeof x.photo==="string"&&PHOTO_OK.test(x.photo)?x.photo:"",art:ARTS.some(t=>t[0]===x.art)?x.art:"mug",c1,c2:BG[c1],
      img:typeof x.img==="string"&&IMG_OK.test(x.img)?x.img:""};
  });
}

/* 저장된 상품(정리 전)에서 예전 할인가만 뽑기: [[상품id, 할인가], ...] */
function legacySalesOf(a){
  const def=list=>LEGACY_SALES.filter(([id])=>{const d=DEF.find(x=>x.id===id),p=(list||[]).find(x=>x&&x.id===id);return d&&(!list||(p&&+p.price===d.price))});
  if(!Array.isArray(a))return def(null);
  const got=a.filter(x=>x&&x.id&&+x.price>0&&+x.sale>0&&+x.sale<+x.price).map(x=>[String(x.id).replace(/[^\w-]/g,"").slice(0,40),Math.round(+x.sale)]);
  /* 할인가가 이미 지워진 목록(서버가 정리해서 보낸 것)이면, 정가가 그대로인 기본 상품에만 예전 기본 할인가를 옮겨요 */
  return got.length?got:def(a);
}

/* ---------- 연습용 계정 (실제 서비스라면 서버에서만 확인해야 함) ---------- */
const ACCOUNTS=[{id:"HSYH",pw:"HSYH",role:"admin"},{id:"test",pw:"test",role:"user"}];
const AUTH_ID="HSYH",AUTH_PW="HSYH";
function findAccount(id,pw){return ACCOUNTS.find(a=>a.id===id&&a.pw===pw)||null}

/* ---------- 자주 쓰는 도우미 ---------- */
const won=n=>n.toLocaleString("ko-KR")+"원";
const cur=p=>p.sale||p.price;
const off=p=>p.sale?Math.round((1-p.sale/p.price)*100):0;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const catName=k=>(CATS.find(c=>c[0]===k)||[])[1]||"";
const catIcon=k=>(CATS.find(c=>c[0]===k)||[])[2]||"";
const evName=k=>(EVENTS.find(e=>e[0]===k)||[])[1]||"";
const findIn=(list,id)=>(list||[]).find(x=>x.id===id);
/* AI에게 보낼 짧은 상품 목록 */
const catalogForAI=list=>(list||DEF).map(p=>({id:p.id,name:p.name,character:catName(p.cat),price:cur(p),discount:off(p),isNew:!!p.isNew,event:evName(p.ev),desc:p.desc||""}));

/* ---------- 저장소 ----------
   getItem/setItem/removeItem 이 있는 저장소(브라우저 localStorage, Node의 파일 저장소, 메모리)를
   받아 { get, set, del } 로 감싸요. 저장소가 막혀 있어도 멈추지 않게 try/catch.
   storage 자리에 함수를 넘기면 쓸 때마다 불러요 (브라우저에서 localStorage 접근 자체가 막힌 경우 대비). */
function createStore(storage){
  const S=()=>typeof storage==="function"?storage():storage;
  return{
    get(k,d){try{const v=S().getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},
    set(k,v){try{S().setItem(k,JSON.stringify(v));return true}catch(e){return false}},
    del(k){try{S().removeItem(k)}catch(e){}}
  };
}
/* 메모리 저장소 (서버에서 요청 하나를 계산할 때, 테스트할 때) */
function memoryStorage(init){
  const m=new Map(Object.entries(init||{}).map(([k,v])=>[k,typeof v==="string"?v:JSON.stringify(v)]));
  return{getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>{m.set(k,String(v))},removeItem:k=>{m.delete(k)},keys:()=>[...m.keys()],dump:()=>Object.fromEntries(m)};
}

/* ---------- 쿠폰북 · 기프트카드 ----------
   store: createStore(...)가 만든 저장소
   opts.now(): 지금 시각(ms), opts.random(): 0~1 난수 — 시험할 때 바꿔 끼울 수 있게 */
function createWallet(store,opts){
  opts=opts||{};
  const now=typeof opts.now==="function"?opts.now:()=>Date.now();
  const R=typeof opts.random==="function"?opts.random:Math.random;
  const DAY=864e5;
  /* 쿠폰 종류
     kind: amount(정액) | rate(정률, max 한도) | ship(무료배송) | wrap(선물포장 무료)
     scope: all | 캐릭터 코드(mongle…) | ev:기획전 코드 */
  const COUPONS=[
    {id:"welcome",title:"첫 주문 3,000원 할인",kind:"amount",value:3000,min:15000,scope:"all",days:30,tone:"mint",note:"15,000원 이상 주문"},
    {id:"freeship",title:"무료배송",kind:"ship",value:0,min:0,scope:"all",days:14,tone:"sky",note:"금액 상관없이 배송비 0원"},
    {id:"big5000",title:"5만 원 이상 5,000원 할인",kind:"amount",value:5000,min:50000,scope:"all",days:30,tone:"butter",note:"50,000원 이상 주문"},
    {id:"wrap",title:"선물포장 무료",kind:"wrap",value:0,min:0,scope:"all",days:30,tone:"peach",note:"선물포장을 고르면 2,000원 할인"},
    {id:"mongle10",title:"몽글이 상품 10%",kind:"rate",value:10,max:5000,min:0,scope:"mongle",days:21,tone:"mint",note:"몽글이 상품만 · 최대 5,000원"},
    {id:"bolbal10",title:"볼발가사리 상품 10%",kind:"rate",value:10,max:5000,min:0,scope:"bolbal",days:21,tone:"pink",note:"볼발가사리 상품만 · 최대 5,000원"},
    {id:"hama10",title:"HAMA 상품 10%",kind:"rate",value:10,max:5000,min:0,scope:"hama",days:21,tone:"lilac",note:"HAMA 상품만 · 최대 5,000원"},
    {id:"btc10",title:"BTC 상품 10%",kind:"rate",value:10,max:5000,min:0,scope:"btc",days:21,tone:"butter",note:"BTC 상품만 · 최대 5,000원"},
    {id:"winter15",title:"인형 모음 15%",kind:"rate",value:15,max:7000,min:20000,scope:"ev:winter",days:14,tone:"lilac",note:"'말랑말랑 인형 모음' 상품 · 20,000원 이상 · 최대 7,000원"},
    {id:"secret",title:"코드 전용 2,000원 할인",kind:"amount",value:2000,min:0,scope:"all",days:7,tone:"pink",note:"쿠폰 코드로만 받을 수 있어요",hidden:true}
  ];
  /* 연습용 쿠폰 코드 → 쿠폰 */
  const CODES={"HELLOHSYH":"secret","MONGLE":"mongle10","FREESHIP":"freeship"};

  const mine=()=>{const o=store.get("hsyhCoupons",{});return o&&typeof o==="object"?o:{}};
  const saveMine=o=>store.set("hsyhCoupons",o);
  const def=id=>COUPONS.find(c=>c.id===id);

  /* ---------- 쿠폰 ---------- */
  function claim(id){
    const c=def(id);if(!c)return{ok:false,msg:"없는 쿠폰이에요."};
    const m=mine(),h=m[id];
    if(h&&!h.used&&h.exp>now())return{ok:false,msg:"이미 받은 쿠폰이에요."};
    if(h&&h.used)return{ok:false,msg:"이미 사용한 쿠폰이에요. 같은 쿠폰은 한 번만 받을 수 있어요."};
    m[id]={got:now(),exp:now()+c.days*DAY,used:0};saveMine(m);return{ok:true,msg:`'${c.title}' 쿠폰을 받았어요.`};
  }
  function redeemCode(code){
    const k=String(code||"").trim().toUpperCase().replace(/\s+/g,"");
    if(!k)return{ok:false,msg:"쿠폰 코드를 입력해 주세요."};
    const id=CODES[k];if(!id)return{ok:false,msg:"맞는 쿠폰 코드가 없어요. 철자를 확인해 주세요."};
    return claim(id);
  }
  /* 상태: ready(받을 수 있음) | owned(사용 가능) | used | expired */
  function state(id){const h=mine()[id];if(!h)return"ready";if(h.used)return"used";if(h.exp<=now())return"expired";return"owned"}
  function owned(){const m=mine();return COUPONS.filter(c=>m[c.id]).map(c=>Object.assign({},c,m[c.id],{state:state(c.id)}))}

  /* 장바구니 금액 계산용: 이 쿠폰이 얼마나 할인되는지 */
  function discount(id,ctx){
    const c=def(id);if(!c||state(id)!=="owned")return{ok:false,amount:0,why:"쓸 수 없는 쿠폰이에요."};
    const {items,sub,ship,wrap}=ctx;  /* items: [{p,qty}] */
    const target=c.scope==="all"?sub:items.filter(x=>c.scope.startsWith("ev:")?x.p.ev===c.scope.slice(3):x.p.cat===c.scope).reduce((s,x)=>s+cur(x.p)*x.qty,0);
    if(sub<c.min)return{ok:false,amount:0,why:`${won(c.min)} 이상 주문할 때 쓸 수 있어요.`};
    if(c.scope!=="all"&&!target)return{ok:false,amount:0,why:"이 쿠폰을 쓸 수 있는 상품이 장바구니에 없어요."};
    let a=0;
    if(c.kind==="amount")a=Math.min(c.value,target);
    else if(c.kind==="rate")a=Math.min(Math.floor(target*c.value/100/10)*10,c.max||Infinity);
    else if(c.kind==="ship"){if(!ship)return{ok:false,amount:0,why:"이미 무료배송이에요."};a=ship}
    else if(c.kind==="wrap"){if(!wrap)return{ok:false,amount:0,why:"선물포장을 고르면 쓸 수 있어요."};a=wrap}
    return{ok:a>0,amount:a,why:a>0?"":"할인되는 금액이 없어요."};
  }
  function useCoupon(id){const m=mine();if(m[id]){m[id].used=now();saveMine(m)}}

  /* ---------- 기프트카드 ----------
     코드: HSYH-XXXX-XXXX-XXXX (금액과 확인값이 들어 있어 다른 브라우저에서도 등록 가능, 연습용) */
  const AB="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const toB=(n,len)=>{let s="";for(let i=0;i<len;i++){s=AB[n%32]+s;n=Math.floor(n/32)}return s};
  const fromB=s=>[...s].reduce((n,ch)=>{const i=AB.indexOf(ch);if(i<0)throw 0;return n*32+i},0);
  const sum=s=>{let h=2166136261;for(const ch of "HSYH-practice:"+s){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)>>>0}return h%32768};
  function makeCode(amount){
    const units=Math.round(amount/1000);           /* 1,000원 단위 (최대 1,000만 원) */
    const rnd=Math.floor(R()*32**4);
    const body=toB(units,4)+toB(rnd,4);
    return`HSYH-${body.slice(0,4)}-${body.slice(4,8)}-${toB(sum(body),3)}${toB(rnd%32,1)}`;
  }
  function parseCode(code){
    const k=String(code||"").toUpperCase().replace(/[^A-Z0-9]/g,"").replace(/^HSYH/,"");
    if(k.length!==12)return null;
    try{const body=k.slice(0,8),chk=k.slice(8,11);if(toB(sum(body),3)!==chk)return null;
      const amount=fromB(body.slice(0,4))*1000;return amount>=1000?{amount,key:k}:null}catch(e){return null}
  }
  const cards=()=>{const a=store.get("hsyhGiftSent",[]);return Array.isArray(a)?a:[]};
  function createCard(o){
    const amount=Math.round(+o.amount);if(!(amount>=5000&&amount<=200000&&amount%1000===0))return{ok:false,msg:"금액은 5,000원부터 200,000원까지, 1,000원 단위로 정할 수 있어요."};
    const card={code:makeCode(amount),amount,design:o.design,to:String(o.to||"").slice(0,20),from:String(o.from||"").slice(0,20),msg:String(o.msg||"").slice(0,80),at:now()};
    const a=cards();a.unshift(card);store.set("hsyhGiftSent",a.slice(0,50));return{ok:true,card};
  }
  /* 내가 만든 카드 목록에서 지우기 (잔액·등록 기록은 그대로) — 지운 장 수를 돌려줌 */
  function removeCards(codes){const set=new Set((Array.isArray(codes)?codes:[codes]).map(String));const a=cards(),b=a.filter(c=>!set.has(c.code));if(b.length!==a.length)store.set("hsyhGiftSent",b);return a.length-b.length}
  const bal=()=>{const b=store.get("hsyhGiftBal",{amount:0,used:[],log:[]});return b&&typeof b==="object"?Object.assign({amount:0,used:[],log:[]},b):{amount:0,used:[],log:[]}};
  /* 관리자 기프트카드 관리(관리자 > 프로모션 > 기프트카드)
     hsyhGiftStop: 사용 정지한 카드 key 목록, hsyhGiftAdm: 관리자가 발급한 카드 [{key,code,amount,exp,...}] */
  const stopped=()=>{const a=store.get("hsyhGiftStop",[]);return Array.isArray(a)?a:[]};
  const issued=()=>{const a=store.get("hsyhGiftAdm",[]);return Array.isArray(a)?a.filter(x=>x&&x.key):[]};
  /* 카드 상태: stop(정지) | expired(유효기간 지남) | ok */
  function cardState(code){
    const p=parseCode(code);if(!p)return{ok:false,state:"bad"};
    if(stopped().includes(p.key))return{ok:false,state:"stop",amount:p.amount,key:p.key};
    const a=issued().find(x=>x.key===p.key);
    if(a&&a.exp&&a.exp<now())return{ok:false,state:"expired",amount:p.amount,key:p.key,exp:a.exp};
    return{ok:true,state:"ok",amount:p.amount,key:p.key,admin:!!a};
  }
  function registerCard(code){
    const p=parseCode(code);if(!p)return{ok:false,msg:"올바른 기프트카드 번호가 아니에요. HSYH-로 시작하는 16자리 번호를 확인해 주세요."};
    const b=bal();if(b.used.includes(p.key))return{ok:false,msg:"이미 등록한 기프트카드예요."};
    const st=cardState(code);
    if(st.state==="stop")return{ok:false,msg:"사용이 정지된 기프트카드예요. 고객센터에 문의해 주세요."};
    if(st.state==="expired")return{ok:false,msg:"유효기간이 지난 기프트카드예요."};
    b.amount+=p.amount;b.used.push(p.key);b.log.unshift({t:now(),d:p.amount,what:"기프트카드 등록"});b.log=b.log.slice(0,30);store.set("hsyhGiftBal",b);
    return{ok:true,msg:`${won(p.amount)}이 잔액에 들어왔어요.`,amount:p.amount};
  }
  function spend(amount,what){const b=bal();const a=Math.min(b.amount,Math.max(0,Math.round(amount)));if(!a)return 0;b.amount-=a;b.log.unshift({t:now(),d:-a,what:what||"주문에 사용"});b.log=b.log.slice(0,30);store.set("hsyhGiftBal",b);return a}

  return{COUPONS,CODES,claim,redeemCode,state,owned,discount,useCoupon,createCard,cards,removeCards,parseCode,makeCode,cardState,registerCard,balance:()=>bal().amount,log:()=>bal().log,spend,
    days:t=>Math.max(0,Math.ceil((t-now())/DAY))};
}

/* ---------- 상품 목록 보기 (products.html의 #값과 같은 규칙) ----------
   view: ""(랭킹) | new | sale | winter | gift | cat-<캐릭터> | search,  q: 검색어 */
const SORTS={rank:(a,b)=>a.rank-b.rank,low:(a,b)=>cur(a)-cur(b),high:(a,b)=>cur(b)-cur(a),off:(a,b)=>off(b)-off(a)};
function productView(h,q){
  h=String(h||"").replace(/^#/,"");
  if(h==="new")return{title:"신상품",sub:"새로 들어온 상품이에요.",f:p=>p.isNew,sort:"rank"};
  if(h==="sale")return{title:"세일",sub:"할인 중인 상품을 할인율 순서로 모았어요.",f:p=>p.sale,sort:"off"};
  if(h==="winter"||h==="gift")return{title:evName(h),sub:"기획전 상품이에요.",f:p=>p.ev===h,sort:"rank"};
  if(h.startsWith("cat-")&&catName(h.slice(4)))return{title:`${catName(h.slice(4))} 랭킹`,sub:"",f:p=>p.cat===h.slice(4),sort:"rank"};
  if(h==="search"){q=String(q||"").trim();return{q,title:q?`'${q}' 검색 결과`:"검색",sub:q?"":"찾고 싶은 상품 이름을 검색창에 입력해 주세요.",f:p=>q&&(p.name+p.brand+catName(p.cat)).toLowerCase().includes(q.toLowerCase()),sort:"rank",search:true}}
  return{title:"실시간 랭킹",sub:"지금 가장 많이 담긴 상품이에요.",f:()=>true,sort:"rank"};
}
function listProducts(products,o){
  o=o||{};const v=productView(o.view,o.q),sort=SORTS[o.sort]?o.sort:v.sort;
  const list=(products||DEF).filter(p=>v.f(p)&&(!o.saleOnly||p.sale)).sort(SORTS[sort]);
  return{title:v.title,sort,list};
}

/* ---------- 장바구니 결제 금액 계산 ----------
   cart: {상품id: 수량}, products: 상품 목록, wallet: createWallet(...)
   o.gift: 선물포장, o.coupon: 고른 쿠폰 id, o.useBal: 기프트카드 잔액 사용 */
const FREE=30000,SHIP=3000,GIFT=2000;
function quoteCart(cart,products,wallet,o){
  o=o||{};cart=cart&&typeof cart==="object"?cart:{};
  const find=id=>findIn(products,id);
  const ids=Object.keys(cart).filter(find);
  const sub=ids.reduce((s,id)=>s+cur(find(id))*cart[id],0),ship=sub>=FREE?0:SHIP,g=o.gift?GIFT:0,left=Math.max(0,FREE-sub),n=ids.reduce((s,id)=>s+cart[id],0);
  const ctx={items:ids.map(id=>({p:find(id),qty:cart[id]})),sub,ship,wrap:g};
  const mine=wallet?wallet.owned().filter(c=>c.state==="owned").map(c=>Object.assign(c,{d:wallet.discount(c.id,ctx)})):[];
  let coupon=o.coupon||"";
  if(coupon&&!(mine.find(c=>c.id===coupon)||{d:{}}).d.ok)coupon="";
  const cdisc=coupon?mine.find(c=>c.id===coupon).d.amount:0;
  const before=sub+ship+g-cdisc,bal=wallet?wallet.balance():0,balUse=o.useBal?Math.min(bal,before):0,pay=before-balUse;
  const best=mine.filter(c=>c.d.ok).sort((a,b)=>b.d.amount-a.d.amount)[0]||null;
  return{ids,n,sub,ship,wrap:g,left,free:FREE,mine,coupon,cdisc,before,bal,balUse,pay,best};
}

/* ---------- 선물 추천 '간단 모드' (AI 없이 규칙으로) ----------
   simpleGift(질문, 상품 목록, {lastGift: 직전 추천 id들, random})
   → {reply, items:[{id, reason}], picked: 이번에 고른 id들} */
function parseBudget(t){
  let m=t.match(/(\d+(?:\.\d+)?)\s*만\s*원?/);if(m)return Math.round(parseFloat(m[1])*10000);
  if(/(^|[^\d가-힣])만\s*원/.test(t)||/^만\s*원/.test(t))return 10000;
  m=t.match(/(\d{1,3}(?:,\d{3})+|\d{4,})\s*원?/);if(m)return parseInt(m[1].replace(/,/g,""),10);
  m=t.match(/(\d+)\s*원/);if(m)return parseInt(m[1],10);
  m=t.match(/(\d+)\s*천\s*원?/);if(m)return parseInt(m[1],10)*1000;return 0}
/* 같은 질문에도 매번 다른 추천과 말투가 나오도록 무작위로 고름 */
const rnd=a=>a[Math.floor(Math.random()*a.length)];
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};

/* ---------- 선물 추천 (간단 모드): 질문을 읽고, 맞는 상품 안에서만 무작위로 ---------- */
/* 상품 종류: 상품 이름으로 구분 */
const KIND={doll:/인형|쿠션/,figure:/피규어/,keyring:/키링/,deco:/스티커|스탠드|뱃지/,cup:/머그|텀블러/,desk:/키캡|마우스|스탠드/,pouch:/파우치/,fashion:/볼캡|모자/};
const KIND_WHY={
  doll:["포근해서 안고 있기 좋은 선물","방에 두면 계속 생각날 인형이에요","말랑한 촉감이라 받자마자 안아 보게 돼요"],
  figure:["책상이나 선반에 두기 좋은 피규어","하나씩 모으는 재미가 있어요","눈에 띄는 곳에 두면 기분이 좋아져요"],
  keyring:["가방에 달고 다니기 좋아요","작지만 매일 눈에 띄는 선물","부담 없이 주고받기 좋은 키링"],
  deco:["다이어리·책상 꾸미기에 딱이에요","소소하지만 기분 좋아지는 선물","여러 곳에 붙이고 세워 두기 좋아요"],
  cup:["매일 쓰는 컵이라 실용적이에요","커피·차 마실 때마다 떠오를 선물","오래 두고 쓰기 좋은 컵이에요"],
  desk:["책상 위를 귀엽게 바꿔 줘요","일하거나 공부할 때 매일 쓰게 돼요","컴퓨터 쓰는 분께 실용적인 선물"],
  pouch:["화장품·충전기 정리하기 좋아요","여행 갈 때도 챙기기 좋은 파우치","들고 다니며 자주 쓰는 선물"],
  fashion:["외출할 때 포인트가 되는 선물","캐주얼한 옷에 잘 어울려요"]};
/* 질문의 단서 → 어울리는 상품 종류·캐릭터 (점수) */
const CUES=[
  {re:/아이|어린이|조카|딸|아들|유치원|초등/,label:"아이",kind:{doll:3,figure:1,deco:2,keyring:2}},
  {re:/동생|언니|오빠|누나|형님|형한테|형에게|형제|자매/,label:"가족",kind:{keyring:2,deco:2,pouch:2,cup:1,doll:1}},
  {re:/친구|베프|절친/,label:"친구",kind:{keyring:2,deco:2,pouch:2,cup:1,doll:1}},
  {re:/동료|직장|회사|상사|선배|후배|팀장|팀원|사무실|출근/,label:"동료",kind:{cup:3,desk:3,deco:1}},
  {re:/연인|여자\s*친구|여친|남자\s*친구|남친|애인|배우자|아내|남편|기념일/,label:"연인",kind:{doll:3,figure:2,cup:2,pouch:1}},
  {re:/부모님|엄마|아빠|어머니|아버지|할머니|할아버지|어른/,label:"부모님",kind:{cup:3,doll:1,pouch:1}},
  {re:/선생님|교수님|은사/,label:"선생님",kind:{cup:3,desk:2}},
  {re:/집들이|새\s*집|이사|자취/,label:"집들이",kind:{cup:3,doll:2,figure:1}},
  {re:/졸업|입학|새\s*학기|학생|수험생|공부/,label:"학생",kind:{deco:3,keyring:2,pouch:2,desk:1}},
  {re:/크리스마스|연말|겨울|성탄/,label:"연말",ev:"winter",kind:{doll:2}},
  {re:/책상|사무|컴퓨터|노트북|게임|키보드|개발|코딩|재택/,label:"책상",kind:{desk:4,deco:2,figure:2,cup:1}},
  {re:/다이어리|꾸미|문구|스티커|폴꾸|다꾸/,label:"꾸미기",kind:{deco:4,keyring:1}},
  {re:/커피|차\s|음료|카페|물\s*마시/,label:"커피",kind:{cup:4}},
  {re:/여행|화장품|정리|수납/,label:"정리",kind:{pouch:4}},
  {re:/가방|키링|열쇠/,label:"가방",kind:{keyring:4}},
  {re:/인형|포근|폭신|말랑|안고|애착/,label:"포근",kind:{doll:4}},
  {re:/피규어|모으|수집|장식|선반/,label:"수집",kind:{figure:4,deco:1}},
  {re:/모자|패션|옷|코디/,label:"패션",kind:{fashion:4}},
  {re:/실용|쓸모|매일|자주\s*쓰/,label:"실용",kind:{cup:3,pouch:2,desk:2}},
  {re:/작은|소소|가벼운|부담\s*없|간단한/,label:"작은 선물",kind:{keyring:2,deco:2}},
  {re:/귀여|깜찍|사랑스|러블리/,label:"귀여운",cat:{bolbal:2,mongle:2,hama:1}},
  {re:/개구리|연꽃|민트|초록/,label:"몽글이",cat:{mongle:4}},
  {re:/분홍|핑크|별|진주|리본/,label:"볼발가사리",cat:{bolbal:4}},
  {re:/긴\s*머리|소녀|하마/,label:"HAMA",cat:{hama:4}},
  {re:/코인|비트코인|주식|투자|아저씨|펠트/,label:"BTC",cat:{btc:4}}
];
function parseRange(t){
  let m=t.match(/(\d+(?:\.\d+)?)\s*(?:만\s*원?)?\s*[~\-]\s*(\d+(?:\.\d+)?)\s*만/);if(m)return{min:Math.round(parseFloat(m[1])*10000),max:Math.round(parseFloat(m[2])*10000)};
  const v=parseBudget(t);if(!v)return{min:0,max:0};
  if(new RegExp("(만\\s*원|원|천\\s*원)?\\s*(이상|넘는|넘게|부터)").test(t.slice(t.search(/\d/))))return{min:v,max:0};
  if(/(정도|쯤|내외|안팎|대)/.test(t))return{min:Math.round(v*.6),max:Math.round(v*1.15)};
  return{min:0,max:v};
}
function simpleGift(t,products,opts){
  opts=opts||{};t=String(t||"");const R=typeof opts.random==="function"?opts.random:Math.random,rnd=a=>a[Math.floor(R()*a.length)];
  const lastGift=Array.isArray(opts.lastGift)?opts.lastGift:[];products=Array.isArray(products)?products:DEF;
  const {min,max}=parseRange(t);
  const kindOf=p=>Object.keys(KIND).filter(k=>KIND[k].test(p.name));
  /* 상품 이름·캐릭터 이름을 직접 말한 경우 */
  const hits=CUES.filter(c=>c.re.test(t));
  const kindW={},catW={};let evW="";
  hits.forEach(c=>{for(const k in c.kind||{})kindW[k]=(kindW[k]||0)+c.kind[k];for(const k in c.cat||{})catW[k]=(catW[k]||0)+c.cat[k];if(c.ev)evW=c.ev});
  CATS.forEach(c=>{if(t.includes(c[1]))catW[c[0]]=(catW[c[0]]||0)+5});
  const inBudget=products.filter(p=>(!max||cur(p)<=max)&&(!min||cur(p)>=min));
  const wantCat=Object.keys(catW).filter(k=>catW[k]>=4);
  const score=p=>{const ks=kindOf(p);let s=ks.reduce((a,k)=>Math.max(a,kindW[k]||0),0)+(catW[p.cat]||0)+(evW&&p.ev===evW?2:0);
    /* 특정 캐릭터를 말했다면 다른 캐릭터 상품은 점수를 크게 낮춤 */
    if(wantCat.length&&!wantCat.includes(p.cat))s*=.3;
    if(/작은|소소|가벼운|부담\s*없/.test(t)&&cur(p)<=12000)s+=2;
    if(/생일|선물/.test(t)&&p.ev==="gift")s+=.5;return s};
  const scored=inBudget.map(p=>({p,s:score(p)}));
  const top=scored.reduce((a,x)=>Math.max(a,x.s),0);
  /* 질문과 관련 있는 상품만 후보로 (관련 단서가 없으면 선물 기획전·인기 상품 중에서) */
  let pool=top>0?scored.filter(x=>x.s>=Math.max(1,top*.6)):scored.filter(x=>x.p.ev==="gift"||x.p.rank<=12);
  if(!pool.length)pool=scored;
  const list=[];pool=pool.map(x=>({p:x.p,w:(x.s||1)*(lastGift.includes(x.p.id)?.35:1)}));
  while(list.length<3&&pool.length){const tot=pool.reduce((a,x)=>a+x.w,0);let r=R()*tot,i=0;for(;i<pool.length-1;i++){r-=pool[i].w;if(r<=0)break}list.push(pool.splice(i,1)[0].p)}
  const picked=list.map(p=>p.id);
  if(!list.length)return{picked,reply:rnd([`${max?won(max)+" 이하":"그 가격대"}에는 맞는 상품이 없어요. 예산을 조금 늘려 보시겠어요?`,"조건에 맞는 상품을 찾지 못했어요. 예산이나 받는 분을 조금 바꿔서 알려 주세요."]),items:[]};
  /* 답장 문장: 질문에서 읽은 내용을 넣어서 */
  const who=hits.find(c=>["아이","가족","친구","동료","연인","부모님","선생님"].includes(c.label));
  const occ=/생일/.test(t)?"생일 ":hits.find(c=>c.label==="집들이")?"집들이 ":hits.find(c=>c.label==="연말")?"연말 ":hits.find(c=>c.label==="학생")&&/졸업|입학/.test(t)?(t.match(/졸업|입학/)[0]+" "):"";
  const whoTxt=who?{아이:"아이",가족:(t.match(/동생|언니|오빠|누나|형님|형제|자매|형/)||["가족"])[0]+(/형제|자매/.test(t)?"":"분"),친구:"친구분",동료:"동료분",연인:"연인",부모님:"부모님",선생님:"선생님"}[who.label]:"";
  const priceTxt=max&&min?`${won(min)}~${won(max)} 사이에서 `:max?`${won(max)} 이하로 `:min?`${won(min)} 이상으로 `:"";
  const taste=hits.filter(c=>!["아이","가족","친구","동료","연인","부모님","선생님","집들이","연말","학생"].includes(c.label)).map(c=>c.label);
  const tasteTxt=taste.length?`'${taste.slice(0,2).join("·")}'에 맞춰 `:"";
  const head=whoTxt||occ?`${whoTxt?whoTxt+" ":""}${occ}선물로 `:"";
  let reply=rnd([
    `${head}${priceTxt}${tasteTxt}골라 봤어요.`,
    `${head}${tasteTxt}${priceTxt}이런 상품은 어떠세요?`,
    `${head}${priceTxt}${tasteTxt}좋아하실 만한 걸 찾아왔어요.`,
    `${head}${tasteTxt}${priceTxt}${["","이 상품을","이 두 가지를","이 세 가지를"][list.length]} 추천해요.`
  ]).replace(/\s+/g," ").trim();
  if(!hits.length&&!max&&!min)reply+=" 받는 분이나 예산을 알려 주시면 더 딱 맞게 골라 드릴게요.";
  else if(list.length===1)reply+=" 조건에 꼭 맞는 상품은 이것 하나예요. 예산을 조금 늘리면 더 보여 드릴게요.";
  const used=new Set();
  const why=p=>{const ks=kindOf(p).sort((a,b)=>(kindW[b]||0)-(kindW[a]||0));const k=ks.find(x=>KIND_WHY[x]);
    let opts=k?KIND_WHY[k].slice():[`${catName(p.cat)}의 매력이 담긴 선물`];
    if(catW[p.cat])opts.push(`${catName(p.cat)} 좋아하는 분께 딱이에요`);
    if(p.sale)opts.push(`지금 ${off(p)}% 할인 중이라 더 좋아요`);
    opts=opts.filter(o=>!used.has(o));const o=rnd(opts.length?opts:[`${won(cur(p))}짜리 부담 없는 선물`]);used.add(o);return o};
  return{picked,reply,items:list.map(p=>({id:p.id,reason:why(p)}))}}

/* ---------- 리뷰 (상품 상세의 별점·한 줄 리뷰 + 리뷰 분석 에이전트) ----------
   브라우저가 이 규칙을 써요.
   리뷰 하나: {id, productId, uid, loginId, nick, rating(1~5), text, at, updatedAt,
              hidden(관리자가 숨김), held(자동 보류 이유 ""|"privacy"|"abuse"|"link"), reply:{text, at}|null}
   손님 화면에는 hidden도 held도 아닌 리뷰만 보여요. 회원 한 명은 상품 하나에 리뷰 하나(다시 쓰면 고쳐져요). */
const RV_MIN=5,RV_MAX=300,RV_REPLY_MAX=300,RV_LIMIT=5000;
const rvFail=(code,status)=>Object.assign(new Error(code),{code,status:status||400});
const rvText=(s,max)=>String(s==null?"":s).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028\u2029\ufeff]/g," ").replace(/\s+/g," ").trim().slice(0,max+1);
const rvCut=(s,n)=>{s=String(s||"");return s.length>n?s.slice(0,n-1)+"…":s};
/* 손님이 보낸 리뷰 검사 (상품이 있는지, 별점 1~5, 글자 5~300자) */
function cleanReviewInput(b,products){
  b=b&&typeof b==="object"?b:{};
  const productId=String(b.productId||"").slice(0,40);
  if(!productId||!findIn(products,productId))throw rvFail("no_product");
  const rating=Number(b.rating);
  if(!Number.isInteger(rating)||rating<1||rating>5)throw rvFail("bad_rating");
  const text=rvText(b.text,RV_MAX);
  if(text.length<RV_MIN)throw rvFail("too_short");
  if(text.length>RV_MAX)throw rvFail("too_long");
  return{productId,rating,text};
}
/* 자동 보류: 개인정보·욕설·다른 사이트 주소가 있으면 사장님이 확인할 때까지 손님 화면에서 숨겨요 */
const RV_PRIVACY=[/01[016789][\s.-]?\d{3,4}[\s.-]?\d{4}/,/\b0\d{1,2}[\s.-]\d{3,4}[\s.-]\d{4}\b/,/[\w.+-]+@[\w-]+(\.[\w-]+)+/,/\d{3,6}-\d{2,6}-\d{3,8}/,/계좌\s*번호|카톡\s*아이디|카카오톡\s*아이디/];
const RV_ABUSE=/시발|씨발|씨바|ㅅㅂ|ㅆㅂ|병신|ㅂㅅ|개새|좆|존나|졸라|지랄|미친놈|미친년|꺼져|닥쳐|fuck|shit|bitch/i;
const RV_LINK=/https?:\/\/|www\.|open\.kakao|\.(com|net|kr|io|ly|me)(\/|\b)/i;
const RV_HELD={privacy:"연락처 같은 개인정보가 들어 있어요",abuse:"욕설이 들어 있어요",link:"다른 사이트 주소가 들어 있어요"};
function screenReview(text){const t=String(text||"");if(RV_PRIVACY.some(r=>r.test(t)))return"privacy";if(RV_ABUSE.test(t))return"abuse";if(RV_LINK.test(t))return"link";return""}
/* 분석·AI용 예시 문장에서는 연락처·이메일·계좌·주소 같은 값을 가려요 (관리자가 '보이기'로 풀어 준 리뷰도) */
const rvMask=s=>String(s||"").replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g,"[이메일]").replace(/(?:https?:\/\/|www\.)\S+/gi,"[링크]").replace(/\d[\d\s.-]{6,}\d/g,"[번호]");
const reviewVisible=r=>!!r&&!r.hidden&&!r.held;
/* 별점 통계: 개수, 평균(소수 첫째 자리), 1~5점 개수 */
function reviewStats(list){
  const a=(Array.isArray(list)?list:[]).filter(r=>r&&r.rating>=1&&r.rating<=5),dist=[0,0,0,0,0];
  a.forEach(r=>dist[r.rating-1]++);
  return{count:a.length,avg:a.length?Math.round(a.reduce((s,r)=>s+r.rating,0)/a.length*10)/10:0,dist};
}
/* 손님 화면용 (아이디·uid는 빼고, 내 리뷰일 때만 보류·숨김 상태를 알려 줌) */
function publicReview(r,uid){
  const mine=!!uid&&r.uid===uid,o={id:r.id,productId:r.productId,nick:r.nick||"손님",rating:r.rating,text:r.text,at:r.at,updatedAt:r.updatedAt||r.at,reply:r.reply&&r.reply.text?{text:r.reply.text,at:r.reply.at}:null,mine,demo:!!r.demo};
  if(mine){o.held=r.held||"";o.hidden=!!r.hidden}
  return o;
}
/* 관리자 화면용 */
const adminReview=r=>({id:r.id,productId:r.productId,loginId:r.loginId||"",nick:r.nick||"",rating:r.rating,text:r.text,at:r.at,updatedAt:r.updatedAt||r.at,hidden:!!r.hidden,held:r.held||"",demo:!!r.demo,reply:r.reply&&r.reply.text?{text:r.reply.text,at:r.reply.at}:null});
/* 리뷰 쓰기·고치기: 같은 회원이 같은 상품에 이미 썼으면 그 리뷰를 고쳐요 */
function applyReview(list,user,input,now,newId){
  if(!user||!user.uid)throw rvFail("login_required",401);
  const a=Array.isArray(list)?list.filter(r=>r&&typeof r==="object"):[];
  const held=screenReview(input.text),nick=rvText(user.nick||user.loginId,12)||"손님";
  let r=a.find(x=>x.productId===input.productId&&x.uid===user.uid),created=false;
  if(r)Object.assign(r,{rating:input.rating,text:input.text,updatedAt:now,held,nick});
  else{r={id:newId(),productId:input.productId,uid:user.uid,loginId:String(user.loginId||""),nick,rating:input.rating,text:input.text,at:now,updatedAt:now,hidden:false,held,reply:null};a.push(r);created=true}
  if(a.length>RV_LIMIT)a.splice(0,a.length-RV_LIMIT);   /* 너무 많으면 오래된 것부터 정리 */
  return{list:a,review:r,created};
}
/* 관리자: 숨기기·보이기(보류 풀기)·답글 */
function adminReviewChange(r,b,now){
  if(typeof b.hidden==="boolean"){r.hidden=b.hidden;if(!b.hidden)r.held=""}
  if(b.approve===true){r.held="";r.hidden=false}
  if(typeof b.reply==="string"){const t=rvText(b.reply,RV_REPLY_MAX);if(t.length>RV_REPLY_MAX)throw rvFail("too_long");r.reply=t?{text:t,at:now}:null}
  return r;
}

/* ---- 연습용 예시 리뷰 (관리자 › 리뷰 관리 › '예시 리뷰 넣기') ----
   리뷰를 직접 쓰지 않아도 리뷰 화면과 리뷰 분석을 시험할 수 있게 넣는 가짜 리뷰예요. demo:true 표시가 붙고 '예시 리뷰 지우기'로 한 번에 지워져요.
   [상품 번호, 별점, 내용, 닉네임, 며칠 전] */
const DEMO_REVIEWS=[
  ["mg1",5,"너무 귀여워요! 촉감도 보들보들하고 조카 생일 선물로 줬는데 엄청 좋아했어요","예시_미나",1],
  ["mg1",5,"디자인이 사진이랑 똑같이 예뻐요. 배송도 빨리 왔어요","예시_준",2],
  ["mg1",4,"디자인은 예쁜데 생각보다 작아요. 그래도 만족해요","예시_소라",3],
  ["mg1",4,"표정이 귀여워서 책상에 두고 봐요. 크기가 조금 작은 편이에요","예시_다미",6],
  ["bb2",2,"포장이 엉망이라 박스가 찌그러져 왔어요. 아쉬워요","예시_미나",1],
  ["bb2",1,"쿠션 한쪽 실밥이 터져 있어요. 교환 원해요","예시_준",2],
  ["bb2",3,"연락 주세요 010-2345-6789 교환 문의드려요","예시_다미",1],
  ["bb2",4,"색감이 예쁘고 폭신해요","예시_하늘",12],
  ["bt8",5,"금빛 회로무늬가 고급스러워요. 보온도 튼튼하고 최고","예시_소라",4],
  ["bt8",5,"선물용으로 샀는데 포장도 깔끔하고 가성비 좋아요","예시_다미",5],
  ["hm3",4,"하마 너무 귀엽고 가격도 저렴해요","예시_미나",3],
  ["hm3",3,"귀엽긴 한데 생각보다 작고 색감이 사진과 달라요","예시_준",8],
  ["mg9",5,"머그컵 크기가 딱 좋고 그림도 선명해요","예시_하늘",2],
  ["bb34",5,"담요가 부드럽고 따뜻해요. 겨울 선물로 최고예요","예시_소라",9],
  ["bb34",2,"배송이 늦게 왔어요. 크리스마스 전에 받고 싶었는데 아쉬워요","예시_별",3],
  ["hm11",4,"키캡이 튼튼하고 귀여워요","예시_별",15],
  ["bt12",2,"마우스가 비싸고 클릭감이 별로예요","예시_하늘",20],
  ["bt12",3,"디자인은 멋진데 가격이 좀 비싸요","예시_별",25]
];
function demoReviews(products,now){
  now=now||Date.now();
  return DEMO_REVIEWS.filter(d=>findIn(products,d[0])).map((d,i)=>{const at=now-d[4]*864e5-i*3600e3;
    return{id:"rv_demo_"+i,productId:d[0],uid:"demo:"+d[3],loginId:"",nick:d[3],rating:d[1],text:d[2],at,updatedAt:at,hidden:false,held:screenReview(d[2]),reply:null,demo:true}});
}
/* 예시 리뷰 넣기(add:true) / 지우기(add:false): 예전 예시 리뷰는 지우고 새로 넣어요. 손님이 쓴 리뷰는 건드리지 않아요 */
function setDemoReviews(list,add,products,now){
  const a=(Array.isArray(list)?list:[]).filter(r=>r&&typeof r==="object"&&!r.demo);
  return add?a.concat(demoReviews(products,now)):a;
}

/* ---- 리뷰 분석 에이전트의 '계산' 부분: 숫자는 모두 이 코드가 세고, AI는 이 결과만 보고 문장을 다듬어요 ---- */
const RV_TOPICS=[
  ["ship","배송",/배송|도착|택배|출고|빨리\s?(왔|와|옴)|빠르게\s?왔|늦게\s?(왔|와|옴)|안\s?(왔|와|옴|오네)/],
  ["pack","포장",/포장|박스|상자|뽁뽁|에어캡|구겨|찌그러|파손|깨져|깨진|흠집/],
  ["quality","품질",/품질|퀄리티|마감|튼튼|내구|재질|촉감|부드럽|보들|폭신|보풀|불량|하자|실밥|냄새|색\s?빠|벗겨/],
  ["size","크기",/크기|사이즈|작아|작네|작은\s?편|작다|커요|크네|크다|아담|생각보다\s?(작|크)/],
  ["price","가격",/가격|가성비|비싸|저렴|싸게|싼\s?편|할인|돈\s?(이\s?)?아깝/],
  ["design","디자인",/디자인|귀여|귀엽|예뻐|예쁘|이쁘|색감|색깔|컬러|캐릭터|실물|사진이랑|사진과/],
  ["gift","선물",/선물|친구|조카|생일|크리스마스|기념일|집들이/]
];
const RV_NEG=/아쉽|아쉬|별로|실망|불량|하자|파손|깨져|깨진|흠집|늦게|늦어|안\s?(왔|와|옴|오네)|작아|작네|작다|생각보다\s?작|비싸|냄새|보풀|구겨|찌그러|환불|교환|최악|다르네|달라요|달라서|애매|불편|벗겨|빠져|안\s?좋|싫/;
const RV_POS=/좋아|좋네|좋고|좋은|좋습|좋았|만족|최고|귀여|귀엽|예뻐|예쁘|이쁘|튼튼|부드럽|보들|폭신|빠르|빨리|추천|가성비|사랑|행복|맘에|마음에|완벽/;
const RV_URGENT=/파손|깨져|깨진|불량|하자|환불|교환|안\s?(왔|와|옴|오네)|오배송|누락|빠져\s?있/;
const RV_TIP={ship:"출고·배송 안내 문구를 점검하고, 늦어질 때는 미리 알려 주세요.",pack:"완충재·박스를 바꾸거나 포장 방법을 점검해 주세요.",quality:"불량·마감 이야기가 나온 상품의 재고를 확인해 주세요.",size:"상품 설명에 실제 크기(cm)와 손에 든 사진을 넣어 주세요.",price:"가격 대비 만족이 낮아요. 묶음 할인이나 쿠폰을 검토해 보세요.",design:"사진과 실물이 다르다는 의견이 있으면 실물 사진을 더 넣어 주세요.",gift:"선물 포장·메시지 카드 안내를 점검해 주세요."};
/* 한 리뷰에서 나온 주제와 그 말투(+1 좋음, -1 아쉬움, 0 보통): 문장을 나눠 주제가 나온 문장의 말투로 판단 */
function reviewTopics(r){
  const parts=String(r&&r.text||"").split(/[.!?~\n]+|ㅠ+|ㅜ+|(?:는데|지만|그런데|근데|하지만|다만)\s*|데\s+/).filter(Boolean),out={};
  const tone=s=>RV_NEG.test(s)?-1:RV_POS.test(s)?1:r.rating>=4?1:r.rating<=2?-1:0;
  for(const s of parts)for(const [k,,re] of RV_TOPICS)if(re.test(s)){const t=tone(s);out[k]=out[k]===undefined?t:Math.min(out[k],t)===-1?-1:Math.max(out[k],t)}
  return Object.entries(out).map(([key,tone])=>({key,tone}));
}
function analyzeReviews(reviews,products,o){
  o=o||{};const now=o.now||Date.now(),days=Math.max(0,Number(o.days)||0),D=864e5;
  const label=k=>(RV_TOPICS.find(t=>t[0]===k)||[])[1]||k;
  const all=(Array.isArray(reviews)?reviews:[]).filter(r=>r&&r.rating>=1&&r.rating<=5&&(!days||(r.at||0)>=now-days*D));
  const st=reviewStats(all),T={},byP={};
  RV_TOPICS.forEach(([k,l])=>T[k]={key:k,label:l,count:0,pos:0,neg:0,neutral:0,negExamples:[],posExamples:[]});
  for(const r of all){
    const p=findIn(products,r.productId);
    const b=byP[r.productId]||(byP[r.productId]={id:r.productId,name:p?p.name:"(지운 상품)",cat:p?p.cat:"",list:[],T:{}});
    b.list.push(r);
    for(const t of reviewTopics(r)){
      const x=T[t.key],y=b.T[t.key]||(b.T[t.key]={pos:0,neg:0});x.count++;
      if(t.tone>0){x.pos++;y.pos++;if(!r.held&&x.posExamples.length<2)x.posExamples.push(rvCut(rvMask(r.text),60))}
      else if(t.tone<0){x.neg++;y.neg++;if(!r.held&&x.negExamples.length<3)x.negExamples.push(rvCut(rvMask(r.text),60))}
      else x.neutral++;
    }
  }
  const best=(TT,s)=>Object.entries(TT).filter(([,v])=>v[s]>0).sort((a,b)=>b[1][s]-a[1][s])[0];
  const prods=Object.values(byP).map(b=>{
    const s=reviewStats(b.list),g=best(b.T,"pos"),n=best(b.T,"neg");
    return{id:b.id,name:b.name,cat:b.cat,character:catName(b.cat),count:s.count,avg:s.avg,dist:s.dist,low:b.list.filter(r=>r.rating<=2).length,
      good:g?`${label(g[0])} 칭찬 ${g[1].pos}건`:s.avg>=4?"별점이 높아요":"",bad:n?`${label(n[0])} 아쉬움 ${n[1].neg}건`:s.avg&&s.avg<=2.5?"별점이 낮아요":"",
      goodKey:g?g[0]:"",badKey:n?n[0]:"",
      samples:b.list.filter(r=>!r.held).sort((x,y)=>(y.at||0)-(x.at||0)).slice(0,3).map(r=>({rating:r.rating,text:rvCut(rvMask(r.text),60)}))};
  }).sort((a,b)=>b.count-a.count||b.avg-a.avg);
  const alerts=all.filter(r=>r.rating<=2||r.held||RV_URGENT.test(r.text)).sort((a,b)=>(b.at||0)-(a.at||0)).slice(0,30).map(r=>{const p=findIn(products,r.productId);return{
    id:r.id,productId:r.productId,name:p?p.name:"(지운 상품)",rating:r.rating,at:r.at,replied:!!(r.reply&&r.reply.text),hidden:!!r.hidden,held:r.held||"",
    text:r.held?"(확인 전이라 내용은 '리뷰 관리'에서 보여요)":rvCut(rvMask(r.text),80),
    reasons:[r.rating<=2?`별점 ${r.rating}점`:"",r.held?RV_HELD[r.held]:"",RV_URGENT.test(r.text)?"파손·불량·배송 문제 언급":""].filter(Boolean)}});
  const banner=prods.filter(p=>p.count>=2&&p.avg>=4.5).sort((a,b)=>b.avg-a.avg||b.count-a.count).slice(0,3);
  const watch=prods.filter(p=>p.count>=2&&p.avg<=3).sort((a,b)=>a.avg-b.avg||b.count-a.count).slice(0,5);
  const plist=Array.isArray(products)?products:[],noReview=plist.filter(p=>!byP[p.id]).length;
  const held=all.filter(r=>r.held).length,hidden=all.filter(r=>r.hidden).length;
  const topics=Object.values(T).filter(t=>t.count).sort((a,b)=>b.count-a.count);
  const actions=[];
  if(held)actions.push({who:"사장님",what:`확인 대기 리뷰 ${held}건 확인하기`,why:"개인정보·욕설·다른 사이트 주소가 있어 손님 화면에서 잠시 숨겨 둔 리뷰예요.",go:"reviews"});
  const unanswered=alerts.filter(a=>!a.replied&&!a.held).length;
  if(unanswered)actions.push({who:"사장님",what:`불만 리뷰 ${unanswered}건에 답글 달기`,why:"별점이 낮거나 파손·불량·배송 문제를 말한 리뷰예요.",go:"reviews"});
  topics.filter(t=>t.neg>=2&&t.neg>=t.pos).forEach(t=>actions.push({who:"사장님",what:`${t.label} 점검하기`,why:`${t.label} 관련 아쉬운 리뷰 ${t.neg}건, 좋다는 리뷰 ${t.pos}건이에요. ${RV_TIP[t.key]||""}`.trim(),go:t.key==="size"||t.key==="design"?"manage":""}));
  banner.forEach(p=>actions.push({who:"배너 푸시 에이전트",what:`‘${p.name}’을(를) 다음 메인 배너 후보로`,why:`평균 ${p.avg.toFixed(1)}점 · 리뷰 ${p.count}건${p.good?" · "+p.good:""}`,go:"banner"}));
  watch.forEach(p=>actions.push({who:"사장님",what:`‘${p.name}’ 상품 설명·사진 점검`,why:`평균 ${p.avg.toFixed(1)}점 · 낮은 별점 ${p.low}건${p.bad?" · "+p.bad:""}`,go:"manage"}));
  if(plist.length&&noReview>=plist.length/2)actions.push({who:"쿠폰 에이전트",what:"첫 리뷰 이벤트 쿠폰 검토",why:`리뷰가 없는 상품이 ${noReview}개예요 (전체 ${plist.length}개).`,go:"evcoupon"});
  return{generatedAt:now,days,total:st.count,avg:st.avg,dist:st.dist,recent7:all.filter(r=>(r.at||0)>=now-7*D).length,
    low:all.filter(r=>r.rating<=2).length,held,hidden,demo:all.filter(r=>r.demo).length,replied:all.filter(r=>r.reply&&r.reply.text).length,
    topics,products:prods,alerts,banner,watch,noReview,productCount:plist.length,actions,small:st.count<10};
}
/* ---------- 프롬프트 ---------- */


return{
  version:"1.0.0",
  /* 데이터 */
  CATS,EVENTS,ARTS,COLS,BG,DEF,LEGACY_SALES,ACCOUNTS,AUTH_ID,AUTH_PW,PHOTO_OK,IMG_OK,COLORS:{M,K,Y,L,O,S},FREE,SHIP,GIFT,
  /* 도우미 */
  clean,legacySalesOf,findAccount,won,cur,off,esc,catName,catIcon,evName,findIn,catalogForAI,rnd,shuffle,
  /* 저장소·지갑·계산 */
  createStore,memoryStorage,createWallet,quoteCart,SORTS,productView,listProducts,
  /* 선물 추천 규칙 */
  parseBudget,parseRange,simpleGift,KIND,KIND_WHY,CUES,
  /* 리뷰 · 리뷰 분석 */
  RV_MIN,RV_MAX,RV_REPLY_MAX,RV_TOPICS,RV_HELD,cleanReviewInput,screenReview,reviewVisible,rvMask,reviewStats,publicReview,adminReview,applyReview,adminReviewChange,reviewTopics,analyzeReviews,DEMO_REVIEWS,demoReviews,setDemoReviews
};
});
