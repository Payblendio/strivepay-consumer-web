import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {backend} from "./backend";
import {ACCOUNT_SCOPE_HEADER,BUSINESS_ORGANIZATION_HEADER} from "./account-scope";

const mocks=vi.hoisted(()=>({values:{} as Record<string,string>,fetch:vi.fn()}));
vi.mock("next/headers",()=>({cookies:async()=>({get:(name:string)=>mocks.values[name]?{value:mocks.values[name]}:undefined})}));
const company="10000000-0000-4000-8000-000000000001";
beforeEach(()=>{mocks.values={sp_account_scope:"BUSINESS",sp_business_organization:company};mocks.fetch.mockResolvedValue(Response.json({}));vi.stubGlobal("fetch",mocks.fetch);});
afterEach(()=>{vi.unstubAllGlobals();mocks.fetch.mockReset();});

describe("backend account context",()=>{
  it("forwards the selected company for financial reads",async()=>{
    await backend("/v1/transactions",{headers:{Authorization:"Bearer actor"}});
    expect(mocks.fetch).toHaveBeenCalledWith(expect.stringContaining("/v1/transactions"),expect.objectContaining({cache:"no-store",headers:expect.objectContaining({authorization:"Bearer actor",[ACCOUNT_SCOPE_HEADER.toLowerCase()]:"BUSINESS",[BUSINESS_ORGANIZATION_HEADER.toLowerCase()]:company})}));
  });
  it.each(["/v1/auth/me","/v1/auth/refresh","/v1/corporate/workspaces"])("keeps %s bound to the authenticated signer",async path=>{
    await backend(path,{headers:{[ACCOUNT_SCOPE_HEADER]:"BUSINESS",[BUSINESS_ORGANIZATION_HEADER]:company}});
    const headers=new Headers(mocks.fetch.mock.calls[0][1].headers);
    expect(headers.has(ACCOUNT_SCOPE_HEADER)).toBe(false);expect(headers.has(BUSINESS_ORGANIZATION_HEADER)).toBe(false);
  });
  it("honors explicit personal scope without leaking the remembered company",async()=>{
    await backend("/v1/bank-accounts",{headers:{[ACCOUNT_SCOPE_HEADER]:"PERSONAL"}});
    const headers=new Headers(mocks.fetch.mock.calls[0][1].headers);
    expect(headers.get(ACCOUNT_SCOPE_HEADER)).toBe("PERSONAL");expect(headers.has(BUSINESS_ORGANIZATION_HEADER)).toBe(false);
  });
  it("preserves invalid explicit context for the API to reject",async()=>{
    await backend("/v1/quotes",{headers:{[ACCOUNT_SCOPE_HEADER]:"unknown"}});
    const headers=new Headers(mocks.fetch.mock.calls[0][1].headers);
    expect(headers.get(ACCOUNT_SCOPE_HEADER)).toBe("unknown");expect(headers.has(BUSINESS_ORGANIZATION_HEADER)).toBe(false);
  });
});
