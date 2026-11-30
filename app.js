'use strict';
const KEY = 'diyet-v1';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// Yaklaşık porsiyon kalorileri
const BESINLER = [
['Haşlanmış yumurta (1 adet)',75],['Beyaz peynir (30 g)',90],['Kaşar peyniri (30 g)',110],['Zeytin (5 adet)',30],
['Ekmek (1 dilim)',70],['Tam buğday ekmeği (1 dilim)',65],['Simit (1 adet)',320],['Menemen (1 porsiyon)',220],
['Bal (1 yemek kaşığı)',65],['Tereyağı (1 tatlı kaşığı)',40],['Yulaf (40 g)',150],['Süt (1 bardak)',120],
['Yoğurt (1 kase)',120],['Ayran (1 bardak)',75],['Mercimek çorbası (1 kase)',150],['Tavuk göğsü, ızgara (120 g)',200],
['Köfte, ızgara (4 adet)',300],['Balık, ızgara (150 g)',250],['Kuru fasulye (1 porsiyon)',250],['Nohut yemeği (1 porsiyon)',280],
['Zeytinyağlı sebze (1 porsiyon)',160],['Pirinç pilavı (1 porsiyon)',280],['Bulgur pilavı (1 porsiyon)',220],['Makarna (1 porsiyon)',300],
['Salata, 1 kaşık yağlı',120],['Lahmacun (1 adet)',270],['Tavuk döner dürüm (1 adet)',450],['Elma (1 adet)',80],
['Muz (1 adet)',100],['Portakal (1 adet)',65],['Ceviz (3 tam)',100],['Badem (10 adet)',70],
['Baklava (1 dilim)',200],['Sütlaç (1 kase)',250],['Çikolata (30 g)',160],['Çay, şekersiz',2],['Şeker (1 küp)',10],['Kola (1 kutu)',140]];
// [ad, MET değeri]
const AKTIVITELER = [['Yürüyüş (normal)',3.5],['Tempolu yürüyüş',4.5],['Koşu',8],['Bisiklet',6],['Yüzme',6],['Ağırlık çalışması',4],['Pilates / yoga',3],['Dans',5],['Ev işi',3],['Futbol',7]];
const GUNLER = ['Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi','Pazar'];
const OGUNLER = ['Kahvaltı','Öğle','Akşam','Ara öğün'];

