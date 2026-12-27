// A made-up letter to try the app with.
import { PDFDocument, StandardFonts, rgb } from '@cantoo/pdf-lib';
export async function sample() {
  const doc = await PDFDocument.create(), f = await doc.embedFont(StandardFonts.TimesRoman), b = await doc.embedFont(StandardFonts.TimesRomanBold);
  doc.setTitle('Garden studio agreement (sample)');
  const ink = rgb(0.1, 0.12, 0.11), page = () => doc.addPage([595.28, 841.89]);
  const write = (p, lines, y) => { for (const [t, s = 11.5, bold] of lines) { p.drawText(t, { x: 64, y, size: s, font: bold ? b : f, color: ink }); y -= s * 1.55; } return y; };
  const p = page();
  write(p, [['Garden studio agreement', 24, 1], ['Sample. The people and places are made up.', 10.5], [''],
    ['This agreement is between Willow Lane Studios (the owner) and Asha Verma (the renter).'], [''],
    ['1. The room', 14, 1], ['The renter may use the garden studio at 12 Willow Lane from 1 February to 31 July,'], ['between 8 in the morning and 9 in the evening.'], [''],
    ['2. The rent', 14, 1], ['The rent is $450 a month, paid by the 5th of each month. The first month is paid when'], ['both people have signed.'], [''],
    ['3. Taking care of it', 14, 1], ['The renter keeps the studio clean and tells the owner about any damage within two days.'], ['The owner repairs the roof, the windows and the heating.'], [''],
    ['4. Ending it early', 14, 1], ['Either person may end this agreement with 30 days of notice in writing.']], 760);
  const form = doc.getForm();
  p.drawText('Renter\'s phone', { x: 64, y: 252, size: 10.5, font: f, color: ink });
  form.createTextField('Renter phone').addToPage(p, { x: 160, y: 244, width: 200, height: 22, borderWidth: 0.7, borderColor: ink });
  form.createCheckBox('Needs parking').addToPage(p, { x: 64, y: 212, width: 14, height: 14, borderWidth: 0.7, borderColor: ink });
  p.drawText('The renter needs a parking space', { x: 86, y: 215, size: 10.5, font: f, color: ink });
  const q = page();
  write(q, [['Signatures', 18, 1], [''], ['By signing, both people accept the four points on page 1.']], 760);
  for (const [who, x] of [['Owner', 64], ['Renter', 320]]) {
    q.drawLine({ start: { x, y: 560 }, end: { x: x + 200, y: 560 }, thickness: 0.8, color: ink }); q.drawText(who + ', signature', { x, y: 545, size: 10, font: f, color: ink });
    q.drawLine({ start: { x, y: 490 }, end: { x: x + 200, y: 490 }, thickness: 0.8, color: ink }); q.drawText('Date', { x, y: 475, size: 10, font: f, color: ink });
  }
  return doc.save();
}
