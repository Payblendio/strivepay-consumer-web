import {afterEach,describe,expect,it,vi} from "vitest";
import {NextRequest} from "next/server";
import {POST,GET} from "./route";

const mocks=vi.hoisted(()=>({backend:vi.fn(),getCookie:vi.fn()}));
vi.mock("next/headers",()=>({cookies:async()=>({get:mocks.getCookie})}));
vi.mock("@/lib/backend",()=>({backend:mocks.backend,responseBody:(response:Response)=>response.json()}));
vi.mock("@/lib/cookie-secure",()=>({secureCookies:()=>false}));
afterEach(()=>{mocks.backend.mockReset();mocks.getCookie.mockReset();});

function acceptRequest(origin="http://localhost:18081"){
  return new NextRequest("http://localhost:18081/api/corporate/members/accept",{method:"POST",headers:{origin,host:"localhost:18081","Content-Type":"application/json"},body:JSON.stringify({token:"mailbox-invitation"})});
}
const context={params:Promise.resolve({path:["accept"]})};

describe("invitation authentication boundary",()=>{
  it("sets new account tokens only as HttpOnly cookies and never exposes them in JSON",async()=>{
    const organizationId="10000000-0000-4000-8000-000000000001";
    mocks.backend.mockResolvedValue(Response.json({organizationId,memberId:"person",role:"VIEWER",accessToken:"new-access",refreshToken:"new-refresh",accessExpiresAt:"2030-01-01T00:00:00Z",refreshExpiresAt:"2030-02-01T00:00:00Z"}));
    const response=await POST(acceptRequest(),context);
    expect(await response.json()).toEqual({organizationId,memberId:"person",role:"VIEWER"});
    expect(response.cookies.get("sp_access")).toMatchObject({value:"new-access",httpOnly:true});
    expect(response.cookies.get("sp_refresh")).toMatchObject({value:"new-refresh",httpOnly:true,path:"/api/auth"});
    expect(response.cookies.get("sp_account_scope")?.value).toBe("BUSINESS");
    expect(response.cookies.get("sp_business_organization")?.value).toBe(organizationId);
    expect(response.cookies.get("sp_verification_session")).toMatchObject({value:"",path:"/api"});
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });
  it("forwards the existing customer session and preserves it when accepting a membership",async()=>{
    const organizationId="10000000-0000-4000-8000-000000000001";
    mocks.getCookie.mockImplementation(name=>name==="sp_access"?{value:"normal-mfa-completed-session"}:undefined);
    mocks.backend.mockResolvedValueOnce(Response.json({organizationId,memberId:"existing",role:"VIEWER",accessToken:null,refreshToken:null,accessExpiresAt:null,refreshExpiresAt:null}));
    mocks.backend.mockResolvedValueOnce(Response.json({boundOrganizationId:null,workspaces:[{organizationId}]}));
    const response=await POST(acceptRequest(),context);
    expect(mocks.backend).toHaveBeenCalledWith("/v1/corporate/members/accept",expect.objectContaining({headers:expect.objectContaining({Authorization:"Bearer normal-mfa-completed-session"})}));
    expect(await response.json()).toEqual({organizationId,memberId:"existing",role:"VIEWER"});
    expect(response.cookies.get("sp_access")).toBeUndefined();expect(response.cookies.get("sp_refresh")).toBeUndefined();
    expect(response.cookies.get("sp_business_organization")?.value).toBe(organizationId);
  });
  it("accepts membership without selecting another company for a company-bound SSO session",async()=>{
    const alpha="10000000-0000-4000-8000-000000000001",beta="10000000-0000-4000-8000-000000000002";
    mocks.getCookie.mockImplementation(name=>name==="sp_access"?{value:"alpha-sso-session"}:undefined);
    mocks.backend.mockResolvedValueOnce(Response.json({organizationId:beta,memberId:"existing",role:"VIEWER",accessToken:null,refreshToken:null}));
    mocks.backend.mockResolvedValueOnce(Response.json({boundOrganizationId:alpha,workspaces:[{organizationId:alpha}]}));
    const response=await POST(acceptRequest(),context);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({organizationId:beta,memberId:"existing",role:"VIEWER",workspaceSignInRequired:true});
    expect(response.headers.get("Set-Cookie")).toBeNull();
    expect(mocks.backend).toHaveBeenLastCalledWith("/v1/corporate/workspaces",expect.objectContaining({headers:expect.objectContaining({Authorization:"Bearer alpha-sso-session"})}));
  });
  it("keeps the prior context when post-accept workspace authorization cannot be checked",async()=>{
    const organizationId="10000000-0000-4000-8000-000000000001";
    mocks.getCookie.mockReturnValue({value:"existing-session"});
    mocks.backend.mockResolvedValueOnce(Response.json({organizationId,memberId:"existing",accessToken:null,refreshToken:null}));
    mocks.backend.mockRejectedValueOnce(new Error("Local context discovery unavailable"));
    const response=await POST(acceptRequest(),context);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({organizationId,workspaceSignInRequired:true});
    expect(response.headers.get("Set-Cookie")).toBeNull();
  });
  it("preserves authentication and workspace cookies when acceptance fails",async()=>{
    mocks.backend.mockResolvedValue(Response.json({type:"invitation_sign_in_required",title:"Sign in to the invited account"},{status:401}));
    const response=await POST(acceptRequest(),context);
    expect(response.status).toBe(401);expect(response.headers.get("Set-Cookie")).toBeNull();
  });
  it("refuses cross-origin acceptance before making an upstream request",async()=>{
    expect((await POST(acceptRequest("https://unrelated.invalid"),context)).status).toBe(403);
    expect(mocks.backend).not.toHaveBeenCalled();
  });
  it("does not cache invitation previews containing recipient data",async()=>{
    mocks.backend.mockResolvedValue(Response.json({companyName:"Acme",email:"member@acme.co.uk",existingAccount:true}));
    const request=new NextRequest("http://localhost:18081/api/corporate/members/invitations/preview?token=mailbox-token");
    const response=await GET(request,{params:Promise.resolve({path:["invitations","preview"]})});
    expect(response.headers.get("Cache-Control")).toBe("no-store");expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
  });
});
