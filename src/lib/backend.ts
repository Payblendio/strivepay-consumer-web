import {cookies} from "next/headers";
import {ACCOUNT_SCOPE_COOKIE,ACCOUNT_SCOPE_HEADER,BUSINESS_ORGANIZATION_COOKIE,BUSINESS_ORGANIZATION_HEADER,parseAccountScope,parseBusinessOrganization} from "./account-scope";

export const API_URL=process.env.CONSUMER_API_URL??"http://127.0.0.1:18080";
export async function backend(path:string,init:RequestInit={}){
  const headers=new Headers(init.headers);if(!headers.has("Accept"))headers.set("Accept","application/json");
  // Authentication and workspace discovery always describe the actual signer.
  // All financial/team/support calls carry an explicit account and company context.
  const identityRequest=path.startsWith("/v1/auth/")||path.split("?",1)[0]==="/v1/corporate/workspaces";
  if(identityRequest){headers.delete(ACCOUNT_SCOPE_HEADER);headers.delete(BUSINESS_ORGANIZATION_HEADER);}
  else{
    let jar:Awaited<ReturnType<typeof cookies>>|null=null;
    try{jar=await cookies();}catch{/* Standalone tools and build-time calls have no request cookie store. */}
    const rawScope=headers.get(ACCOUNT_SCOPE_HEADER);
    const scope=rawScope===null?parseAccountScope(jar?.get(ACCOUNT_SCOPE_COOKIE)?.value):parseAccountScope(rawScope);
    if(scope&&rawScope===null)headers.set(ACCOUNT_SCOPE_HEADER,scope);
    if(scope==="BUSINESS"&&!headers.has(BUSINESS_ORGANIZATION_HEADER)){
      const organization=parseBusinessOrganization(jar?.get(BUSINESS_ORGANIZATION_COOKIE)?.value);
      if(organization)headers.set(BUSINESS_ORGANIZATION_HEADER,organization);
    }
  }
  return fetch(`${API_URL}${path}`,{...init,headers:Object.fromEntries(headers.entries()),cache:"no-store"});
}
export async function responseBody(response:Response){const text=await response.text();if(!text)return null;try{return JSON.parse(text)}catch{return {title:"The service returned an unreadable response"}}}
