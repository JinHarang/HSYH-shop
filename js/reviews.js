/* =========================================================
   reviews.js — 상품 리뷰 화면 + 리뷰 분석 에이전트 (main.js 다음에 불러와요)

   1) 상품 상세(products.html#상품번호)의 '리뷰' 칸: 별점 통계, 리뷰 쓰기·고치기·지우기, 리뷰 목록
      → main.js의 상품 상세가 window.HSYHReviews.render(상품, 칸, 개수칸)을 불러요.
   2) 리뷰 메뉴(reviews.html, 화면 이름 "review" — 관리자 탭 "reviews"와 겹치지 않게): 최근 리뷰 모아 보기, 상품을 골라 리뷰 쓰기, 내 리뷰
   3) 관리자 › 상품 › 리뷰 관리(admin.html#reviews): 확인 대기·숨김·답글·지우기
   4) 관리자 › 상품 › 리뷰 분석(admin.html#reviewai): 리뷰 분석 에이전트
      숫자는 모두 js/core.js의 analyzeReviews가 계산하고, AI는 그 집계만 보고 문장을 다듬어요.
      (에이전트 설명: .claude/agents/review-analyst.md)

   저장 위치
     파일로 열면: 이 브라우저의 localStorage "hsyhReviewsLocal" (연습용, 다른 손님에게 안 보임)
   ========================================================= */
