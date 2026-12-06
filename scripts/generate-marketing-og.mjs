import { readFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import satori from 'satori';
import sharp from 'sharp';
const root = new URL('../', import.meta.url);
const font = (name) => readFile(new URL(`scripts/og-images/fonts/${name}.ttf`, root));
const [display, sans] = await Promise.all([font('Petrona-600'), font('NotoSans-400')]);
const node = (type, style, children) => ({ type, props: { style, children } });
const tree = node('div', {width:1200,height:630,display:'flex',flexDirection:'column',background:'#f7f3ea',padding:'55px 64px',color:'#211a12'}, [
  node('div',{display:'flex',justifyContent:'space-between',alignItems:'center'},[
    node('div',{fontFamily:'Petrona',fontSize:34},'Query.Farm'),
    node('div',{display:'flex',width:64,height:64,borderRadius:32,overflow:'hidden',flexDirection:'column'},['#f0c877','#d9a441','#a9762e','#7a5230'].map(background=>node('div',{height:16,width:64,background},'')))
  ]),
  node('div',{fontFamily:'Noto Sans',fontSize:18,letterSpacing:3,marginTop:42,color:'#7d5714'},'INDEPENDENT DUCKDB ENGINEERING'),
  node('div',{fontFamily:'Petrona',fontSize:100,lineHeight:1.05,marginTop:22},'DuckDB, put to work.'),
  node('div',{fontFamily:'Noto Sans',fontSize:28,color:'#5d4632',marginTop:28,maxWidth:850,lineHeight:1.5},'Custom extensions. Connected systems. Production engineering.'),
  node('div',{display:'flex',fontFamily:'Noto Sans',fontSize:20,color:'#45632f',marginTop:'auto',borderTop:'1px solid #cfc4ad',paddingTop:22},'query.farm')
]);
const svg = await satori(tree,{width:1200,height:630,fonts:[{name:'Petrona',data:display,weight:600},{name:'Noto Sans',data:sans,weight:400}]});
await mkdir(new URL('public/og/',root),{recursive:true});
await sharp(Buffer.from(svg)).jpeg({quality:90}).toFile(fileURLToPath(new URL('public/og/duckdb-engineering.jpg',root)));
console.log('Generated /og/duckdb-engineering.jpg (1200 × 630)');
