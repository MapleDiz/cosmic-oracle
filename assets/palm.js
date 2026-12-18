// Cosmic Oracle · local, approximate crease matching. No network or persistent storage.
(() => {
  'use strict';
  const N = 256, samples = 36;
  const lines = [
    {
      label:'Линия сердца', color:'#ffa9c8', where:'Верхняя складка под пальцами',
      forms:['Почти прямая','Мягкий изгиб','Сильный изгиб'],
      readings:[
        'Тебе проще показать любовь делом. Попробуй сегодня сказать близкому человеку, что ты в нём ценишь.',
        'Тебе важна взаимность. Предложи провести вечер вдвоём и спроси, чем бы хотелось заняться вместе.',
        'Ты легко выражаешь чувства. Если скучаешь по кому-то, напиши об этом прямо.'
      ]
    },
    {
      label:'Линия ума', color:'#bfa9ff', where:'Складка поперёк середины ладони',
      forms:['Почти ровная','Лёгкий наклон','Уходит вниз'],
      readings:[
        'Тебе подойдёт чёткий план. Выбери одну задачу и запиши, с чего начнёшь завтра.',
        'Ты видишь разные пути к цели. Сравни два варианта и попробуй тот, который легче проверить.',
        'Твоя сильная сторона — воображение. Набросай идею на бумаге, даже если пока не знаешь всех деталей.'
      ]
    },
    {
      label:'Линия жизни', color:'#f3d09a', where:'Дуга вокруг основания большого пальца',
      forms:['Узкая дуга','Средняя дуга','Широкая дуга'],
      readings:[
        'Тебе уютнее в знакомой обстановке. Оставь свободный вечер для любимого занятия.',
        'Похоже, тебе по душе небольшие перемены. Попробуй вместе с друзьями новое занятие.',
        'Тебя могут вдохновить новые места. Выбери незнакомый маршрут для следующей прогулки.'
      ]
    }
  ];

  // A crease is darker than its two shoulders. Suppress one-sided edges such
  // as the outline of a finger. Scale the contrast threshold to local noise.
  function ridges(rgba) {
    const raw = new Float32Array(N*N), gray = new Float32Array(N*N);
    for (let i=0; i<raw.length; i++) raw[i] = .25*rgba[i*4]+.6*rgba[i*4+1]+.15*rgba[i*4+2];
    let noise = 0;
    for (let i=N+1; i<raw.length-N-1; i++) {
      gray[i] = (raw[i]*4+raw[i-1]+raw[i+1]+raw[i+N]+raw[i-N])/8;
      noise += Math.min(20, Math.abs(gray[i]-raw[i]));
    }
    const floor = Math.max(3, noise/raw.length*3.1);
    return [N, 1].map(step => {
      const field = new Float32Array(raw.length), band = new Float32Array(raw.length);
      for (let i=6*N; i<raw.length-6*N; i++) {
        const inner = Math.min(gray[i-step*3],gray[i+step*3])-gray[i];
        const outer = Math.min(gray[i-step*5],gray[i+step*5])-gray[i];
        const valley = .65*inner+.35*outer;
        if (valley>=floor) field[i] = Math.min(1, .32+(valley-floor)/(10+floor));
      }
      for (let i=7*N; i<raw.length-7*N; i++) {
        band[i] = Math.max(field[i], .94*field[i-step], .94*field[i+step], .76*field[i-2*step], .76*field[i+2*step]);
      }
      return band;
    });
  }

  // Fit a family of smooth arcs in a square palm crop. a and b are the end
  // ordinates and h is the signed deviation from the chord at its midpoint.
  const ranges = [ // x0, x1, aMin, aMax, bMin, bMax, hMin, hMax (transposed for life)
    [81,220,24,80,40,96,-12,28],
    [49,204,62,116,82,166,-16,16],
    [85,208,38,96,55,120,12,56]
  ];
  function fit(map, kind, flip) {
    const [x0,x1,a0,a1,b0,b1,h0,h1] = ranges[kind];
    const vertical = kind===2, stride = vertical ? (flip?-1:1) : N;
    const base = new Int32Array(samples), t = new Float32Array(samples), curve = new Float32Array(samples);
    for (let i=0; i<samples; i++) {
      t[i]=i/(samples-1);
      curve[i]=4*t[i]*(1-t[i]);
      const x = Math.round(x0+t[i]*(x1-x0));
      base[i]=vertical ? x*N+(flip?N-1:0) : (flip?N-1-x:x);
    }
    const best = [];
    function test(a,b,h) {
      if (kind===0 && (b-a < -32 || b-a > 54)) return;
      if (kind===1 && (b-a < -15 || b-a > 85)) return;
      if (vertical && (b-a < -21 || b-a > 70)) return;
      let sum=0, count=0, groups=0, inGroup=0;
      for (let i=0; i<samples; i++) {
        const y = Math.round(a+(b-a)*t[i]+h*curve[i]);
        const val = map[base[i]+y*stride];
        if (val>.27) { count++; inGroup++; sum+=val; }
        if (i%9===8) { if (inGroup>=4) groups++; inGroup=0; }
      }
      if (count < 19 || groups<3) return;
      const score=(sum+.27*count)/samples;
      if (score<.45 || (best.length===7 && score<=best[6].score)) return;
      best.push({a,b,h,score,x0,x1,vertical,flip});
      best.sort((a,b)=>b.score-a.score);
      if (best.length>7) best.pop();
    }
    for (let a=a0; a<=a1; a+=4) for (let b=b0; b<=b1; b+=4)
      for (let h=h0; h<=h1; h+=4) test(a,b,h);
    for (const candidate of best.slice(0,3)) {
      for (let a=candidate.a-3; a<=candidate.a+3; a++)
        for (let b=candidate.b-3; b<=candidate.b+3; b++)
          for (let h=candidate.h-2; h<=candidate.h+2; h++) test(a,b,h);
    }
    return best[0] || null;
  }

  function scan(rgba,side) {
    const [horizontal,vertical] = ridges(rgba);
    function find(flip) {
      const list = [fit(horizontal,0,flip),fit(horizontal,1,flip),fit(vertical,2,flip)];
      const [heart,head] = list;
      const yAt = (line,x) => {
        const t=(x-line.x0)/(line.x1-line.x0);
        return line.a+(line.b-line.a)*t+4*line.h*t*(1-t);
      };
      // Never identify the same crease as both horizontal lines.
      if (heart && head && [90,130,170,200].some(x => yAt(head,x)-yAt(heart,x)<12)) {
        list[heart.score>=head.score?1:0] = null;
      }
      const score = list.reduce((v,l,i)=>v+(l?l.score*(i===2?1.4:1):0),0);
      return {list,score};
    }
    const left=side==='right'?null:find(false), right=side==='left'?null:find(true);
    const chosen=left && (!right || left.score>=right.score) ? left : right;
    // A single random stripe or a weak patch of texture is not enough.
    return chosen.list.filter(Boolean).length>=2 ? chosen.list : [null,null,null];
  }

  function form(line,i) {
    if (!line) return -1;
    const v = i===0 ? Math.abs(line.h) : i===1 ? line.b-line.a : (line.a+line.b)*.5+line.h;
    const [low,high] = [[7,16],[18,42],[95,122]][i];
    return v<low?0:v<high?1:2;
  }

  const hand = `<svg class="cp-hand" viewBox="0 0 228 214" fill="none" aria-hidden="true">
    <g stroke="#c8acfc" stroke-width=".8" opacity=".34">
      <circle cx="114" cy="107" r="95" stroke-dasharray="1 5"/><circle cx="114" cy="107" r="85"/>
      <path d="M25 57a102 102 0 0 0 21 126m134-153a102 102 0 0 1 32 102"/>
    </g>
    <g fill="#f3d09a"><path d="m43 31 2 8 7 2-7 2-2 8-2-8-7-2 7-2Zm147 103 2 8 7 2-7 2-2 8-2-8-8-2 8-2Z"/>
      <circle cx="183" cy="52" r="2"/><circle cx="41" cy="169" r="1.8"/><circle cx="194" cy="173" r="1.5"/>
    </g>
    <path d="M91 195c0-15-6-20-19-34-10-11-14-26-20-37l-13-22c-4-10 8-14 17-6 10 8 14 26 19 20 4-6-1-45-3-69-1-16 14-18 17-3l9 45c2 5 4 3 4-2l-1-61c0-17 18-17 19-1l3 61c0 4 4 4 4-2l5-46c2-15 17-14 17 2l-3 54c0 4 3 6 5 0l8-24c5-14 19-10 16 4l-10 51c-4 30-22 48-22 70" fill="#22203d" stroke="#dac6fa" stroke-width="2" stroke-linecap="round"/>
    <g stroke-linecap="round" stroke-width="1.4" opacity=".55" stroke="#c5a6f1">
      <path d="m80 68 7-1m20-10h8m19 5 8 1m16 21 7 3M85 94q7-3 12-1m10-1 8-1m15 4 9 2M91 181q27-5 52 1"/>
    </g>
    <g stroke-width="3" stroke-linecap="round">
      <path stroke="#ffa9c8" d="M105 99q16 18 54 11"/><path stroke="#bfa9ff" d="M84 114q30 6 56 26"/>
      <path stroke="#f3d09a" d="M83 120q34 17 26 51"/>
    </g>
    <g fill="#f3d09a"><circle cx="105" cy="99" r="2.7" fill="#ffa9c8"/><circle cx="140" cy="140" r="2.7" fill="#bfa9ff"/><circle cx="109" cy="171" r="2.7"/></g>
  </svg>`;
  const photoIcon = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m3 17 4-3 4 3 5-6 5 5"/></svg>`;
  const lockIcon = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="3" y="7" width="10" height="8" rx="2"/><path d="M5 7V4a3 3 0 0 1 6 0v3"/></svg>`;

  const style = `
    .cp-reader { container-type:inline-size; color:#faf6ff; line-height:1.55; font-size:15px; font-family:system-ui,sans-serif; text-align:left }
    .cp-reader * { box-sizing:border-box }
    .cp-reader [hidden] { display:none!important }
    .cp-reader p { color:#c1bbd9; margin:0; font-size:inherit; line-height:1.55 }
    .cp-reader .cp-top,.cp-reader .cp-body { display:grid; align-items:center; gap:18px; grid-template-columns:minmax(0,1fr) }
    .cp-reader .cp-top { text-align:center; background:radial-gradient(ellipse at 50% 24%,#63469335,transparent 58%); gap:8px }
    .cp-reader .cp-hand { margin:auto; display:block; height:auto; width:min(208px,85%) }
    .cp-reader h3 { font:normal 24px/1.2 Georgia,serif; color:#faf6ff; margin:0 0 10px; text-transform:none; letter-spacing:0 }
    .cp-reader .cp-cta,.cp-reader .cp-tool { display:inline-flex; align-items:center; justify-content:center; gap:8px; cursor:pointer; font:600 14px/1.35 system-ui,sans-serif; border-radius:14px; letter-spacing:0; min-height:42px; margin:0; padding:9px 13px; text-transform:none; box-shadow:none; width:auto }
    .cp-reader .cp-cta { min-height:48px; background:linear-gradient(112deg,#c6acff,#efd5fe); color:#21152f; border:0; width:100%; margin-top:18px }
    .cp-reader .cp-cta:hover,.cp-reader .cp-tool:hover { filter:brightness(1.13) }
    .cp-reader .cp-cta:disabled,.cp-reader .cp-tool:disabled { opacity:.62; cursor:progress }
    .cp-reader .cp-tool { color:#e4d7fa; background:#ffffff0b; border:1px solid #d6befc36; font-size:13px; padding:8px 11px }
    .cp-reader :focus-visible { outline:2px solid #f3d09a; outline-offset:3px }
    .cp-reader .cp-foot { font-size:12px; color:#c1bbd9; text-align:center; margin-top:17px }
    .cp-reader .cp-foot svg { vertical-align:-2px; margin-right:4px }
    .cp-reader .cp-note { color:#f3d09a; font-size:14px; margin-bottom:12px }
    .cp-reader .cp-note:empty { display:none }
    .cp-reader .cp-shot { width:100%; max-width:370px; margin:0 auto }
    .cp-reader canvas { display:block; width:100%; height:auto; aspect-ratio:1; border-radius:17px; background:#151426; touch-action:none; cursor:grab; border:1px solid #ffffff25 }
    .cp-reader canvas:active { cursor:grabbing }
    .cp-reader .cp-controls { display:flex; flex-wrap:wrap; align-items:center; gap:8px; justify-content:space-between; margin:10px 0 }
    .cp-reader .cp-controls input { flex:1; width:60px; padding:0; margin:0; accent-color:#cbacff; height:26px; min-width:50px; background:none; box-shadow:none; border:none; cursor:pointer }
    .cp-reader .cp-guide { font-size:13px; color:#c1bbd9; margin:8px 0 }
    .cp-reader .cp-result { min-width:0 }
    .cp-reader .cp-line { padding:13px 0; border-top:1px solid #ebe4ff1c }
    .cp-reader .cp-line:last-child { padding-bottom:0 }
    .cp-reader .cp-line strong { display:flex; align-items:center; gap:8px; color:var(--tint); font-size:15px }
    .cp-reader .cp-line strong:before { content:''; width:9px; height:9px; border-radius:50%; background:currentColor; flex-shrink:0 }
    .cp-reader .cp-line p { margin:5px 0 0; font-size:14px; color:#f4eefc }
    .cp-reader .cp-line .cp-guess { font-size:12px; color:#c1bbd9; margin:3px 0 }
    .cp-reader summary { padding:9px 0; cursor:pointer; font-size:14px; font-weight:550; color:#dac2fe }
    .cp-reader label { display:grid; gap:5px; font-size:13px; color:#c1bbd9; margin:6px 0 12px }
    .cp-reader select { font:inherit; display:block; width:100%; padding:10px 9px; color:#faf6ff; background:#17172f; border:1px solid #d6befc45; border-radius:10px; min-height:42px; appearance:auto; color-scheme:dark; margin:0 }
    .cp-reader .cp-bottom { display:flex; justify-content:center; gap:9px; flex-wrap:wrap; margin-top:15px }
    @container (min-width:540px) {
      .cp-reader .cp-top { grid-template-columns:minmax(180px,40%) 1fr; text-align:left; gap:20px; background:radial-gradient(ellipse at 20% 50%,#63469335,transparent 48%) }
      .cp-reader .cp-body { grid-template-columns:minmax(220px,43%) minmax(0,1fr); align-items:start; gap:25px }
      .cp-reader .cp-hand { width:100%; max-width:265px }
      .cp-reader .cp-cta { width:auto; padding-inline:24px }
    }
  `;

  window.mountPalm = function mountPalm(container) {
    const host = document.createElement('div');
    host.className='cp-reader';
    host.innerHTML = `<style>${style}</style>
      <input type="file" accept="image/jpeg,image/png,image/webp" hidden aria-label="Фото ладони">
      <p class="cp-note" role="status"></p>
      <div class="cp-top">${hand}
        <div><h3>Три линии на ладони</h3>
          <p>Сними ладонь крупно, от основания пальцев до запястья. Направь пальцы вверх. Лучше всего подойдёт дневной свет без вспышки.</p>
          <button type="button" class="cp-cta" data-load>${photoIcon}Загрузить фото ладони</button>
        </div>
      </div>
      <div class="cp-work" hidden>
        <div class="cp-body">
          <div class="cp-shot">
            <canvas width="720" height="720" tabindex="0" aria-label="Фрагмент снимка с найденными линиями. Перемещай снимок пальцем или стрелками."></canvas>
            <div class="cp-controls">
              <button type="button" class="cp-tool cp-turn" aria-label="Повернуть фото по часовой стрелке">↻ Повернуть</button>
              <input type="range" min="100" max="300" step="5" value="100" aria-label="Увеличение снимка">
            </div>
            <p class="cp-guide">Сдвинь фото или измени масштаб, чтобы ладонь заняла весь квадрат. Линии обновятся сами.</p>
            <label>Большой палец на снимке
              <select class="cp-side"><option value="auto">Определить автоматически</option><option value="left">Слева</option><option value="right">Справа</option></select>
            </label>
          </div>
          <div class="cp-result">
            <h3 class="cp-title" aria-live="polite"></h3>
            <p class="cp-guide cp-info"></p>
            <div class="cp-cards"></div>
            <details class="cp-edit"><summary>Уточнить форму линий</summary>
              ${lines.map(l=>`<label>${l.label} · ${l.where.toLowerCase()}
                <select class="cp-manual"><option value="-1">По фото</option>${l.forms.map((f,i)=>`<option value="${i}">${f}</option>`).join('')}</select>
              </label>`).join('')}
            </details>
          </div>
        </div>
        <div class="cp-bottom"><button type="button" class="cp-tool" data-load>${photoIcon}Другое фото</button><button type="button" class="cp-tool cp-clear">Убрать фото</button></div>
      </div>
      <p class="cp-foot">${lockIcon}Фото обрабатывается только на устройстве.<br>Хиромантия — развлечение. По ладони нельзя узнать будущее.</p>`;
    container.replaceChildren(host);
    const $ = sel=>host.querySelector(sel);
    const fileInput=$('[type=file]'), loadBtns=host.querySelectorAll('[data-load]'), note=$('.cp-note');
    const canvas=$('canvas'), ctx=canvas.getContext('2d'), size=canvas.width;
    const small=document.createElement('canvas');
    small.width=small.height=N;
    const pixels=small.getContext('2d',{willReadFrequently:true});
    const manual=[...host.querySelectorAll('.cp-manual')], zoom=$('[type=range]'), side=$('.cp-side');
    let original=null, rotation=0, dx=0, dy=0, pointer=null, timer=0, revision=0, matches=[];
    function clearResults() {
      clearTimeout(timer);
      matches=[];
      $('.cp-title').textContent='';
      $('.cp-info').textContent='';
      $('.cp-cards').replaceChildren();
    }
    function reset() {
      revision++;
      original=null; pointer=null; note.textContent=''; fileInput.value='';
      ctx.clearRect(0,0,size,size); pixels.clearRect(0,0,N,N);
      clearResults();
      $('.cp-work').hidden=true; $('.cp-top').hidden=false;
      loadBtns.forEach(btn=>btn.disabled=false);
    }
    function drawPhoto() {
      const w=original.width, h=original.height;
      const k=size/Math.min(w,h)*Number(zoom.value)/100;
      const maxX=Math.max(0,((rotation%2?h:w)*k-size)*.5);
      const maxY=Math.max(0,((rotation%2?w:h)*k-size)*.5);
      dx=Math.max(-maxX,Math.min(maxX,dx)); dy=Math.max(-maxY,Math.min(maxY,dy));
      ctx.save(); ctx.translate(size*.5+dx,size*.5+dy); ctx.rotate(rotation*Math.PI/2);
      ctx.drawImage(original,-w*k*.5,-h*k*.5,w*k,h*k); ctx.restore();
    }
    function trace(l,color) {
      const point=(x,y)=>{
        if (l.vertical) [x,y]=[y,x];
        if (l.flip) x=N-1-x;
        return [x*size/N,y*size/N];
      };
      ctx.save(); ctx.beginPath();
      ctx.moveTo(...point(l.x0,l.a));
      ctx.quadraticCurveTo(...point((l.x0+l.x1)/2,(l.a+l.b)/2+2*l.h),...point(l.x1,l.b));
      ctx.lineCap='round'; ctx.lineWidth=9; ctx.strokeStyle='#100c2688'; ctx.stroke();
      ctx.lineWidth=5; ctx.strokeStyle=color; ctx.stroke(); ctx.restore();
    }
    function display() {
      drawPhoto();
      const cards=[];
      lines.forEach((l,i)=>{
        const chosen=Number(manual[i].value), m=matches[i];
        const shape=chosen===-1?form(m,i):chosen;
        if (shape<0) return;
        if (chosen===-1 && m) trace(m,l.color);
        cards.push(`<div class="cp-line" style="--tint:${l.color}"><strong>${l.label}</strong>
          <p class="cp-guess">${l.forms[shape]} · ${chosen===-1?'по фото':'выбрано вручную'}</p><p>${l.readings[shape]}</p></div>`);
      });
      $('.cp-title').textContent=cards.length?'Что говорят линии':'Линии видны нечётко';
      $('.cp-info').textContent=cards.length===3?(manual.every(sel=>sel.value!=='-1')
        ?'Форма всех трёх линий выбрана вручную.'
        :'Сверь разметку с фото. Если она неточная, уточни форму линий ниже.')
        : cards.length?'Часть линий не видна. Можно уточнить их форму вручную.'
        :'Увеличь ладонь, выбери более чёткий снимок или укажи форму линий вручную.';
      $('.cp-cards').innerHTML=cards.join('');
    }
    function analyze() {
      clearTimeout(timer);
      if (!original) return;
      drawPhoto();
      pixels.drawImage(canvas,0,0,N,N);
      matches=scan(pixels.getImageData(0,0,N,N).data,side.value);
      display();
    }
    function adjust() {
      if (!original) return;
      clearTimeout(timer); drawPhoto();
      timer=setTimeout(analyze,140);
    }
    async function read(file) {
      if (!file) return;
      const rev=++revision;
      note.textContent='';
      if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) { note.textContent='Подойдёт снимок в формате JPG, PNG или WebP.'; return; }
      if (file.size>20*1024*1024) { note.textContent='Выбери снимок размером до 20 МБ.'; return; }
      let url;
      try {
        loadBtns.forEach(btn=>btn.disabled=true);
        note.textContent='Ищем линии на фото…';
        url=URL.createObjectURL(file);
        const im=new Image();
        await new Promise((resolve,reject)=>{im.onload=resolve;im.onerror=reject;im.src=url;});
        if (rev!==revision) return;
        if (Math.min(im.naturalWidth,im.naturalHeight)<200) { note.textContent='Снимок слишком маленький. Загрузи фото не меньше 200 × 200 пикселей.'; return; }
        const k=Math.min(1,2048/Math.max(im.naturalWidth,im.naturalHeight));
        const scaled=document.createElement('canvas');
        scaled.width=Math.round(im.naturalWidth*k); scaled.height=Math.round(im.naturalHeight*k);
        const context=scaled.getContext('2d');
        context.fillStyle='#17172f'; context.fillRect(0,0,scaled.width,scaled.height);
        context.drawImage(im,0,0,scaled.width,scaled.height);
        original=scaled; zoom.value='100'; side.value='auto'; pointer=null; rotation=dx=0;
        dy=scaled.height>scaled.width*1.35?-size*.14:0;
        manual.forEach(sel=>sel.value='-1'); $('.cp-edit').open=false;
        analyze();
        $('.cp-work').hidden=false; $('.cp-top').hidden=true;
        note.textContent='';
      } catch {
        if (rev===revision) note.textContent='Не удалось открыть снимок. Попробуй другое фото в формате JPG или PNG.';
      } finally {
        if (url) URL.revokeObjectURL(url);
        if (rev===revision) loadBtns.forEach(btn=>btn.disabled=false);
      }
    }
    loadBtns.forEach(btn=>btn.addEventListener('click',()=>fileInput.click()));
    fileInput.addEventListener('change',()=>{ const file=fileInput.files[0]; fileInput.value=''; read(file); });
    $('.cp-clear').addEventListener('click',()=>{reset();loadBtns[0].focus();});
    $('.cp-turn').addEventListener('click',()=>{rotation=(rotation+1)%4;dx=dy=0;analyze();});
    zoom.addEventListener('input',adjust);
    side.addEventListener('change',analyze);
    manual.forEach(sel=>sel.addEventListener('change',()=>{if(original)display();}));
    canvas.addEventListener('pointerdown',e=>{
      if (!original || pointer) return;
      pointer={id:e.pointerId,x:e.clientX,y:e.clientY,dx,dy};
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove',e=>{
      if (!original || !pointer || pointer.id!==e.pointerId) return;
      const k=size/Math.max(1,canvas.getBoundingClientRect().width);
      dx=pointer.dx+(e.clientX-pointer.x)*k;dy=pointer.dy+(e.clientY-pointer.y)*k;
      clearTimeout(timer); drawPhoto();
    });
    canvas.addEventListener('lostpointercapture',e=>{if(pointer && pointer.id===e.pointerId){pointer=null;analyze();}});
    canvas.addEventListener('keydown',e=>{
      if (!original || !['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      dx+=e.key==='ArrowRight'?16:e.key==='ArrowLeft'?-16:0;
      dy+=e.key==='ArrowDown'?16:e.key==='ArrowUp'?-16:0;
      adjust();
    });
    return ()=>{reset();host.remove();};
  };
})();
