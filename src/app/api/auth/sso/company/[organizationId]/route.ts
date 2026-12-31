import {NextRequest,NextResponse} from "next/server";
import {backend} from "@/lib/backend";
import {parseBusinessOrganization} from "@/lib/account-scope";
import {publicRequestOrigin} from "@/lib/request-origin";

/** Start the existing public SSO flow for the company the recipient joined. */
export async function GET(request:NextRequest,context:{params:Promise<{organizationId:string}>}){
  const organization=parseBusinessOrganization((await context.params).organizationId);
  if(!organization)return NextResponse.json({title:"Invalid company sign-in"},{status:400,headers:{"Cache-Control":"no-store"}});
  const failure=()=>{
    const response=NextResponse.redirect(new URL("/auth/sso?error=authentication_failed",publicRequestOrigin(request.headers,request.nextUrl.origin)),303);
    response.headers.set("Cache-Control","no-store");response.headers.set("Referrer-Policy","no-referrer");return response;
  };
  try{
    // Never follow an IdP redirect on the server, forward an existing session, or
    // substitute the company selected by another tab's workspace cookies.
    const upstream=await backend(`/v1/corporate/sso/${organization}/login`,{method:"GET",headers:{Accept:"application/json"},redirect:"manual"});
    if(![302,303,307,308].includes(upstream.status))return failure();
    const location=upstream.headers.get("Location");
    if(!location)return failure();
    const target=new URL(location);
    if(target.protocol!=="https:"||target.username||target.password)return failure();
    const response=NextResponse.redirect(target,302);
    response.headers.set("Cache-Control","no-store");response.headers.set("Referrer-Policy","no-referrer");
    return response;
  }catch{return failure();}
}
