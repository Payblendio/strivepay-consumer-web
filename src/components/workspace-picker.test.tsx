// @vitest-environment jsdom
import {createElement,type AnchorHTMLAttributes} from "react";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import {WorkspacePicker} from "./workspace-picker";
const mocks=vi.hoisted(()=>({reload:vi.fn(),fetch:vi.fn()}));
vi.mock("@/lib/workspace-navigation",()=>({reloadWorkspace:mocks.reload}));
vi.mock("next/link",()=>({default:({children,...props}:AnchorHTMLAttributes<HTMLAnchorElement>)=>createElement("a",props,children)}));
const beta="10000000-0000-4000-8000-000000000002";
const context={personalAvailable:true,boundOrganizationId:null,workspaces:[{organizationId:beta,legalName:"Beta Ltd",role:"VIEWER",companyStatus:"ACTIVE"}]};
beforeEach(()=>{mocks.reload.mockReset();mocks.fetch.mockReset();vi.stubGlobal("fetch",mocks.fetch);});afterEach(()=>{cleanup();vi.unstubAllGlobals();});
describe("workspace chooser",()=>{
  it("selects the named organization before resetting client state with a full navigation",async()=>{
    mocks.fetch.mockResolvedValue(Response.json({scope:"BUSINESS",organizationId:beta}));render(<WorkspacePicker context={context} email="fixture@local.test" returnTo="/dashboard/activity"/>);
    fireEvent.click(screen.getByRole("button",{name:/Beta Ltd/}));await waitFor(()=>expect(mocks.reload).toHaveBeenCalledWith("/dashboard/activity"));
    expect(JSON.parse(mocks.fetch.mock.calls[0][1].body)).toEqual({scope:"BUSINESS",organizationId:beta});
  });
  it("retains the chooser and enables recovery when membership validation fails",async()=>{
    mocks.fetch.mockResolvedValue(Response.json({title:"Membership has changed. Choose an available workspace."},{status:403}));render(<WorkspacePicker context={context} email="fixture@local.test" returnTo="/dashboard"/>);
    fireEvent.click(screen.getByRole("button",{name:/Beta Ltd/}));expect(await screen.findByRole("alert")).toHaveTextContent("Membership has changed");expect(mocks.reload).not.toHaveBeenCalled();expect(screen.getByRole("button",{name:/Beta Ltd/})).toBeEnabled();
  });
  it("does not offer personal context to a company-bound session",()=>{
    render(<WorkspacePicker context={{...context,personalAvailable:false,boundOrganizationId:beta}} email="fixture@local.test" returnTo="/dashboard"/>);
    expect(screen.queryByRole("button",{name:/Personal account/})).not.toBeInTheDocument();
  });
});
