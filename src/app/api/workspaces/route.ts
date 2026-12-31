import {cookies} from "next/headers";
import {NextResponse} from "next/server";
import {backend,responseBody} from "@/lib/backend";

export async function GET(){
  const token=(await cookies()).get("sp_access")?.value;
  if(!token)return NextResponse.json({type:"customer_session_expired",title:"Your session has expired",status:401},{status:401});
  const upstream=await backend("/v1/corporate/workspaces",{headers:{Authorization:`Bearer ${token}`}});
  return NextResponse.json(await responseBody(upstream)??{},{status:upstream.status,headers:{"Cache-Control":"no-store"}});
}
