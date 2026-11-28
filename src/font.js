const glyphs = {
  '0': '01110/10001/10001/10001/01110',
  '1': '010/110/010/010/111',
  '2': '01110/10001/00010/00100/11111',
  '3': '11110/00001/01110/00001/11110',
  '4': '10010/10010/11111/00010/00010',
  '5': '11111/10000/11110/00001/11110',
  '6': '01110/10000/11110/10001/01110',
  '7': '11111/00010/00100/01000/01000',
  '8': '01110/10001/01110/10001/01110',
  '9': '01110/10001/01111/00001/01110',
  ':': '0/1/0/1/0',
  '%': '11001/11010/00100/01011/10011',
  '-': '000/000/111/000/000',
};

function matrix(text) {
  const rows = Array.from({ length: 5 }, () => '');
  for (const character of text) {
    const glyph = glyphs[character];
    if (!glyph) throw new Error('Unsupported matrix character: ' + character);
    const glyphRows = glyph.split('/');
    rows.forEach((row, index) => {
      rows[index] = row + (row ? '0' : '') + glyphRows[index];
    });
  }
  return rows;
}

module.exports = { matrix };
