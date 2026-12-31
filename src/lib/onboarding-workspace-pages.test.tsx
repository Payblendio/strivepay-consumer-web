import {beforeEach,describe,expect,it,vi} from "vitest";
import PersonalOnboarding from "@/app/onboarding/personal/page";
import BusinessOnboarding from "@/app/onboarding/business/page";
const mocks=vi.hoisted(()=>({backend:vi.fn(),context:vi.fn(),customer:vi.fn(),values:{} as Record<string,string>}));
vi.mock("@/lib/backend",()=>({backend:mocks.backend}));
vi.mock("@/lib/dashboard-access",()=>({loadWorkspaceContext:mocks.context,requireWorkspaceCustomer:mocks.customer}));
vi.mock("next/headers",()=>({cookies:async()=>({get:(name:string)=>mocks.values[name]?{value:mocks.values[name]}:undefined})}));
vi.mock("@/components/workspace-entry",()=>({WorkspaceEntry:()=>null}));
vi.mock("@/components/compliance-workspace",()=>({ComplianceWorkspace:()=>null}));
const alpha="10000000-0000-4000-8000-000000000001",beta="10000000-0000-4000-8000-000000000002";
const customer={givenName:"Local",familyName:"Fixture",email:"fixture@local.test",country:"GB",emailVerified:true,accountType:"PERSONAL",membershipRole:"OWNER"};
const context={personalAvailable:true,boundOrganizationId:null,workspaces:[{organizationId:alpha,legalName:"Alpha",role:"OWNER",companyStatus:"ACTIVE"},{organizationId:beta,legalName:"Beta",role:"VIEWER",companyStatus:"ACTIVE"}]};
beforeEach(()=>{mocks.backend.mockReset().mockImplementation(async()=>Response.json({complianceStatus:"FULL_USER"}));mocks.context.mockReset().mockResolvedValue(context);mocks.customer.mockReset().mockResolvedValue({token:"session",customer});mocks.values={sp_account_scope:"PERSONAL"};});
describe("onboarding workspace boundaries",()=>{
  it("requires explicit personal entry when the browser is in a company workspace",async()=>{
    mocks.values.sp_account_scope="BUSINESS";
    expect((await PersonalOnboarding()).props).toMatchObject({scope:"PERSONAL",returnTo:"/onboarding/personal"});expect(mocks.backend).not.toHaveBeenCalled();
  });
  it("keeps personal setup in personal scope for an existing business member",async()=>{
    expect((await PersonalOnboarding()).props).toMatchObject({accountType:"PERSONAL",initialComplianceApproved:true});
  });
  it("allows a PERSONAL-account invited member to view the exact selected company setup",async()=>{
    mocks.values={sp_account_scope:"BUSINESS",sp_business_organization:beta};
    expect((await BusinessOnboarding()).props).toMatchObject({accountType:"BUSINESS",membershipRole:"VIEWER",initialComplianceApproved:true});
    expect(mocks.backend).toHaveBeenCalledExactlyOnceWith("/v1/corporate/members/me/onboarding/status",{headers:{Authorization:"Bearer session"}});
  });
  it("does not fall back to an owned company when a selector is absent or stale",async()=>{
    for(const organization of [undefined,"20000000-0000-4000-8000-000000000001"]){
      mocks.values={sp_account_scope:"BUSINESS",...(organization?{sp_business_organization:organization}:{})};
      expect((await BusinessOnboarding()).props).toMatchObject({scope:"BUSINESS",returnTo:"/onboarding/business"});
    }
    expect(mocks.backend).not.toHaveBeenCalled();
  });
  it("does not render company money routes while the cookie still selects personal scope",async()=>{
    mocks.values.sp_business_organization=beta;
    expect((await BusinessOnboarding()).props).toMatchObject({scope:"BUSINESS"});expect(mocks.backend).not.toHaveBeenCalled();
  });
  it("retains initial company creation for an explicitly selected business signup",async()=>{
    mocks.customer.mockResolvedValue({token:"session",customer:{...customer,accountType:"BUSINESS"}});mocks.context.mockResolvedValue({...context,workspaces:[]});
    expect((await BusinessOnboarding()).props).toMatchObject({scope:"BUSINESS",canCreateBusiness:true});
    mocks.values.sp_account_scope="BUSINESS";expect((await BusinessOnboarding()).props).toMatchObject({accountType:"BUSINESS",membershipRole:"OWNER"});
  });
  it("requires a personal sign-in for a company-bound token even if its cookie says PERSONAL",async()=>{
    mocks.context.mockResolvedValue({...context,personalAvailable:false,boundOrganizationId:alpha});
    expect((await PersonalOnboarding()).props).toMatchObject({scope:"PERSONAL"});expect(mocks.backend).not.toHaveBeenCalled();
  });
});
