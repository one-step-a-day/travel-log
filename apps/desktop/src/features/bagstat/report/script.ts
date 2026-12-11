// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea
// Fork addition for the bag statistics report; copied from the report project's
// own stylesheet and script, with its two embedded images left to the backend.

/** The report's card script: the plaque filter, pinning a card and the back-to-top button. */
export const REPORT_SCRIPT = `
(function(){
  var cards=[].slice.call(document.querySelectorAll('.card'));
  var secs=[].slice.call(document.querySelectorAll('.csec'));
  var btns=[].slice.call(document.querySelectorAll('.stats button'));
  function refresh(){
    secs.forEach(function(s){
      var vis=s.querySelectorAll('.card:not(.hide)').length;
      s.style.display=vis?'':'none';
    });
  }
  btns.forEach(function(b){
    b.addEventListener('click',function(){
      btns.forEach(function(x){x.classList.remove('on')});
      b.classList.add('on');
      var f=b.getAttribute('data-f');
      cards.forEach(function(c){
        c.classList.toggle('hide', f!=='all' && c.getAttribute('data-f')!==f);
      });
      refresh();
    });
  });
  cards.forEach(function(c){
    c.addEventListener('click',function(){c.classList.toggle('pin')});
  });
  var top=document.getElementById('top');
  if(top){
    window.addEventListener('scroll',function(){top.classList.toggle('show',window.scrollY>500)},{passive:true});
    top.addEventListener('click',function(){window.scrollTo({top:0,behavior:'smooth'})});
  }
})();
`
