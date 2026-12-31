// @vitest-environment jsdom
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import {InviteAcceptScreen} from "./invite-accept-form";
import type {ReactNode} from "react";

const mocks=vi.hoisted(()=>({preview:vi.fn(),accept:vi.fn(),replace:vi.fn(),refresh:vi.fn(),fetch:vi.fn(),signOut:vi.fn(),reload:vi.fn()}));
vi.mock("next/navigation",()=>({useRouter:()=>({replace:mocks.replace,refresh:mocks.refresh}),useSearchParams:()=>new URLSearchParams({token:"mailbox-token"})}));
vi.mock("@/components/access-shell",()=>({AccessShell:({children}:{children:ReactNode})=><div>{children}</div>}));
vi.mock("@/components/ui/international-phone-field",()=>({InternationalPhoneField:()=> <div>Country and phone fields</div>}));
vi.mock("@/lib/jurisdictions",()=>({useJurisdictions:()=>({jurisdictions:null}),supportedCodes:()=>[]}));
vi.mock("@/lib/customer-auth",()=>({signOut:mocks.signOut}));
vi.mock("@/lib/workspace-navigation",()=>({reloadWorkspace:mocks.reload}));
vi.mock("@/lib/team-api",async importOriginal=>{
  const original=await importOriginal<typeof import("@/lib/team-api")>();
  return {...original,previewInvitation:mocks.preview,acceptInvitation:mocks.accept};
});

beforeEach(()=>{vi.stubGlobal("fetch",mocks.fetch);mocks.accept.mockResolvedValue({organizationId:"company"});mocks.signOut.mockImplementation(async(navigate?:()=>void)=>navigate?.());});
afterEach(()=>{cleanup();vi.unstubAllGlobals();vi.clearAllMocks();});
const existing={companyName:"Acme",email:"member@acme.co.uk",role:"VIEWER",expiresAt:"2030-01-01T00:00:00Z",existingAccount:true};

describe("mailbox invitation acceptance",()=>{
  it("requires normal sign-in for an existing account and never offers a password reset",async()=>{
    mocks.preview.mockResolvedValue(existing);mocks.fetch.mockResolvedValue(new Response(null,{status:401}));
    render(<InviteAcceptScreen/>);
    const signIn=await screen.findByRole("link",{name:"Sign in to accept invitation"});
    expect(signIn).toHaveAttribute("href","/login?returnTo=%2Finvite%3Ftoken%3Dmailbox-token");
    expect(screen.queryByLabelText("Create password")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("First name")).not.toBeInTheDocument();
    expect(screen.getByRole("button",{name:"Join Acme"})).toBeDisabled();
    expect(mocks.accept).not.toHaveBeenCalled();
  });
  it("accepts with an already signed-in matching account without sending profile or password fields",async()=>{
    mocks.preview.mockResolvedValue(existing);mocks.fetch.mockResolvedValue(Response.json({email:"MEMBER@acme.co.uk"}));
    render(<InviteAcceptScreen/>);
    const accept=await screen.findByRole("button",{name:"Join Acme"});
    await waitFor(()=>expect(accept).toBeEnabled());
    fireEvent.click(accept);
    await waitFor(()=>expect(mocks.accept).toHaveBeenCalledWith({token:"mailbox-token"}));
    await waitFor(()=>expect(mocks.replace).toHaveBeenCalledWith("/dashboard"));
  });
  it("does not let a different signed-in person accept the recipient's invitation",async()=>{
    mocks.preview.mockResolvedValue(existing);mocks.fetch.mockResolvedValue(Response.json({email:"other@acme.co.uk"}));
    render(<InviteAcceptScreen/>);
    expect(await screen.findByRole("button",{name:"Use a different account"})).toBeInTheDocument();
    expect(screen.getByRole("button",{name:"Join Acme"})).toBeDisabled();
    expect(mocks.accept).not.toHaveBeenCalled();
  });
  it("explains accepted membership when a company-bound session needs a new company sign-in",async()=>{
    mocks.preview.mockResolvedValue(existing);mocks.fetch.mockResolvedValue(Response.json({email:"member@acme.co.uk"}));
    mocks.accept.mockResolvedValue({organizationId:"10000000-0000-4000-8000-000000000002",workspaceSignInRequired:true});
    render(<InviteAcceptScreen/>);
    const accept=await screen.findByRole("button",{name:"Join Acme"});
    await waitFor(()=>expect(accept).toBeEnabled());fireEvent.click(accept);
    expect(await screen.findByText("Your membership is active. Your current sign-in has not been switched to Acme.")).toBeInTheDocument();
    expect(screen.getByRole("button",{name:"Sign in with the company"})).toBeInTheDocument();
    expect(screen.getByRole("button",{name:"Use regular account sign-in"})).toBeInTheDocument();
    expect(screen.queryByRole("button",{name:"Join Acme"})).not.toBeInTheDocument();
    expect(mocks.replace).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button",{name:"Sign in with the company"}));
    await waitFor(()=>expect(mocks.reload).toHaveBeenCalledWith("/api/auth/sso/company/10000000-0000-4000-8000-000000000002"));
    expect(mocks.signOut).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button",{name:"Use regular account sign-in"}));
    await waitFor(()=>expect(mocks.reload).toHaveBeenCalledWith("/login?returnTo=%2Fworkspaces%3FreturnTo%3D%252Fdashboard"));
    expect(mocks.signOut).toHaveBeenCalledTimes(2);
  });
  it("shows account creation fields only for a new recipient",async()=>{
    mocks.preview.mockResolvedValue({...existing,existingAccount:false});
    render(<InviteAcceptScreen/>);
    expect(await screen.findByLabelText("First name")).toBeInTheDocument();
    expect(screen.getByLabelText("Create password")).toBeInTheDocument();
    expect(screen.queryByRole("link",{name:"Sign in to accept invitation"})).not.toBeInTheDocument();
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
});
