/* ST G-ERP - English / Banglish switch for the phone app.
   Banglish = easy Bangla written in English letters, the way the floor writes it.
   The page stays English in the code; when Banglish is on, every text and placeholder on the screen is changed
   (also the parts the scripts draw later - a MutationObserver watches the page). The choice is kept per phone. */
'use strict';
const I18N = {};
I18N.key = 'shl_lang';
I18N.on = (function () { try { return localStorage.getItem(I18N.key) === 'bn'; } catch (e) { return false; } })();
I18N.dict = {
  // navigation, headers
  'Lines': 'Line', 'MP/Target': 'MP/Target', 'Entry': 'Entry', 'Summary': 'Summary', 'Capacity': 'Capacity',
  'Production': 'Production', 'Orders': 'Order', 'WIP': 'WIP', 'Alerts': 'Alert', 'Data Entry': 'Data Entry',
  'Production Summary': 'Production Summary', 'Order Status': 'Order er obostha', 'Manpower & Target': 'Manpower o Target',
  'Capacity Study': 'Capacity Study', 'Capacity studies': 'Capacity study', 'Skill Matrix': 'Skill Matrix',
  // sign in
  'Sign in': 'Sign in', 'Username': 'Username', 'Password': 'Password', 'Same username and password as the ERP.': 'ERP er username o password diye dhuko.',
  'Hourly production': 'Ghontar production',
  // line list
  'Find line…': 'Line khojo…', 'no style yet': 'ekhono style nai', 'due': 'baki', 'Outside working hours': 'Kajer shomoy noy', 'All entered': 'Shob dewa hoyeche',
  // hourly entry
  'Hourly entry': 'Ghontar entry', 'Hour report': 'Ghontar report', 'Running hour': 'Cholti ghonta', 'Hour': 'Ghonta', 'Hour target': 'Ghontar target',
  'Quality (end-line QC)': 'Quality (line sheshe QC)', 'All passed': 'Shob pass', 'Checked': 'Check', 'Alter': 'Alter', 'Reject': 'Reject', 'Pass': 'Pass',
  'Defects found': 'Defect paoa geche', '(tap to add)': '(tap kore jog koro)', 'More defects ▾': 'Aro defect ▾',
  'NPT (lost time)': 'NPT (nosto shomoy)', 'Minutes': 'Minit', 'Reason': 'Karon', 'Note': 'Note', 'Anything to report this hour…': 'Ei ghontay kichu janate chaile likho…',
  'Type this hour and press Save': 'Ei ghontar output likhe Save chapo', 'Not saved yet — press Save': 'Ekhono save hoyni — Save chapo',
  'Saved — change and save again if needed': 'Save hoyeche — dorkar hole bodle abar save koro', 'View only': 'Shudhu dekha jabe',
  'Manpower & target': 'Manpower o target', 'Morning manpower': 'Shokaler manpower', 'Day target': 'Diner target', 'Target/hr': 'Target/ghonta',
  'Output': 'Output', 'Target so far': 'Ekhon porjonto target', 'Achieved': 'Achieve', 'Efficiency': 'Efficiency', 'DHU': 'DHU', 'NPT': 'NPT',
  '+ Another style on this line': '+ Ei line e arek style', 'Choose buyer, then style': 'Age buyer, tarpor style bachai koro',
  'Lunch': 'Lunch', 'Total': 'Mot', 'Quality today': 'Ajker quality', 'Tap an hour to open it.': 'Ghontay tap korle khulbe.', 'Nothing entered yet.': 'Ekhono kichu dewa hoyni.',
  'missing': 'baki', 'Saving…': 'Save hocche…', 'Loading…': 'Load hocche…', 'Checking…': 'Dekhchi…',
  // picker
  'Choose the buyer': 'Buyer bachai koro', '1 · Buyer': '1 · Buyer', '2 · Style': '2 · Style', 'Buyers': 'Buyer', '‹ All buyers': '‹ Shob buyer',
  'On this line / recent': 'Ei line e / shamprotik', 'No style matches.': 'Kono style mile nai.', 'No buyer matches.': 'Kono buyer mile nai.',
  'Add a style': 'Style jog koro', '+ Add a style': '+ Style jog koro', '1 · Choose the line': '1 · Line bachai koro', 'Choose the line first.': 'Age line bachai koro.',
  // MP / target
  'Daily Manpower': 'Diner Manpower', 'Daily Target': 'Diner Target', 'not entered': 'dewa hoyni', '+ style': '+ style', 'OT manpower': 'OT manpower',
  'Total MP': 'Mot MP', 'Target eff': 'Target eff', 'Copied': 'Copy hoyeche', 'copied': 'copy',
  // entry
  'Cutting': 'Cutting', 'Line Input': 'Line Input', 'Finishing': 'Finishing', 'Cut today': 'Aj cut', 'Input today': 'Aj input', 'Received': 'Receive',
  'Poly': 'Poly', 'Shipped': 'Ship', 'Lot': 'Lot', 'Left': 'Baki',
  // orders / wip / alerts
  'Ships this week': 'Ei soptahe shipment', 'In production': 'Production e ache', 'Not started': 'Shuru hoyni', 'All running': 'Shob cholti',
  'Search buyer or style…': 'Buyer ba style khojo…', 'Sewing left': 'Sewing baki', 'Finishing left': 'Finishing baki', 'Order qty': 'Order qty',
  'Cutting in hand': 'Hate cutting', 'Sewing WIP': 'Sewing WIP', 'Finishing backlog': 'Finishing baki', 'Cut': 'Cut', 'Input': 'Input', 'Sewn': 'Sewing',
  'Hour by hour': 'Ghonta dhore', 'Top defects': 'Beshi defect', 'Lines behind': 'Pichone line', 'Day achieved': 'Diner achieve',
  'By line': 'Line dhore', 'Lowest first': 'Kom age', 'Alert limits (administrator)': 'Alert er shima (admin)', 'Save limits': 'Shima save koro',
  // capacity / skills
  '+ New capacity study': '+ Notun capacity study', 'Processes': 'Process', 'Capacity graph': 'Capacity graph', 'Suggestions': 'Poramorsho',
  'Choose the operator': 'Operator bachai koro', 'All factory': 'Pura factory', '▶ Start stopwatch': '▶ Stopwatch shuru', '▶ Time more cycles': '▶ Aro cycle mapo',
  'Stop': 'Thamao', '+ Another operator on this process': '+ Ei process e arek operator', 'Avg cycle': 'Gor cycle', 'Capacity/hr': 'Capacity/ghonta',
  'Op. eff': 'Op. eff', 'Cycles': 'Cycle', 'Remove': 'Bad dao', 'Tap a cycle to leave it out (thread break, etc.).': 'Kono cycle bad dite tap koro (suta chhera ityadi).',
  'Line capacity': 'Line capacity', 'Target / hr': 'Target / ghonta', 'Allowance %': 'Allowance %', 'Balancing': 'Balancing', 'measure': 'mapo',
  'Best operator for a process': 'Process er best operator', "One operator's history": 'Ekjon operator er history', 'Item': 'Item', 'Process': 'Process',
  'Operator': 'Operator', 'All items': 'Shob item', 'Start study': 'Study shuru', 'Type ID or name': 'ID ba naam likho', 'Search ID or name…': 'ID ba naam khojo…',
  'Add and time it': 'Jog kore time mapo', '+ Add a process by hand': '+ Hate process jog koro', 'Every measurement': 'Shob map', 'Processes — best first': 'Process — best age',
  // mechanic
  'Mechanic Calls': 'Mechanic Call', '🔧 Mechanic Calls': '🔧 Mechanic Call', 'Call mechanic': 'Mechanic dako', '🔧 Call mechanic': '🔧 Mechanic dako',
  '🔧 Call mechanic now': '🔧 Ekhoni mechanic dako', 'Calling…': 'Dakchi…', '1 · Machine': '1 · Machine', '2 · Problem': '2 · Shomossha',
  'Waiting': 'Opekkha', 'Repairing': 'Thik hocche', 'Fixed today': 'Aj thik holo', 'Avg response': 'Gor response', 'Down today': 'Aj bondho',
  'waiting': 'opekkha', 'repairing': 'thik hocche', '✋ Accept — going': '✋ Accept — jacchi', '✓ Fixed — machine running': '✓ Thik — machine cholche',
  'Called by mistake': 'Bhul kore dakechi', 'Today — closed': 'Aj — shesh', '✓ No machine waiting. All running.': '✓ Kono machine opekkhay nai. Shob cholche.',
  'Waiting for mechanic': 'Mechanic er opekkha', 'Use for NPT': 'NPT te boshao', 'Machine stopped / problem': 'Machine bondho / shomossha',
  'Mechanic calls of this line': 'Ei line er mechanic call', 'Production · QC · NPT · note': 'Production · QC · NPT · note', 'Output of every hour today': 'Ajker protiti ghontar output',
  'Keep this page open — it rings and vibrates when a line calls. Tap once anywhere to allow the sound.': 'Ei page khola rakho — line dakle baje o kape. Shobder jonno ekbar jekono jaygay tap koro.',
  // shipment
  'Shipment': 'Shipment', 'Shipment Alert': 'Shipment Alert', 'Overdue': 'Deri hoye geche', 'This week': 'Ei soptah', 'Next week': 'Porer soptah', 'Later': 'Pore',
  'Will be late': 'Deri hobe', 'No production': 'Production nai', 'Will be LATE': 'DERI hobe', 'On time': 'Shomoy moto', 'Ready to ship': 'Ship er jonno ready',
  'At risk': 'Jhuki', 'Ready': 'Ready', 'All': 'Shob', 'All buyers': 'Shob buyer', 'Lines': 'Line',
};
I18N.rx = [
  [/^Machine down — mechanic not there \((\d+) min\)$/, 'Machine bondho — mechanic ashe nai ($1 min)'],
  [/^Machine under repair \((\d+) min\)$/, 'Machine thik hocche ($1 min)'],
  [/^(\d+) working days left$/, '$1 kajer din baki'],
  [/^Save (\S+)$/, 'Save $1'],
  [/^Now hour (.+)$/, 'Ekhon ghonta $1'],
  [/^vs target · (.+) achieved$/, 'target er tulonay · $1 achieve'],
  [/^Target (\d+) pcs this hour$/, 'Ei ghontay target $1 pcs'],
  [/^(\d+) lines? due$/, '$1 ta line baki'],
  [/^✓ (.+) saved · (.+) pcs today$/, '✓ $1 save holo · aj $2 pcs'],
  [/^✓ (.+) saved$/, '✓ $1 save holo'],
  [/^(\d+) row\(s\) saved(.*)$/, '$1 ta row save holo$2'],
  [/^(\d+) line\(s\) saved(.*)$/, '$1 ta line save holo$2'],
  [/^No network — (.+) kept on the phone, will send by itself$/, 'Net nai — $1 phone e rakha holo, net ashle nije pathabe'],
  [/^Behind target(.*)$/, 'Target theke pichone$1'],
  [/^Hour (.+) not entered$/, 'Ghonta $1 er output dewa hoyni'],
  [/^Ships (.+) — forecast (\d+) day\(s\) LATE$/, 'Shipment $1 — forecast: $2 din DERI hobe'],
  [/^Input running out — (.+)$/, 'Input shesh hoye ashche — $1'],
  [/^Copy styles from (.+)$/, '$1 er style copy koro'],
  [/^⧉ Copy styles from (.+)$/, '⧉ $1 er style copy koro'],
  [/^⧉ Copy from the last day$/, '⧉ Ager din theke copy koro'],
  [/^Shipment this week · (.+)$/, 'Ei soptaher shipment · $1'],
  [/^Forecast: on time · finish (.+)$/, 'Forecast: shomoy moto · shesh $1'],
  [/^Forecast: (\d+) days? LATE · finish (.+)$/, 'Forecast: $1 din DERI · shesh $2'],
];
I18N.tr = function (s) {
  const t = s.trim();
  if (!t || t.length > 160) return s;
  let r = I18N.dict[t];
  if (r === undefined) for (const [re, rep] of I18N.rx) { if (re.test(t)) { r = t.replace(re, rep); break; } }
  return r === undefined || r === t ? s : s.replace(t, r);
};
I18N.walk = function (root) {
  if (!I18N.on || !root) return;
  if (root.nodeType === 3) { const v = I18N.tr(root.nodeValue); if (v !== root.nodeValue) root.nodeValue = v; return; }
  if (root.nodeType !== 1 || /^(SCRIPT|STYLE|TEXTAREA)$/.test(root.tagName)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentNode && /^(SCRIPT|STYLE|TEXTAREA)$/.test(n.parentNode.tagName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  const list = [];
  while (w.nextNode()) list.push(w.currentNode);
  list.forEach((n) => { const v = I18N.tr(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; });
  const els = root.querySelectorAll ? [root, ...root.querySelectorAll('[placeholder],[title]')] : [];
  els.forEach((e) => {
    if (!e.getAttribute) return;
    ['placeholder', 'title'].forEach((a) => { const v = e.getAttribute(a); if (v) { const x = I18N.tr(v); if (x !== v) e.setAttribute(a, x); } });
  });
};
I18N.label = function () { document.querySelectorAll('.mb-lang').forEach((b) => { b.textContent = I18N.on ? 'BN' : 'EN'; b.title = I18N.on ? 'Banglish — tap for English' : 'English — tap for Banglish'; }); };
I18N.toggle = function () {
  I18N.on = !I18N.on;
  try { localStorage.setItem(I18N.key, I18N.on ? 'bn' : 'en'); } catch (e) { /* storage blocked */ }
  location.reload();
};
I18N.start = function () {
  I18N.label();
  if (!I18N.on) return;
  document.documentElement.lang = 'bn-Latn';
  I18N.walk(document.body);
  let busy = false;
  new MutationObserver((ms) => {
    if (busy) return;
    busy = true;
    ms.forEach((m) => { if (m.type === 'characterData') I18N.walk(m.target); else m.addedNodes.forEach((n) => I18N.walk(n)); });
    busy = false;
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
};
I18N.start();
