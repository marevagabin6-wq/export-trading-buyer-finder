(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money = n => n == null || !Number.isFinite(Number(n)) ? 'Tidak tersedia' : new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:'compact',maximumFractionDigits:1}).format(Number(n));
  const num = n => n == null || !Number.isFinite(Number(n)) ? '—' : new Intl.NumberFormat('id-ID',{maximumFractionDigits:1}).format(Number(n));
  let feed = null, items = [];
  const productMeta = {
    '090111': {local:'Kopi',ease:65,capital:60,competition:55},
    '180100': {local:'Kakao',ease:58,capital:52,competition:58},
    '090411': {local:'Lada',ease:70,capital:68,competition:60},
    '940360': {local:'Kayu legal / furnitur',ease:42,capital:35,competition:63},
    '460212': {local:'Rotan',ease:62,capital:55,competition:45}
  };
  function score(row) {
    const m=productMeta[row.hs]||{ease:45,capital:40,competition:55};
    const growth=row.growthPct;
    const demandScore=row.latestValue>0?Math.min(100,Math.max(20,50+(growth==null?0:growth)*1.1)):35;
    const growthScore=growth==null?40:Math.min(100,Math.max(0,50+growth));
    const supply=m.ease;
    const marginPotential=45; // belum ada data biaya/margin supplier yang tervalidasi
    const risk=100-m.competition;
    return Math.round(demandScore*.25+growthScore*.15+supply*.20+m.ease*.15+marginPotential*.15+(100-risk)*.10);
  }
  function buildRows() {
    const map=new Map();
    for(const r of (feed?.records||[])){
      const key=[r.hs,r.market].join('|');
      if(!map.has(key)) map.set(key,{hs:r.hs,product:r.product,localInput:r.localInput,market:r.market,years:{}});
      const o=map.get(key); o.years[r.year]=r.tradeValueUsd == null ? null : Number(r.tradeValueUsd);
    }
    return [...map.values()].map(o=>{
      const years=Object.keys(o.years).map(Number).filter(y=>o.years[y] != null && Number.isFinite(o.years[y])).sort((a,b)=>a-b);
      const latestYear=years.at(-1), priorYear=years.length>1?years.at(-2):null;
      const latestValue=latestYear==null?null:o.years[latestYear], priorValue=priorYear==null?null:o.years[priorYear];
      const growthPct=priorValue>0&&latestValue!=null?((latestValue-priorValue)/priorValue)*100:null;
      const row={...o,latestYear,priorYear,latestValue,priorValue,growthPct};
      row.score=score(row);
      row.label=row.growthPct!=null&&row.growthPct>=15?'RISING DEMAND':row.latestValue!=null&&row.latestValue>0?'RURAL OPPORTUNITY':'WATCHLIST';
      return row;
    }).sort((a,b)=>b.score-a.score);
  }
  function render() {
    const status=$('radarStatus');
    if(!feed){status.textContent='Memuat data perdagangan resmi…';return}
    items=buildRows();
    const products=new Set(items.map(x=>x.product));
    $('radarUpdated').textContent=feed.updatedAt?'Pengambilan data: '+new Date(feed.updatedAt).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})+' WIB':'Feed belum berhasil diperbarui';
    $('radarSource').textContent=feed.retrievalNote||'Data perdagangan tahunan. Data bukan harga harian dan bukan bukti buyer aktif.';
    $('radarProducts').textContent=products.size;
    $('radarMarkets').textContent=new Set(items.map(x=>x.market)).size;
    $('radarRecords').textContent=items.length;
    const newest=items.map(x=>x.latestYear).filter(Boolean).sort((a,b)=>b-a)[0];
    $('radarPeriod').textContent=newest||'—';
    const filter=$('radarProductFilter').value, q=$('radarCountryFilter').value.trim().toLowerCase();
    const shown=items.filter(x=>(!filter||x.hs===filter)&&(!q||x.market.toLowerCase().includes(q)));
    $('radarRows').innerHTML=shown.slice(0,100).map(x=>'<tr><td><b>'+esc(x.product)+'</b><div class="label">HS '+esc(x.hs)+'</div></td><td>'+esc(x.market)+'</td><td>'+esc(x.localInput)+'</td><td>'+money(x.latestValue)+'<div class="label">'+esc(x.latestYear||'')+'</div></td><td>'+(x.growthPct==null?'Belum cukup data':(x.growthPct>=0?'+':'' )+num(x.growthPct)+'%')+'</td><td><span class="oppscore">'+x.score+'/100</span><div class="label">'+esc(x.label)+'</div></td><td><a href="https://comtrade.un.org/en/api-docs" target="_blank" rel="noopener">UN Comtrade ↗</a></td></tr>').join('');
    $('radarEmpty').style.display=shown.length?'none':'block';
    const leaders=items.slice(0,6);
    $('radarLeaders').innerHTML=leaders.length?leaders.map(x=>'<div class="mini"><span><b>'+esc(x.product)+'</b><div class="label">'+esc(x.market)+' · skor penyaringan '+x.score+'/100</div></span><span class="oppscore">'+(x.growthPct==null?'—':(x.growthPct>=0?'+':'')+num(x.growthPct)+'%')+'</span></div>').join(''):'<div class="empty">Belum ada data. Jalankan workflow pengumpulan data.</div>';
    const growthRows=items.filter(x=>x.growthPct!=null).sort((a,b)=>Math.abs(b.growthPct)-Math.abs(a.growthPct)).slice(0,6);
    const maxGrowth=Math.max(1,...growthRows.map(x=>Math.abs(x.growthPct)));
    $('radarGrowthChart').innerHTML=growthRows.length?growthRows.map(x=>'<div class="barcol"><span class="label">'+(x.growthPct>=0?'+':'')+num(x.growthPct)+'%</span><div class="bar" style="height:'+Math.max(8,Math.abs(x.growthPct)/maxGrowth*82)+'%"></div><span>'+esc(x.product.split(' ')[0])+'</span></div>').join(''):'<div class="empty">Belum cukup data untuk membandingkan pertumbuhan.</div>';
    $('radarWarnings').innerHTML=(feed.errors||[]).length?'<div class="note">Sebagian permintaan data gagal: '+feed.errors.length+'. Data yang tidak tersedia tidak diisi dengan angka rekaan.</div>':'';
    if(!items.length) status.textContent='Belum ada data perdagangan yang berhasil diambil. Buka GitHub Actions dan jalankan “Refresh Daily Export Radar”.';
    else status.textContent='Data terbaca: '+items.length+' kombinasi produk-pasar. Ini statistik impor tahunan, bukan harga harian atau buyer terverifikasi.';
  }
  async function load() {
    $('radarReload').disabled=true;$('radarStatus').textContent='Mengambil feed data resmi…';
    try {
      const res=await fetch('./radar.json?ts='+Date.now(),{cache:'no-store'});
      if(!res.ok) throw new Error('Feed belum tersedia ('+res.status+')');
      feed=await res.json(); render();
    } catch(e) { $('radarStatus').textContent='Gagal membaca feed: '+e.message+'. Pastikan workflow GitHub Actions sudah berhasil.'; }
    finally {$('radarReload').disabled=false;}
  }
  $('radarReload')?.addEventListener('click',load);
  $('radarProductFilter')?.addEventListener('change',render);
  $('radarCountryFilter')?.addEventListener('input',render);
  $('radarExport')?.addEventListener('click',()=>{
    const rows=items.map(x=>({product:x.product,hs:x.hs,market:x.market,localInput:x.localInput,latestYear:x.latestYear,importValueUSD:x.latestValue,priorYear:x.priorYear,priorImportValueUSD:x.priorValue,growthPct:x.growthPct,screeningScore:x.score,source:'UN Comtrade Public Preview API'}));
    const quote=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
    const keys=Object.keys(rows[0]||{product:'',hs:'',market:''});
    const csv=[keys.join(','),...rows.map(r=>keys.map(k=>quote(r[k])).join(','))].join('\r\n');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv'}));a.download='daily-export-radar.csv';a.click();URL.revokeObjectURL(a.href);
  });
  load();
})();
