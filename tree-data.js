'use strict';
(() => {
  const palette=['#8870c7','#3e8d9c','#bc8c3d','#608b63','#bb7188','#6578bb'];
  function buildTree(skills,experiences) {
    const catalog=new Map(skills.map(s=>[s.id,s])), needed=new Set();
    for (const e of experiences) for (const id of e.skillIds) {
      let skill=catalog.get(id);
      while (skill) {needed.add(skill.id);skill=catalog.get(skill.parentId);}
    }
    const nodes=skills.filter(s=>needed.has(s.id)).map(s=>({...s,key:s.id,children:[],evidence:new Set()}));
    const map=new Map(nodes.map(n=>[n.key,n])), roots=[];
    for (const n of nodes) {n.parent=map.get(n.parentId);(n.parent ? n.parent.children : roots).push(n);}
    for (const e of experiences) for (const id of e.skillIds) {
      let node=map.get(id);
      while(node){node.evidence.add(e.id);node=node.parent;}
    }
    function weight(n){n.weight=n.children.length?n.children.reduce((sum,c)=>sum+weight(c),0):1;return n.weight;}
    roots.forEach(weight);
    const rootColors=new Map(skills.filter(s=>!s.parentId).map((s,i)=>[s.id,s.color||palette[i%palette.length]]));
    function position(n,start,end,color,path=[]) {
      n.path=[...path,n.name];n.depth=n.path.length;n.angle=(start+end)/2;n.color=n.color||color;
      n.r=[0,112,224,327,375][n.depth];n.x=Math.cos(n.angle)*n.r;n.y=Math.sin(n.angle)*n.r;
      let at=start;
      for(const child of n.children){const size=(end-start)*child.weight/n.weight;position(child,at,at+size,n.color,n.path);at+=size;}
    }
    let cursor=-Math.PI/2;
    const total=roots.reduce((sum,n)=>sum+n.weight,0),gap=roots.length>1?.18:0,available=Math.PI*2-gap*roots.length;
    for(const root of roots){const span=available*root.weight/total;position(root,cursor,cursor+span,rootColors.get(root.id));cursor+=span+gap;}
    return {roots,nodes,map};
  }
  function ancestors(tree,key) {const keys=new Set();let node=tree?.map.get(key);while(node){keys.add(node.key);node=node.parent;}return keys;}
  globalThis.PortfolioTree={buildTree,ancestors};
})();
