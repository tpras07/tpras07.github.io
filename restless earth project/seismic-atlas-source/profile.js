/* Seismic Atlas. data.js holds the original catalog row and derived chart data. */
'use strict';
const record = catalog.event;
const element = id => document.getElementById(id);
const numberFormat = new Intl.NumberFormat('en-US');
const day = value => new Date(value).toLocaleDateString('en-GB', {
  timeZone: 'UTC', day: '2-digit', month: 'short', year: 'numeric'
});
const timeOfDay = value => value.slice(11, -1) + ' UTC';
const font = '"Segoe UI", system-ui, sans-serif';
const transparent = 'rgba(0,0,0,0)';
const accent = '#E68A49';
const fieldGroups = [
  ['Location and origin', {
    place: 'The catalog’s description of the epicenter relative to a named place.',
    latitude: 'Epicentral latitude in decimal degrees. Positive values are north.',
    longitude: 'Epicentral longitude in decimal degrees. Positive values are east.',
    depth: 'Depth in kilometers at which rupture began, relative to the reporting network’s depth reference.',
    time: 'Estimated origin time of the earthquake in UTC.',
    type: 'The kind of seismic event identified by the catalog.'
  }],
  ['Magnitude', {
    mag: 'Preferred magnitude, a logarithmic measure of earthquake size.',
    magType: 'Method used to determine the magnitude. Here, mww denotes W-phase moment magnitude.',
    magError: 'Estimated standard error for the reported magnitude method.',
    magNst: 'Number of seismic stations used to calculate magnitude.'
  }],
  ['Location quality', {
    nst: 'Number of seismic stations used to determine the earthquake’s location.',
    gap: 'Largest angular gap between neighboring stations around the epicenter, in degrees.',
    dmin: 'Angular distance from the epicenter to the nearest recording station, in degrees.',
    rms: 'Root-mean-square travel-time residual in seconds. It measures the mismatch between observed and predicted arrival times.',
    depthError: 'Reported vertical location uncertainty in kilometers.',
    horizontalError: 'Reported horizontal location uncertainty in kilometers.'
  }],
  ['Catalog and review', {
    id: 'Identifier for this event in the earthquake catalog.',
    net: 'Network code associated with the preferred event record. The code us identifies the USGS National Earthquake Information Center.',
    status: 'Review state of the event solution. Reviewed indicates that a human analyst has examined the record.',
    locationSource: 'Network that supplied the preferred location.',
    magSource: 'Network that supplied the preferred magnitude.',
    updated: 'UTC timestamp of the latest revision present in this CSV snapshot.'
  }]
];

function populateRecord() {
  element('place').textContent = record.place;
  const degree = (n, positive, negative) => Math.abs(+n).toFixed(4) + '° ' + (+n < 0 ? negative : positive);
  element('coords').textContent = degree(record.latitude,'N','S') + '  ·  ' + degree(record.longitude,'E','W');
  const origin = element('origin');
  origin.dateTime = record.time;
  origin.textContent = day(record.time) + ' ' + record.time.slice(11,19) + ' UTC';
  origin.title = 'Origin time · ' + record.time;
  element('depth-error').textContent = '±' + record.depthError + ' km';
  element('horizontal-error').textContent = record.horizontalError + ' km';
  element('mag').textContent = record.mag;
  element('mag-type').textContent = 'M' + record.magType.slice(1);
  element('event-id').textContent = record.id;
  element('catalog-window').textContent = day(catalog.start).replace(/ \d{4}$/, '') + ' – ' + day(catalog.end);
  element('selection-method').textContent = 'This snapshot of all_month.csv contains ' +
    numberFormat.format(catalog.total) + ' records. The profile selects the highest reported magnitude among ' +
    numberFormat.format(catalog.eligible) + ' unique, reviewed earthquakes with valid coordinates, depth, magnitude and origin time. The latest revision is used for duplicate IDs.';
  for (const [label, value] of [
    ['Location stations', record.nst], ['Magnitude stations', record.magNst],
    ['Azimuthal gap', record.gap + '°'], ['Travel-time RMS', record.rms + ' s'],
    ['Magnitude error', '±' + record.magError]
  ]) {
    const row = document.createElement('div');
    const term = document.createElement('dt');
    term.textContent = label;
    const reading = document.createElement('dd');
    reading.textContent = value;
    row.append(term, reading);
    element('measurements').append(row);
  }
  for (const [group, fields] of fieldGroups) {
    const section = document.createElement('section');
    section.className = 'field-group';
    const title = document.createElement('h3');
    title.textContent = group;
    const list = document.createElement('dl');
    for (const [key, definition] of Object.entries(fields)) {
      const row = document.createElement('div');
      row.className = 'field-row';
      const name = document.createElement('dt');
      name.textContent = key;
      const value = document.createElement('dd');
      value.className = 'value';
      value.textContent = record[key] || 'Not reported';
      const meaning = document.createElement('dd');
      meaning.className = 'meaning';
      meaning.textContent = definition;
      row.append(name, value, meaning);
      list.append(row);
    }
    section.append(title, list);
    element('field-groups').append(section);
  }
}