(()=>{
const C=HSYHCore,D=864e5;
const USE_SERVER=typeof AUTH_SERVER!=="undefined"&&!!AUTH_SERVER;
const ERR={login_required:"로그인한 회원만 리뷰를 쓸 수 있어요.",no_product:"상품을 찾을 수 없어요.",bad_rating:"별점을 골라 주세요.",
  too_short:`리뷰를 ${C.RV_MIN}자 이상 써 주세요.`,too_long:`${C.RV_MAX}자까지 쓸 수 있어요.`,slow_down:"잠시 뒤에 다시 해 주세요.",
  unauth:"관리자 로그인이 필요해요. 다시 로그인해 주세요.",not_found:"리뷰를 찾을 수 없어요. 새로 고침해 주세요.",busy:"잠시 뒤에 다시 해 주세요.",
  network:"서버에 연결하지 못했어요.",no_server:"서버에 연결하지 못했어요."};
ERR.not_purchased="배송이 완료된 구매 상품에만 리뷰를 쓸 수 있어요.";
/* 구매 확인: 이 계정의 주문(취소 안 한 것)에 담긴 상품만 리뷰를 쓸 수 있어요. 주문 기록은 이 브라우저(hsyhOrders)에 있어요. */
/* HSOrders는 장바구니·계정 같은 일부 페이지에서만 켜져서, 여기서는 주문 기록(hsyhOrders)을 직접 읽어요.
   배송 완료 = 취소하지 않았고 주문한 지 24시간이 지남 (main.js의 HSOrders.step과 같은 규칙) */
const bought=id=>{try{const u=currentUser();if(!u)return false;const a=store.get("hsyhOrders",[]);
  return Array.isArray(a)&&a.some(o=>o&&o.items&&(o.user||"")===u.loginId&&!o.cancel&&Date.now()-o.at>=24*36e5&&o.items.some(i=>i.id===id))}catch(_){return false}};
const notBoughtBox=()=>`<div class="rv-login"><p>배송이 완료된 구매 상품에만 리뷰를 쓸 수 있어요.</p><a class="pill" href="cart.html#orders">주문배송조회 보기</a></div>`;
const errText=e=>ERR[e&&e.code]||"처리하지 못했어요. 다시 해 주세요.";
const fail=code=>Object.assign(new Error(code),{code});

/* ---------- 저장소 연결: 서버 /api/reviews 또는 이 브라우저 ---------- */
async function post(path,body,admin){
  let r,j=null;
  try{r=await fetch("/api/reviews/"+path,{method:"POST",headers:Object.assign({"Content-Type":"application/json"},admin?{"X-HSYH-Shop":"1"}:{}),body:JSON.stringify(Object.assign({token:authToken()},body||{})),cache:"no-store"})}
  catch(e){throw fail("network")}
  try{j=await r.json()}catch(e){}
  if(!j)throw fail(r&&r.status===404?"no_server":"network");
  if(j.error)throw fail(j.error);
  return j;
}
const KEY="hsyhReviewsLocal";
const newest=(a,b)=>(b.at||0)-(a.at||0);
const local={
  doc(){const d=store.get(KEY,null);return d&&Array.isArray(d.reviews)?d:{v:1,reviews:[]}},
  uid(){const u=currentUser();return u?"local:"+(u.loginId||u.id):""},
  me(){const u=currentUser();if(!u)throw fail("login_required");return{uid:"local:"+(u.loginId||u.id),loginId:u.loginId||u.id,nick:u.nick||u.id}},
  admin(){if(!isAuthed())throw fail("unauth")},
  async list(b){const uid=this.uid(),all=this.doc().reviews.filter(r=>r.productId===b.productId),vis=all.filter(C.reviewVisible).sort(newest),own=uid?all.find(r=>r.uid===uid):null;
    return{reviews:vis.map(r=>C.publicReview(r,uid)),stats:C.reviewStats(vis),mine:own?C.publicReview(own,uid):null}},
  async recent(b){const uid=this.uid(),d=this.doc(),vis=d.reviews.filter(C.reviewVisible).sort(newest),by={};vis.forEach(r=>(by[r.productId]=by[r.productId]||[]).push(r));
    return{reviews:vis.slice(0,b.limit||60).map(r=>C.publicReview(r,uid)),total:C.reviewStats(vis),stats:Object.fromEntries(Object.entries(by).map(([k,a])=>{const s=C.reviewStats(a);return[k,{count:s.count,avg:s.avg}]})),
      mine:uid?d.reviews.filter(r=>r.uid===uid).sort(newest).map(r=>C.publicReview(r,uid)):[]}},
  async add(b){const u=this.me(),input=C.cleanReviewInput(b,P),d=this.doc(),r=C.applyReview(d.reviews,u,input,Date.now(),()=>"rv_"+Date.now().toString(36)+Math.random().toString(36).slice(2,8));
    d.reviews=r.list;store.set(KEY,d);return{ok:true,created:r.created,review:C.publicReview(r.review,u.uid)}},
  async remove(b){const u=this.me(),d=this.doc(),i=d.reviews.findIndex(r=>r.id===b.id&&r.uid===u.uid);if(i<0)throw fail("not_found");d.reviews.splice(i,1);store.set(KEY,d);return{ok:true}},
  async adminList(){this.admin();return{reviews:this.doc().reviews.slice().sort(newest).map(C.adminReview),now:Date.now()}},
  async adminUpdate(b){this.admin();const d=this.doc(),r=d.reviews.find(x=>x.id===b.id);if(!r)throw fail("not_found");C.adminReviewChange(r,b,Date.now());store.set(KEY,d);return{ok:true,review:C.adminReview(r)}},
  async adminDelete(b){this.admin();const d=this.doc(),i=d.reviews.findIndex(x=>x.id===b.id);if(i<0)throw fail("not_found");d.reviews.splice(i,1);store.set(KEY,d);return{ok:true}},
  async adminDemo(b){this.admin();const d=this.doc();d.reviews=C.setDemoReviews(d.reviews,b.add!==false,P,Date.now());store.set(KEY,d);return{ok:true,demo:d.reviews.filter(r=>r.demo).length}},
  async analyze(b){this.admin();return C.analyzeReviews(this.doc().reviews,P,{days:b.days,now:Date.now()})}
};
const API=USE_SERVER?{
  list:b=>post("list",b),recent:b=>post("recent",b),add:b=>post("add",b),remove:b=>post("delete",b),
  adminList:b=>post("admin/list",b,1),adminUpdate:b=>post("admin/update",b,1),adminDelete:b=>post("admin/delete",b,1),adminDemo:b=>post("admin/demo",b,1),analyze:b=>post("admin/analyze",b,1)
}:{list:b=>local.list(b),recent:b=>local.recent(b||{}),add:b=>Promise.resolve().then(()=>local.add(b)),remove:b=>local.remove(b),
  adminList:()=>local.adminList(),adminUpdate:b=>local.adminUpdate(b),adminDelete:b=>local.adminDelete(b),adminDemo:b=>local.adminDemo(b),analyze:b=>local.analyze(b||{})};

/* 리뷰를 쓰거나 지우면 다른 화면의 별점 표시(main.js)도 다시 읽게 알려요 */
for(const k of["add","remove"]){const f=API[k];API[k]=async b=>{const r=await f(b);dispatchEvent(new Event("rv:change"));return r}}

/* ---------- 작은 도우미 ---------- */
const day=ms=>{const d=new Date(ms||0);return`${d.getFullYear()}.${String(d.getMonth()+1).padStart(2,"0")}.${String(d.getDate()).padStart(2,"0")}`};
const starsHTML=(n,cls)=>{n=Math.max(0,Math.min(5,Number(n)||0));const full=Math.round(n);return`<span class="rv-stars${cls?" "+cls:""}" role="img" aria-label="별점 ${n}점 (5점 만점)">${"★".repeat(full)}<span class="off">${"★".repeat(5-full)}</span></span>`};
const HELD_NOTE=r=>r.held?`<p class="rv-note warn">사장님이 확인한 뒤에 다른 손님에게 보여요. (${esc(C.RV_HELD[r.held]||"확인이 필요해요")})</p>`:r.hidden?`<p class="rv-note warn">사장님이 숨긴 리뷰예요. 다른 손님에게는 보이지 않아요.</p>`:"";
function itemHTML(r,o){
  o=o||{};const p=o.product?findP(r.productId):null;
  return`<article class="rv-item${r.mine?" mine":""}" data-rv="${esc(r.id)}">
  ${p?`<a class="rv-prod" href="products.html#${esc(p.id)}"><span class="rv-thumb">${art(p)}</span><span><b>${esc(p.name)}</b><small>${esc(catName(p.cat))}</small></span></a>`:""}
  <div class="rv-head">${starsHTML(r.rating)}<b class="rv-nick">${esc(r.nick)}${r.mine?' <span class="rv-me">내 리뷰</span>':""}${r.demo?' <span class="rv-chip">연습용 예시</span>':""}</b><span class="hint">${day(r.at)}${r.updatedAt&&r.updatedAt-r.at>60000?" (수정됨)":""}</span></div>
  <p class="rv-text">${esc(r.text)}</p>
  ${r.reply?`<div class="rv-reply"><b>헤이시 답글</b><p>${esc(r.reply.text)}</p></div>`:""}
  ${r.mine?HELD_NOTE(r)+(o.edit!==false?`<div class="tools"><button type="button" class="pill sm" data-rv-edit>수정</button><button type="button" class="pill sm" data-rv-del>삭제</button></div>`:""):""}
</article>`;
}
/* 별점 고르기 + 글쓰기 칸 */
function formHTML(mine){
  const r=mine?mine.rating:0;
  return`<form class="rv-form" novalidate>
  <div class="rv-pick" role="radiogroup" aria-label="별점">${[1,2,3,4,5].map(n=>`<button type="button" role="radio" aria-checked="${n===r}" aria-label="${n}점" data-n="${n}" class="${n<=r?"on":""}">★</button>`).join("")}<span class="hint" data-pick-label>${r?r+"점":"별점을 골라 주세요"}</span></div>
  <label class="sr" for="rvText">리뷰 내용</label>
  <textarea id="rvText" rows="3" maxlength="${C.RV_MAX}" placeholder="상품은 어떠셨어요? 크기·촉감·포장처럼 다른 손님에게 도움이 되는 이야기를 남겨 주세요.">${mine?esc(mine.text):""}</textarea>
  <div class="rv-form-foot"><span class="hint"><span data-len>${mine?mine.text.length:0}</span>/${C.RV_MAX}자 · 연락처·욕설·다른 사이트 주소가 있으면 사장님 확인 뒤에 보여요</span>
    <span class="tools">${mine?'<button type="button" class="pill sm" data-cancel>취소</button>':""}<button class="pill main" type="submit">${mine?"수정":"리뷰 등록"}</button></span></div>
  <span class="err" role="alert"></span>
</form>`;
}
function bindForm(root,productId,mine,done){
  const f=root.querySelector(".rv-form");if(!f)return;
  let rating=mine?mine.rating:0;
  const paint=()=>{f.querySelectorAll("[data-n]").forEach(b=>{const n=+b.dataset.n;b.classList.toggle("on",n<=rating);b.setAttribute("aria-checked",n===rating)});f.querySelector("[data-pick-label]").textContent=rating?rating+"점":"별점을 골라 주세요"};
  f.querySelectorAll("[data-n]").forEach(b=>b.onclick=()=>{rating=+b.dataset.n;paint()});
  const ta=f.querySelector("textarea");ta.oninput=()=>{f.querySelector("[data-len]").textContent=ta.value.length};
  const c=f.querySelector("[data-cancel]");if(c)c.onclick=()=>done(null);
  f.onsubmit=async e=>{
    e.preventDefault();const er=f.querySelector(".err"),btn=f.querySelector("[type=submit]");er.textContent="";
    if(!rating){er.textContent=ERR.bad_rating;return}
    if(ta.value.trim().length<C.RV_MIN){er.textContent=ERR.too_short;ta.focus();return}
    btn.disabled=true;
    if(!bought(productId)){er.textContent=ERR.not_purchased;btn.disabled=false;return}
    try{const r=await API.add({productId,rating,text:ta.value});toast(r.review.held?"리뷰를 받았어요. 사장님 확인 뒤에 보여요.":r.created?"리뷰를 등록했어요. 고마워요!":"리뷰를 고쳤어요");done(r.review)}
    catch(err){er.textContent=errText(err);btn.disabled=false}
  };
}
const loginBox=()=>`<div class="rv-login"><p>리뷰는 로그인한 회원만 쓸 수 있어요.</p><a class="pill" href="login.html">로그인하고 리뷰 쓰기</a></div>`;
function summaryHTML(s){
  const max=Math.max(1,...s.dist);
  return`<div class="rv-sum"><div class="rv-avg"><b>${s.count?s.avg.toFixed(1):"-"}</b>${starsHTML(s.avg,"lg")}<span class="hint">리뷰 ${s.count}개</span></div>
  <ul class="rv-dist" aria-label="별점별 리뷰 수">${[5,4,3,2,1].map(n=>`<li><span>${n}점</span><span class="bar"><i style="width:${Math.round(s.dist[n-1]/max*100)}%"></i></span><span class="hint">${s.dist[n-1]}</span></li>`).join("")}</ul></div>`;
}
const SORT={new:newest,high:(a,b)=>b.rating-a.rating||newest(a,b),low:(a,b)=>a.rating-b.rating||newest(a,b)};

/* ---------- 1) 상품 상세의 리뷰 칸 ---------- */
let seq=0;
async function render(p,box,countEl){
  if(!p||!box)return;
  const my=++seq;box.classList.remove("rv-slot");box.innerHTML='<p class="hint">리뷰를 불러오는 중이에요…</p>';
  let data;
  try{data=await API.list({productId:p.id})}catch(e){if(my===seq)box.innerHTML=`<p class="err">${esc(errText(e))}</p>`;return}
  if(my!==seq)return;
  if(countEl)countEl.textContent=data.stats.count?`(${data.stats.count}) · 평균 ${data.stats.avg.toFixed(1)}점`:"";
  let sort="new",editing=false,deleted=false;
  const paint=()=>{
    const list=data.reviews.slice().sort(SORT[sort]),mine=data.mine,u=currentUser();
    const gone=deleted&&!mine?'<p class="rv-note warn" role="status">(삭제되었습니다.)</p>':"";
    const write=gone+(!u?loginBox():!mine&&!bought(p.id)?notBoughtBox():mine&&!editing?`<div class="rv-mine"><h3>내가 쓴 리뷰</h3>${itemHTML(mine)}</div>`:`<div class="rv-write"><h3>${mine?"리뷰 수정":"리뷰 쓰기"}</h3>${formHTML(mine)}</div>`);
    box.innerHTML=`<div class="rv-top">${summaryHTML(data.stats)}${write}</div>
    <div class="rv-bar"><span class="hint">${list.length?`리뷰 ${list.length}개`:""}</span>${list.length>1?`<select class="pill sm" aria-label="리뷰 정렬" data-sort><option value="new">최신순</option><option value="high">별점 높은순</option><option value="low">별점 낮은순</option></select>`:""}</div>
    <div class="rv-list">${list.length?list.map(r=>itemHTML(r,{edit:false})).join(""):'<p class="rv-empty">아직 리뷰가 없어요. 첫 리뷰를 남겨 주세요!</p>'}</div>`;
    const s=box.querySelector("[data-sort]");if(s){s.value=sort;s.onchange=()=>{sort=s.value;paint()}}
    bindForm(box,p.id,mine,async rv=>{editing=false;if(rv)deleted=false;if(rv){try{data=await API.list({productId:p.id})}catch(e){}if(countEl)countEl.textContent=data.stats.count?`(${data.stats.count}) · 평균 ${data.stats.avg.toFixed(1)}점`:""}paint()});
    const ed=box.querySelector(".rv-mine [data-rv-edit]");if(ed)ed.onclick=()=>{editing=true;paint();const t=box.querySelector("textarea");if(t)t.focus()};
    const del=box.querySelector(".rv-mine [data-rv-del]");if(del)del.onclick=async()=>{
      if(!del.dataset.sure){del.dataset.sure="1";del.textContent="한 번 더 누르면 삭제돼요";del.classList.add("warn");return}
      try{await API.remove({id:mine.id});toast("리뷰를 삭제했어요");deleted=true;data=await API.list({productId:p.id});if(countEl)countEl.textContent=data.stats.count?`(${data.stats.count}) · 평균 ${data.stats.avg.toFixed(1)}점`:"";paint()}catch(e){toast(errText(e))}};
  };
  paint();
}
window.HSYHReviews={render,api:API};
/* 상품 상세가 이 파일보다 먼저 그려졌으면 지금 한 번 채움 */
if(typeof PAGE!=="undefined"&&PAGE==="product"&&$("reviewBox")){const p=findP(location.hash.slice(1));if(p){render(p,$("reviewBox"),$("reviewCount"));
  /* 주문배송조회의 '리뷰 작성' 버튼(?review=1)으로 오면 리뷰 칸으로 내려가요 */
  if(/[?&]review=1/.test(location.search))setTimeout(()=>$("reviewBox").scrollIntoView({block:"start"}),300)}}

/* ---------- 2) 리뷰 메뉴 (reviews.html) ---------- */
if(document.body.dataset.file==="review"&&$("rvPage"))(()=>{
  const root=$("rvPage");let data=null,filter="all",pick="";
  const optHTML=()=>`<option value="">${P.some(p=>bought(p.id))?"배송 완료된 상품을 골라 주세요":"배송 완료된 상품이 아직 없어요"}</option>`+CATS.map(c=>{const ps=P.filter(p=>p.cat===c[0]&&bought(p.id));return ps.length?`<optgroup label="${esc(c[1])}">${ps.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("")}</optgroup>`:""}).join("");
  async function load(){try{data=await API.recent({limit:200})}catch(e){root.innerHTML=`<p class="err">${esc(errText(e))}</p>`;return}paint()}
  function paint(){
    const u=currentUser(),t=data.total;
    const mineFor=id=>data.mine.find(r=>r.productId===id)||null;
    let list=filter==="mine"?data.mine:data.reviews;
    if(CATS.some(c=>c[0]===filter))list=list.filter(r=>{const p=findP(r.productId);return p&&p.cat===filter});
    root.innerHTML=`<div class="rv-top">${summaryHTML(t)}
      <div class="rv-write"><h3>리뷰 쓰기</h3>${u?`<label class="field">어떤 상품의 리뷰인가요?<select class="pill" id="rvPick">${optHTML()}</select></label><div id="rvFormBox"></div>`:loginBox()}</div></div>
    <nav class="chips" aria-label="리뷰 고르기"><button type="button" class="pill" data-f="all" aria-pressed="${filter==="all"}">전체</button>${CATS.map(c=>`<button type="button" class="pill" data-f="${c[0]}" aria-pressed="${filter===c[0]}">${esc(c[1])}</button>`).join("")}${u?`<button type="button" class="pill" data-f="mine" aria-pressed="${filter==="mine"}">내 리뷰 ${data.mine.length}</button>`:""}</nav>
    <div class="rv-list wide">${list.length?list.map(r=>itemHTML(r,{product:true,edit:false})).join(""):`<p class="rv-empty">${filter==="mine"?"아직 쓴 리뷰가 없어요.":"아직 리뷰가 없어요. 첫 리뷰를 남겨 주세요!"}</p>`}</div>`;
    root.querySelectorAll("[data-f]").forEach(b=>b.onclick=()=>{filter=b.dataset.f;paint()});
    const sel=$("rvPick");
    if(sel){sel.value=pick;const show=()=>{pick=sel.value;const box=$("rvFormBox");if(!pick){box.innerHTML="";return}const mine=mineFor(pick);
        if(!mine&&!bought(pick)){box.innerHTML=notBoughtBox();return}
        box.innerHTML=(mine?`<p class="hint">이 상품에 이미 쓴 리뷰가 있어요. 고치면 원래 리뷰가 바뀌어요.</p>`:"")+formHTML(mine);
        bindForm(box,pick,mine,rv=>{if(rv){pick="";load()}else{pick="";paint()}})};
      sel.onchange=show;if(pick)show()}
  }
  const h=decodeURIComponent(location.hash.slice(1));if(h.startsWith("write-")&&findP(h.slice(6))&&bought(h.slice(6)))pick=h.slice(6);
  load();
})();

/* ---------- 3) 관리자: 리뷰 관리 (admin.html#reviews) ---------- */
const adminSlot=document.querySelector('[data-tab="reviews"] [data-review-slot="admin"]');
if(adminSlot)(()=>{
  adminSlot.classList.remove("rv-slot");
  let all=[],filter=location.hash.includes("held")?"held":"all",q="";
  const status=t=>{const s=adminSlot.querySelector("[data-st]");if(s)s.textContent=t};
  const F={all:["전체",()=>true],held:["확인 대기",r=>!!r.held],low:["불만(1~2점)",r=>r.rating<=2],noreply:["답글 없는 불만",r=>r.rating<=2&&!r.reply],hidden:["숨김",r=>r.hidden],demo:["예시",r=>r.demo]};
  async function load(){adminSlot.innerHTML='<p class="inbox-status" data-st role="status">리뷰를 불러오는 중이에요…</p>';
    try{all=(await API.adminList({})).reviews;paint()}catch(e){status(errText(e))}}
  function chip(r){return(r.demo?'<span class="rv-chip">예시</span> ':"")+(r.held?`<span class="rv-chip warn">확인 대기 · ${esc(C.RV_HELD[r.held]||"")}</span>`:r.hidden?'<span class="rv-chip">숨김</span>':'<span class="rv-chip ok">보이는 중</span>')}
  function card(r){const p=findP(r.productId);return`<article class="rv-item adm" data-id="${esc(r.id)}">
    <div class="rv-head">${starsHTML(r.rating)}<b>${p?`<a href="products.html#${esc(p.id)}" target="_blank" rel="noopener">${esc(p.name)}</a>`:"(지운 상품)"}</b>${chip(r)}<span class="hint">${esc(r.nick)}${r.loginId?` (${esc(r.loginId)})`:""} · ${day(r.at)}</span></div>
    <p class="rv-text">${esc(r.text)}</p>
    ${r.reply?`<div class="rv-reply"><b>헤이시 답글 · ${day(r.reply.at)}</b><p>${esc(r.reply.text)}</p></div>`:""}
    <div class="rv-replybox" hidden><textarea rows="2" maxlength="${C.RV_REPLY_MAX}" aria-label="답글">${r.reply?esc(r.reply.text):""}</textarea><div class="tools"><button type="button" class="pill sm" data-a="replySave">답글 저장</button>${r.reply?'<button type="button" class="pill sm" data-a="replyDel">답글 지우기</button>':""}</div></div>
    <div class="tools"><button type="button" class="pill sm" data-a="reply">${r.reply?"답글 고치기":"답글 쓰기"}</button>
      ${r.held?'<button type="button" class="pill sm" data-a="approve">확인했어요 · 보이기</button>':r.hidden?'<button type="button" class="pill sm" data-a="show">다시 보이기</button>':'<button type="button" class="pill sm" data-a="hide">숨기기</button>'}
      <button type="button" class="pill sm" data-a="del">지우기</button></div></article>`}
  function paint(){
    const n=k=>all.filter(F[k][1]).length,ql=q.toLowerCase();
    const list=all.filter(F[filter][1]).filter(r=>!ql||(r.text+" "+r.nick+" "+r.loginId+" "+((findP(r.productId)||{}).name||"")).toLowerCase().includes(ql));
    const s=C.reviewStats(all);
    adminSlot.innerHTML=`<dl class="th-stats rv-kpi"><div><dt>전체 리뷰</dt><dd>${s.count}</dd></div><div><dt>평균 별점</dt><dd>${s.count?s.avg.toFixed(1):"-"}</dd></div><div class="${n("held")?"wait":""}"><dt>확인 대기</dt><dd>${n("held")}</dd></div><div class="${n("noreply")?"wait":""}"><dt>답글 없는 불만</dt><dd>${n("noreply")}</dd></div><div><dt>숨김</dt><dd>${n("hidden")}</dd></div></dl>
    <div class="rv-admbar"><nav class="chips" aria-label="리뷰 고르기">${Object.entries(F).map(([k,[l]])=>`<button type="button" class="pill" data-f="${k}" aria-pressed="${filter===k}">${l} ${n(k)}</button>`).join("")}</nav>
      <input type="search" class="pill" placeholder="상품명·내용·닉네임 검색" aria-label="리뷰 검색" value="${esc(q)}" data-q><a class="pill" href="${pageHref("reviewai")}">리뷰 분석 보기</a><button type="button" class="pill" data-reload>새로 고침</button></div>
    <div class="rv-demo"><span class="hint">시험용: 손님 리뷰가 없어도 리뷰 화면과 리뷰 분석을 볼 수 있게 가짜 리뷰 ${C.DEMO_REVIEWS.length}개를 넣어요. 손님이 쓴 리뷰는 그대로예요.</span>
      <button type="button" class="pill sm" data-demo="1">${n("demo")?"예시 리뷰 다시 넣기":"연습용 예시 리뷰 넣기"}</button>${n("demo")?`<button type="button" class="pill sm" data-demo="0">예시 리뷰 ${n("demo")}개 지우기</button>`:""}</div>
    <p class="inbox-status" data-st role="status">${USE_SERVER?"":"파일로 열어서 이 브라우저에 저장된 리뷰만 보여요. 모든 손님의 리뷰는 서버로 열었을 때 보여요."}</p>
    <div class="rv-list wide">${list.length?list.map(card).join(""):'<p class="rv-empty">해당하는 리뷰가 없어요.</p>'}</div>`;
    adminSlot.querySelectorAll("[data-f]").forEach(b=>b.onclick=()=>{filter=b.dataset.f;paint()});
    const qi=adminSlot.querySelector("[data-q]");qi.oninput=()=>{q=qi.value;clearTimeout(qi._t);qi._t=setTimeout(()=>{paint();const x=adminSlot.querySelector("[data-q]");x.focus();x.setSelectionRange(x.value.length,x.value.length)},250)};
    adminSlot.querySelector("[data-reload]").onclick=load;
    adminSlot.querySelectorAll("[data-demo]").forEach(b=>b.onclick=async()=>{const add=b.dataset.demo==="1";b.disabled=true;
      try{const r=await API.adminDemo({add});toast(add?`연습용 예시 리뷰 ${r.demo}개를 넣었어요`:"예시 리뷰를 지웠어요");if(!add&&filter==="demo")filter="all";load()}catch(e){toast(errText(e));b.disabled=false}});
    adminSlot.querySelectorAll(".rv-item.adm").forEach(el=>{
      const id=el.dataset.id,r=all.find(x=>x.id===id);
      const upd=async(body,msg)=>{try{const o=await API.adminUpdate(Object.assign({id},body));Object.assign(r,o.review);toast(msg);paint()}catch(e){toast(errText(e))}};
      el.querySelectorAll("[data-a]").forEach(b=>b.onclick=async()=>{const a=b.dataset.a;
        if(a==="reply"){const bx=el.querySelector(".rv-replybox");bx.hidden=!bx.hidden;if(!bx.hidden)bx.querySelector("textarea").focus()}
        else if(a==="replySave"){const t=el.querySelector(".rv-replybox textarea").value.trim();if(!t){toast("답글을 써 주세요");return}upd({reply:t},"답글을 저장했어요")}
        else if(a==="replyDel")upd({reply:""},"답글을 지웠어요");
        else if(a==="approve")upd({approve:true},"확인했어요. 이제 손님에게 보여요");
        else if(a==="show")upd({hidden:false},"다시 보이게 했어요");
        else if(a==="hide")upd({hidden:true},"리뷰를 숨겼어요");
        else if(a==="del"){if(!b.dataset.sure){b.dataset.sure="1";b.textContent="한 번 더 누르면 지워져요";b.classList.add("warn");return}
          try{await API.adminDelete({id});all=all.filter(x=>x.id!==id);toast("리뷰를 지웠어요");paint()}catch(e){toast(errText(e))}}
      });
    });
  }
  load();
})();

/* ---------- 4) 관리자: 리뷰 분석 에이전트 (admin.html#reviewai) ---------- */
if($("raReport"))(()=>{
  let A=null,ai=null,sample=null;
  const st=t=>{$("raStatus").textContent=t};
  const go=k=>k&&typeof pageHref==="function"&&ADM_TAB[k]?pageHref(k):"";
  async function run(){
    st("리뷰를 분석하는 중이에요…");$("raDl").disabled=true;ai=null;$("raAiNote").textContent="";
    try{A=await API.analyze({days:+$("raDays").value})}catch(e){st(errText(e));return}
    st(A.total?`${day(A.generatedAt)} 기준 · ${A.days?`최근 ${A.days}일`:"전체 기간"} 리뷰 ${A.total}개를 분석했어요.${USE_SERVER?"":" (파일로 열어서 이 브라우저의 리뷰만 분석했어요)"}`:"분석할 리뷰가 아직 없어요. 손님이 리뷰를 남기면 여기서 요약해 드려요.");
    $("raDl").disabled=!A.total;$("raAiBox").hidden=!A.total;render();
    $("raDemo").hidden=!!A.total&&!A.demo;$("raDemo").textContent=A.demo?`예시 리뷰 ${A.demo}개 지우기`:"연습용 예시 리뷰 넣고 분석하기";$("raDemo").dataset.add=A.demo?"0":"1";
  }
  const pct=(a,b)=>b?Math.round(a/b*100):0;
  function render(){
    const box=$("raReport");if(!A.total){box.innerHTML="";return}
    const pa=id=>ai&&ai.products[id]||null;
    const maxD=Math.max(1,...A.dist);
    box.innerHTML=`
    ${A.demo?`<p class="rv-note">연습용 예시 리뷰 ${A.demo}개가 들어 있어요. 실제 손님 리뷰가 아니니 발표·운영 전에 지워 주세요.</p>`:""}
    ${A.small?'<p class="rv-note">리뷰가 10개보다 적어서 경향이 바뀔 수 있어요. 숫자는 참고용으로 봐 주세요.</p>':""}
    ${ai&&ai.headline?`<div class="rv-ai-head"><b>AI 요약</b><p>${esc(ai.headline)}</p></div>`:""}
    <dl class="th-stats rv-kpi"><div><dt>리뷰</dt><dd>${A.total}</dd></div><div><dt>평균 별점</dt><dd>${A.avg.toFixed(1)}</dd></div><div><dt>최근 7일</dt><dd>${A.recent7}</dd></div><div class="${A.low?"wait":""}"><dt>불만(1~2점)</dt><dd>${A.low}</dd></div><div class="${A.held?"wait":""}"><dt>확인 대기</dt><dd>${A.held}</dd></div><div><dt>답글 단 리뷰</dt><dd>${pct(A.replied,A.total)}%</dd></div></dl>
    <section class="asec"><h2>먼저 할 일</h2><p class="hint">리뷰 분석 에이전트가 제안해요. 바꾸는 일은 사장님이 정해요.</p>
      <ol class="rv-actions">${(ai&&ai.actions.length?ai.actions.map(x=>({who:"AI 제안",what:x.what,why:x.why})):A.actions).map(x=>`<li><span class="rv-chip">${esc(x.who)}</span><b>${esc(x.what)}</b><p class="hint">${esc(x.why)}</p>${go(x.go)?`<a class="linkbtn" href="${go(x.go)}">바로 가기</a>`:""}</li>`).join("")||'<li class="hint">지금 바로 할 일은 없어요.</li>'}</ol></section>
    <section class="asec"><h2>별점 분포</h2><ul class="rv-dist wide">${[5,4,3,2,1].map(n=>`<li><span>${n}점</span><span class="bar"><i style="width:${Math.round(A.dist[n-1]/maxD*100)}%"></i></span><span class="hint">${A.dist[n-1]}개 (${pct(A.dist[n-1],A.total)}%)</span></li>`).join("")}</ul></section>
    <section class="asec"><h2>자주 나온 이야기</h2><p class="hint">리뷰 문장을 배송·포장·품질·크기·가격·디자인·선물로 묶어 좋다는 말과 아쉽다는 말을 셌어요.</p>
      <div class="scroll"><table class="stack"><thead><tr><th>주제</th><th class="num">언급</th><th class="num">좋음</th><th class="num">아쉬움</th><th>아쉬운 리뷰 예시</th></tr></thead><tbody>
      ${A.topics.map(t=>`<tr><td data-l="주제"><b>${esc(t.label)}</b></td><td class="num" data-l="언급">${t.count}</td><td class="num" data-l="좋음">${t.pos}</td><td class="num" data-l="아쉬움">${t.neg?`<b class="rv-neg">${t.neg}</b>`:0}</td><td data-l="예시">${t.negExamples.map(x=>`“${esc(x)}”`).join("<br>")||'<span class="hint">-</span>'}</td></tr>`).join("")||'<tr><td colspan="5" class="hint">주제로 묶을 말이 아직 없어요.</td></tr>'}</tbody></table></div></section>
    <section class="asec"><h2>상품별 요약</h2>
      <div class="scroll"><table class="stack"><thead><tr><th>상품</th><th class="num">리뷰</th><th class="num">평균</th><th>좋은 점</th><th>아쉬운 점</th></tr></thead><tbody>
      ${A.products.map(p=>{const x=pa(p.id);return`<tr><td data-l="상품"><a href="products.html#${esc(p.id)}" target="_blank" rel="noopener">${esc(p.name)}</a><div class="hint">${esc(p.character)}</div></td><td class="num" data-l="리뷰">${p.count}</td><td class="num" data-l="평균">${p.avg.toFixed(1)}</td><td data-l="좋은 점">${esc(x&&x.good||p.good||"-")}</td><td data-l="아쉬운 점">${esc(x&&x.bad||p.bad||"-")}</td></tr>`}).join("")}</tbody></table></div>
      ${A.noReview?`<p class="hint">리뷰가 아직 없는 상품: ${A.noReview}개 (전체 ${A.productCount}개)</p>`:""}</section>
    <div class="rv-two">
      <section class="asec"><h2>배너 후보</h2><p class="hint">리뷰 2개 이상, 평균 4.5점 이상</p>${A.banner.length?`<ul class="rv-mini">${A.banner.map(p=>`<li><b>${esc(p.name)}</b> <span class="hint">평균 ${p.avg.toFixed(1)} · ${p.count}개${p.good?" · "+esc(p.good):""}</span></li>`).join("")}</ul><a class="pill sm" href="${go("banner")}">배너 설정으로</a>`:'<p class="hint">아직 조건에 맞는 상품이 없어요.</p>'}</section>
      <section class="asec"><h2>점검할 상품</h2><p class="hint">리뷰 2개 이상, 평균 3점 이하</p>${A.watch.length?`<ul class="rv-mini">${A.watch.map(p=>`<li><b>${esc(p.name)}</b> <span class="hint">평균 ${p.avg.toFixed(1)} · 낮은 별점 ${p.low}개${p.bad?" · "+esc(p.bad):""}</span></li>`).join("")}</ul><a class="pill sm" href="${go("manage")}">상품 관리로</a>`:'<p class="hint">별점이 낮은 상품이 없어요.</p>'}</section>
    </div>
    <section class="asec"><h2>먼저 볼 리뷰</h2><p class="hint">별점 1~2점, 파손·불량·배송 문제 언급, 확인 대기 리뷰예요.</p>
      ${A.alerts.length?`<ul class="rv-alerts">${A.alerts.map(a=>`<li>${starsHTML(a.rating)} <b>${esc(a.name)}</b> <span class="hint">${day(a.at)}</span> ${a.reasons.map(x=>`<span class="rv-chip warn">${esc(x)}</span>`).join("")}${a.replied?'<span class="rv-chip ok">답글 있음</span>':""}<p>${esc(a.text)}</p></li>`).join("")}</ul><a class="pill sm" href="${go("reviews")}">리뷰 관리에서 답글·확인하기</a>`:'<p class="hint">먼저 볼 리뷰가 없어요.</p>'}</section>`;
  }
  /* AI에게는 계산된 집계와 짧은 리뷰 예시만 보내요 (닉네임·아이디·확인 대기 리뷰 내용은 보내지 않음) */
  const summaryFor=a=>({total:a.total,avg:a.avg,dist:a.dist,recent7:a.recent7,low:a.low,held:a.held,period:a.days?`최근 ${a.days}일`:"전체",
    topics:a.topics.map(t=>({topic:t.label,count:t.count,good:t.pos,bad:t.neg,badExamples:t.negExamples})),
    products:a.products.slice(0,20).map(p=>({id:p.id,name:p.name,character:p.character,count:p.count,avg:p.avg,good:p.good,bad:p.bad,samples:p.samples})),
    bannerCandidates:a.banner.map(p=>p.name),watch:a.watch.map(p=>p.name),noReview:a.noReview,ruleActions:a.actions.map(x=>x.what)});
  const rules=s=>`너는 굿즈 쇼핑몰 '헤이시 HSYH'의 리뷰 분석 에이전트야. 아래 JSON은 코드가 계산한 리뷰 집계야.
규칙:
- 숫자(개수·평균·비율)는 집계에 있는 값만 그대로 써. 새 숫자를 만들거나 바꾸지 마.
- 집계와 예시 문장에 없는 사실은 지어내지 마. 손님 이름·아이디·연락처는 쓰지 마.
- products의 id는 집계에 있는 id만 써.
- 말투는 사장님에게 보고하는 존댓말, 짧고 구체적으로.
답은 JSON 하나만:
{"headline":"전체 상황 한두 문장","products":[{"id":"상품 id","good":"좋은 점 한 줄(35자 안팎, 없으면 빈 문자열)","bad":"아쉬운 점 한 줄(35자 안팎, 없으면 빈 문자열)"}],"actions":[{"what":"할 일","why":"근거가 된 집계 숫자"}]}
actions는 3~5개, 중요한 것부터.
집계(JSON): ${JSON.stringify(s)}`;
  function cleanAI(r,a){
    if(!r||typeof r!=="object")return null;
    const s=(v,n)=>typeof v==="string"?v.replace(/\s+/g," ").trim().slice(0,n):"";
    const ids=new Set(a.products.map(p=>p.id)),products={};
    (Array.isArray(r.products)?r.products:[]).forEach(p=>{if(p&&ids.has(p.id))products[p.id]={good:s(p.good,70),bad:s(p.bad,70)}});
    const actions=(Array.isArray(r.actions)?r.actions:[]).map(x=>x&&{what:s(x.what,120),why:s(x.why,200)}).filter(x=>x&&x.what).slice(0,6);
    const headline=s(r.headline,300);
    return headline||actions.length||Object.keys(products).length?{headline,products,actions}:null;
  }
  $("raAiBtn").onclick=async()=>{
    if(!A||!A.total)return;
    sample=sample||(typeof HSAI!=="undefined"?await HSAI.get():null);
    if(!sample||HSAI.off){$("raAiNote").textContent="AI에 연결되지 않아 규칙으로 만든 요약을 보여 드려요. 로컬 서버로 열었다면 gift-ai-agent/gift-ai.env의 AI 설정을 확인해 주세요.";return}
    const b=$("raAiBtn");b.disabled=true;b.textContent="AI가 정리하는 중…";$("raAiNote").textContent="";
    try{const r=await sample.json(rules(summaryFor(A)),{modelTier:"default",cache:false});const c=cleanAI(r,A);if(!c)throw{code:"bad"};ai=c;render();$("raAiNote").textContent="AI가 다듬은 요약으로 바꿨어요. 숫자는 그대로예요. 보고서에도 반영돼요."}
    catch(e){$("raAiNote").textContent=e&&e.code==="bad"?"AI 답을 읽지 못했어요. 다시 눌러 주세요.":HSAI.errText(e)}
    b.disabled=false;b.textContent="AI로 요약 다시 다듬기";
  };
  function md(){
    const a=A,pa=id=>ai&&ai.products[id]||{};
    let m=`# 헤이시 HSYH 리뷰 분석 보고서\n\n- 기준: ${day(a.generatedAt)} · ${a.days?`최근 ${a.days}일`:"전체 기간"}\n- 리뷰 ${a.total}개 · 평균 ${a.avg.toFixed(1)}점 · 최근 7일 ${a.recent7}개 · 불만(1~2점) ${a.low}개 · 확인 대기 ${a.held}개\n`;
    if(a.demo)m+=`- 연습용 예시 리뷰 ${a.demo}개가 들어 있어요 (실제 손님 리뷰 아님).\n`;
    if(a.small)m+="- 리뷰가 10개보다 적어 참고용이에요.\n";
    if(ai&&ai.headline)m+=`\n> ${ai.headline}\n`;
    m+=`\n## 1. 먼저 할 일\n`+(ai&&ai.actions.length?ai.actions.map((x,i)=>`${i+1}. **${x.what}** — ${x.why}`):a.actions.map((x,i)=>`${i+1}. **${x.what}** (${x.who}) — ${x.why}`)).join("\n")+"\n";
    m+=`\n## 2. 별점 분포\n| 별점 | 개수 |\n|---|---|\n`+[5,4,3,2,1].map(n=>`| ${n}점 | ${a.dist[n-1]} |`).join("\n")+"\n";
    m+=`\n## 3. 자주 나온 이야기\n| 주제 | 언급 | 좋음 | 아쉬움 |\n|---|---|---|---|\n`+a.topics.map(t=>`| ${t.label} | ${t.count} | ${t.pos} | ${t.neg} |`).join("\n")+"\n";
    m+=`\n## 4. 상품별 요약\n| 상품 | 리뷰 | 평균 | 좋은 점 | 아쉬운 점 |\n|---|---|---|---|---|\n`+a.products.map(p=>`| ${p.name} | ${p.count} | ${p.avg.toFixed(1)} | ${pa(p.id).good||p.good||"-"} | ${pa(p.id).bad||p.bad||"-"} |`).join("\n")+"\n";
    m+=`\n## 5. 배너 후보 / 점검할 상품\n- 배너 후보: ${a.banner.map(p=>`${p.name}(평균 ${p.avg}, ${p.count}개)`).join(", ")||"없음"}\n- 점검할 상품: ${a.watch.map(p=>`${p.name}(평균 ${p.avg}, ${p.count}개)`).join(", ")||"없음"}\n`;
    m+=`\n## 6. 먼저 볼 리뷰\n`+(a.alerts.map(x=>`- ${x.rating}점 · ${x.name} · ${day(x.at)} · ${x.reasons.join(", ")}${x.replied?" · 답글 있음":""}`).join("\n")||"없음")+"\n";
    m+=`\n---\n숫자는 js/core.js의 analyzeReviews가 계산했고, ${ai?"문장은 AI가 다듬었어요.":"문장은 규칙으로 만들었어요."} 닉네임·아이디는 넣지 않았어요.\n`;
    return m;
  }
  $("raDl").onclick=()=>{const blob=new Blob([md()],{type:"text/markdown;charset=utf-8"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=`review-analysis-${day(Date.now()).replace(/\./g,"")}.md`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
  $("raDays").onchange=run;$("raRun").onclick=run;
  $("raDemo").onclick=async()=>{const add=$("raDemo").dataset.add==="1",b=$("raDemo");b.disabled=true;
    try{const r=await API.adminDemo({add});toast(add?`연습용 예시 리뷰 ${r.demo}개를 넣었어요`:"예시 리뷰를 지웠어요");await run()}catch(e){st(errText(e))}b.disabled=false};
  run();
})();
})();
