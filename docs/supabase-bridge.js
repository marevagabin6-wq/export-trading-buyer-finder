/* Export Trading & Buyer Finder — Supabase connection */
(() => {
  const app = window.exportDesk;
  if (!app || !window.supabase?.createClient) {
    console.error('Export Desk bridge unavailable');
    return;
  }
  const $ = app.$;
  // Persist login on this browser/device so users do not need to log in on every visit.
  const client = window.supabase.createClient(
    'https://pfpuqfbbsrhdaeyyvtzm.supabase.co',
    'sb_publishable_Yuxmy5DkYyriUDQgfQ24ug_Sw3kjT_b',
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: window.localStorage,
        storageKey: 'export-finder-auth-v1'
      }
    }
  );
  window.exportDeskSupabase = client;
  let user = null, ready = false, deals = [];
  const msg = (s, bad=false) => { $('authMessage').textContent=s; $('authMessage').style.color=bad?'#b42318':'var(--muted)'; };
  const requireLogin = () => { if (!user || !ready) { msg('Login dulu dan tunggu data selesai dimuat sebelum mengubah data.',true); return false; } return true; };
  const buyerIn = r => ({id:r.id,created:r.created_at,company:r.company_name||'',country:r.country||'',contact:r.contact_person||'',email:r.contact_email||'',products:r.product_interest||'',website:r.website||'',evidence:r.source_url||'',notes:r.notes||'',state:r.verification_status==='verified'?'Terverifikasi':r.verification_status==='rejected'?'Ditolak':'Perlu ditinjau',date:r.verification_date||''});
  const buyerOut = x => ({company_name:x.company,country:x.country,contact_person:x.contact||null,contact_email:x.email||null,product_interest:x.products||null,website:x.website||null,source_url:x.evidence||null,notes:x.notes||null,verification_status:x.state==='Terverifikasi'?'verified':x.state==='Ditolak'?'rejected':'unverified',verification_date:x.date||null});
  const oppIn = r => ({id:r.id,product:r.product,market:r.market,hs:r.hs_code||'',period:r.period||'',demand:r.demand_score,growth:r.growth_score,supply:r.supply_score,margin:r.margin_score,risk:r.risk_score,score:r.total_score,evidence:r.evidence_url,notes:r.notes||'',created:r.created_at});
  const supIn = r => ({id:r.id,name:r.company_name,location:r.location,product:r.product,capacity:r.capacity||'',website:r.website||'',contact:r.contact||'',state:r.verification_status,date:r.verified_date||'',evidence:r.evidence_url,notes:r.notes||'',created:r.created_at});
  async function load() {
    if (!user) return;
    ready=false;
    const [b,o,s,d] = await Promise.all([
      client.from('export_buyers').select('*').order('created_at',{ascending:false}),
      client.from('export_opportunities').select('*').order('created_at',{ascending:false}),
      client.from('export_suppliers').select('*').order('created_at',{ascending:false}),
      client.from('export_deals').select('*').order('created_at',{ascending:false})
    ]);
    for (const x of [b,o,s,d]) if (x.error) throw x.error;
    // If this browser already has local-only records and the database is empty, offer a one-time migration.
    if (!b.data.length && !o.data.length && !s.data.length) {
      const localB=app.data||[], localO=app.opportunities||[], localS=app.suppliers||[];
      if ((localB.length||localO.length||localS.length) && confirm('Ada data lama yang tersimpan di browser ini. Impor data lama ke database Supabase sekarang? Data browser tidak akan dihapus.')) {
        if(localB.length){const {error}=await client.from('export_buyers').insert(localB.map(buyerOut));if(error)throw error;}
        if(localO.length){const {error}=await client.from('export_opportunities').insert(localO.map(x=>({product:x.product,market:x.market,hs_code:x.hs||null,period:x.period||null,demand_score:x.demand,growth_score:x.growth,supply_score:x.supply,margin_score:x.margin,risk_score:x.risk,total_score:x.score,evidence_url:x.evidence,notes:x.notes||null})));if(error)throw error;}
        if(localS.length){const {error}=await client.from('export_suppliers').insert(localS.map(x=>({company_name:x.name,location:x.location,product:x.product,capacity:x.capacity||null,website:x.website||null,contact:x.contact||null,verification_status:x.state,verified_date:x.date||null,evidence_url:x.evidence,notes:x.notes||null})));if(error)throw error;}
        return load();
      }
    }
    app.data=b.data.map(buyerIn); app.opportunities=o.data.map(oppIn); app.suppliers=s.data.map(supIn); deals=d.data;
    ready=true; app.render(); app.renderOpportunities(); app.renderSuppliers(); renderDeals();
    $('authStatus').textContent='Login sebagai '+user.email+'. Data tersimpan di Supabase.';
    msg('Terhubung. Data berhasil dimuat dari database.');
  }
  function renderDeals(){
    const el=$('dealSavedList');
    if(!deals.length){el.textContent='Belum ada simulasi tersimpan.';return;}
    el.innerHTML='<div style="overflow:auto"><table><thead><tr><th>Simulasi</th><th>Unit</th><th>Penjualan</th><th>Biaya input</th><th>Aksi</th></tr></thead><tbody>'+deals.map(d=>'<tr><td>'+app.esc(d.deal_name)+'<div class="label">'+app.esc(d.created_at?new Date(d.created_at).toLocaleDateString('id-ID'):'')+'</div></td><td>'+Number(d.quantity||0)+'</td><td>'+app.rupiah(Number(d.quantity||0)*Number(d.selling_price_per_unit||0))+'</td><td>'+app.rupiah(Number(d.quantity||0)*Number(d.purchase_cost_per_unit||0)+Number(d.packaging_cost||0)+Number(d.transport_cost||0)+Number(d.freight_cost||0)+Number(d.other_cost||0))+'</td><td><button class="btn deldeal" data-id="'+d.id+'">Hapus</button></td></tr>').join('')+'</tbody></table></div>';
  }
  async function refresh(){
    const {data:{session},error}=await client.auth.getSession();
    if(error) throw error;
    user=session?.user||null;
    $('authForm').style.display=user?'none':'grid'; $('logoutBtn').hidden=!user;
    $('authTitle').textContent=user?'Database terhubung':'Hubungkan akun database';
    $('authPanel').style.display=user?'none':'block';
    if(!user){ready=false;$('authStatus').textContent='Login untuk menyimpan data Export Finder di Supabase, bukan hanya di browser ini.';msg('Belum login. Data di database belum dimuat.');return;}
    $('authStatus').textContent='Login sebagai '+user.email+'. Memuat data…';
    try{await load()}catch(e){ready=false;msg('Gagal memuat database: '+(e.message||e),true);}
  }
  $('authForm').onsubmit=async e=>{e.preventDefault();const btn=$('loginBtn');btn.disabled=true;msg('Sedang login…');try{const {error}=await client.auth.signInWithPassword({email:$('authEmail').value.trim(),password:$('authPassword').value});if(error)throw error;msg('Login berhasil, memuat database…');}catch(err){msg(err.message||'Login gagal.',true);}finally{btn.disabled=false;}};
  $('signupBtn').onclick=async()=>{const email=$('authEmail').value.trim(),password=$('authPassword').value;if(!email||password.length<8){msg('Isi email dan password minimal 8 karakter dulu.',true);return;}const btn=$('signupBtn');btn.disabled=true;msg('Membuat akun website…');try{const {data,error}=await client.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname}});if(error)throw error;if(data.session)msg('Akun dibuat, sedang memuat database…');else msg('Konfirmasi email cukup sekali. Setelah dikonfirmasi, login sekali di browser ini. Jangan pilih “Buat akun website” lagi.');}catch(err){msg(err.message||'Gagal membuat akun.',true);}finally{btn.disabled=false;}};
  $('logoutBtn').onclick=async()=>{const {error}=await client.auth.signOut();if(error)msg(error.message,true);await refresh();};
  client.auth.onAuthStateChange((event,session)=>{user=session?.user||null;if(['SIGNED_IN','SIGNED_OUT','TOKEN_REFRESHED','USER_UPDATED'].includes(event))setTimeout(()=>refresh().catch(e=>msg(e.message,true)),0);});

  $('form').onsubmit=async e=>{e.preventDefault();if(!requireLogin())return;const id=$('id').value;const x={id:id||crypto.randomUUID()};[['company','company'],['country','country'],['contact','contact'],['email','email'],['products','products'],['website','website'],['evidence','evidence'],['notes','notes'],['state','state'],['date','date']].forEach(([a,b])=>x[b]=$(a).value.trim());if(x.state==='Terverifikasi'&&!x.date)x.date=new Date().toISOString().slice(0,10);try{const q=id?client.from('export_buyers').update(buyerOut(x)).eq('id',id):client.from('export_buyers').insert(buyerOut(x));const {error}=await q;if(error)throw error;app.bg.classList.remove('open');await load();msg('Buyer berhasil disimpan ke Supabase.');}catch(err){msg('Buyer gagal disimpan: '+err.message,true);}};
  $('rows').onclick=async e=>{if(!requireLogin())return;const id=e.target.dataset.id;if(e.target.classList.contains('edit'))app.open((app.data||[]).find(x=>x.id===id));if(e.target.classList.contains('del')&&confirm('Hapus buyer dari database?'))try{const {error}=await client.from('export_buyers').delete().eq('id',id);if(error)throw error;await load();}catch(err){msg('Gagal menghapus buyer: '+err.message,true);}};
  $('oppForm').onsubmit=async e=>{e.preventDefault();if(!requireLogin())return;const o={product:$('oppProduct').value.trim(),market:$('oppMarket').value.trim(),hs:$('oppHs').value.trim(),period:$('oppPeriod').value.trim(),demand:Number($('oppDemand').value),growth:Number($('oppGrowth').value),supply:Number($('oppSupply').value),margin:Number($('oppMargin').value),risk:Number($('oppRisk').value),evidence:$('oppEvidence').value.trim(),notes:$('oppNotes').value.trim()};if(!app.safe(o.evidence)){alert('Masukkan URL sumber bukti HTTP/HTTPS yang valid.');return;}o.score=app.scoreOpportunity(o);try{const {error}=await client.from('export_opportunities').insert({product:o.product,market:o.market,hs_code:o.hs||null,period:o.period||null,demand_score:o.demand,growth_score:o.growth,supply_score:o.supply,margin_score:o.margin,risk_score:o.risk,total_score:o.score,evidence_url:o.evidence,notes:o.notes||null});if(error)throw error;e.target.reset();['oppDemand','oppGrowth','oppSupply','oppMargin','oppRisk'].forEach(id=>$(id).value=50);await load();msg('Peluang berhasil disimpan ke Supabase.');}catch(err){msg('Gagal menyimpan peluang: '+err.message,true);}};
  $('oppRows').onclick=async e=>{if(!requireLogin())return;const id=e.target.dataset.id;if(e.target.classList.contains('delopp')&&confirm('Hapus peluang dari database?'))try{const {error}=await client.from('export_opportunities').delete().eq('id',id);if(error)throw error;await load();}catch(err){msg('Gagal menghapus peluang: '+err.message,true);}};
  $('supplierForm').onsubmit=async e=>{e.preventDefault();if(!requireLogin())return;const s={name:$('supName').value.trim(),location:$('supLocation').value.trim(),product:$('supProduct').value.trim(),capacity:$('supCapacity').value.trim(),website:$('supWebsite').value.trim(),contact:$('supContact').value.trim(),state:$('supState').value,date:$('supDate').value,evidence:$('supEvidence').value.trim(),notes:$('supNotes').value.trim()};if(!app.safe(s.evidence)){alert('Masukkan URL bukti HTTP/HTTPS yang valid.');return;}try{const {error}=await client.from('export_suppliers').insert({company_name:s.name,location:s.location,product:s.product,capacity:s.capacity||null,website:s.website||null,contact:s.contact||null,verification_status:s.state,verified_date:s.date||null,evidence_url:s.evidence,notes:s.notes||null});if(error)throw error;e.target.reset();await load();msg('Supplier berhasil disimpan ke Supabase.');}catch(err){msg('Gagal menyimpan supplier: '+err.message,true);}};
  $('supRows').onclick=async e=>{if(!requireLogin())return;const id=e.target.dataset.id;if(e.target.classList.contains('delsup')&&confirm('Hapus supplier dari database?'))try{const {error}=await client.from('export_suppliers').delete().eq('id',id);if(error)throw error;await load();}catch(err){msg('Gagal menghapus supplier: '+err.message,true);}};
  $('saveDealBtn').onclick=async()=>{if(!requireLogin())return;const quantity=+$('dealQty').value,selling=+$('dealSell').value,buy=+$('dealBuy').value,pack=+$('dealPack').value,transport=+$('dealTransport').value,freight=+$('dealFreight').value,other=+$('dealOther').value,risk=+$('dealRiskPct').value;try{const {error}=await client.from('export_deals').insert({deal_name:'Simulasi '+new Date().toLocaleString('id-ID'),quantity,selling_price_per_unit:selling,purchase_cost_per_unit:buy,packaging_cost:pack,transport_cost:transport,freight_cost:freight,other_cost:other,risk_reserve_percent:risk,currency_code:'IDR',notes:'Simulasi tersimpan dari Deal Analyzer.'});if(error)throw error;await load();msg('Simulasi berhasil disimpan ke Supabase.');}catch(err){msg('Gagal menyimpan simulasi: '+err.message,true);}};
  $('dealSavedList').onclick=async e=>{if(!requireLogin())return;const id=e.target.dataset.id;if(e.target.classList.contains('deldeal')&&confirm('Hapus simulasi ini?'))try{const {error}=await client.from('export_deals').delete().eq('id',id);if(error)throw error;await load();}catch(err){msg('Gagal menghapus simulasi: '+err.message,true);}};
  $('exportBtn').onclick=$('exportTop').onclick=()=>{if(!requireLogin())return;const keys=['company','country','contact','email','products','website','state','date','evidence','notes'],quote=v=>'"'+String(v||'').replace(/"/g,'""')+'"',csv=[keys.join(','),...(app.data||[]).map(x=>keys.map(k=>quote(x[k])).join(','))].join('\r\n'),a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv'}));a.download='buyer-export.csv';a.click();URL.revokeObjectURL(a.href);};
  // CSV import inserts directly into the authenticated database.
  $('importBtn').onclick=()=>{if(!requireLogin())return;$('file').click();};
  $('file').onchange=async e=>{if(!requireLogin())return;try{const text=await e.target.files[0].text();const rows=[];let row=[],cell='',quoted=false;for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'&&text[i+1]==='"'){cell+='"';i++;}else if(c==='"')quoted=false;else cell+=c;}else if(c==='"')quoted=true;else if(c===','){row.push(cell);cell='';}else if(c==='\n'){row.push(cell);rows.push(row);row=[];cell='';}else if(c!=='\r')cell+=c;}row.push(cell);if(row.length>1||row[0])rows.push(row);const heads=rows.shift().map(x=>x.trim().replace(/^\ufeff/,''));if(!heads.includes('company')||!heads.includes('country'))throw Error('CSV harus punya kolom company dan country.');const incoming=rows.filter(r=>r.some(Boolean)).map(r=>{const x={};heads.forEach((h,i)=>x[h]=r[i]||'');return x;}).filter(x=>x.company&&x.country);if(incoming.length){const {error}=await client.from('export_buyers').insert(incoming.map(buyerOut));if(error)throw error;}await load();msg(incoming.length+' buyer berhasil diimpor ke Supabase.');}catch(err){msg('Impor CSV gagal: '+err.message,true);}finally{e.target.value='';}};
  refresh().catch(e=>msg('Gagal menyambungkan Supabase: '+e.message,true));
})();