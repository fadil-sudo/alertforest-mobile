const page=figma.root.children.find(p=>p.id==='610:2');
await figma.loadAllPagesAsync();
const out=[];
function textsOf(frame){
  const ts=frame.findAll(n=>n.type==='TEXT'&&n.visible!==false).map(n=>n.characters.trim()).filter(Boolean);
  return [...new Set(ts)].slice(0,45);
}
for(const top of page.children){
  if(top.type==='SECTION'){
    for(const f of top.children){
      if(f.type!=='FRAME') continue;
      out.push({section:top.name,id:f.id,name:f.name,w:Math.round(f.width),h:Math.round(f.height),texts:textsOf(f)});
    }
  } else if(top.type==='FRAME' && top.width>=300 && top.height>=500){
    out.push({section:'(loose)',id:top.id,name:top.name,w:Math.round(top.width),h:Math.round(top.height),texts:textsOf(top)});
  }
}
return out;
