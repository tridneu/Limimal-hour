// The page itself: one button to begin, a loading line, and short messages. Everything else happens inside the world.
const $=s=>document.querySelector(s),el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
export class UI{
  constructor(){$('#vr').onclick=()=>this.onStart?.(true);$('#flat').onclick=()=>this.onStart?.(false)}
  blocked(){document.body.classList.add('blocked');$('#start').hidden=true;$('#phone').hidden=false}
  ready(xr){$('#wait').hidden=true;$('#vr').hidden=!xr;$('#flat').hidden=false;$('#flat').className=xr?'':'primary';$('#hint').hidden=xr;this.xr=xr}
  play(vr){document.body.classList.add('playing');this.locked(true)}
  home(){document.body.classList.remove('playing');this.aim(-1)}
  locked(v){$('#click').hidden=v||!document.body.classList.contains('playing')}
  typing(v){$('#type').hidden=!v}
  // -1 hidden, 0 dot, 1 something can be used, 2 pointer
  aim(s,p=0){if(s===this.s&&Math.abs(p-(this.p||0))<.01)return;this.s=s;this.p=p;const a=$('#aim');a.hidden=s<0;a.dataset.s=s;a.style.setProperty('--p',p)}
  loading(L,k,t){const e=$('#load');if(!L||!document.body.classList.contains('playing')){e.hidden=true;return}e.hidden=false;$('#ln').textContent=L.n<0?'':'Level '+L.n;$('#lt').textContent=L.t;$('#lb').style.transform=`scaleX(${k})`}
  card(l){const c=$('#card');c.innerHTML='';c.append(el('small',null,'Level '+l.n),el('strong',null,l.t));c.classList.remove('on');void c.offsetWidth;c.classList.add('on')}
  hurt(h){if(h!==this._h){this._h=h;document.body.classList.toggle('hurt',!!h)}}
  toast(t,s=3.5){const e=el('div','toast',t);$('#toasts').append(e);while($('#toasts').children.length>4)$('#toasts').firstChild.remove();setTimeout(()=>e.remove(),s*1000)}
}
