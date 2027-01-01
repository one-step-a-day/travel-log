// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea
// Fork addition for the bag statistics report: the plaque filter and back-to-top
// button, plus branch grouping, 30-day hover lines, the item trend dialog and
// the followed-items dock, all driven by the embedded base64 payload.

/**
 * Inline script of the exported HTML report. Reads `RPT_DATA` (base64 UTF-8
 * JSON) when present. Kept free of `${`, double braces and `</script>` so the
 * backend's placeholder pass and the HTML parser both leave it untouched.
 */
export const REPORT_SCRIPT = `
(function(){
  var cards=[].slice.call(document.querySelectorAll('.card'));
  var secs=[].slice.call(document.querySelectorAll('.csec'));
  var branches=[].slice.call(document.querySelectorAll('.cbranch'));
  var btns=[].slice.call(document.querySelectorAll('.stats button'));
  function visibleCount(root){
    var inner=[].slice.call(root.querySelectorAll('.card'));
    var n=0;
    for(var i=0;i<inner.length;i++) if(!inner[i].classList.contains('hide')) n++;
    return n;
  }
  function refresh(){
    branches.forEach(function(b){ b.style.display=visibleCount(b)?'':'none'; });
    secs.forEach(function(s){ s.style.display=visibleCount(s)?'':'none'; });
  }
  btns.forEach(function(b){
    b.addEventListener('click',function(){
      btns.forEach(function(x){x.classList.remove('on');x.setAttribute('aria-pressed','false')});
      b.classList.add('on');b.setAttribute('aria-pressed','true');
      var f=b.getAttribute('data-f');
      cards.forEach(function(c){
        var match=f==='all'||(f==='full'?c.getAttribute('data-b')==='1':c.getAttribute('data-f')===f);
        c.classList.toggle('hide', !match);
      });
      refresh();
    });
  });
  var top=document.getElementById('top');
  if(top && typeof window!=='undefined'){
    window.addEventListener('scroll',function(){top.classList.toggle('show',window.scrollY>500)},{passive:true});
    top.addEventListener('click',function(){window.scrollTo({top:0,behavior:'smooth'})});
  }
  [].slice.call(document.querySelectorAll('.ev-more')).forEach(function(btn){
    btn.addEventListener('click',function(){
      var row=btn.closest('.ev-r');
      var d=row?row.nextElementSibling:null;
      if(!d||!d.classList.contains('ev-d')) return;
      var c=d.hasAttribute('hidden');
      if(c){ d.removeAttribute('hidden'); btn.textContent=btn.getAttribute('data-close')||''; }
      else { d.setAttribute('hidden',''); btn.textContent=btn.getAttribute('data-more')||''; }
      btn.setAttribute('aria-expanded',c?'true':'false');
    });
  });
  [].slice.call(document.querySelectorAll('.ev-fold')).forEach(function(btn){
    btn.addEventListener('click',function(){
      var r=btn.closest('.ev-v');
      if(!r) return;
      var c=r.classList.toggle('ev-cut');
      btn.textContent=(c?btn.getAttribute('data-more'):btn.getAttribute('data-less'))||'';
      btn.setAttribute('aria-expanded',c?'false':'true');
    });
  });

  var DATA=null;
  try{
    var encoded=typeof RPT_DATA==='string'?RPT_DATA:'';
    if(encoded){
      var bin=atob(encoded);
      var bytes=new Uint8Array(bin.length);
      for(var bi=0;bi<bin.length;bi++) bytes[bi]=bin.charCodeAt(bi);
      DATA=JSON.parse(new TextDecoder().decode(bytes));
    }
  }catch(err){ DATA=null; }
  if(!DATA || !DATA.items) return;

  var L=DATA.labels||{};
  var ITEMS=DATA.items;
  var PIN_SVG=DATA.pinSvg||'';
  var NOW=DATA.now||Date.now();
  var DAY=86400000, PW=600, PH=150, STRIP=60;
  var tip=document.getElementById('rpt-tip');
  var mask=document.getElementById('rpt-mask');
  var modalBody=document.getElementById('rpt-modal-body');
  var dock=document.getElementById('rpt-pins');

  function esc(s){
    return String(s===null||s===undefined?'':s)
      .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function pad2(n){ return n<10?'0'+n:String(n); }
  function monthDay(ms){ var d=new Date(ms); return pad2(d.getMonth()+1)+'-'+pad2(d.getDate()); }
  function bucketLabel(at,mode){
    var d=new Date(at);
    if(mode==='day') return monthDay(at);
    return monthDay(at)+' '+pad2(d.getHours())+':'+pad2(d.getMinutes());
  }
  function grouped(n){
    var neg=n<0;
    var s=String(Math.abs(Math.trunc(n)));
    var out='';
    for(var i=0;i<s.length;i++){
      if(i>0 && (s.length-i)%3===0) out+=',';
      out+=s.charAt(i);
    }
    return (neg?'-':'')+out;
  }
  function signed(n){
    if(n===0) return '0';
    return (n>0?'+':'-')+grouped(Math.abs(n));
  }
  function numStr(v){
    var s=String(v);
    var dot=s.indexOf('.');
    var intPart=dot===-1?s:s.slice(0,dot);
    var frac=dot===-1?'':s.slice(dot);
    var neg=intPart.charAt(0)==='-';
    var d=neg?intPart.slice(1):intPart;
    var g='';
    for(var i=0;i<d.length;i++){
      if(i>0 && (d.length-i)%3===0) g+=',';
      g+=d.charAt(i);
    }
    return (neg?'-':'')+g+frac;
  }
  function inUnitLabel(n,unit,more){
    var size=unit[0], name=unit[1];
    var digits=(Math.abs(n/size)<100?1:0)+more;
    var pow=Math.pow(10,digits);
    var value=Math.round((n*pow)/size)/pow;
    return { size:Math.abs(value)*size, label:numStr(value)+name };
  }
  function amount(n,more){
    if(Math.abs(n)<10000) return numStr(Math.round(n));
    var units=[[1e8,L.yi||'亿'],[1e4,L.wan||'万']];
    var at=-1;
    for(var i=0;i<units.length;i++) if(Math.abs(n)>=units[i][0]){ at=i; break; }
    var unit=at===-1?[1,'']:units[at];
    var written=inUnitLabel(n,unit,more);
    var next=at>0?units[at-1]:null;
    if(next && written.size>=next[0]) written=inUnitLabel(n,next,more);
    return written.label;
  }
  function amounts(values){
    var written=values.map(function(n){ return amount(n,0); });
    for(var more=1;more<=3;more++){
      var uniq=[];
      written.forEach(function(w){ if(uniq.indexOf(w)===-1) uniq.push(w); });
      if(uniq.length>=values.length) break;
      written=values.map(function(n){ return amount(n,more); });
    }
    return written;
  }

  function floorDay(ms){ var d=new Date(ms); d.setHours(0,0,0,0); return d.getTime(); }
  function shiftDay(ms,n){ var d=new Date(ms); d.setDate(d.getDate()+n); return d.getTime(); }
  function bucketsOf(rawPoints,mode,range,now){
    var pts=(rawPoints||[]).map(function(p){ return { at:p[0], value:p[1] }; });
    pts.sort(function(a,b){ return a.at-b.at; });
    var clean=[];
    for(var i=0;i<pts.length;i++){
      if(i+1<pts.length && pts[i+1].at===pts[i].at) continue;
      clean.push(pts[i]);
    }
    if(!clean.length) return [];
    if(mode==='snapshot'){
      var from=range==='all'?-Infinity:now-range*DAY;
      var out=[];
      for(var s=0;s<clean.length;s++){
        var p=clean[s];
        if(p.at<from) continue;
        out.push({ at:p.at, value:p.value, delta:s>0?p.value-clean[s-1].value:0 });
      }
      return out;
    }
    var last=clean[clean.length-1];
    var end=floorDay(Math.max(now,last.at));
    var start=floorDay(clean[0].at);
    if(range!=='all') start=Math.max(start,shiftDay(end,1-range));
    var cursor=0;
    while(cursor<clean.length && clean[cursor].at<start) cursor++;
    var value=cursor>0?clean[cursor-1].value:undefined;
    var buckets=[];
    for(var at=start;at<=end;at=shiftDay(at,1)){
      var until=shiftDay(at,1);
      var before=value;
      while(cursor<clean.length && clean[cursor].at<until){
        value=clean[cursor].value;
        cursor++;
      }
      if(value!==undefined) buckets.push({ at:at, value:value, delta:before===undefined?0:value-before });
    }
    return buckets;
  }
  function round1(n){ return Math.round(n*10)/10; }
  function plotOf(buckets){
    var values=buckets.map(function(b){ return b.value; });
    var min=Math.min.apply(null,values), max=Math.max.apply(null,values);
    var padding=(max-min)*0.1 || Math.max(max*0.05,1);
    var low=Math.max(0,min-padding), high=max+padding;
    var n=buckets.length;
    function x(i){ return n===1?PW/2:(i/(n-1))*PW; }
    function y(v){ return PH-((v-low)/(high-low))*PH; }
    var line='M0 '+round1(y(values.length?values[0]:low));
    if(n===1) line+=' H'+PW;
    else for(var i=1;i<n;i++) line+=' H'+round1(x(i))+' V'+round1(y(values[i]));
    var ticks=[];
    for(var k=0;k<4;k++) ticks.push(high-((high-low)*k)/3);
    return {
      line:line,
      area:line+' V'+PH+' H0 Z',
      ticks:ticks,
      point:function(i){ return { x:x(i)/PW, y:y(values[i]===undefined?low:values[i])/PH }; }
    };
  }
  function barsOf(buckets){
    var gain=0, loss=0;
    for(var i=0;i<buckets.length;i++){
      var d=buckets[i].delta;
      if(d>gain) gain=d;
      if(-d>loss) loss=-d;
    }
    var zero=loss===0?1:Math.max(gain/(gain+loss),2/3);
    var bars=buckets.map(function(b){
      if(b.delta<0) return { top:zero, height:(-b.delta/loss)*(1-zero), loss:true };
      var h=gain===0?0:(b.delta/gain)*zero;
      return { top:zero-h, height:h, loss:false };
    });
    return { zero:zero, gain:gain, bars:bars };
  }

  var cardByKey={}, iconCache={};
  cards.forEach(function(c){
    var k=c.getAttribute('data-k');
    if(k && Object.prototype.hasOwnProperty.call(ITEMS,k)) cardByKey[k]=c;
  });
  function iconOf(k){
    if(Object.prototype.hasOwnProperty.call(iconCache,k)) return iconCache[k];
    var card=cardByKey[k];
    var ico=card && card.querySelector?card.querySelector('.cico'):null;
    var img=ico && ico.querySelector?ico.querySelector('img'):null;
    var html=img && img.outerHTML?img.outerHTML:'';
    iconCache[k]=html;
    return html;
  }
  function rarityOf(r){
    var n=Math.round(Number(r));
    return n>=1 && n<=5?n:1;
  }
  function closestOf(el,sel){
    var node=el;
    while(node){
      if(node.matches && node.matches(sel)) return node;
      if(node===document.body) break;
      node=node.parentNode;
    }
    return null;
  }

  var pinScope=DATA.reportKey?String(DATA.reportKey):(DATA.uid===null||DATA.uid===undefined?'anon':String(DATA.uid));
  var STORE_KEY='moongazer:rpt:pins:'+pinScope;
  function cleanKeys(list){
    var out=[], seen={};
    (list||[]).forEach(function(k){
      if(typeof k==='string' && Object.prototype.hasOwnProperty.call(ITEMS,k) && !seen[k]){
        seen[k]=true;
        out.push(k);
      }
    });
    return out;
  }
  function loadPins(){
    try{
      if(typeof window!=='undefined' && window.localStorage){
        var saved=window.localStorage.getItem(STORE_KEY);
        if(saved){
          var parsed=JSON.parse(saved);
          if(Array.isArray(parsed)) return cleanKeys(parsed);
        }
      }
    }catch(e){
      // Storage can be unavailable on a local file; use the pins carried by the report.
    }
    return cleanKeys(DATA.initialPins);
  }
  function savePins(){
    try{
      if(typeof window!=='undefined' && window.localStorage){
        window.localStorage.setItem(STORE_KEY,JSON.stringify(pins));
      }
    }catch(e){
      // Pins still work for this viewing session.
    }
  }
  var pins=loadPins();
  var dockFolded=false;
  var curKey=null, curMode='day', curRange=30, hoverIdx=-1;
  var curBuckets=[], curPlot=null, curStrip=null;

  function isPinned(k){ return pins.indexOf(k)!==-1; }
  function togglePin(k){
    if(!Object.prototype.hasOwnProperty.call(ITEMS,k)) return;
    if(isPinned(k)) pins=pins.filter(function(x){ return x!==k; });
    else pins=pins.concat([k]);
    savePins();
    renderPins();
    syncModalPin();
  }

  function sparkHtml(points){
    var b=bucketsOf(points,'day',30,NOW);
    if(b.length<2) return '<span class="rsp-note">'+esc(L.empty)+'</span>';
    var values=b.map(function(x){ return x.value; });
    var hi=0, lo=0;
    for(var i=1;i<values.length;i++){
      if(values[i]>values[hi]) hi=i;
      if(values[i]<values[lo]) lo=i;
    }
    var plot=plotOf(b);
    var labels=amounts([values[hi],values[lo]]);
    var out='<span class="rspark"><svg viewBox="0 0 600 150" preserveAspectRatio="none" aria-hidden="true"><path class="rsp-line" d="'+plot.line+'"/></svg>';
    if(values[hi]!==values[lo]){
      out+=extremeHtml(plot.point(hi),labels[0],true)+extremeHtml(plot.point(lo),labels[1],false);
    }
    return out+'</span>';
  }
  function extremeHtml(pt,label,above){
    var align=pt.x<0.25?'l':pt.x>0.75?'r':'c';
    return '<span class="rsp-dot" style="left:'+(pt.x*100)+'%;top:'+(pt.y*100)+'%"><i></i></span>'+
      '<span class="rsp-lab '+align+(above?' up':' dn')+'" style="top:'+(pt.y*100)+'%">'+esc(label)+'</span>';
  }

  function dockCardHtml(k){
    var it=ITEMS[k];
    var up=it.delta>0;
    return '<div class="rpd-card" data-open="'+esc(k)+'">'+
      '<button type="button" class="rpd-x" data-unpin="'+esc(k)+'" title="'+esc(L.unpin)+'" aria-label="'+esc(L.unpin)+'">'+PIN_SVG+'</button>'+
      '<div class="rpd-top"><span class="ric r'+rarityOf(it.rarity)+'">'+iconOf(k)+'</span>'+
      '<div class="rpd-meta"><div class="rpd-name">'+esc(it.name)+'</div>'+
      '<div class="rpd-num">'+grouped(it.end)+'<i class="'+(up?'up':'down')+'">'+signed(it.delta)+'</i></div></div></div>'+
      '<div class="rpd-sp">'+sparkHtml(it.points)+'</div></div>';
  }

  function renderPins(){
    cards.forEach(function(c){
      var k=c.getAttribute('data-k');
      if(!k || !Object.prototype.hasOwnProperty.call(ITEMS,k)) return;
      var on=isPinned(k);
      c.classList.toggle('pin',on);
      var pb=c.querySelector('.cpin');
      if(pb){
        pb.classList.toggle('on',on);
        pb.setAttribute('aria-pressed',on?'true':'false');
        pb.setAttribute('title',on?L.unpin:L.pin);
        pb.setAttribute('aria-label',on?L.unpin:L.pin);
      }
    });
    if(!dock) return;
    if(pins.length===0){
      dock.innerHTML='';
      dock.hidden=true;
      document.body.classList.remove('rpt-has-dock');
      return;
    }
    var foldTitle=dockFolded?L.pinsUnfold:L.pinsFold;
    var head='<div class="rpd-h"><span class="rpd-title">'+esc(L.pinned)+'<em>'+grouped(pins.length)+esc(L.kindSuffix)+'</em></span>'+
      '<button type="button" class="rpd-fold" data-fold="1" title="'+esc(foldTitle)+'" aria-label="'+esc(foldTitle)+'" aria-expanded="'+(dockFolded?'false':'true')+'">'+(dockFolded?'&#9652;':'&#9662;')+'</button></div>';
    dock.innerHTML=head+(dockFolded?'':'<div class="rpd-list">'+pins.map(dockCardHtml).join('')+'</div>');
    dock.hidden=false;
    document.body.classList.toggle('rpt-has-dock',!dockFolded);
  }

  function summaryHtml(){
    var n=curBuckets.length;
    if(n===0) return '';
    var hovered=hoverIdx>=0 && hoverIdx<n;
    var cur=curBuckets[hovered?hoverIdx:n-1];
    var delta=cur.delta;
    if(!hovered){
      delta=0;
      for(var i=0;i<n;i++) delta+=curBuckets[i].delta;
    }
    var cls=delta>0?'up':delta<0?'dn':'zero';
    return '<span class="rct-lab">'+esc(hovered?bucketLabel(cur.at,curMode):L.latest)+'</span>'+
      '<b class="rct-val">'+grouped(cur.value)+'</b>'+
      '<span class="rct-dlt '+cls+'">'+signed(delta)+(hovered?'':' <em>'+esc(L.inRange)+'</em>')+'</span>';
  }

  function chartHtml(){
    var b=curBuckets, n=b.length, plot=curPlot, strip=curStrip;
    if(!plot || !strip) return '';
    var ticks=amounts(plot.ticks).map(function(t){ return '<span>'+esc(t)+'</span>'; }).join('');
    var lastPt=plot.point(n-1);
    var gap=n<=60?2:n<=120?1:0;
    var bars=strip.bars.map(function(bar,i){
      var op=bar.loss?0.5:1;
      return '<span class="rct-bar '+(bar.loss?'loss':'gain')+'" id="rct-bar-'+i+'" style="margin-top:'+(bar.top*STRIP)+'px;height:'+(bar.height*STRIP)+'px;opacity:'+op+'"></span>';
    }).join('');
    var idxs=[];
    var lastIdx=n-1;
    [0,Math.round(lastIdx/2),lastIdx].forEach(function(v){ if(idxs.indexOf(v)===-1) idxs.push(v); });
    var xl=idxs.map(function(i){ return '<span>'+esc(bucketLabel(b[i].at,curMode))+'</span>'; }).join('');
    var grid='M0 0.5H600M0 50.5H600M0 99.5H600M0 149.5H600';
    return '<div class="rct-h"><h4><i></i>'+esc(L.count)+'</h4><span class="rct-sum" id="rct-sum">'+summaryHtml()+'</span></div>'+
      '<div class="rct-row"><div class="rct-y">'+ticks+'</div>'+
      '<div class="rct-plot" data-plot="1">'+
      '<svg viewBox="0 0 600 150" preserveAspectRatio="none" aria-hidden="true">'+
      '<path class="rct-grid" d="'+grid+'"/><path class="rct-area" d="'+plot.area+'"/><path class="rct-line" d="'+plot.line+'"/></svg>'+
      '<i class="rct-cross" id="rct-cross" style="left:'+(lastPt.x*100)+'%;opacity:0"></i>'+
      '<b class="rct-dot" id="rct-dot" style="left:'+(lastPt.x*100)+'%;top:'+(lastPt.y*PH)+'px"></b></div></div>'+
      '<div class="rct-cl"><span>'+esc(curMode==='day'?L.changeDay:L.changeSnapshot)+'</span><span class="rct-max">'+esc(L.maxPrefix)+signed(strip.gain)+'</span></div>'+
      '<div class="rct-row"><div class="rct-y rct-yb"></div><div class="rct-bcol">'+
      '<div class="rct-bars" data-plot="1" style="column-gap:'+gap+'px">'+
      '<span class="rct-zero" style="top:'+Math.min(strip.zero*STRIP,STRIP-1)+'px"></span>'+bars+'</div>'+
      '<div class="rct-xl">'+xl+'</div></div></div>';
  }

  function pinInner(k){
    var on=isPinned(k);
    return PIN_SVG+'<span>'+esc(on?L.unpin:L.pin)+'</span>';
  }
  function syncModalPin(){
    if(curKey===null || !modalBody) return;
    var btn=document.getElementById('rmd-pin');
    if(btn){
      btn.className='rbtn rpin-b'+(isPinned(curKey)?' on':'');
      btn.setAttribute('aria-pressed',isPinned(curKey)?'true':'false');
      btn.innerHTML=pinInner(curKey);
    }
  }

  function renderModal(){
    if(curKey===null || !modalBody || !Object.prototype.hasOwnProperty.call(ITEMS,curKey)) return;
    var it=ITEMS[curKey];
    var points=it.points||[];
    curBuckets=bucketsOf(points,curMode,curRange,NOW);
    curPlot=curBuckets.length?plotOf(curBuckets):null;
    curStrip=curBuckets.length?barsOf(curBuckets):null;
    hoverIdx=-1;
    var segBtn=function(m){
      return '<button type="button" class="rseg-b'+(curMode===m?' on':'')+'" data-mode="'+m+'">'+esc(L.modes[m])+'</button>';
    };
    var opts=['7','30','90','all'].map(function(r){
      return '<option value="'+r+'"'+(String(curRange)===r?' selected':'')+'>'+esc(L.ranges[r])+'</option>';
    }).join('');
    var chart='';
    if(points.length===0) chart='<p class="rpt-empty">'+esc(L.empty)+'</p>';
    else if(curBuckets.length===0) chart='<p class="rpt-empty">'+esc(L.emptyRange)+'</p>';
    else chart=chartHtml();
    modalBody.innerHTML=
      '<div class="rmd-h"><span class="ric r'+rarityOf(it.rarity)+'">'+iconOf(curKey)+'</span>'+
      '<h3>'+esc(it.name)+'</h3>'+
      '<button type="button" class="rmd-x" data-close="1" aria-label="'+esc(L.close)+'" title="'+esc(L.close)+'">&#215;</button></div>'+
      '<div class="rmd-bar"><div class="rseg">'+segBtn('snapshot')+segBtn('day')+'</div>'+
      '<label class="rsel-lab"><span>'+esc(L.rangeLabel)+'</span><select class="rsel" id="rmd-range">'+opts+'</select></label></div>'+
      chart+
      (DATA.basis?'<p class="rmd-basis">'+esc(DATA.basis)+'</p>':'')+
      '<div class="rmd-foot"><button type="button" class="rbtn rpin-b'+(isPinned(curKey)?' on':'')+'" id="rmd-pin" data-pin-toggle="'+esc(curKey)+'" aria-pressed="'+(isPinned(curKey)?'true':'false')+'">'+pinInner(curKey)+'</button>'+
      '<button type="button" class="rbtn" data-close="1">'+esc(L.close)+'</button></div>';
  }

  function openModal(k){
    if(!Object.prototype.hasOwnProperty.call(ITEMS,k) || !mask) return;
    curKey=k;
    curMode='day';
    curRange=30;
    hideTip();
    renderModal();
    mask.hidden=false;
    if(document.body && document.body.style) document.body.style.overflow='hidden';
    var closeBtn=modalBody?modalBody.querySelector('.rmd-x'):null;
    if(closeBtn && closeBtn.focus) closeBtn.focus();
  }
  function closeModal(){
    curKey=null;
    if(mask) mask.hidden=true;
    if(document.body && document.body.style) document.body.style.overflow='';
  }

  function applyHover(idx){
    if(!curPlot || !curStrip || curBuckets.length===0) return;
    var n=curBuckets.length;
    var next=idx<0?-1:Math.min(Math.max(Math.floor(idx),0),n-1);
    hoverIdx=next;
    var sum=document.getElementById('rct-sum');
    if(sum) sum.innerHTML=summaryHtml();
    var pointIndex=next===-1?n-1:next;
    var pt=curPlot.point(pointIndex);
    var cross=document.getElementById('rct-cross');
    if(cross){
      cross.style.left=(pt.x*100)+'%';
      cross.style.opacity=next===-1?'0':'0.6';
    }
    var dot=document.getElementById('rct-dot');
    if(dot){
      dot.style.left=(pt.x*100)+'%';
      dot.style.top=(pt.y*PH)+'px';
    }
    for(var i=0;i<n;i++){
      var bar=document.getElementById('rct-bar-'+i);
      if(!bar || !curStrip.bars[i]) continue;
      bar.style.opacity=String((curStrip.bars[i].loss?0.5:1)*(next===-1 || next===i?1:0.4));
    }
  }

  function hideTip(){ if(tip) tip.hidden=true; }
  function showTip(k,cardEl){
    if(!tip || !Object.prototype.hasOwnProperty.call(ITEMS,k)) return;
    var it=ITEMS[k];
    tip.innerHTML='<div class="rt-h"><span class="ric r'+rarityOf(it.rarity)+'">'+iconOf(k)+'</span>'+
      '<span class="rt-name">'+esc(it.name)+'</span></div>'+
      '<div class="rt-num"><b>'+grouped(it.end)+'</b><i class="'+(it.delta>0?'up':'down')+'">'+signed(it.delta)+'</i></div>'+
      '<div class="rt-sp">'+sparkHtml(it.points)+'</div>';
    tip.hidden=false;
    if(cardEl.getBoundingClientRect){
      var rect=cardEl.getBoundingClientRect();
      var tw=tip.offsetWidth||250, th=tip.offsetHeight||120;
      var vw=(typeof window!=='undefined' && window.innerWidth)?window.innerWidth:1200;
      var vh=(typeof window!=='undefined' && window.innerHeight)?window.innerHeight:800;
      var left=Math.min(Math.max(rect.left+rect.width/2-tw/2,10),Math.max(10,vw-tw-10));
      var top=rect.bottom+8;
      if(top+th>vh-10) top=Math.max(10,rect.top-th-8);
      tip.style.left=left+'px';
      tip.style.top=top+'px';
    }
  }

  cards.forEach(function(c){
    var k=c.getAttribute('data-k');
    if(!k || !Object.prototype.hasOwnProperty.call(ITEMS,k)) return;
    var pb=c.querySelector('.cpin');
    if(pb){
      pb.addEventListener('click',function(ev){
        if(ev && ev.stopPropagation) ev.stopPropagation();
        togglePin(k);
      });
    }
    c.addEventListener('click',function(){ openModal(k); });
    c.addEventListener('mouseenter',function(){ showTip(k,c); });
    c.addEventListener('mouseleave',hideTip);
    c.addEventListener('focus',function(){ showTip(k,c); });
    c.addEventListener('blur',hideTip);
  });

  if(dock){
    dock.addEventListener('click',function(ev){
      var target=ev?ev.target:null;
      var unpin=closestOf(target,'[data-unpin]');
      if(unpin){ togglePin(unpin.getAttribute('data-unpin')); return; }
      var fold=closestOf(target,'[data-fold]');
      if(fold){ dockFolded=!dockFolded; renderPins(); return; }
      var open=closestOf(target,'[data-open]');
      if(open) openModal(open.getAttribute('data-open'));
    });
  }

  if(modalBody){
    modalBody.addEventListener('click',function(ev){
      var target=ev?ev.target:null;
      if(closestOf(target,'[data-close]')){ closeModal(); return; }
      var m=closestOf(target,'[data-mode]');
      if(m){
        var nm=m.getAttribute('data-mode');
        if((nm==='snapshot' || nm==='day') && nm!==curMode){
          curMode=nm;
          renderModal();
        }
        return;
      }
      if(closestOf(target,'[data-pin-toggle]')) togglePin(curKey);
    });
    modalBody.addEventListener('change',function(ev){
      var target=ev?ev.target:null;
      if(!target || !target.getAttribute || target.getAttribute('id')!=='rmd-range') return;
      var v=target.value || target.getAttribute('value') || '30';
      curRange=v==='all'?'all':(parseInt(v,10)||30);
      renderModal();
    });
    modalBody.addEventListener('mousemove',function(ev){
      if(!ev) return;
      var plotEl=closestOf(ev.target,'[data-plot]');
      if(!plotEl || !curBuckets.length || !plotEl.getBoundingClientRect) return;
      var rect=plotEl.getBoundingClientRect();
      var w=rect.width||1;
      var idx=Math.floor(((ev.clientX-rect.left)/w)*curBuckets.length);
      applyHover(Math.min(Math.max(idx,0),curBuckets.length-1));
    });
    modalBody.addEventListener('mouseout',function(ev){
      if(!ev) return;
      var plotEl=closestOf(ev.target,'[data-plot]');
      if(!plotEl) return;
      if(ev.relatedTarget && closestOf(ev.relatedTarget,'[data-plot]')) return;
      applyHover(-1);
    });
  }
  if(mask) mask.addEventListener('click',function(ev){ if(ev && ev.target===mask) closeModal(); });
  document.addEventListener('keydown',function(ev){
    if(!ev) return;
    if(ev.key==='Escape' || ev.keyCode===27){
      if(curKey!==null) closeModal();
      else hideTip();
    }
  });
  if(typeof window!=='undefined' && window.addEventListener){
    window.addEventListener('scroll',hideTip,{passive:true});
  }

  renderPins();
})();
`