function wireDialogs() {
  const menu = document.querySelector('.record-tools');
  document.addEventListener('pointerdown',event=>{
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  });
  menu.addEventListener('keydown', event=>{
    if (event.key === 'Escape') {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  });
  for (const id of ['guide', 'credits']) {
    const dialog = element(id);
    document.querySelectorAll('.' + id + '-open').forEach(button => {
      button.addEventListener('click', () => {
        dialog.showModal();
        dialog.querySelector('.dialog-body').scrollTop = 0;
      });
    });
    dialog.querySelector('.close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      const rect = dialog.getBoundingClientRect();
      if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom)) dialog.close();
    });
  }
  element('export-record').addEventListener('click', () => {
    menu.open = false;
    const quote = cell => '"' + String(cell).replaceAll('"','""') + '"';
    const line = row => row.map(quote).join(',');
    const csv = [line(Object.keys(record)), line(Object.values(record))].join('\r\n') + '\r\n';
    const url = URL.createObjectURL(new Blob([csv], {type:'text/csv;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = record.id + '.csv';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  });
}

// Both the map texture and the markers use continuous Web Mercator coordinates.
// The antimeridian is inside this map, so -179° is drawn just east of +180°.
const toY = latitude => 180 / Math.PI * Math.asinh(Math.tan(latitude * Math.PI / 180));
const toLatitude = y => Math.atan(Math.sinh(y * Math.PI / 180)) * 180 / Math.PI;
const toX = longitude => (+longitude + 360) % 360;
const [west, east, south, north] = catalog.bounds;
const map = element('map');
const mapImage = 'assets/aleutian-relief.webp';
const homeCenter = [176.7, toY(52.05)];
const homeWidth = 13.2;
const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
const chartOptions = {displayModeBar:false, displaylogo:false, responsive:false, scrollZoom:false,
  doubleClick:false, showTips:false};

function viewAt(centerX, centerY, span) {
  const ratio = map.clientHeight / Math.max(1, map.clientWidth);
  const limit = Math.min(east - west, (north - south) / ratio);
  const width = clamp(span, 1.5, limit);
  const height = width * ratio;
  const x = clamp(centerX, west + width / 2, east - width / 2);
  const y = clamp(centerY, south + height / 2, north - height / 2);
  return {x:[x - width / 2, x + width / 2], y:[y - height / 2, y + height / 2]};
}

function initialView() {
  // A narrower phone view still shows Attu, the epicenter and the date line.
  return viewAt(...homeCenter, map.clientWidth < 470 ? 10.6 : homeWidth);
}

function relayoutView(view) {
  return Plotly.relayout(map, {'xaxis.range':view.x, 'yaxis.range':view.y});
}

function currentView() {
  const [x0, x1] = map._fullLayout.xaxis.range;
  const [y0, y1] = map._fullLayout.yaxis.range;
  return {cx:(x0+x1)/2, cy:(y0+y1)/2, width:x1-x0, height:y1-y0};
}

function mapDecorations() {
  const shapes = [];
  const annotations = [];
  const scale = clamp(map.clientWidth / 1024, .68, 1);
  const grid = {color:'rgba(205,228,213,.24)', width:.7, dash:'dot'};
  for (let x = 170; x < east; x += 5) {
    shapes.push({type:'line',x0:x,x1:x,y0:south,y1:north,line:grid,layer:'below'});
    const label = x === 180 ? '180°' : x < 180 ? x+'°E' : (360-x)+'°W';
    annotations.push({x, y:.98,yref:'paper',text:label,yanchor:'top',showarrow:false,
      font:{family:font,size:16*scale,color:'#c4d1cd'}});
  }
  for (const lat of [48,50,52,54]) {
    shapes.push({type:'line',x0:west,x1:east,y0:toY(lat),y1:toY(lat),line:grid,layer:'below'});
  }
  function label(lon,lat,text,style={}) {
    annotations.push({x:lon,y:toY(lat),text,showarrow:false, ...style});
  }
  const sea = {family:font,size:25*scale,color:'#d3dfdb'};
  label(176.25,53.38,'Bering Sea',{font:sea,opacity:.87});
  label(175.65,50.57,'North Pacific Ocean',{font:sea,opacity:.87});
  for (const [lon,lat,name,xshift,yshift] of [
    [173.05,52.90,'Attu',-4,18],[177.58,52.37,'Kiska',4,19],
    [180.85,51.52,'Amchitka',12,-15],[183.35,51.78,'Adak',0,17]
  ]) label(lon,lat,name,{xshift,yshift,font:{family:font,size:18*scale,color:'#F4F1EA'},
    bgcolor:'rgba(15,31,36,.78)',borderpad:2});
  label(+record.longitude,+record.latitude,'<b>M '+record.mag+'</b>',{showarrow:true,arrowhead:0,
    ax:58*scale,ay:35*scale,standoff:8,arrowcolor:accent,arrowwidth:1.5,bgcolor:'#10171e',bordercolor:accent,
    borderwidth:1,borderpad:4,font:{family:font,color:'#F4F1EA',size:19*scale}});
  return {shapes,annotations};
}

function updateScale() {
  const v = currentView();
  const latitude = toLatitude(v.cy);
  const kmPerPixel = v.width * 111.195 * Math.cos(latitude * Math.PI/180) / map.clientWidth;
  const candidates = [1,2,5,10,20,50,100,200,500];
  const size = candidates.filter(n => n / kmPerPixel <= 83).at(-1) || 1;
  element('scale-bar').style.width = (size / kmPerPixel) + 'px';
  element('scale-text').textContent = size + ' km';
  element('zoom-in').disabled = v.width <= 1.501;
  const max = Math.min(east-west, (north-south)*map.clientWidth/map.clientHeight);
  element('zoom-out').disabled = v.width >= max-.01;
}

async function drawMap() {
  const markerX = [+record.longitude], markerY = [toY(+record.latitude)];
  const marker = (size, fill, stroke, width) => ({
    type:'scatter',mode:'markers',x:markerX,y:markerY,hoverinfo:'skip',showlegend:false,
    marker:{size,color:fill,line:{color:stroke,width}}
  });
  const nearby = {type:'scatter',mode:'markers',visible:false,name:'Other reviewed earthquakes',
    x:catalog.nearby.map(r=>toX(r[0])),y:catalog.nearby.map(r=>toY(+r[1])),
    marker:{color:'#e3ecd9',size:7,line:{width:1,color:'#1f3637'}},
    customdata:catalog.nearby.map(r=>[r[2],day(r[3])+' · '+timeOfDay(r[3]),r[4]]),
    hovertemplate:'<b>Nearby M%{customdata[0]}</b><br>%{customdata[1]}<br>Depth %{customdata[2]} km<extra></extra>'};
  const point = marker(15,accent,'#F4F1EA',2);
  delete point.hoverinfo;
  point.hovertemplate = '<b>Epicenter · M '+record.mag+'</b><br>'+record.latitude+'° N, '+
    record.longitude+'° E<br>Depth '+record.depth+' km<extra></extra>';
  const view = initialView();
  const axis = {visible:false,showgrid:false,zeroline:false,fixedrange:false,autorange:false};
  await Plotly.newPlot(map, [nearby, marker(58,'rgba(255,159,101,.09)','rgba(255,186,135,.65)',1),
    marker(33,'rgba(255,167,110,.13)','rgba(255,197,148,.86)',1.2),point], {
    autosize:true,margin:{l:0,r:0,t:0,b:0},dragmode:'pan',hovermode:'closest',hoverdistance:12,
    hoverlabel:{bgcolor:'#192a29',bordercolor:'#a5b9ad',font:{family:font,color:'#f5f4e6',size:13}},
    plot_bgcolor:'#24434d',paper_bgcolor:'#24434d',font:{family:font},showlegend:false,
    xaxis:{...axis,range:view.x,minallowed:west,maxallowed:east},
    yaxis:{...axis,range:view.y,minallowed:south,maxallowed:north,scaleanchor:'x',scaleratio:1},
    images:[{source:mapImage,xref:'x',yref:'y',x:west,y:north,sizex:east-west,sizey:north-south,
      xanchor:'left',yanchor:'top',sizing:'stretch',opacity:1,layer:'below'}],...mapDecorations()
  },chartOptions);
  updateScale();
  map.on('plotly_relayout', updateScale);
  element('nearby').addEventListener('change',e=>{
    Plotly.restyle(map,{visible:e.target.checked},[0]);
    document.querySelector('.record-tools').open = false;
  });
  const zoom = factor => {
    const v = currentView();
    return relayoutView(viewAt(v.cx,v.cy,v.width*factor));
  };
  element('zoom-in').addEventListener('click',()=>zoom(.67));
  element('zoom-out').addEventListener('click',()=>zoom(1/.67));
  element('recenter').addEventListener('click',()=>relayoutView(initialView()));
  map.tabIndex = 0;
  map.setAttribute('title','Drag to pan. With the map focused, use arrow keys to pan, + or − to zoom, and Home to reset.');
  map.addEventListener('keydown',event=>{
    const v=currentView(), step=v.width*.12;
    const offsets={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowDown:[0,-step],ArrowUp:[0,step]};
    if (offsets[event.key]) {
      const [dx,dy] = offsets[event.key];
      relayoutView(viewAt(v.cx+dx,v.cy+dy,v.width));
    } else if (event.key==='Home') relayoutView(initialView());
    else if (event.key==='+'||event.key==='=') zoom(.67);
    else if (event.key==='-') zoom(1/.67);
    else return;
    event.preventDefault();
  });
}

function drawDepth() {
  const node = element('depth-chart');
  const w = node.clientWidth, h = node.clientHeight;
  const s = clamp(w / 265, .64, 1.15);
  const top = 40*s, bottom = h - 18*s, left = 30*s, right = w - 2;
  const y = d => top + (bottom-top) * d / 30;
  const depth = Number(record.depth), error = Number(record.depthError);
  const dot = left + .19*(right-left), labelX = dot + 16*s;
  const hi = y(depth-error), lo = y(depth+error);
  const ticks = [5,10,15,20,25,30].map(d => {
    const major = d === 20 || d === 30;
    return `<line x1="${left-5*s}" x2="${major?right:left+7*s}" y1="${y(d)}" y2="${y(d)}" stroke="#53616b" stroke-dasharray="${major?'2 5':'none'}"/>` +
      (major ? `<text x="${left-8*s}" y="${y(d)+5*s}" text-anchor="end" font-size="${17*s}" fill="#a9b1ba">${d}</text>` : '');
  }).join('');
  node.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Focal depth ${depth} kilometers. The band spans the reported depth uncertainty of plus or minus ${error} kilometers.">
    <defs>
      <linearGradient id="section-fill" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="#24333c"/><stop offset="1" stop-color="#111a22"/></linearGradient>
      <pattern id="hatch" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M-2 2 2-2M0 9 9 0M7 11 11 7" stroke="#8296a2" stroke-width=".8" opacity=".18"/></pattern>
    </defs>
    <text x="${left}" y="${top-12*s}" fill="#c4cbd0" font-size="${19*s}">0 km · Surface</text>
    <rect x="${left}" y="${top}" width="${right-left}" height="${bottom-top}" fill="url(#section-fill)"/>
    <rect x="${left}" y="${top}" width="${right-left}" height="${bottom-top}" fill="url(#hatch)"/>
    <path d="M${left} ${top}H${right}" stroke="#a7b3b7" stroke-width="1.5"/>${ticks}
    <rect x="${left}" y="${hi}" width="${right-left}" height="${lo-hi}" fill="${accent}" opacity=".24"/>
    <path d="M${left} ${hi}H${right}M${left} ${lo}H${right}" stroke="${accent}" opacity=".68"/>
    <path d="M${dot} ${hi}V${lo}M${dot-5*s} ${hi}h${10*s}M${dot-5*s} ${lo}h${10*s}" stroke="${accent}" stroke-width="2"/>
    <circle cx="${dot}" cy="${y(depth)}" r="${6*s}" fill="${accent}" stroke="#F4F1EA" stroke-width="2"/>
    <text x="${labelX}" y="${y(depth)+9*s}" font-weight="700" font-size="${35*s}" fill="#F4F1EA">${record.depth} km</text>
    <text x="${labelX}" y="${lo+22*s}" font-size="${18*s}" fill="#b4bcc3">Event depth</text></svg>`;
}

async function drawHistogram() {
  const mids = catalog.counts.map((_,i)=>(catalog.edges[i]+catalog.edges[i+1])/2);
  const mag = +record.mag;
  const top = Math.max(...catalog.counts);
  const tooltip = catalog.counts.map((count,i)=>[catalog.edges[i],catalog.edges[i+1],numberFormat.format(count)]);
  await Plotly.newPlot(element('distribution'), [{type:'bar',x:mids,y:catalog.counts,width:.43,
    marker:{color:mids.map((_,i)=>mag>=catalog.edges[i]&&mag<catalog.edges[i+1]?accent:'#83959e')},
    customdata:tooltip,hovertemplate:'M %{customdata[0]} to &lt;%{customdata[1]}<br>%{customdata[2]} earthquakes<extra></extra>'},
    {type:'scatter',x:[mag],y:[top*.87],mode:'markers',marker:{size:7,color:accent},hovertemplate:'Selected event · M '+record.mag+'<extra></extra>'}],
    {margin:{l:7,r:8,t:6,b:20},showlegend:false,paper_bgcolor:transparent,plot_bgcolor:transparent,bargap:.1,
      xaxis:{range:[catalog.edges[0]-.08,catalog.edges.at(-1)+.08],fixedrange:true,showgrid:false,zeroline:false,
        showline:true,linecolor:'#38424c',tickmode:'array',tickvals:[-2,0,4,8],
        tickfont:{family:font,size:clamp(element('distribution').clientWidth*.037,10,16),color:'#939da7'}},
      yaxis:{range:[0,top*1.1],visible:false,fixedrange:true},shapes:[{type:'line',x0:mag,x1:mag,y0:0,y1:top*.87,
        line:{color:accent,width:1,dash:'dot'}}],hoverlabel:{bgcolor:'#223431',font:{family:font,color:'#f6f3e8',size:12}},dragmode:false},chartOptions);
}

async function initialize() {
  populateRecord();
  wireDialogs();
  drawDepth();
  await Promise.all([drawMap(),drawHistogram()]);
  const depth = element('depth-chart');
  const histogram = element('distribution');
  let resizeTimer;
  const resize = new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      // Plotly already sized both panels on first render. Preserve the current
      // map center and zoom when the responsive layout actually changes size.
      if (map.clientWidth !== map._fullLayout.width || map.clientHeight !== map._fullLayout.height) {
        const previous = currentView();
        const view = viewAt(previous.cx, previous.cy, previous.width);
        Plotly.relayout(map, {
          width: map.clientWidth, height: map.clientHeight,
          'xaxis.range': view.x, 'yaxis.range': view.y,
          annotations: mapDecorations().annotations
        });
      }
      if (histogram.clientWidth !== histogram._fullLayout.width || histogram.clientHeight !== histogram._fullLayout.height) {
        Plotly.relayout(histogram, {width: histogram.clientWidth, height: histogram.clientHeight});
      }
      const depthBox = depth.firstElementChild.viewBox.baseVal;
      if (depth.clientWidth !== depthBox.width || depth.clientHeight !== depthBox.height) drawDepth();
    }, 100);
  });
  [map, depth, histogram].forEach(node => resize.observe(node));
}
initialize().catch(error=>{ console.error('Could not render the seismic profile.',error); });
