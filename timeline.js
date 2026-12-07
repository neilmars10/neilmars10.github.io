'use strict';
(() => {
  const monthNumber = value => {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) throw new RangeError('Use a YYYY-MM month.');
    const [year, month] = value.split('-').map(Number);
    return year * 12 + month - 1;
  };
  const monthString = number => `${Math.floor(number / 12)}-${String(number % 12 + 1).padStart(2,'0')}`;
  const clamp = (number, min, max) => Math.min(max, Math.max(min, number));

  function createRange({start='2006-12', now=new Date()}={}) {
    const first = monthNumber(start);
    const current = now.getFullYear() * 12 + now.getMonth();
    if (!Number.isFinite(current) || current < first) throw new RangeError('Today must follow the beginning of the timeline.');
    const max = current - first;
    const bounded = index => clamp(Math.round(index),0,max);
    const monthAt = index => monthString(first + bounded(index));
    const format = (index, long=false) => {
      const absolute = first + bounded(index);
      return new Intl.DateTimeFormat('en-US',{month:long?'long':'short',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(Math.floor(absolute/12),absolute%12,1)));
    };
    return Object.freeze({
      start, max, monthAt,
      indexOf: month => clamp(monthNumber(month)-first,0,max),
      labelAt: index => bounded(index) === max ? 'Today' : format(index),
      fullLabelAt: index => bounded(index) === max ? 'Today, '+now.toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}) : format(index,true),
      currentMonth:monthAt(max)
    });
  }

  function visibleExperiences(experiences, index, range) {
    const selected=clamp(Math.round(index),0,range.max);
    const cutoff = range.monthAt(selected), today = selected === range.max;
    return experiences.filter(experience => experience.date ? experience.date <= cutoff : today);
  }

  function createWheel({viewport,input,items,output,jump,todayButton,range,onChange}) {
    let position=range.max, value=range.max, animation=0, settleTimer=0, drag=null, ignoreClickUntil=0;
    const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
    const labels=Array.from({length:9},()=>{
      const label=document.createElement('span');label.className='date-wheel-month';items.append(label);return label;
    });
    input.min='0';input.max=String(range.max);input.step='1';input.value=String(value);
    jump.min=range.start;jump.max=range.currentMonth;

    function paint() {
      const radius=clamp(viewport.clientWidth*.56,190,350);
      const center=Math.round(position);
      labels.forEach((label,slot)=>{
        const index=center+slot-4, delta=index-position, angle=delta*.52;
        label.hidden=index<0||index>range.max||Math.abs(angle)>Math.PI/2;
        if(label.hidden)return;
        label.dataset.index=String(index);
        label.textContent=range.labelAt(index);
        label.classList.toggle('is-selected',Math.abs(delta)<.5);
        const x=Math.sin(angle)*radius,z=(Math.cos(angle)-1)*radius;
        label.style.transform=`translate3d(calc(-50% + ${x}px), -50%, ${z}px) rotateY(${angle*180/Math.PI}deg)`;
        label.style.opacity=String(Math.pow(Math.max(0,Math.cos(angle)),1.4));
        label.style.zIndex=String(100-Math.round(Math.abs(delta)*10));
      });
    }
    function stop() {cancelAnimationFrame(animation);animation=0;clearTimeout(settleTimer);}
    function move(next,notify=true) {
      position=clamp(next,0,range.max);
      const rounded=Math.round(position),changed=rounded!==value;
      value=rounded;
      input.value=String(value);
      input.setAttribute('aria-valuetext',range.fullLabelAt(value));
      output.textContent=range.fullLabelAt(value);
      // Let someone finish editing the month field while the wheel settles.
      // Replacing its value on animation frames can interrupt native date entry.
      if(document.activeElement!==jump)jump.value=range.monthAt(value);
      todayButton.disabled=value===range.max;
      paint();
      if(changed&&notify)onChange(value);
    }
    function setValue(next,{animate=false,notify=true}={}) {
      stop();
      const target=clamp(Math.round(next),0,range.max);
      if(!animate||reduceMotion.matches||Math.abs(target-position)<.01){move(target,notify);return;}
      const start=position,startTime=performance.now(),duration=Math.min(360,170+Math.abs(target-start)*12);
      function frame(time) {
        const progress=Math.min(1,(time-startTime)/duration),eased=1-Math.pow(1-progress,3);
        move(start+(target-start)*eased,notify);
        if(progress<1)animation=requestAnimationFrame(frame);else{animation=0;move(target,notify);}
      }
      animation=requestAnimationFrame(frame);
    }
    const pixelsPerMonth=()=>clamp(viewport.clientWidth*.18,70,125);
    function pointerDown(event) {
      if(event.button!==0||event.isPrimary===false)return;
      stop();
      input.focus({preventScroll:true});
      const clicked=event.target.closest('[data-index]');
      drag={id:event.pointerId,startX:event.clientX,startY:event.clientY,start:position,last:position,time:performance.now(),velocity:0,moved:false,clicked:clicked?Number(clicked.dataset.index):null};
      viewport.setPointerCapture(event.pointerId);
    }
    function pointerMove(event) {
      if(!drag||drag.id!==event.pointerId)return;
      const dx=event.clientX-drag.startX,dy=event.clientY-drag.startY;
      if(!drag.moved&&Math.abs(dx)<6)return;
      if(!drag.moved&&Math.abs(dy)>Math.abs(dx))return;
      drag.moved=true;viewport.classList.add('is-dragging');
      const next=clamp(drag.start-dx/pixelsPerMonth(),0,range.max),time=performance.now();
      drag.velocity=.65*drag.velocity+.35*(next-drag.last)/Math.max(8,time-drag.time);
      drag.last=next;drag.time=time;
      move(next);
    }
    function pointerUp(event) {
      if(!drag||drag.id!==event.pointerId)return;
      const previous=drag;drag=null;viewport.classList.remove('is-dragging');
      if(viewport.hasPointerCapture(event.pointerId))viewport.releasePointerCapture(event.pointerId);
      if(previous.moved){
        ignoreClickUntil=performance.now()+250;
        const velocity=performance.now()-previous.time>100?0:previous.velocity;
        setValue(position+(reduceMotion.matches?0:velocity*130),{animate:true});
      } else if(previous.clicked!==null) {
        ignoreClickUntil=performance.now()+250;
        setValue(previous.clicked,{animate:true});
      }
    }
    function pointerCancel(){drag=null;viewport.classList.remove('is-dragging');setValue(position,{animate:true});}
    function click(event) {
      if(performance.now()<ignoreClickUntil)return;
      const label=event.target.closest('[data-index]');
      if(label)setValue(Number(label.dataset.index),{animate:true});
    }
    function wheel(event) {
      if(event.ctrlKey)return;
      const raw=Math.abs(event.deltaX)>Math.abs(event.deltaY)?event.deltaX:event.deltaY;
      const pixels=raw*(event.deltaMode===1?16:event.deltaMode===2?viewport.clientWidth:1);
      const next=clamp(position+pixels/90,0,range.max);
      if(next===position)return;
      event.preventDefault();stop();move(next);
      settleTimer=setTimeout(()=>setValue(position,{animate:true}),130);
    }
    function keyboard(event) {
      let target;
      if(event.key==='PageUp')target=value-12;
      if(event.key==='PageDown')target=value+12;
      if(event.key==='Home')target=0;
      if(event.key==='End')target=range.max;
      if(event.shiftKey&&['ArrowLeft','ArrowDown'].includes(event.key))target=value-12;
      if(event.shiftKey&&['ArrowRight','ArrowUp'].includes(event.key))target=value+12;
      if(target!==undefined){event.preventDefault();setValue(target,{animate:true});}
    }
    const nativeInput=()=>setValue(Number(input.value));
    const jumpMonth=()=>{
      if(!jump.value||!jump.validity.valid){jump.value=range.monthAt(value);return;}
      setValue(range.indexOf(jump.value),{animate:true});
    };
    const goToday=()=>setValue(range.max,{animate:true});
    const events=[[viewport,'pointerdown',pointerDown],[viewport,'pointermove',pointerMove],[viewport,'pointerup',pointerUp],[viewport,'pointercancel',pointerCancel],[viewport,'click',click],[input,'keydown',keyboard],[input,'input',nativeInput],[jump,'change',jumpMonth],[todayButton,'click',goToday]];
    events.forEach(([element,type,handler])=>element.addEventListener(type,handler));
    viewport.addEventListener('wheel',wheel,{passive:false});
    const observer=new ResizeObserver(paint);observer.observe(viewport);
    move(value,false);
    return {range,get value(){return value;},setValue,destroy(){stop();observer.disconnect();events.forEach(([element,type,handler])=>element.removeEventListener(type,handler));viewport.removeEventListener('wheel',wheel);}};
  }
  globalThis.PortfolioTimeline=Object.freeze({createRange,visibleExperiences,createWheel});
})();
