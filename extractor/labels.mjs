const m={};const put=(g,t,a)=>a.forEach(i=>m[g+i]=t);
for(let i=0;i<100;i++){m['g1'+i]=['house'];m['g2'+i]=['room']}
put('g1',['apartment'],[2,16,23,42,46,69,74,76,77,78,79,81,82,85,90,94,96,98,99]);put('g1',['apartment','room'],[75]);put('g1',['room'],[8,13,27,29,43,55]);
put('g1',['business'],[45,80]);put('g1',['business','house'],[1,60]);put('g1',['wanted'],[12]);put('g1',['other'],[44]);put('g1',['house','room'],[63]);
put('g2',['house'],[1,57]);put('g2',['other'],[2,5,12,21,27,30,48,66,67,70,74,77,78,80]);put('g2',['wanted'],[38,40]);put('g2',['shared_bed'],[9,44]);put('g2',['apartment','room'],[47,50,60]);put('g2',['room','shared_bed'],[15,19]);
export default m;
