import {afterEach,describe,expect,it,vi} from "vitest";
import {activityExportValues,fetchActivityExportRows} from "./activity-export";
const mocks=vi.hoisted(()=>({fetch:vi.fn()}));
vi.mock("./customer-session",()=>({customerFetch:mocks.fetch}));
afterEach(()=>mocks.fetch.mockReset());
const pending={id:"pending",kind:"CONVERSION",direction:"CRYPTO_TO_FIAT",status:"PROCESSING",sourceAsset:"BTC",sourceAmount:"0.000000000000000001",destinationAsset:"EUR",destinationAmount:null,expectedDestinationAmount:"9007199254740993.01",amountBasis:"ESTIMATED" as const,reviewRequired:true,createdAt:"2026-12-31T12:00:00Z"};
const options={scope:"all" as const,pageRows:[],page:0,size:10,direction:"ALL",status:"ALL",total:1};
describe("activity exports",()=>{
  it("keeps estimates and actual receipts in separate columns at exact precision",async()=>{
    mocks.fetch.mockResolvedValue(Response.json({page:0,size:100,total:1,items:[pending]}));
    const rows=await fetchActivityExportRows(options),values=activityExportValues(rows)[0];
    expect(values[3]).toBe("0.000000000000000001 BTC");expect(values[4]).toBe("—");expect(values[5]).toBe("9,007,199,254,740,993.01 EUR");expect(values.slice(6,8)).toEqual(["ESTIMATED","Requires review"]);
  });
  it("rejects malformed or incomplete pages instead of downloading partial history",async()=>{
    mocks.fetch.mockResolvedValueOnce(Response.json({items:[]}));await expect(fetchActivityExportRows(options)).rejects.toThrow("invalid response");
    mocks.fetch.mockResolvedValueOnce(Response.json({page:0,size:100,total:2,items:[pending]}));await expect(fetchActivityExportRows(options)).rejects.toThrow("changed during export");
  });
  it("preserves canonical actual amounts including reversal history",async()=>{
    mocks.fetch.mockResolvedValue(Response.json({page:0,size:100,total:1,items:[{...pending,status:"REFUNDED",destinationAmount:"98.01",expectedDestinationAmount:"99.00",amountBasis:"ACTUAL"}]}));
    const values=activityExportValues(await fetchActivityExportRows(options))[0];expect(values[4]).toBe("98.01 EUR");expect(values[6]).toBe("ACTUAL");
  });
});
