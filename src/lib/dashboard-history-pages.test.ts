import {beforeEach,describe,expect,it,vi} from "vitest";
import type {ReactElement} from "react";
import BuyDashboardPage from "@/app/dashboard/(shell)/buy/page";
import Dashboard from "@/app/dashboard/(shell)/page";
import ActivityDashboardPage from "@/app/dashboard/(shell)/activity/page";

const mocks=vi.hoisted(()=>({read:vi.fn()}));
vi.mock("@/lib/dashboard-access",()=>({backendJson:mocks.read,requireDashboardCustomer:async()=>({token:"fixture-token",customer:{accountType:"PERSONAL"}}),resolveDashboardAccountScope:async()=>"PERSONAL",accountScopeHeaders:()=>({"X-StrivePay-Account-Scope":"PERSONAL"})}));
vi.mock("@/components/buy-route-page",()=>({BuyRoutePage:()=>null}));
vi.mock("@/components/dashboard-overview",()=>({DashboardOverview:()=>null}));
vi.mock("@/components/activity-page",()=>({ActivityPage:()=>null}));
vi.mock("@/components/transaction-realtime-refresh",()=>({TransactionRealtimeRefresh:()=>null}));

const item={id:"buy-order",kind:"ORDER",status:"PENDING",createdAt:"2026-09-01T10:00:00Z",direction:"FIAT_TO_CRYPTO",sourceAsset:"EUR",sourceAmount:"100",destinationAsset:"USDC",expectedDestinationAmount:"99",destinationAmount:null,amountBasis:"ESTIMATED"};
const ok=(value:unknown)=>({ok:true,status:200,value});
const failed={ok:false,status:503,value:null,error:"http"};
function feed(items:unknown[]=[],total=items.length){return {page:0,size:10,total,items};}
function content(page:ReactElement){return (page.props as {children:ReactElement[]}).children[1].props as Record<string,unknown>;}
beforeEach(()=>{mocks.read.mockReset().mockResolvedValue(ok(feed()));});

describe("canonical dashboard history",()=>{
  it("does not flatten failed or malformed reads into confirmed empty history",async()=>{
    for(const result of [failed,ok({unexpected:"payload"})]){
      mocks.read.mockResolvedValue(result);
      expect(content(await BuyDashboardPage())).toMatchObject({orders:[],historyAvailable:false});
      expect(content(await Dashboard())).toMatchObject({trades:[],tradeDataAvailable:false,summary:null});
    }
  });
  it("uses one canonical Buy feed and preserves expected destination amounts",async()=>{
    mocks.read.mockResolvedValue(ok(feed([item],20)));
    const props=content(await BuyDashboardPage());expect(props).toMatchObject({historyAvailable:true,historyLimited:true});
    expect(props.orders).toEqual([expect.objectContaining({destinationLabel:"Expected",destinationDisplay:"99 USDC"})]);
    expect(mocks.read).toHaveBeenCalledExactlyOnceWith("fixture-token","/v1/activity?page=0&size=10&direction=BUY",expect.any(Object));
  });
  it("accepts a genuine empty canonical feed",async()=>{
    expect(content(await BuyDashboardPage())).toMatchObject({orders:[],historyAvailable:true,historyLimited:false});
    expect(content(await Dashboard())).toMatchObject({trades:[],tradeDataAvailable:true});
  });
  it("loads an independent full-history aggregate alongside only five recent items",async()=>{
    const summary={generatedAt:"2026-12-31T12:00:00Z",days:14,timezone:"UTC",total:200,fundingRequests:0,daily:Array.from({length:14},(_,index)=>({day:new Date(Date.UTC(2026,11,18+index)).toISOString().slice(0,10),buy:index===13?100:0,sell:index===13?100:0,fundingRequests:0}))};
    mocks.read.mockImplementation((_token:string,path:string)=>Promise.resolve(ok(path.includes("/summary")?summary:feed([item],200))));
    expect(content(await Dashboard())).toMatchObject({tradeDataAvailable:true,summary});
    expect(mocks.read.mock.calls.map(call=>call[1])).toEqual(["/v1/activity?page=0&size=5","/v1/activity/summary?days=14"]);
  });
  it("never labels an unsettled positive canonical estimate as received in Activity",async()=>{
    mocks.read.mockResolvedValue(ok(feed([item])));
    const props=content(await ActivityDashboardPage({searchParams:Promise.resolve({})}));
    expect(props).toMatchObject({tradeDataAvailable:true,total:1,trades:[expect.objectContaining({deliveredAmount:null,quotedDestinationAmount:"99",destinationAmountBasis:"ESTIMATED"})]});
  });
});
