import { afterEach, describe, expect, it, vi } from "vitest";
import { customerFetch,setCustomerFetchAccountScope } from "./customer-session";
import {ACCOUNT_SCOPE_HEADER,BUSINESS_ORGANIZATION_HEADER,setRenderedBusinessOrganization} from "./account-scope";

function jsonResponse(status: number, value: unknown) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("customer session fetch", () => {
  afterEach(() => {vi.unstubAllGlobals();setCustomerFetchAccountScope(null);setRenderedBusinessOrganization(undefined);});

  it("refreshes an expired customer session and retries the request", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(401, { type: "customer_session_expired" }))
      .mockResolvedValueOnce(jsonResponse(200, { authenticated: true }))
      .mockResolvedValueOnce(jsonResponse(200, { onboardingStatus: "PENDING" }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await customerFetch("/api/onboarding");

    expect(response.ok).toBe(true);
    expect(fetchMock).toHaveBeenNthCalledWith(2, "/api/auth/refresh", expect.objectContaining({ method: "POST" }));
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("does not refresh a provider-specific unauthorized response", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse(401, { type: "provider_session_required" }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await customerFetch("/api/onboarding/session/otp", { method: "POST" });

    expect(response.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("keeps an open tab bound to its rendered company when another tab changes the cookie",async()=>{
    const alpha="10000000-0000-4000-8000-000000000001",beta="10000000-0000-4000-8000-000000000002";
    vi.stubGlobal("document",{cookie:`sp_account_scope=BUSINESS; sp_business_organization=${beta}`});setCustomerFetchAccountScope("BUSINESS");setRenderedBusinessOrganization(alpha);
    const fetchMock=vi.fn().mockResolvedValue(jsonResponse(200,{}));vi.stubGlobal("fetch",fetchMock);
    await customerFetch("/api/money/activity");const headers=new Headers(fetchMock.mock.calls[0][1].headers);
    expect(headers.get(ACCOUNT_SCOPE_HEADER)).toBe("BUSINESS");expect(headers.get(BUSINESS_ORGANIZATION_HEADER)).toBe(alpha);
    await customerFetch("/api/onboarding",{headers:{[ACCOUNT_SCOPE_HEADER]:"PERSONAL"}});
    expect(new Headers(fetchMock.mock.calls[1][1].headers).has(BUSINESS_ORGANIZATION_HEADER)).toBe(false);
  });
});
