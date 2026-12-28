import {communityRequest,readAuthor,saveAuthor} from '../community-client.mjs';
export {readAuthor};
export async function publishedClassic(){
 const {mission}=await communityRequest('/v1/classic');
 return mission?(await communityRequest('/v1/classic/'+mission.version)).source:null;
}
export async function publishCommunity(pkg,author,official=false){const result=await communityRequest(official?'/v1/classic':'/v1/missions',{method:'POST',data:{package:JSON.parse(pkg.text),author}});try{saveAuthor(author);}catch{}return result.mission;}
export async function ownPublications(){const items=[];let next=null;do{const page=await communityRequest('/v1/missions?mine=1'+(next?'&before='+encodeURIComponent(next):''),{mine:true});items.push(...page.items);next=page.next;}while(next);return {items};}
export async function withdrawPublication(id){return communityRequest('/v1/missions/'+id,{method:'DELETE'});}
