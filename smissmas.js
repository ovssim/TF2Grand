(()=>{
  'use strict';
  const root=document.documentElement, button=document.getElementById('smissmas-toggle');
  if(!button||button.dataset.themeReady==='true')return;
  button.dataset.themeReady='true';
  const lights=document.querySelector('.smissmas-lights'), label=button.parentElement?.querySelector('span');
  const greeting=label?.textContent||'❄ Merry Smissmas!';
  let enabled=true;
  try{enabled=localStorage.getItem('tf2grand-smissmas')!=='off'}catch{}
  let snow=document.getElementById('smissmas-snow');
  function decorations(){
    if(lights&&!lights.childElementCount){
      const colors=['#f6c879','#dd7770','#a0c7a0','#fff0c7'];
      for(let i=0;i<76;i++){const bulb=document.createElement('i');bulb.style.setProperty('--bulb',colors[i%4]);lights.append(bulb);}
    }
    if(!snow){snow=document.createElement('div');snow.id='smissmas-snow';snow.setAttribute('aria-hidden','true');document.body.append(snow);}
    if(!snow.childElementCount){for(let i=0;i<26;i++){const flake=document.createElement('span');for(const [key,value] of Object.entries({x:`${(i*37.17)%100}%`,s:`${2+i%3}px`,o:`${.22+(i%4)*.09}`,d:`${16+i%12}s`,delay:`-${i*1.73}s`}))flake.style.setProperty('--'+key,value);snow.append(flake);}}
  }
  function render(){
    root.classList.toggle('smissmas',enabled);
    root.dataset.visualTheme=enabled?'smissmas':'regular';
    if(enabled)decorations();
    button.textContent=enabled?'Theme: Smissmas ❄':'Theme: Regular';
    button.setAttribute('aria-pressed',String(enabled));
    button.setAttribute('aria-label','Smissmas visual theme');
    button.title=enabled?'Switch to regular theme':'Switch to Smissmas theme';
    if(label)label.textContent=enabled?greeting:'TF2GRAND · Regular theme';
    const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=enabled?'#26382d':'#14171e';
  }
  button.addEventListener('click',()=>{enabled=!enabled;try{localStorage.setItem('tf2grand-smissmas',enabled?'on':'off')}catch{}render();});
  window.addEventListener('storage',e=>{if(e.key==='tf2grand-smissmas'){enabled=e.newValue!=='off';render();}});
  render();
})();
