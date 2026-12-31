import {beforeEach,describe,expect,it,vi} from "vitest";
import {NextRequest} from "next/server";
import {POST} from "./route";

const mocks=vi.hoisted(()=>({backend:vi.fn(),values:{} as Record<string,string>}));
vi.mock("next/headers",()=>({cookies:async()=>({get:(name:string)=>mocks.values[name]?{value:mocks.values[name]}:undefined})}));
vi.mock("@/lib/backend",()=>({backend:mocks.backend,responseBody:(response:Response)=>response.json()}));
vi.mock("@/lib/cookie-secure",()=>({secureCookies:()=>false}));
const alpha="10000000-0000-4000-8000-000000000001",beta="10000000-0000-4000-8000-000000000002";
const workspace=(organizationId:string)=>({organizationId,legalName:"Company",role:"VIEWER",companyStatus:"ACTIVE"});
function request(body:unknown,origin="http://localhost:18081"){return new NextRequest("http://localhost:18081/api/account-scope",{method:"POST",headers:{origin,host:"localhost:18081","Content-Type":"application/json"},body:JSON.stringify(body)});}
beforeEach(()=>{mocks.backend.mockReset();mocks.values={sp_access:"signed-session",sp_account_scope:"BUSINESS",sp_business_organization:alpha};mocks.backend.mockResolvedValue(Response.json({workspaces:[workspace(alpha),workspace(beta)],personalAvailable:true,boundOrganizationId:null}));});

describe("workspace selection",()=>{
  it("allows initial company setup only for a verified BUSINESS account without memberships",async()=>{
    mocks.backend.mockImplementation(async(path:string)=>Response.json(path==="/v1/corporate/workspaces"?{workspaces:[],personalAvailable:true,boundOrganizationId:null}:{accountType:"BUSINESS",emailVerified:true}));
    const response=await POST(request({scope:"BUSINESS"}));expect(response.status).toBe(200);expect(await response.json()).toEqual({scope:"BUSINESS",organizationId:null});
    expect(response.cookies.get("sp_business_organization")?.value).toBe("");expect(response.cookies.get("sp_verification_session")?.value).toBe("");
    mocks.backend.mockImplementation(async(path:string)=>Response.json(path==="/v1/corporate/workspaces"?{workspaces:[],personalAvailable:true,boundOrganizationId:null}:{accountType:"PERSONAL",emailVerified:true}));
    expect((await POST(request({scope:"BUSINESS"}))).status).toBe(409);
  });
  it("requires exact selection when the signer belongs to multiple companies",async()=>{
    const response=await POST(request({scope:"BUSINESS"}));expect(response.status).toBe(409);expect(response.headers.has("Set-Cookie")).toBe(false);
  });
  it("validates membership and clears provider verification on a company change",async()=>{
    const response=await POST(request({scope:"BUSINESS",organizationId:beta}));expect(response.status).toBe(200);
    expect(response.cookies.get("sp_business_organization")?.value).toBe(beta);expect(response.cookies.get("sp_account_scope")?.value).toBe("BUSINESS");
    expect(response.cookies.get("sp_verification_session")).toMatchObject({value:"",path:"/api"});
    expect(mocks.backend).toHaveBeenCalledWith("/v1/corporate/workspaces",{headers:{Authorization:"Bearer signed-session"}});
  });
  it("refuses another company's identifier without changing any cookies",async()=>{
    const response=await POST(request({scope:"BUSINESS",organizationId:"20000000-0000-4000-8000-000000000001"}));expect(response.status).toBe(403);expect(response.headers.has("Set-Cookie")).toBe(false);
  });
  it("does not clear verification when the selected company has not changed",async()=>{
    const response=await POST(request({scope:"BUSINESS",organizationId:alpha}));expect(response.status).toBe(200);expect(response.cookies.get("sp_verification_session")).toBeUndefined();
  });
  it("cannot turn a company-bound session into a personal session",async()=>{
    mocks.backend.mockImplementation(async()=>Response.json({workspaces:[workspace(alpha)],personalAvailable:false,boundOrganizationId:alpha}));
    expect((await POST(request({scope:"PERSONAL"}))).status).toBe(403);
    expect((await POST(request({scope:"BUSINESS",organizationId:beta}))).status).toBe(403);
  });
  it("requires authentication and same-origin submission",async()=>{
    expect((await POST(request({scope:"PERSONAL"},"https://unrelated.invalid"))).status).toBe(403);expect(mocks.backend).not.toHaveBeenCalled();
    delete mocks.values.sp_access;expect((await POST(request({scope:"PERSONAL"}))).status).toBe(401);expect(mocks.backend).not.toHaveBeenCalled();
  });
  it("fails closed when workspace discovery returns invalid data",async()=>{
    mocks.backend.mockResolvedValue(Response.json({workspaces:[{organizationId:beta}],personalAvailable:true,boundOrganizationId:null}));
    const response=await POST(request({scope:"BUSINESS",organizationId:beta}));expect(response.status).toBe(502);expect(response.headers.has("Set-Cookie")).toBe(false);
  });
});
