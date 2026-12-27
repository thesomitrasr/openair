const f = document.getElementById('f'), $ = id => document.getElementById(id);
const show = () => { const c = f.captions.value; $('other').hidden = c !== 'other'; $('keybox').hidden = !c; $('gt').hidden = $('get').hidden = c !== 'groq'; $('cap').hidden = !!f.server.value.trim(); };
f.addEventListener('input', show);
$('get').onclick = e => { e.preventDefault(); meet.link('groq'); };
f.onsubmit = async e => {
  e.preventDefault(); $('bad').textContent = '';
  try { await meet.save({ ...Object.fromEntries(new FormData(f)), wifi: f.wifi.checked, groqTranslates: f.groqTranslates.checked }); document.querySelector('button').disabled = true; $('v').textContent = 'Restarting'; }
  catch (x) { $('bad').textContent = x.message.replace(/^Error invoking remote method '\w+': (\w*Error: )?/, ''); }
};
meet.settings().then(s => {
  f.wifi.checked = !!s.wifi; f.server.value = s.server || ''; f.captions.value = s.captions || ''; f.speechUrl.value = s.speechUrl || ''; f.speechModel.value = s.speechModel || ''; f.groqTranslates.checked = !!s.groqTranslates;
  if (s.hasKey) f.key.placeholder = 'Saved. Leave empty to keep it.'; $('noaddress').hidden = !!s.address; $('v').textContent = 'Version ' + s.version; show();
});
