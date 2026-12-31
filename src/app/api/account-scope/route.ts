import {NextRequest,NextResponse} from "next/server";
import {cookies} from "next/headers";
import {ACCOUNT_SCOPE_COOKIE,BUSINESS_ORGANIZATION_COOKIE,isWorkspaceContext,parseBusinessOrganization,parseAccountScope} from "@/lib/account-scope";
import {secureCookies} from "@/lib/cookie-secure";
import {hasValidRequestOrigin} from "@/lib/request-origin";
import {backend,responseBody} from "@/lib/backend";

export async function POST(request:NextRequest){
  const origin=request.headers.get("origin");
  if(!hasValidRequestOrigin(origin,request.headers,request.nextUrl.origin)){
    return NextResponse.json({title:"Invalid request origin"},{status:403});
  }
  const body=await request.json().catch(()=>null) as {scope?:string;organizationId?:string}|null;
  const scope=parseAccountScope(body?.scope);
  if(!scope)return NextResponse.json({title:"scope must be PERSONAL or BUSINESS"},{status:400});
  const jar=await cookies();const token=jar.get("sp_access")?.value;
  if(!token)return NextResponse.json({type:"customer_session_expired",title:"Your session has expired",status:401},{status:401});
  const upstream=await backend("/v1/corporate/workspaces",{headers:{Authorization:`Bearer ${token}`}});
  const context=await responseBody(upstream);
  if(!upstream.ok)return NextResponse.json(context??{title:"Your workspaces could not be loaded"},{status:upstream.status});
  if(!isWorkspaceContext(context))return NextResponse.json({title:"Your workspaces could not be loaded"},{status:502});
  let organizationId:string|null=null;
  let initialCompanySetup=false;
  if(scope==="BUSINESS"){
    organizationId=parseBusinessOrganization(body?.organizationId);
    if(body?.organizationId!==undefined&&!organizationId)return NextResponse.json({title:"Choose a valid company workspace"},{status:400});
    if(!organizationId&&context.workspaces.length===1)organizationId=context.workspaces[0].organizationId;
    if(!organizationId&&context.workspaces.length===0&&context.personalAvailable&&body?.organizationId===undefined){
      const account=await backend("/v1/auth/me",{headers:{Authorization:`Bearer ${token}`}});
      const customer=await responseBody(account) as {accountType?:string;emailVerified?:boolean}|null;
      initialCompanySetup=account.ok&&customer?.accountType==="BUSINESS"&&customer.emailVerified===true;
    }
    if(!organizationId&&!initialCompanySetup)return NextResponse.json({type:"workspace_selection_required",title:"Choose the company workspace you want to use"},{status:409});
    if(organizationId&&!context.workspaces.some(item=>item.organizationId===organizationId))return NextResponse.json({title:"Active membership of the selected company is required"},{status:403});
  }else if(!context.personalAvailable)return NextResponse.json({title:"Sign in to your personal account to use personal scope"},{status:403});
  const response=NextResponse.json({scope,organizationId});
  response.headers.set("Cache-Control","no-store");
  response.cookies.set(ACCOUNT_SCOPE_COOKIE,scope,{httpOnly:false,secure:secureCookies(),sameSite:"lax",path:"/",maxAge:2592000});
  if(organizationId)response.cookies.set(BUSINESS_ORGANIZATION_COOKIE,organizationId,{httpOnly:false,secure:secureCookies(),sameSite:"lax",path:"/",maxAge:2592000});
  else if(initialCompanySetup)response.cookies.set(BUSINESS_ORGANIZATION_COOKIE,"",{expires:new Date(0),path:"/"});
  if(initialCompanySetup||jar.get(ACCOUNT_SCOPE_COOKIE)?.value!==scope||organizationId&&jar.get(BUSINESS_ORGANIZATION_COOKIE)?.value!==organizationId)
    response.cookies.set("sp_verification_session","",{expires:new Date(0),path:"/api"});
  return response;
}
