import {beforeEach,describe,expect,it,vi} from "vitest";
import {NextRequest} from "next/server";
import {forwardOnboarding} from "./forward";
const mocks=vi.hoisted(()=>({backend:vi.fn()}));
vi.mock("next/headers",()=>({cookies:async()=>({get:(name:string)=>(({sp_access:{value:"session"},sp_account_scope:{value:"BUSINESS"},sp_verification_session:{value:"old-provider-session"}} as Record<string,{value:string}>)[name])})}));
vi.mock("@/lib/backend",()=>({backend:mocks.backend,responseBody:(response:Response)=>response.json()}));
vi.mock("@/lib/cookie-secure",()=>({secureCookies:()=>false}));
const organization="10000000-0000-4000-8000-000000000001";
function request(){return new NextRequest("http://localhost:18081/api/onboarding/business/profile",{method:"POST",headers:{origin:"http://localhost:18081",host:"localhost:18081","Content-Type":"application/json"},body:JSON.stringify({legalName:"Fixture company",registrationNumber:"FIXTURE-1",country:"GB"})});}
beforeEach(()=>mocks.backend.mockReset());
describe("created company context",()=>{
  it("selects the server-created company and clears verification from the previous context",async()=>{
    mocks.backend.mockResolvedValue(Response.json({organizationId:organization,legalName:"Fixture company"},{status:201}));
    const response=await forwardOnboarding(request(),["business","profile"]);expect(response.status).toBe(201);
    expect(response.cookies.get("sp_account_scope")?.value).toBe("BUSINESS");expect(response.cookies.get("sp_business_organization")?.value).toBe(organization);expect(response.cookies.get("sp_verification_session")).toMatchObject({value:"",path:"/api"});
    expect(mocks.backend).toHaveBeenCalledWith("/v1/onboarding/business/profile",expect.objectContaining({headers:expect.objectContaining({Authorization:"Bearer session","X-StrivePay-Account-Scope":"BUSINESS"})}));
  });
  it("does not select a company after an authorization failure or malformed response",async()=>{
    mocks.backend.mockResolvedValueOnce(Response.json({title:"Access denied"},{status:403})).mockResolvedValueOnce(Response.json({organizationId:"invalid"},{status:201}));
    const denied=await forwardOnboarding(request(),["business","profile"]);expect(denied.status).toBe(403);expect(denied.headers.has("Set-Cookie")).toBe(false);
    const invalid=await forwardOnboarding(request(),["business","profile"]);expect(invalid.status).toBe(502);expect(invalid.headers.has("Set-Cookie")).toBe(false);
  });
});
