(function(){
'use strict';
if(!Object.hasOwn)Object.hasOwn=function(o,p){return Object.prototype.hasOwnProperty.call(o,p)};
if(!Array.prototype.at)Object.defineProperty(Array.prototype,'at',{value:function(i){i=Math.trunc(Number(i)||0);if(i<0)i+=this.length;return i>=0&&i<this.length?this[i]:undefined},configurable:true,writable:true});
if(!String.prototype.replaceAll)Object.defineProperty(String.prototype,'replaceAll',{value:function(a,b){if(a instanceof RegExp){if(!a.global)throw TypeError('global regex required');return this.replace(a,b)}return this.replace(new RegExp(String(a).replace(/[.*+?^$${}()|[\]\\]/g,'\\$&'),'g'),b)},configurable:true,writable:true});
function message(text){var e=document.getElementById('u6bootmsg');if(e&&!window.u6bootDone)e.textContent=text}
window.addEventListener('error',function(e){message('تعذر تشغيل التطبيق. افتح الرابط في Safari مباشرة أو أعد المحاولة. '+(e.message||''))});
window.addEventListener('unhandledrejection',function(e){message('تعذر إكمال بدء التشغيل. '+String(e.reason&&e.reason.message||''))});
setTimeout(function(){message('استغرق فتح التطبيق وقتًا أطول من المعتاد. أغلق نوافذ آمالنا الأخرى، وتأكد من استخدام Safari العادي وليس التصفح الخاص، ثم أعد المحاولة.')},12000);
})();