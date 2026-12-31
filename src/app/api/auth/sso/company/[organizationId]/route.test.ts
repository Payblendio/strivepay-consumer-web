import {afterEach,describe,expect,it,vi} from "vitest";
import {NextRequest} from "next/server";
import {GET} from "./route";
const mocks=vi.hoisted(()=>({backend:vi.fn()}));
vi.mock("@/lib/backend",()=>({backend:mocks.backend}));
afterEach(()=>mocks.backend.mockReset());
const organization="10000000-0000-4000-8000-000000000002";
const request=()=>new NextRequest(`https://customer.example/api/auth/sso/company/${organization}`,{headers:{cookie:"sp_access=alpha-session; sp_business_organization=alpha"}});
const context={params:Promise.resolve({organizationId:organization})};
describe("exact-company public SSO start",()=>{
  it("starts only the joined company and returns the IdP redirect without following it or forwarding another session",async()=>{
    mocks.backend.mockResolvedValue(new Response(null,{status:302,headers:{Location:"https://company-idp.example/saml?SAMLRequest=request&RelayState=state"}}));
    const response=await GET(request(),context);
    expect(mocks.backend).toHaveBeenCalledExactlyOnceWith(`/v1/corporate/sso/${organization}/login`,{method:"GET",headers:{Accept:"application/json"},redirect:"manual"});
    expect(response.status).toBe(302);expect(response.headers.get("Location")).toBe("https://company-idp.example/saml?SAMLRequest=request&RelayState=state");
    expect(response.headers.get("Set-Cookie")).toBeNull();expect(response.headers.get("Cache-Control")).toBe("no-store");expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
  });
  it("rejects a malformed company before any upstream call",async()=>{
    expect((await GET(request(),{params:Promise.resolve({organizationId:"../../other-company"})})).status).toBe(400);
    expect(mocks.backend).not.toHaveBeenCalled();
  });
  it.each(["javascript:alert(1)","https://name:secret@company-idp.example/saml","http://company-idp.example/saml"])("rejects unsafe redirect %s",async location=>{
    mocks.backend.mockResolvedValue(new Response(null,{status:302,headers:{Location:location}}));
    const response=await GET(request(),context);expect(response.status).toBe(303);expect(response.headers.get("Location")).toBe("https://customer.example/auth/sso?error=authentication_failed");expect(response.headers.get("Set-Cookie")).toBeNull();
  });
  it("returns to sign-in when the company connection is unavailable",async()=>{
    mocks.backend.mockResolvedValue(new Response(null,{status:404}));
    expect((await GET(request(),context)).headers.get("Location")).toBe("https://customer.example/auth/sso?error=authentication_failed");
  });
});