const bos = () => ({profil:null, gunler:{}, plan:{}, kilolar:{}, anahtar:'', model:'gemini-flash-latest'});
let veri = bos();
try { veri = Object.assign(bos(), JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}
const kaydet = () => { try { localStorage.setItem(KEY, JSON.stringify(veri)); } catch (e) { alert('Kayıt yapılamadı. Tarayıcı depolamasını kontrol et.'); } };
const tarih = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const gun = () => veri.gunler[tarih()] || (veri.gunler[tarih()] = {yemek:[], akt:[], su:0});

const bkiHesap = (kg, cm) => kg / (cm/100) ** 2;
function hedefKalori(p) {
  const bmr = 10*p.kilo + 6.25*p.boy - 5*p.yas + (p.cins === 'e' ? 5 : -161); // Mifflin-St Jeor
  let k = bmr * 1.2;
  if (p.hedef === 'ver' && bkiHesap(p.kilo, p.boy) >= 18.5) k -= 400;
  if (p.hedef === 'al') k += 300;
  return Math.round(Math.max(k, p.cins === 'e' ? 1500 : 1200));
}
const aktKalori = (met, kg, dk) => Math.round((met - 1) * kg * dk / 60);

function satir(metin, i, tur) {
  return `<div class="item"><span>${metin}</span><button class="alt" data-sil="${tur}" data-i="${esc(i)}">Sil</button></div>`;
}
function ciz() {
  const g = gun(), p = veri.profil;
  const yenen = g.yemek.reduce((t, y) => t + y.kal, 0);
  const yakilan = g.akt.reduce((t, a) => t + a.kal, 0);
  if (p) {
    const hak = hedefKalori(p) + yakilan, kalan = hak - yenen;
    $('kalan').textContent = kalan;
    $('kalan').className = 'big' + (kalan < 0 ? ' neg' : '');
    $('ozet').textContent = `Günlük hak ${hak} (temel ${hedefKalori(p)} + aktivite ${yakilan}) · Yenen ${yenen} kcal`;
  } else {
    $('kalan').textContent = '–';
    $('ozet').textContent = 'Önce Ayarlar bölümünden bilgilerini gir.';
  }
  $('aktListe').innerHTML = g.akt.map((a, i) => satir(`${esc(a.ad)}, ${a.dk} dk: +${a.kal} kcal`, i, 'akt')).join('');
  $('yemekListe').innerHTML = g.yemek.map((y, i) => satir(`<small>${esc(y.ogun)}</small><br>${esc(y.ad)}: ${y.kal} kcal`, i, 'yemek')).join('') || '<small>Henüz kayıt yok.</small>';
  $('su').innerHTML = Array.from({length: Math.max(10, g.su + 1)}, (_, i) => `<button data-su="${i+1}" class="${i < g.su ? 'on' : ''}">🥛</button>`).join('');
  $('suYazi').textContent = `${g.su} bardak (yaklaşık ${(g.su * 0.2).toFixed(1)} litre)`;
  cizKilo();
}
function cizKilo() {
  const t = Object.keys(veri.kilolar).sort(), v = t.map(d => veri.kilolar[d]);
  if (t.length > 1) {
    const min = Math.min(...v) - 1, max = Math.max(...v) + 1;
    const z = d => new Date(d).getTime(), ilk = z(t[0]), son = z(t[t.length-1]);
    const n = t.map((d, i) => [40 + (z(d) - ilk) / (son - ilk) * 270, 150 - (v[i] - min) / (max - min) * 130]);
    $('grafik').innerHTML = `<svg viewBox="0 0 320 175"><text x="2" y="24" font-size="11">${max.toFixed(0)}</text><text x="2" y="152" font-size="11">${min.toFixed(0)}</text>
<polyline fill="none" stroke="#2e7d4f" stroke-width="2.5" points="${n.map(a => a.join(',')).join(' ')}"/>${n.map(a => `<circle cx="${a[0]}" cy="${a[1]}" r="3" fill="#2e7d4f"/>`).join('')}
<text x="40" y="170" font-size="10">${esc(t[0])}</text><text x="310" y="170" font-size="10" text-anchor="end">${esc(t[t.length-1])}</text></svg>`;
  } else $('grafik').innerHTML = '<small>Grafik için en az iki farklı günün kaydı gerekir.</small>';
  $('kgListe').innerHTML = t.slice().reverse().slice(0, 10).map(d => satir(`${esc(d)}: ${Number(veri.kilolar[d])} kg`, d, 'kilo')).join('');
  const p = veri.profil;
  if (!p) { $('bki').innerHTML = '<small>Ayarlardan bilgilerini gir.</small>'; return; }
  const b = bkiHesap(p.kilo, p.boy);
  const s = b < 18.5 ? 'Zayıf' : b < 25 ? 'Normal' : b < 30 ? 'Fazla kilolu' : 'Obezite aralığı';
  $('bki').innerHTML = `<div class="big">${b.toFixed(1)}</div><div class="center">${s}</div>` +
    (b < 18.5 && p.hedef === 'ver' ? '<small>Endeksin düşük olduğu için kalori açığı uygulanmıyor.</small>' : '');
}

function yemekEkle(ad, kal, ogun = $('ogun').value) {
  gun().yemek.push({ad, kal: Math.round(kal), ogun}); kaydet(); ciz();
}
function sekme(s) {
  document.querySelectorAll('section').forEach(e => e.classList.toggle('on', e.id === s));
  document.querySelectorAll('nav button').forEach(e => e.classList.toggle('on', e.dataset.s === s));
  scrollTo(0, 0); ciz();
}

$('besin').innerHTML = BESINLER.map((b, i) => `<option value="${i}">${b[0]} · ${b[1]} kcal</option>`).join('');
$('akt').innerHTML = AKTIVITELER.map((a, i) => `<option value="${i}">${a[0]}</option>`).join('');
$('gun').innerHTML = GUNLER.map(g => `<option>${g}</option>`).join('');
$('gun').value = GUNLER[(new Date().getDay() + 6) % 7];
function planCiz() {
  const p = veri.plan[$('gun').value] || {};
  $('plan').innerHTML = OGUNLER.map(o => `<label>${o}<textarea rows="3" data-ogun="${o}">${esc(p[o] || '')}</textarea></label>`).join('');
}
$('gun').onchange = planCiz;
$('plan').oninput = e => { const g = $('gun').value; (veri.plan[g] || (veri.plan[g] = {}))[e.target.dataset.ogun] = e.target.value; kaydet(); };

document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.s) sekme(b.dataset.s);
  if (b.dataset.su) { const n = +b.dataset.su; gun().su = gun().su === n ? n - 1 : n; kaydet(); ciz(); }
  if (b.dataset.sil) {
    const i = b.dataset.i;
    if (b.dataset.sil === 'kilo') delete veri.kilolar[i]; else gun()[b.dataset.sil].splice(+i, 1);
    kaydet(); ciz();
  }
});
$('besinEkle').onclick = () => {
  const [ad, kal] = BESINLER[$('besin').value], n = +$('adet').value;
  if (!(n > 0)) return alert('Porsiyon sayısını gir.');
  yemekEkle(`${ad} × ${n}`, kal * n);
};
$('ozelEkle').onclick = () => {
  const ad = $('ozelAd').value.trim(), kal = +$('ozelKal').value;
  if (!ad || !(kal > 0)) return alert('Yiyecek adı ve kalori gir.');
  yemekEkle(ad, kal); $('ozelAd').value = $('ozelKal').value = '';
};
$('aktEkle').onclick = () => {
  if (!veri.profil) return alert('Önce Ayarlar bölümünden bilgilerini gir.');
  const [ad, met] = AKTIVITELER[$('akt').value], dk = +$('sure').value;
  if (!(dk > 0 && dk <= 600)) return alert('Süreyi 1 ile 600 dakika arasında gir.');
  gun().akt.push({ad, dk, kal: aktKalori(met, veri.profil.kilo, dk)}); $('sure').value = ''; kaydet(); ciz();
};
$('kgEkle').onclick = () => {
  const k = +$('kg').value;
  if (!(k >= 30 && k <= 300)) return alert('Geçerli bir kilo gir.');
  veri.kilolar[tarih()] = k;
  if (veri.profil) { veri.profil.kilo = k; $('agirlik').value = k; }
  $('kg').value = ''; kaydet(); ciz();
};
$('profilKaydet').onclick = () => {
  const p = {cins: $('cins').value, yas: +$('yas').value, boy: +$('boy').value, kilo: +$('agirlik').value, hedef: $('hedef').value};
  if (!(p.yas >= 18 && p.yas <= 100)) return alert('Hesaplama 18-100 yaş arası yetişkinler içindir.');
  if (!(p.boy >= 120 && p.boy <= 230 && p.kilo >= 30 && p.kilo <= 300)) return alert('Boy ve kiloyu kontrol et.');
  veri.profil = p; veri.kilolar[tarih()] = p.kilo; kaydet(); sekme('bugun');
};
$('anahtarKaydet').onclick = () => {
  veri.anahtar = $('anahtar').value.trim(); veri.model = $('model').value.trim() || bos().model; kaydet(); alert('Kaydedildi.');
};

