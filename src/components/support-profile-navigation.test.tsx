// @vitest-environment jsdom
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
import type {DashboardCustomer} from "@/lib/dashboard-access";
const mocks=vi.hoisted(()=>({replace:vi.fn(),refresh:vi.fn(),signOut:vi.fn(),writeScope:vi.fn(),fetchScope:vi.fn(),reload:vi.fn()}));
vi.mock("next/navigation",()=>({useRouter:()=>({replace:mocks.replace,refresh:mocks.refresh})}));
vi.mock("@/lib/customer-auth",()=>({signOut:mocks.signOut}));
vi.mock("@/lib/account-scope",()=>({hasBusinessMembershipHint:()=>true,writeBrowserAccountScope:mocks.writeScope}));
vi.mock("@/lib/customer-session",()=>({setCustomerFetchAccountScope:mocks.fetchScope}));
vi.mock("@/lib/workspace-navigation",()=>({reloadWorkspace:mocks.reload}));
vi.mock("@/lib/swal",()=>({confirmAction:vi.fn()}));
import {confirmAction} from "@/lib/swal";
import {DashboardProfileMenu} from "./dashboard-profile-menu";
import {useSupportUnloadWarning} from "@/lib/use-support-unload-warning";
const customer={givenName:"QA",familyName:"User",email:"qa@test.invalid",availableContexts:["PERSONAL","BUSINESS"],businessWorkspaces:[{organizationId:"10000000-0000-4000-8000-000000000001",legalName:"Company",role:"OWNER",companyStatus:"ACTIVE"}]} as DashboardCustomer;
function View(){useSupportUnloadWarning(true);return <DashboardProfileMenu customer={customer}/>;}
beforeEach(()=>{vi.resetAllMocks();vi.stubGlobal("fetch",vi.fn());});
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();});
function open(){render(<View/>);fireEvent.click(screen.getByRole("button",{name:"Account menu for qa@test.invalid"}));}
it("cancelling sign-out and account switching sends no mutation",async()=>{
 vi.mocked(confirmAction).mockResolvedValue(false);open();
 fireEvent.click(screen.getByRole("menuitem",{name:"Sign out"}));
 fireEvent.click(screen.getByRole("menuitem",{name:"Choose workspace"}));
 await waitFor(()=>expect(confirmAction).toHaveBeenCalled());
 expect(mocks.signOut).not.toHaveBeenCalled();expect(fetch).not.toHaveBeenCalled();expect(mocks.writeScope).not.toHaveBeenCalled();expect(mocks.reload).not.toHaveBeenCalled();
});
it("confirmed sign-out uses client navigation to avoid a second unload prompt",async()=>{
 vi.mocked(confirmAction).mockResolvedValue(true);mocks.signOut.mockImplementation(async(navigate:()=>void)=>navigate());open();
 fireEvent.click(screen.getByRole("menuitem",{name:"Sign out"}));
 await waitFor(()=>expect(mocks.replace).toHaveBeenCalledWith("/login"));expect(confirmAction).toHaveBeenCalledOnce();
});
it("confirmed workspace navigation clears the unload warning after one consent prompt",async()=>{
 vi.mocked(confirmAction).mockResolvedValue(true);open();
 fireEvent.click(screen.getByRole("menuitem",{name:"Choose workspace"}));
 await waitFor(()=>expect(mocks.reload).toHaveBeenCalledWith("/workspaces?returnTo=%2Fdashboard"));
 expect(confirmAction).toHaveBeenCalledOnce();expect(fetch).not.toHaveBeenCalled();
 expect(mocks.writeScope).not.toHaveBeenCalled();expect(mocks.refresh).not.toHaveBeenCalled();
 const event=new Event("beforeunload",{cancelable:true});window.dispatchEvent(event);expect(event.defaultPrevented).toBe(false);
});
