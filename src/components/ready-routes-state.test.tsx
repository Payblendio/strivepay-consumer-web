// @vitest-environment jsdom
import {createElement,type AnchorHTMLAttributes} from "react";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import {ReadyRoutes} from "./ready-routes";
const mocks=vi.hoisted(()=>({fetch:vi.fn()}));
vi.mock("@/lib/customer-session",()=>({customerFetch:mocks.fetch}));
vi.mock("next/link",()=>({default:({children,...props}:AnchorHTMLAttributes<HTMLAnchorElement>)=>createElement("a",props,children)}));
vi.mock("@/components/ui/crypto-logo",()=>({AssetLogo:()=>null}));
beforeEach(()=>{mocks.fetch.mockReset();});afterEach(cleanup);
describe("ready route states",()=>{
  it("shows real incomplete setup without fabricated token or bank lanes",async()=>{
    mocks.fetch.mockResolvedValue(Response.json([]));render(<ReadyRoutes/>);
    expect(await screen.findByText(/Your money routes are not ready yet/)).toBeInTheDocument();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();expect(screen.getByRole("link",{name:/Set up accounts/})).toHaveAttribute("href","/dashboard/accounts");expect(mocks.fetch).toHaveBeenCalledOnce();
  });
  it("reports a failed read and recovers after retry instead of declaring routes ready",async()=>{
    mocks.fetch.mockResolvedValueOnce(Response.json({title:"Routes temporarily unavailable"},{status:503})).mockResolvedValueOnce(Response.json([]));
    render(<ReadyRoutes/>);expect(await screen.findByRole("alert")).toHaveTextContent("Routes temporarily unavailable");
    expect(screen.queryByRole("link",{name:/Open dashboard/})).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button",{name:"Try again"}));await waitFor(()=>expect(screen.getByText(/not ready yet/)).toBeInTheDocument());
  });
  it("does not call unrelated native APIs for a configured direct route",async()=>{
    mocks.fetch.mockImplementation(async(path:string)=>Response.json(path.endsWith("/preferences")?[{fiatCurrency:"EUR",token:"USDC",network:"POLYGON",address:"0x1234567890abcdef"}]:path.endsWith("/funding-accounts")?[{currency:"EUR",status:"ACTIVE",accountMask:"****1234"}]:[{currency:"EUR",status:"ACTIVE",accountName:"Payout",mainRecipient:true}]));
    render(<ReadyRoutes/>);expect(await screen.findByText("EUR → USDC")).toBeInTheDocument();expect(screen.getByText("USDC → EUR")).toBeInTheDocument();
    expect(mocks.fetch.mock.calls.some(call=>String(call[0]).includes("native-"))).toBe(false);
  });
});