function kucult(dosya) {
  return new Promise((tamam, hata) => {
    const img = new Image(), url = URL.createObjectURL(dosya);
    img.onload = () => {
      const o = Math.min(1, 1024 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = img.width * o; c.height = img.height * o;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); tamam(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => hata(new Error('Fotoğraf açılamadı.'));
    img.src = url;
  });
}
let tahmin = [];
async function analiz(resim) {
  const soru = 'Bu yemek fotoğrafındaki yiyecekleri belirle. Her biri için görünen miktara göre tahmini kaloriyi ver. Yalnızca şu JSON biçiminde yanıtla: {"yiyecekler":[{"ad":"Türkçe ad ve tahmini miktar","kalori":123}]}. Yemek yoksa boş liste ver.';
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(veri.model)}:generateContent`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json', 'x-goog-api-key': veri.anahtar},
    body: JSON.stringify({contents: [{parts: [{inline_data: {mime_type: 'image/jpeg', data: resim.split(',')[1]}}, {text: soru}]}], generationConfig: {responseMimeType: 'application/json'}})
  });
  if (!r.ok) {
    const m = {400: 'Anahtar veya istek geçersiz.', 403: 'Anahtarın izni yok.', 404: 'Model bulunamadı. Ayarlardaki model adını kontrol et.', 429: 'Kullanım sınırı doldu. Daha sonra dene.'};
    throw new Error((m[r.status] || 'Servis hatası.') + ` (${r.status})`);
  }
  const j = await r.json();
  const metin = (j.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
  let liste;
  try { liste = JSON.parse(metin).yiyecekler; } catch (e) { throw new Error('Yanıt okunamadı. Tekrar dene.'); }
  return (liste || []).filter(y => y && y.ad && Number(y.kalori) >= 0);
}
$('foto').onchange = $('galeri').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  const kutu = $('fotoSonuc');
  if (!veri.anahtar) { kutu.innerHTML = '<p>Önce Ayarlar bölümüne API anahtarını gir.</p>'; e.target.value = ''; return; }
  try {
    const resim = await kucult(f);
    kutu.innerHTML = `<img class="prev" src="${resim}" alt="Tabak"><p>İnceleniyor…</p>`;
    tahmin = await analiz(resim);
    kutu.querySelector('p').remove();
    if (!tahmin.length) { kutu.insertAdjacentHTML('beforeend', '<p>Fotoğrafta yiyecek bulunamadı.</p>'); return; }
    kutu.insertAdjacentHTML('beforeend', tahmin.map(y => `<div class="row tahmin"><input value="${esc(y.ad)}"><input type="number" style="flex:0 0 90px" value="${Math.round(y.kalori)}"></div>`).join('') +
      '<small>İstemediğin satırın kalorisini 0 yap.</small><button id="tahminEkle">Öğüne ekle</button>');
    $('tahminEkle').onclick = () => {
      kutu.querySelectorAll('.tahmin').forEach(s => { const [a, k] = s.querySelectorAll('input'); if (+k.value > 0) yemekEkle(a.value, +k.value); });
      kutu.innerHTML = '<p>Eklendi ✔</p>';
    };
  } catch (err) {
    kutu.innerHTML = `<p class="neg">${esc(err instanceof TypeError ? 'İnternet bağlantısını kontrol et.' : err.message)}</p>`;
  } finally { e.target.value = ''; }
};

$('yedekAl').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({...veri, anahtar: ''})], {type: 'application/json'}));
  a.download = `diyet-yedek-${tarih()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('yedekYukle').onchange = async e => {
  try {
    const y = JSON.parse(await e.target.files[0].text());
    if (!y || !y.gunler || !y.kilolar) throw 0;
    if (confirm('Mevcut kayıtlar yedekle değiştirilecek. Devam?')) { veri = Object.assign(bos(), y, {anahtar: veri.anahtar}); kaydet(); location.reload(); }
  } catch (err) { alert('Bu dosya geçerli bir yedek değil.'); }
  e.target.value = '';
};

if (veri.profil) { const p = veri.profil; $('cins').value = p.cins; $('yas').value = p.yas; $('boy').value = p.boy; $('agirlik').value = p.kilo; $('hedef').value = p.hedef; }
$('anahtar').value = veri.anahtar; $('model').value = veri.model;
planCiz(); sekme(veri.profil ? 'bugun' : 'ayar');
document.addEventListener('visibilitychange', () => { if (!document.hidden) ciz(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
