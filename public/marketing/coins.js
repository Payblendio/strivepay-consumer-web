/* Orthographic coin renderer. Coordinates use a 100 unit radius.
   The side wall, reeds and relief are projected along the disc normal. */
(() => {
  'use strict';
  const TAU = Math.PI * 2, rad = Math.PI / 180;
  const {sin, cos} = Math;
  const models = {
    btc:  {turn:39, axis:  27, roll:-27, scale:6.58, cx:16, cy:16, path:"M23.189 14.02c.314-2.096-1.283-3.223-3.465-3.975l.708-2.84-1.728-.43-.69 2.765c-.454-.114-.92-.22-1.385-.326l.695-2.783L15.596 6l-.708 2.839c-.376-.086-.746-.17-1.104-.26l.002-.009-2.384-.595-.46 1.846s1.283.294 1.256.312c.7.175.826.638.805 1.006l-.806 3.235c.048.012.11.03.18.057l-.183-.045-1.13 4.532c-.086.212-.303.531-.793.41.018.025-1.256-.313-1.256-.313l-.858 1.978 2.25.561c.418.105.828.215 1.231.318l-.715 2.872 1.727.43.708-2.84c.472.127.93.245 1.378.357l-.706 2.828 1.728.43.715-2.866c2.948.558 5.164.333 6.097-2.333.752-2.146-.037-3.385-1.588-4.192 1.13-.26 1.98-1.003 2.207-2.538zm-3.95 5.538c-.533 2.147-4.148.986-5.32.695l.95-3.805c1.172.293 4.929.872 4.37 3.11zm.535-5.569c-.487 1.953-3.495.96-4.47.717l.86-3.45c.975.243 4.118.696 3.61 2.733z"},
    usdt: {turn:33, axis: 151, roll: 14, scale:6.38, cx:16, cy:16.5, path:"M17.922 17.383v-.002c-.11.008-.677.042-1.942.042-1.01 0-1.721-.03-1.971-.042v.003c-3.888-.171-6.79-.848-6.79-1.658 0-.809 2.902-1.486 6.79-1.66v2.644c.254.018.982.061 1.988.061 1.207 0 1.812-.05 1.925-.06v-2.643c3.88.173 6.775.85 6.775 1.658 0 .81-2.895 1.485-6.775 1.657m0-3.59v-2.366h5.414V7.819H8.595v3.608h5.414v2.365c-4.4.202-7.709 1.074-7.709 2.118 0 1.044 3.309 1.915 7.709 2.118v7.582h3.913v-7.584c4.393-.202 7.694-1.073 7.694-2.116 0-1.043-3.301-1.914-7.694-2.117"},
    usdc: {turn:40, axis: 214, roll:-20, scale:1.48, cx:60, cy:60, path:"M76.6221 68.9996C76.6221 60.2498 71.3721 57.2498 60.8721 56C53.3721 54.9998 51.8721 53 51.8721 49.4996C51.8721 45.9992 54.3723 43.7498 59.3721 43.7498C63.8721 43.7498 66.3723 45.2498 67.6221 48.9998C67.8723 49.7498 68.6223 50.2496 69.3723 50.2496H73.3719C74.3721 50.2496 75.1221 49.4996 75.1221 48.5V48.2498C74.1219 42.7496 69.6219 38.4998 63.8721 38V32C63.8721 30.9998 63.1221 30.2498 61.8723 29.9996H58.1223C57.1221 29.9996 56.3721 30.7496 56.1219 32V37.7498C48.6219 38.75 43.8723 43.7498 43.8723 50C43.8723 58.25 48.8721 61.4996 59.3721 62.75C66.3723 63.9998 68.6223 65.4998 68.6223 69.5C68.6223 73.5002 65.1219 76.25 60.3723 76.25C53.8719 76.25 51.6219 73.4996 50.8719 69.7496C50.6223 68.75 49.8723 68.2496 49.1223 68.2496H44.8719C43.8723 68.2496 43.1223 68.9996 43.1223 69.9998V70.25C44.1219 76.4996 48.1221 80.9996 56.3721 82.25V88.25C56.3721 89.2496 57.1221 89.9996 58.3719 90.2498H62.1219C63.1221 90.2498 63.8721 89.4998 64.1223 88.25V82.25C71.6223 80.9996 76.6221 75.7496 76.6221 68.9996Z M47.3721 95.2496C27.8721 88.25 17.8719 66.5 25.1223 47.2496C28.8723 36.7496 37.1223 28.7498 47.3721 24.9998C48.3723 24.5 48.8721 23.75 48.8721 22.4996V18.9998C48.8721 17.9996 48.3723 17.2496 47.3721 17C47.1219 17 46.6221 17 46.3719 17.2496C22.6221 24.7496 9.62186 50 17.1219 73.7498C21.6219 87.7496 32.3721 98.4998 46.3719 103C47.3721 103.5 48.3723 103 48.6219 102C48.8721 101.75 48.8721 101.5 48.8721 101V97.4996C48.8721 96.7496 48.1221 95.75 47.3721 95.2496ZM73.8723 17.2496C72.8721 16.7498 71.8719 17.2496 71.6223 18.2498C71.3721 18.5 71.3721 18.7496 71.3721 19.25V22.7498C71.3721 23.75 72.1221 24.7496 72.8721 25.25C92.3721 32.2496 102.372 53.9996 95.1219 73.25C91.3719 83.75 83.1219 91.7498 72.8721 95.4998C71.8719 95.9996 71.3721 96.7496 71.3721 98V101.5C71.3721 102.5 71.8719 103.25 72.8721 103.5C73.1223 103.5 73.6221 103.5 73.8723 103.25C97.6221 95.75 110.622 70.4996 103.122 46.7498C98.6223 32.4998 87.6219 21.7496 73.8723 17.2496Z"}
  };
  const silver = ['#091928','#344750','#566c76','#8ca0a6','#bfccce','#ebf8fa','#fff'];
  const gold = ['#491600','#833700','#bf5908','#e6921a','#ffc446','#fff79a','#fffde1'];
  const bands = [
    [0,4],[.068,2],[.091,3],[.18,6],[.208,5],[.266,3],[.34,1],
    [.365,2],[.44,5],[.5,4],[.565,2],[.646,3],[.71,5],[.746,6],
    [.76,5],[.826,3],[.845,1],[.923,3],[.96,5],[1,4]
  ];
  const gradient = (style, stops, metal) => {
    for (const [at, color] of stops) style.addColorStop(at, metal ? metal[color] : color);
    return style;
  };
  function disk(c, radius, paint) {
    c.beginPath();
    c.arc(0, 0, radius, 0, TAU);
    c.fillStyle = paint;
    c.fill();
  }
  function rim(c, radius, width, paint) {
    c.beginPath();
    c.arc(0, 0, radius, 0, TAU);
    c.lineWidth = width;
    c.strokeStyle = paint;
    c.stroke();
  }
  function drawCoin(c, type, size, t) {
    const m = models[type], btc = type === 'btc', metal = btc ? gold : silver;
    const pulse = sin(t * .68 + m.axis);
    const turn = (m.turn + pulse*8.6)*rad, axis = (m.axis + 8*sin(t*.44))*rad;
    const roll = (m.roll + 6*sin(t*.6))*rad;
    const squeeze = cos(turn), depth = 24 * sin(turn);
    const relight = sin(t*.67)*.26;
    const key = -2.22 - axis + relight;
    c.resetTransform();
    c.clearRect(0, 0, size, size);
    c.translate(size/2, size/2);
    c.scale(size/224, size/224);
    c.rotate(axis);
    c.translate(-depth/2, 0);

    // Curved cylindrical wall and a narrow polished lip on each edge.
    const wall = gradient(c.createLinearGradient(0,-101,0,101),bands,metal);
    c.beginPath();
    c.ellipse(0,0,100*squeeze,100,0,Math.PI/2,Math.PI*1.5);
    c.lineTo(depth,-100);
    c.lineTo(depth,100);
    c.closePath();
    c.fillStyle=wall;
    c.fill();
    c.lineWidth=1.8;
    c.strokeStyle=wall;
    c.stroke();
    c.save();
    c.clip();
    c.beginPath();
    for (let i=-36; i<=36; i++) {
      const p = (i + (roll*15)%1)*Math.PI/73;
      const x = -squeeze*100*cos(p), y = 100*sin(p);
      c.moveTo(x+1.8,y); c.lineTo(x+depth-1.2,y);
    }
    c.lineWidth=1.6;
    c.strokeStyle=btc?'#632403ae':'#122128ad';
    c.stroke();
    c.translate(0,1.37);
    c.lineWidth=.93;
    c.strokeStyle=btc?'#fff0a4ad':'#f3ffffbf';
    c.stroke();
    c.restore();
    c.translate(depth, 0);
    c.scale(squeeze, 1);
    const line = (angle, extent, stops, palette, shift=0) =>
      gradient(c.createLinearGradient(-extent*cos(angle)+shift,-extent*sin(angle),
        extent*cos(angle)+shift,extent*sin(angle)),stops,palette);
    const bevel = (start) => gradient(c.createConicGradient(start,0,0),bands,metal);
    const outer = bevel(key-.19);
    const inner = bevel(key+1.4);
    const polished = line(key+.14, 105, [[0,2],[.15,4],[.33,5],[.43,3],[.54,2],[.66,4],[.84,6],[1,4]], metal, pulse*11);
    disk(c,100, outer);
    rim(c,99.5,1.6,polished);
    disk(c,97.8, inner);
    disk(c,96.4, polished);
    rim(c,95.6,.8,'#fffd');
    if (btc) {
      disk(c,93.5,outer);
      disk(c,92,polished);
      c.setLineDash([1.52,2.4]);
      c.lineDashOffset=roll*91;
      rim(c,89.5,4.4,'#7037069c');
      c.lineDashOffset+=1.4;
      rim(c,89.5,4.4,'#fff7b39d');
      c.setLineDash([]);
      disk(c,86,inner);
      disk(c,84,outer);
    } else {
      disk(c,94,outer);
      disk(c,92.5,inner);
    }
    const surface = btc ? ['#e99725','#ffbf34','#bd5f08','#ef9514','#ffce59','#d47903']
      : type==='usdt' ? ['#005640','#007962','#02997b','#15b599','#6aeccd','#0a957a']
      : ['#052470','#113aaf','#1952e5','#247bf5','#70bfff','#315bea'];
    const face = line(key-.16,100,[[0,0],[.23,1],[.45,2],[.67,3],[.92,4],[1,5]],surface,pulse*14);
    const radius = btc ? 82 : 90.7;
    disk(c,radius,face);
    const shade = gradient(c.createRadialGradient(0,0,radius-8,0,0,radius),
      [[0,'#00000000'],[.75,'#00000007'],[1,btc?'#752f00ac':'#00082583']]);
    disk(c,radius,shade);
    // Fine turning marks cut into the polished field.
    c.beginPath();
    for (let i=6; i<radius-2; i+=2.44) {
      c.moveTo(i,0); c.arc(0,0,i,0,TAU);
    }
    c.lineWidth=.65;
    c.strokeStyle=btc?'#6f2f002b':'#0723471c';
    c.stroke();
    rim(c,radius-4,.7,btc?'#fff9bbbf':'#baecff94');

    const top = line(key+.25, 76, btc ?
      [[0,4],[.13,5],[.29,6],[.43,5],[.59,4],[.76,6],[.89,5],[1,4]]:
      [[0,4],[.17,6],[.36,5],[.47,4],[.74,6],[1,5]], metal, pulse*14);
    const side = line(key+.78,82,[[0,0],[.16,2],[.25,4],[.39,1],[.51,2],[.62,0],[.78,3],[.86,1],[1,2]],metal);
    const path = m.icon || (m.icon=new Path2D(m.path));
    const emblem = new Path2D();
    const mat = new DOMMatrix().rotate((roll-axis)/rad).scale(m.scale).translate(-m.cx,-m.cy);
    emblem.addPath(path,mat);
    const stamp = (x,y,paint,border,width) => {
      c.save();
      c.translate(x,y);
      if (border) {
        c.strokeStyle=border;
        c.lineWidth=width;
        c.lineJoin='round';
        c.stroke(emblem);
      }
      c.fillStyle=paint;
      c.fill(emblem,'evenodd');
      c.restore();
    };
    const rise = (btc ? 7 : 5)*Math.tan(turn);
    const shadow = btc?'#57240042':'#00122240';
    stamp(-2*cos(key),-2*sin(key),shadow,shadow,4);
    stamp(-cos(key),-sin(key),shadow,shadow,2);
    for (let i=0; i<=5; i++) stamp(rise*i/5,0,side,side,1.5);
    stamp(rise,0,top,inner,2.3);
    stamp(rise+.5,0,top,btc?'#fff8adbd':'#ffffffbd',.94);
  }
  function start() {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const coins = new Map();
    let frame=0, tick=0, elapsed=0;
    const paused = () => reduced.matches || document.hidden || document.documentElement.hasAttribute('data-paused');
    function draw(force) {
      let active = false;
      for (const [node,item] of coins) {
        if (!item.visible) continue;
        active = true;
        if (force || !paused()) drawCoin(item.ctx, item.type, node.width, elapsed);
      }
      if (active && !paused() && !frame) frame=requestAnimationFrame(loop);
    }
    function loop(now) {
      frame=0;
      if (paused()) return;
      if (now-tick<32) { frame=requestAnimationFrame(loop); return; }
      elapsed += Math.min((now-tick)/1000,.06);
      tick=now;
      draw(false);
    }
    function redraw() { draw(true); }
    const visibility = new IntersectionObserver(entries => {
      for (const e of entries) coins.get(e.target).visible=e.isIntersecting;
      redraw();
    });
    function resize(node) {
      const pixels = Math.round(Math.max(128,Math.min(600,node.clientWidth*Math.max(2.5,devicePixelRatio))));
      if (node.width!==pixels || node.height!==pixels) node.width=node.height=pixels;
    }
    const sizing = new ResizeObserver(entries => {
      for(const e of entries) resize(e.target);
      redraw();
    });
    for(const node of document.querySelectorAll('canvas[data-coin]')) {
      const type = node.dataset.coin, ctx = node.getContext('2d');
      if (!models[type] || !ctx) continue;
      coins.set(node,{type,ctx,visible:false});
      resize(node);
      visibility.observe(node);
      sizing.observe(node);
    }
    if (coins.size) {
      new MutationObserver(redraw).observe(document.documentElement,{attributeFilter:['data-paused']});
      document.addEventListener('visibilitychange',redraw);
      reduced.addEventListener('change',redraw);
    }
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start);
  else start();
})();
