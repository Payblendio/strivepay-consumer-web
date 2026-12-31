import {cookies} from "next/headers";
import {NextRequest,NextResponse} from "next/server";
import {ACCOUNT_SCOPE_COOKIE,ACCOUNT_SCOPE_HEADER,BUSINESS_ORGANIZATION_COOKIE,BUSINESS_ORGANIZATION_HEADER,parseBusinessOrganization,parseAccountScope} from "@/lib/account-scope";

export async function moneyAuthHeaders(request?:NextRequest){
  const jar=await cookies();
  const token=jar.get("sp_access")?.value;
  if(!token)return null;
  const rawScope=request?.headers.get(ACCOUNT_SCOPE_HEADER)??null;
  const scope=rawScope===null?parseAccountScope(jar.get(ACCOUNT_SCOPE_COOKIE)?.value):parseAccountScope(rawScope);
  const headers:Record<string,string>={
    Authorization:`Bearer ${token}`,
    Accept:"application/json",
  };
  if(rawScope!==null)headers[ACCOUNT_SCOPE_HEADER]=rawScope;
  else if(scope)headers[ACCOUNT_SCOPE_HEADER]=scope;
  if(scope==="BUSINESS"){
    const rawOrganization=request?.headers.get(BUSINESS_ORGANIZATION_HEADER)??null;
    const organization=rawOrganization??parseBusinessOrganization(jar.get(BUSINESS_ORGANIZATION_COOKIE)?.value);
    if(organization)headers[BUSINESS_ORGANIZATION_HEADER]=organization;
  }
  return headers;
}

export function moneyUnauthorized(){
  return NextResponse.json({type:"customer_session_expired",title:"Your session has expired",status:401},{status:401});
}
