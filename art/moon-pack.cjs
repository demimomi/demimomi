// Build with Node and sharp after the three Blender passes in moon-studio.py.
const sharp = require('sharp');
const fs = require('node:fs');
const out = 'assets/moon/';
async function atlas(id, cols, rows, width, height, quality) {
  const cells = [];
  for (let n=0; n<cols*rows; n++) {
    const source='work/'+id+'-'+String(n).padStart(2,'0')+'.png';
    const input = await sharp(source).resize(width,height).png().toBuffer();
    cells.push({ input, left:width*(n%cols), top:height*Math.floor(n/cols) });
  }
  return sharp({create:{width:cols*width,height:rows*height,channels:4,background:'#00000000'}})
    .composite(cells).webp({quality,alphaQuality:92,effort:6}).toFile(out+id+'-atlas.webp');
}
async function render() {
  fs.mkdirSync(out,{recursive:true});
  await atlas('crow',8,7,160,160,89);
  await atlas('gate',3,3,384,240,87);
  await sharp('work/lunar.png').resize(432,432).webp({quality:96,smartSubsample:true,effort:6}).toFile(out+'relief.webp');
  // Bundle the Blender-exported perch projections with the player.
  const source = fs.readFileSync(out+'depth.js','utf8');
  fs.writeFileSync(out+'depth.js', source.replace(/const perch = .*;/, 'const perch = '+fs.readFileSync('work/perch.json','utf8')+';'));
}
render();
