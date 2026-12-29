export const samples = [
 ['top-white-shirt','White linen shirt','top'],['top-denim-jacket','Cropped denim jacket','top'],['top-knit-sweater','Rust knit sweater','top'],['bottom-black-trousers','Black wide-leg trousers','bottom'],['bottom-blue-jeans','Light blue straight jeans','bottom'],['dress-floral','Sage floral midi dress','dress']
].map(([id,title,category]) => ({ id,title,category,image:`/samples/${id}.jpg`,sample:id }));
export function assembleOutfits(garments) {
 const dresses = garments.filter(g=>g.category==='dress').map(g=>({id:`dress-${g.id}`,title:g.title,garments:[g],dress:g.id}));
 const tops=garments.filter(g=>g.category==='top'), bottoms=garments.filter(g=>g.category==='bottom');
 const pairs=[];
 for(let offset=0;offset<bottoms.length;offset++) for(let i=0;i<tops.length;i++) { const b=bottoms[(i+offset)%bottoms.length]; pairs.push({id:`outfit-${tops[i].id}-${b.id}`,title:`${tops[i].title} + ${b.title}`,garments:[tops[i],b],top:tops[i].id,bottom:b.id}); }
 return [...dresses,...pairs].slice(0,3);
}
