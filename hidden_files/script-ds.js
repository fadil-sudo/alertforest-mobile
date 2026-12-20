await figma.loadAllPagesAsync();
const hex=c=>'#'+[c.r,c.g,c.b].map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('').toUpperCase();
const paintStyles=await figma.getLocalPaintStylesAsync();
const textStyles=await figma.getLocalTextStylesAsync();
const effectStyles=await figma.getLocalEffectStylesAsync();
const gridStyles=await figma.getLocalGridStylesAsync();
const out={styles:{
 paint:paintStyles.map(s=>({name:s.name,paints:(s.paints||[]).map(p=>p.type==='SOLID'?hex(p.color):p.type)})),
 text:textStyles.map(s=>({name:s.name,font:s.fontName, size:s.fontSize,lineHeight:s.lineHeight,letterSpacing:s.letterSpacing})),
 effect:effectStyles.map(s=>s.name), grid:gridStyles.map(s=>s.name)},
 pages:{}, fonts:{}, fontSizes:{}, colors:{}, radii:{}, spacing:{}, components:[], instances:{}, images:0, imageHashes:{}};
for(const page of figma.root.children){
 const all=page.findAll(()=>true);
 const types={}; for(const n of all) types[n.type]=(types[n.type]||0)+1;
 out.pages[page.name]={nodes:all.length,types};
 if(page.name==='Mockup Project') continue;
 for(const n of all){
  if(n.type==='TEXT'){
    if(n.fontName && typeof n.fontName==='object'){const k=n.fontName.family+' / '+n.fontName.style; out.fonts[k]=(out.fonts[k]||0)+1;}
    if(typeof n.fontSize==='number') out.fontSizes[n.fontSize]=(out.fontSizes[n.fontSize]||0)+1;
  }
  if(Array.isArray(n.fills)) for(const f of n.fills){ if(f.visible===false) continue;
    if(f.type==='SOLID'){const k=hex(f.color); out.colors[k]=(out.colors[k]||0)+1;}
    if(f.type==='IMAGE'){out.images++; if(f.imageHash) out.imageHashes[f.imageHash]=(out.imageHashes[f.imageHash]||0)+1;}
  }
  if(typeof n.cornerRadius==='number' && n.cornerRadius>0) out.radii[n.cornerRadius]=(out.radii[n.cornerRadius]||0)+1;
  if(n.layoutMode && n.layoutMode!=='NONE'){
    if(typeof n.itemSpacing==='number') out.spacing['gap '+n.itemSpacing]=(out.spacing['gap '+n.itemSpacing]||0)+1;
    for(const k of ['paddingTop','paddingRight','paddingBottom','paddingLeft']) if(typeof n[k]==='number'&&n[k]>0) out.spacing[k+' '+n[k]]=(out.spacing[k+' '+n[k]]||0)+1;
  }
  if(n.type==='COMPONENT_SET'){
    let props={}; try{props=n.componentPropertyDefinitions||{}}catch(e){}
    out.components.push({page:page.name,id:n.id,name:n.name,variants:n.children.map(c=>c.name),
      properties:Object.fromEntries(Object.entries(props).map(([k,v])=>[k,{type:v.type,default:v.defaultValue,options:v.variantOptions||null}]))});
  }
  if(n.type==='INSTANCE'){
    try{const mc=await n.getMainComponentAsync(); const nm=mc?(mc.parent&&mc.parent.type==='COMPONENT_SET'?mc.parent.name:mc.name):'(unknown)';
      out.instances[nm]=(out.instances[nm]||0)+1;}catch(e){}
  }
 }
}
out.imageHashCount=Object.keys(out.imageHashes).length; delete out.imageHashes;
return out;
