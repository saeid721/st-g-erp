/* Direct PDF download of an element (same rule as ERPNext: html2canvas-pro + jsPDF, A4, sliced over pages).
   ShPdf.save(el, 'name', {orientation:'portrait'|'landscape', width:1100})  -> downloads name.pdf
   ShPdf.blob(el, opts)                                                        -> Promise<Blob> (for Share) */
(function () {
  const LIBS = ['https://cdn.jsdelivr.net/npm/html2canvas-pro@1.5.8/dist/html2canvas-pro.min.js',
    'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js'];
  let loading = null;
  function load() {
    if (loading) return loading;
    loading = LIBS.reduce((p, src) => p.then(() => new Promise((ok, bad) => {
      const s = document.createElement('script'); s.src = src; s.onload = ok;
      s.onerror = () => bad(new Error('PDF library could not load (internet needed). Use Print → Save as PDF.'));
      document.head.appendChild(s);
    })), Promise.resolve()).catch((e) => { loading = null; throw e; });
    return loading;
  }
  async function render(el, o) {
    o = o || {};
    await load();
    const h2c = window.html2canvas;
    const opts = { scale: o.scale || 2, backgroundColor: '#fff', useCORS: true, windowWidth: o.width || Math.max(el.scrollWidth, 800) };
    const cv = await h2c(el, opts);
    const land = o.orientation === 'landscape';
    const pdf = new window.jspdf.jsPDF({ orientation: land ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
    const m = 6, W = (land ? 297 : 210) - 2 * m, H = (land ? 210 : 297) - 2 * m;
    if (o.fit || (o.shrink && cv.height * W / cv.width <= H * o.shrink)) {                               // one page: shrink to fit
      let w = W, h = cv.height * W / cv.width; if (h > H) { h = H; w = cv.width * H / cv.height; }
      pdf.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', m + (W - w) / 2, m, w, h);
    } else {                                   // slice the tall canvas page by page
      const pxPerPage = Math.floor(cv.width * H / W);
      const box = el.getBoundingClientRect(), k = cv.height / box.height;      // o.keep: parts that are not cut by the end of a page
      const keep = o.keep ? [...el.querySelectorAll(o.keep)].map((x) => { const r = x.getBoundingClientRect(); return [Math.floor((r.top - box.top) * k) - 2, Math.ceil((r.bottom - box.top) * k) + 2]; }) : [];
      for (let y = 0, n = 0, cut; y < cv.height; y = cut, n++) {
        if (n && o.keep && cv.height - y < pxPerPage * 0.035) break;           // only the white edge is left
        cut = y + pxPerPage;
        for (const [a, b] of keep) if (a > y && a < cut && b > y + pxPerPage && b - a < pxPerPage) cut = Math.min(cut, a);
        const part = document.createElement('canvas'); part.width = cv.width; part.height = Math.min(cut - y, cv.height - y);
        const g = part.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, part.width, part.height); g.drawImage(cv, 0, -y);
        if (n) pdf.addPage();
        pdf.addImage(part.toDataURL('image/jpeg', 0.92), 'JPEG', m, m, W, part.height * W / cv.width);
      }
    }
    return pdf;
  }
  const clean = (s) => String(s || 'report').replace(/[^\w\-. ]+/g, '_');
  window.ShPdf = {
    load,
    save: async (el, name, o) => { const pdf = await render(el, o); pdf.save(clean(name) + '.pdf'); },
    blob: async (el, o) => (await render(el, o)).output('blob'),
    share: async (el, name, o) => {
      const b = await (await render(el, o)).output('blob');
      const f = new File([b], clean(name) + '.pdf', { type: 'application/pdf' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: name }); return true; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f.name; a.click(); return false;
    },
  };
})();
