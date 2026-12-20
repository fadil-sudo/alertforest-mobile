await figma.loadAllPagesAsync();
const out={pages:[],reactions:[],flows:[]};
for(const page of figma.root.children){
  out.pages.push({id:page.id,name:page.name,children:page.children.length,
    flowStartingPoints:(page.flowStartingPoints||[]).map(f=>({nodeId:f.nodeId,name:f.name})),
    prototypeStartNode: page.prototypeStartNode?{id:page.prototypeStartNode.id,name:page.prototypeStartNode.name}:null});
  const all=page.findAll(()=>true);
  for(const n of all){
    if(!n.reactions||!n.reactions.length) continue;
    // ancestor screen: highest node below page or section
    let chain=[]; let cur=n;
    while(cur && cur.type!=='PAGE'){chain.unshift(cur); cur=cur.parent;}
    let section=null, screen=null;
    if(chain[0] && chain[0].type==='SECTION'){section=chain[0]; screen=chain[1]||chain[0];}
    else screen=chain[0];
    for(const r of n.reactions){
      for(const a of (r.actions||[])){
        let dest=null;
        if(a.destinationId){ const d=await figma.getNodeByIdAsync(a.destinationId); if(d) dest={id:d.id,name:d.name,type:d.type}; }
        out.reactions.push({page:page.name,section:section?section.name:null,
          screen:screen?{id:screen.id,name:screen.name}:null,
          source:{id:n.id,name:n.name,type:n.type},
          trigger:r.trigger?r.trigger.type:null, timeout:r.trigger?r.trigger.timeout:null,
          action:a.type, navigation:a.navigation||null, destination:dest,
          transition:a.transition?{type:a.transition.type,duration:a.transition.duration,easing:a.transition.easing?a.transition.easing.type:null}:null});
      }
    }
  }
}
return out;
